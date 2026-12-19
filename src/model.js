'use strict';
module.exports=({id,items,title,noteText,noteTitle,defaults,styleFor,mediaPath,TFile,originalBends,validateMap,DX,DY})=>{
// The text model is a projection of a snapshot. Existing IDs and non-text
// fields survive a round trip, even if the user reorders lines.
const modelKinds={nodes:'n',edges:'e',pins:'p',notes:'t',frames:'f',shots:'s'};
const modelText=s=>/^>|[\r\n|]|^"|^\s|\s$/.test(s)?JSON.stringify(s):s;
const modelArrows={end:'->',start:'<-',both:'<->',none:'--'};
function modelSource(m,prev,details){
  const names=new Map(),index=new Map(),lines=[];
  const reserved=new Set(Object.keys(modelKinds).flatMap(k=>(m[k]||[]).map(o=>o.modelKey)));
  if(prev)for(const name of prev.values())reserved.add(name);
  for(const [kind,prefix] of Object.entries(modelKinds)){
    let i=0;
    for(const obj of m[kind]||[]){
      let name=obj.modelKey||prev?.get(obj.id);
      if(!name||!/^[\p{L}_][\p{L}\d_-]*$/u.test(name)||index.has(name)){
        do{name=prefix+(++i)}while(index.has(name)||reserved.has(name))
      }
      names.set(obj.id,name);index.set(name,{kind,obj})
    }
  }
  const key=o=>names.get(o.id),ref=o=>names.has(o.anchor)?' @'+names.get(o.anchor):'';
  const props=o=>Object.keys(o).length?' | '+JSON.stringify(o):'';
  const detail=o=>{
    if(!details?.has(o.id))return '';
    const data={};
    for(const k of (o.a?['at','c1','c2','startPort','endPort','fixedBend']:['x','y','image','linkedMap','fold','side','hideCaption']))
      if(o[k]!=null)data[k]=o[k];
    for(const k of ['bg','fg','border','width','dash','route','size','align','radius','pad','span','bold','italic','shadow','list','underline','strike','family','ends'])
      if(o.style?.[k]!=null)data[k]=o.style[k];
    const suffix=props(data);
    return o.a&&!o.label&&suffix?' : ""'+suffix:suffix
  };
  const section=(items,render)=>{if(items?.length){lines.push('');for(const o of items)lines.push(render(o))}};
  lines.push('karte = '+modelText(m.name));
  section(m.nodes,n=>key(n)+' = '+modelText(title(n))+detail(n));
  section(m.edges,e=>key(e)+': '+names.get(e.a)+' '+(e.tree?'=>':modelArrows[styleFor(m,e).ends])+' '+names.get(e.b)+(e.label?' : '+modelText(e.label):'')+detail(e));
  section(m.pins,p=>'pin '+key(p)+ref(p)+' = '+modelText(p.text||'')+detail(p));
  section(m.notes,n=>'note '+key(n)+ref(n)+' = '+modelText(noteText(n.body))+props(!names.has(n.anchor)&&n.title?{title:n.title}:{}));
  section(m.frames,g=>(g.area?'frame ':'gruppe ')+key(g)+' = '+modelText(g.name)+props(g.area||{keys:g.keys.map(k=>names.get(k)).filter(Boolean)}));
  section(m.shots,g=>'sicht '+key(g)+' = '+modelText(g.name)+props(g.keys.length?{keys:g.keys.map(k=>names.get(k)).filter(Boolean)}:g.bounds||{}));
  return {text:lines.join('\n')+'\n',index,names,keys:new Map(),base:m}
}
function compileModel(session,source,vault){
  const {base,index,keys}=session;
  const m=structuredClone(base),rows=[],byName=new Map(),paths=new Set(),create=[],removed=[];
  const fail=(line,msg)=>{throw Error((line?'Zeile '+line+' · ':'')+msg)};
  let named=false;
  for(const [i,raw] of source.split(/\r?\n/).entries()){
    const line=i+1,str=raw.trim();
    if(!str||str.startsWith('#'))continue;
    const edge=str.match(/^(?:([\p{L}_][\p{L}\d_-]*)\s*:\s*)?([\p{L}_][\p{L}\d_-]*?)\s*(<->|=>|->|<-|--)\s*([\p{L}_][\p{L}\d_-]*)(?:\s*:\s*(.*))?$/u);
    const item=edge?null:str.match(/^(?:(frame|gruppe|pin|note|sicht)\s+)?([\p{L}_][\p{L}\d_-]*)(?:\s+@([\p{L}_][\p{L}\d_-]*))?\s*=\s*(.*)$/u);
    if(!edge&&(!item||item[4].startsWith('>')))fail(line,'Erwartet wird „a = Titel“ oder „a -> b : Beziehung“.');
    const type=edge?'edge':item[1]||'node';
    const kind=({node:'nodes',edge:'edges',frame:'frames',gruppe:'frames',note:'notes',pin:'pins',sicht:'shots'})[type];
    const name=edge?(edge[1]||'$'+line):item[2];
    let value=(edge?edge[5]||'':item[4]).trim(),options={};
    const parts=value.match(/^("(?:[^"\\]|\\.)*"|[^|]*?)\s*(?:\|\s*(.*))?$/);
    if(!parts)fail(line,'Anführungszeichen oder Optionen prüfen.');
    try{
      value=parts[1].startsWith('"')?JSON.parse(parts[1]):parts[1].trim();
      if(parts[2]!==undefined)options=JSON.parse(parts[2])
    }catch{fail(line,'Text oder JSON-Optionen sind noch unvollständig.')}
    if(!options||typeof options!=='object'||Array.isArray(options))fail(line,'Optionen als JSON-Objekt angeben.');
    if(type==='node'&&name==='karte'){
      if(!value||named||item[3]||Object.keys(options).length)fail(line,'Einen eindeutigen Kartentitel angeben.');
      named=true;m.name=value;continue
    }
    if(!edge&&type!=='note'&&!value&&!(type==='pin'&&index.get(name)?.kind==='pins'&&!index.get(name).obj.text))fail(line,'Ein Titel oder Text fehlt.');
    if(item?.[3]&&!['note','pin'].includes(type))fail(line,'Nur Notes und Zettel haben einen Anker.');
    if(byName.has(name))fail(line,'„'+name+'“ ist bereits vergeben.');
    const old=index.get(name);
    if(old&&(old.kind!==kind||(kind==='frames'&&!!old.obj.area!==(type==='frame'))))fail(line,'Andere Objektart für „'+name+'“. Bitte einen neuen Namen verwenden.');
    if(!keys.has(name))keys.set(name,id());
    const obj=old?structuredClone(old.obj):{id:keys.get(name),...(!name.startsWith('$')?{modelKey:name}:{})};
    const prefix=parts[2]===undefined?str:str.slice(0,str.lastIndexOf('|',str.length-parts[2].length-1)).trimEnd();
    const row={line,type,kind,name,value,options,obj,old:old?.obj,anchor:item?.[3],edge,prefix};
    byName.set(name,row);rows.push(row)
  }
  if(!rows.length&&items(base).length)fail(0,'Leeres Modell. Die Karte wurde nicht geleert.');
  for(const type of Object.keys(modelKinds)){
    const list=rows.filter(r=>r.kind===type).map(r=>r.obj);
    if(list.length||m[type])m[type]=list
  }
  for(const [name,{obj}] of index)if(!byName.has(name))removed.push(obj);
  const target=(row,key,kinds)=>{
    const found=byName.get(key);
    if(!found||!kinds.includes(found.kind))fail(row.line,'Unbekannter Bezug „'+key+'“.');
    return found.obj
  };
  const names=new Map(),parentLines=new Map(),assigned=new Set(),notes=new Set();
  const newNodes=[],placed=[];
  for(const r of rows){
    const {type,kind,old,options:o,value,line,obj:x}=r;
    const allowed=({node:'x y path image linkedMap fold side hideCaption',edge:'at c1 c2 startPort endPort fixedBend',pin:'x y',note:'title',frame:'x y w h',gruppe:'keys',sicht:'keys x y w h'})[type].split(' ');
    const styleFields=Object.keys(defaults[kind==='nodes'?'node':kind==='pins'?'pin':'edge']).concat(['italic','underline','strike','list','bold','family']);
    for(const [k,v] of Object.entries(o)){
      if(['node','pin','edge'].includes(type)&&styleFields.includes(k)){
        const valid=({align:['left','center','right'],dash:['solid','dash','dot'],ends:['start','end','both','none'],route:['curve','straight'],family:['inherit','system-ui','Georgia, serif','Trebuchet MS','ui-monospace, monospace']})[k];
        const range=({width:[0,10],radius:[0,55],pad:[0,36],size:[8,64],span:[40,1000],shadow:[0,2]})[k];
        if(v===null){if(x.style)delete x.style[k];continue}
        if(!(valid?valid.includes(v):range?Number.isFinite(v)&&v>=range[0]&&v<=range[1]:
          ['bg','fg','border'].includes(k)?typeof v==='string'&&/^#[a-f\d]{6}$/i.test(v):typeof v==='boolean'))
          fail(line,'Ungültiger Wert für „'+k+'“.');
        (x.style??={})[k]=v;continue
      }
      if(!allowed.includes(k))fail(line,'Unbekannte Option „'+k+'“.');
      if(['x','y','w','h'].includes(k)&&(!Number.isFinite(v)||Math.abs(v)>1e7||(['w','h'].includes(k)&&v<=0)))fail(line,'Ungültige Koordinate oder Größe.');
      if(['fold','hideCaption','fixedBend'].includes(k)&&typeof v!=='boolean')fail(line,'true oder false angeben.');
      if(['linkedMap','image','path','title'].includes(k)&&typeof v!=='string')fail(line,'Text für „'+k+'“ angeben.');
      if(k==='side'&&![1,-1].includes(v))fail(line,'Seite 1 oder -1 angeben.');
      if(k==='at'&&(!Number.isFinite(v)||v<0||v>1))fail(line,'Position zwischen 0 und 1 angeben.');
      if(['c1','c2'].includes(k)&&(!Number.isFinite(v?.x)||!Number.isFinite(v?.y)||Math.max(Math.abs(v.x),Math.abs(v.y))>1e6))fail(line,'Griff benötigt x und y.');
      if(['startPort','endPort'].includes(k)&&(!['top','bottom','left','right'].includes(v?.side)||(v.t!==undefined&&(!Number.isFinite(v.t)||v.t<0||v.t>1))))fail(line,'Anschluss prüfen.');
      if(!['frame','gruppe','sicht'].includes(type))x[k]=v
    }
    if(type==='node'){
      if(o.path!==undefined&&(!/\.md$/i.test(o.path)||o.path.split('/').some(z=>!z||z.startsWith('.'))||!(vault.getAbstractFileByPath(o.path) instanceof TFile)))fail(line,'Vorhandenen Markdown-Pfad im Vault angeben.');
      if(o.image!==undefined&&(!mediaPath(o.image)||!(vault.getAbstractFileByPath(o.image) instanceof TFile)))fail(line,'Bild im Vault fehlt.');
      if(!x.path){
        if(/[\\/:*?"<>|\[\]#^\x00-\x1f]/.test(value)||/^\s*\.|\.\s*$/.test(value)||new TextEncoder().encode(value+'.md').length>250)
          fail(line,'Titel eignet sich nicht als Dateiname. Gültigen Titel oder „path“ verwenden.');
        x.path='Konzeptnotizen/'+value+'.md';
        const file=vault.getAbstractFileByPath(x.path);
        if(!file)create.push(x);else if(!(file instanceof TFile))fail(line,'Dateiname belegt.')
      }
      const path=x.path.normalize('NFC').toLowerCase();
      if(paths.has(path)&&!old&&!o.path)fail(line,'Diese Markdown-Seite kommt bereits auf der Karte vor.');
      paths.add(path);if(x.parent)delete x.parent;
      if(value!==title(x))x.alias=value;
      if(!old)newNodes.push(r);else placed.push(x);
      names.set(x.id,value)
    }
  }
  for(const r of rows.filter(r=>r.edge)){
    const {edge:e,obj:x,line,old}=r,a=target(r,e[2],['nodes']),b=target(r,e[4],['nodes']);
    if(a===b)fail(line,'Eine Verbindung braucht zwei verschiedene Knoten.');
    if(old&&(old.a!==a.id||old.b!==b.id))for(const k of ['c1','c2','startPort','endPort','at','fixedBend','bendSpan'])if(!(k in r.options))delete x[k];
    if(['c1','c2'].some(k=>k in r.options&&JSON.stringify(x[k])!==JSON.stringify(old?.[k])))delete x.bendSpan;
    else if(old&&old.a===a.id&&old.b===b.id&&originalBends.has(old))originalBends.set(x,originalBends.get(old));
    x.a=a.id;x.b=b.id;if(r.value!==(x.label||''))x.label=r.value;
    const tree=e[3]==='=>';
    if(!!x.tree!==tree)x.tree=tree;
    if(tree){
      if(b.parent)fail(line,'Ein Kind kann nur einen Elternknoten haben.');
      b.parent=a.id;parentLines.set(b.id,line)
    }else{
      const ends=({'->':'end','<-':'start','<->':'both','--':'none'})[e[3]];
      if(styleFor(m,x).ends!==ends)(x.style??={}).ends=ends
    }
  }
  const nodeById=new Map(m.nodes.map(n=>[n.id,n])),done=new Set();
  for(const node of m.nodes){
    const chain=new Set();
    for(let n=node;n&&!done.has(n.id);n=nodeById.get(n.parent)){
      if(chain.has(n.id))fail(parentLines.get(n.id),'Kreis in der Eltern-Kind-Struktur.');
      chain.add(n.id)
    }
    for(const key of chain)done.add(key)
  }
  const pending=new Set(newNodes),neighbour=new Map();
  for(const e of m.edges)if(!e.tree&&!neighbour.has(e.b))neighbour.set(e.b,e.a);
  const widths=new Map(m.nodes.map(n=>[n.id,styleFor(m,n).span]));
  const lanes=new Map();
  const reserve=n=>{const key=Math.floor(n.x/300);if(!lanes.has(key))lanes.set(key,[]);lanes.get(key).push(n)};
  for(const n of placed)reserve(n);
  while(pending.size)for(const r of pending){
    const n=r.obj,parent=nodeById.get(n.parent),near=nodeById.get(neighbour.get(n.id));
    if(parent&&(!Number.isFinite(parent.x)||!Number.isFinite(parent.y)))continue;
    const p=parent||(near&&Number.isFinite(near.x)&&Number.isFinite(near.y)?near:null);
    n.side??=p?.side||1;
    n.x??=p?p.x+n.side*Math.max(DX,styleFor(m,p).span+170):0;
    if(n.y==null){
      n.y=p?.y||0;
      const lane=Math.floor(n.x/300),nearby=[];
      for(let j=lane-4;j<=lane+4;j++)for(const o of lanes.get(j)||[])
        if(Math.abs(o.x-n.x)<Math.max(widths.get(n.id),widths.get(o.id))+20)nearby.push(o);
      for(const other of nearby.sort((a,b)=>a.y-b.y))
        if(Math.abs(other.y-n.y)<DY)n.y=other.y+DY
    }
    reserve(n);pending.delete(r)
  }
  for(const r of rows){
    const {type,obj:x,line,options:o,old,value}=r;
    if(type==='pin'||type==='note'){
      const a=r.anchor?target(r,r.anchor,['nodes','edges']):null;
      if(a)x.anchor=a.id;else if(!old||session.names.has(old.anchor))delete x.anchor;
      if(type==='pin'){
        if(x.anchor!==old?.anchor)delete x.extraAnchors;
        x.text=value;x.x??=a?0:300;x.y??=a?46:50;
      }else{
        if(a&&notes.has(a.id))fail(line,'Pro Objekt ist eine Note möglich.');
        if(a)notes.add(a.id);
        if(!old||value!==noteText(old.body))x.body=value.split('\n').flatMap((t,i)=>i?[{tag:'br',kids:[]},t]:[t]);
        if(!old)x.title??=a?noteTitle(m,a,names):'Freie Note'
      }
    }
    if(type==='frame'||type==='sicht'||type==='gruppe'){
      x.name=value;
      if(o.keys!==undefined&&(!Array.isArray(o.keys)||o.keys.some(k=>typeof k!=='string')))fail(line,'„keys“ muss eine Liste von Kürzeln sein.');
      const refs=(o.keys||[]).map(k=>target(r,k,type==='gruppe'?['nodes','pins']:['nodes','edges','pins','frames']).id);
      if(type==='gruppe'){
        if(refs.length<2)fail(line,'Mindestens zwei Objekte auswählen.');
        for(const k of refs){if(assigned.has(k))fail(line,'Doppelte Gruppenzuordnung.');assigned.add(k)}
      }
      x.keys=refs;
      if(type==='frame'||type==='sicht'&&!refs.length){
        const field=type==='frame'?'area':'bounds',b=x[field]||{};
        x[field]={x:o.x??b.x??-40,y:o.y??b.y??-65,w:o.w??b.w??560,h:o.h??b.h??360}
      }
    }
  }
  validateMap(m);
  return {map:m,create,removed,rows}
}

return {modelSource,compileModel}
};
