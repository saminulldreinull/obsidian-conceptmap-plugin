'use strict';
const {hash}=require('./merge');
// Only links produced by Obsidian itself are active Markdown. Treat pasted notes,
// labels and comments (including text from imports) as untrusted plain text.
const escape=s=>String(s??'').replace(/\r\n?/g,'\n').replace(/[&<>%]/g,c=>'&#'+c.charCodeAt(0)+';')
  .replace(/[\\\x60*_[\]{}()!#|~^=$+-]/g,'\\$&').replace(/^(\s*\d+)\./gm,'$1\\.');
const line=s=>escape(s).replace(/\s+/g,' ').trim();
const quoted=s=>escape(s).trim().split('\n').join('  \n>   ');
function group(list,key){
  const result=new Map();
  for(const item of list||[]){
    const id=item[key];
    if(!result.has(id))result.set(id,[]);
    result.get(id).push(item)
  }
  return result
}
function project(m,app,{title,noteText,styleFor}){
  const nodes=new Map(m.nodes.map(t=>[t.id,t])),byPath=new Map();
  const notes=group(m.notes,'anchor'),pins=group(m.pins,'anchor'),comments=group(m.comments,'anchor');
  const frames=group((m.frames||[]).flatMap(f=>(f.keys||[]).map(id=>({id,name:f.name}))),'id');
  const outgoing=group(m.edges,'a'),incoming=group(m.edges,'b');
  const texts=id=>(notes.get(id)||[]).map(n=>noteText(n.body).trim()).filter(Boolean);
  function details(id,rows){
    for(const root of comments.get(id)||[])for(const c of [root,...root.replies||[]]){
      const stamp=new Date(c.at);
      rows.push((c===root?'':'↳ Antwort · ')+'**'+line(c.author)+'** · '+(isNaN(stamp)?'':stamp.toISOString().slice(0,16).replace('T',' ')+' UTC')+(c.done?' · erledigt':'')+'  \n> '+quoted(c.text))
    }
    for(const pin of pins.get(id)||[])if(pin.text)rows.push('Haftnotiz · '+quoted(pin.text))
  }
  for(const n of m.nodes){
    const path=n.path;
    if(!byPath.has(path))byPath.set(path,{visible:[],rows:[],legacy:new Set()});
    const {visible,rows,legacy}=byPath.get(path);
    visible.push(...texts(n.id).map(s=>escape(s).replace(/\n/g,'  \n')));
    if(n.alias&&n.alias!==path.split('/').pop().slice(0,-3))rows.push('In der Karte · '+line(title(n)));
    for(const frame of frames.get(n.id)||[])rows.push('Frame · '+line(frame.name));
    details(n.id,rows);
    for(const e of [...outgoing.get(n.id)||[],...incoming.get(n.id)||[]]){
      const reverse=e.b===n.id,other=nodes.get(reverse?e.a:e.b);
      if(!other||other.path===path)continue;
      const dir=styleFor(m,e).ends||'end',both=dir==='both',plain=dir==='none';
      const link=both||reverse===(dir==='start');
      const arrow=both?'↔':plain?'—':link?'→':'←';
      const label=(e.label||(e.tree?'Unterthema':'Bezug')).replace(/[\r\n]+/g,' ');
      const file=app.vault.getAbstractFileByPath(other.path);
      let target=line(title(other));
      if(link&&file?.extension==='md'){
        target=app.fileManager.generateMarkdownLink(file,path);
        legacy.add('- '+label+(plain?' — ':' → ')+target)
      }
      rows.push(line(label)+' '+arrow+' '+target);
      for(const s of texts(e.id))rows.push('Zur Verbindung · '+quoted(s));
      details(e.id,rows)
    }
  }
  for(const data of byPath.values()){
    const meta='> [!info]- Konzeptkarte · '+line(m.name);
    data.text=[...data.visible,[meta,...data.rows.map(s=>'> '+s)].join('\n>\n')].join('\n\n')
  }
  return byPath
}
async function updatePage(raw,path,key,data){
  if(!/^[a-zA-Z0-9_-]{1,128}$/.test(key))throw Error('Ungültige Karten-ID');
  // New format: keep the checksum inside the closed callout. Count logical
  // characters so the section survives CRLF conversion on another device.
  const nl=raw.includes('\r\n')?'\r\n':'\n',prefix='%% konzeptkarten:'+key+':',end='%% /konzeptkarten:'+key+' %%';
  const start=raw.indexOf(prefix),stop=raw.indexOf(end);
  let before=raw,after='';
  const conflict=()=>{throw Error('Kartenabschnitt wurde manuell geändert')};
  if(start>=0||stop>=0){
    if(start<0||raw.lastIndexOf(prefix)!==start)conflict();
    let text,digest;
    if(stop>=0){
      // Upgrade the two-marker format only after checking its original hash.
      const body=raw.slice(start,stop).replace(/\r\n/g,'\n');
      const header=body.split('\n',1)[0];
      digest=header.slice(prefix.length,-3);
      text=body.slice(header.length+1,-1);
      if(stop<start||raw.lastIndexOf(end)!==stop||body!==prefix+digest+' %%\n'+text+'\n')conflict();
      before=raw.slice(0,start);after=raw.slice(stop+end.length)
    }else{
      const meta=raw.slice(start+prefix.length).match(/^(\d+):([a-f0-9]{64}) %%(?=\r?\n|$)/);
      if(!meta||raw.slice(start-2,start)!=='> '||raw[start-3]!=='\n')conflict();
      digest=meta[2];
      const length=Number(meta[1]);
      let i=start-3;
      if(raw[i-1]==='\r')i--;
      const last=i;
      if(!Number.isSafeInteger(length)||length>i)conflict();
      for(let j=0;j<length;j++){
        if(--i<0)conflict();
        if(raw[i]==='\n'&&raw[i-1]==='\r')i--
      }
      text=raw.slice(i,last).replace(/\r\n/g,'\n');
      if(!text.includes('> [!info]- Konzeptkarte · ')||i>0&&raw[i-1]!=='\n')conflict();
      before=raw.slice(0,i);after=raw.slice(start+prefix.length+meta[0].length)
    }
    if(await hash(text)!==digest&&text!==data?.text)conflict();
    if(!data)return before+(after.startsWith(nl)?after.slice(nl.length):after)
  }else{
    if(!data)return raw;
    // Migrate only the plugin's old filename heading and exact graph rows in
    // its generated folder. Keep all other headings, frontmatter and prose.
    const heading='# '+path.split('/').pop().slice(0,-3);
    if(/^Konzeptnotizen\/[^/]+\.md$/i.test(path)&&raw.split(nl,1)[0]===heading){
      const parts=raw.split(nl).slice(1);
      if(parts[0]==='')parts.shift();
      // A stale export can still point to a valid page. Keep those links in
      // their original page, clearly distinguished from live relationships.
      const legacyLine=/^- [^\[\]\r\n]+ (?:→|—) \[\[[^\[\]\r\n]+\]\]$/;
      const tail=[];
      while(parts.length&&(!parts.at(-1).trim()||legacyLine.test(parts.at(-1)))){
        const row=parts.pop();
        if(row.trim()&&!data.legacy.has(row))tail.unshift(row)
      }
      before=parts.join(nl);
      if(tail.length)before+=(before?nl+nl:'')+['> [!info]- Frühere Verknüpfungen',...tail.map(s=>'> '+s)].join(nl)
    }
    if(before&&!before.endsWith(nl+nl))before+=before.endsWith(nl)?nl:nl+nl;
    after=nl
  }
  const block=data.text+'\n> '+prefix+data.text.length+':'+await hash(data.text)+' %%';
  return before+block.replace(/\n/g,nl)+after
}
class PageMirror{
  constructor(p,api,warn){
    this.p=p;this.api=api;this.warn=warn;this.cache=new Map();this.work=Promise.resolve()
  }
  schedule(){
    clearTimeout(this.timer);
    this.timer=setTimeout(()=>this.flush(),240)
  }
  flush(force=false){
    clearTimeout(this.timer);
    this.work=this.work.then(()=>this.run(force)).catch(e=>{this.warn(e.message);return false});
    return this.work
  }
  async run(force){
    const {app,storage}=this.p,issues=[];
    for(const [key,entry] of storage.entries){
      if(storage.keys?.has(key))continue;
      const prev=this.cache.get(key);
      if(!force&&prev?.entry===entry)continue;
      const next=project(JSON.parse(entry.payload).map,app,this.api),old=prev?.pages||new Map();
      const saved=new Map(old);
      let failed=false;
      for(const path of new Set([...old.keys(),...next.keys()])){
        if(this.p.stopped||storage.entries.get(key)!==entry){failed=true;break}
        const data=next.get(path);
        if(!force&&data?.text===old.get(path)?.text)continue;
        try{
          const f=app.vault.getAbstractFileByPath(path);
          if(f?.extension==='md'){
            const raw=await app.vault.read(f),out=await updatePage(raw,path,key,data);
            if(raw!==out)await app.vault.process(f,current=>{
              if(this.p.stopped||f.path!==path||current!==raw||storage.entries.get(key)!==entry)
                throw Error('Inzwischen geändert');
              return out
            })
          }else if(data)throw Error('Seite fehlt');
          if(data)saved.set(path,{text:data.text});else saved.delete(path)
        }catch(e){failed=true;issues.push(path+' · '+e.message)}
      }
      this.cache.set(key,{entry:failed?null:entry,pages:saved})
    }
    const message=issues.slice(0,3).join('\n');
    if(message&&(force||message!==this.last))this.warn(message);
    this.last=message;return !issues.length
  }
}
module.exports={PageMirror,project,updatePage};
