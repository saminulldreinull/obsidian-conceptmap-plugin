'use strict';
const {uiText}=require('./locale');
const actions=require('./actions');
const discussion=(m,session)=>(m.comments||[]).map(c=>({
  anchor:session.names.get(c.anchor),text:c.text,at:c.at,done:!!c.done,replies:c.replies?.map(r=>({text:r.text,at:r.at}))
}));
const caption=file=>file.split('/').pop().replace(/\.md$/i,'');
function scope(v,s){
  return JSON.stringify([s.service,s.include,!!s.comments,s.only?[...v.pickedKeys()].sort():null,s.extra||[],s.attachments?.map(a=>a.token)||[]])
}
function current(v,s,session){
  const selected=v.pickedKeys();
  const map=actions.context(session.base,session,selected,s.include);
  if(s.comments)map.comments=discussion(session.base,session);
  if(!s.only)return map;
  const ids=new Set(map.selected);
  map.nodes=map.nodes.filter(n=>ids.has(n.id));
  map.frames=map.frames.filter(n=>ids.has(n.id));
  map.edges=map.edges.filter(e=>ids.has(e.id)||ids.has(e.from)&&ids.has(e.to));
  for(const e of map.edges){
    ids.add(e.id);
    for(const k of ['from','to'])if(!ids.has(e[k]))delete e[k]
  }
  if(s.include){
    map.pins=map.pins.filter(n=>ids.has(n.id));
    for(const p of map.pins)if(!ids.has(p.anchor))delete p.anchor;
    map.notes=map.notes.filter(n=>ids.has(n.anchor))
  }
  if(s.comments)map.comments=map.comments.filter(c=>c.anchor&&ids.has(c.anchor));
  map.name='Auswahl';
  map.selected=map.selected.filter(k=>[...map.nodes,...map.frames,...map.edges,...map.pins||[]].some(n=>n.id===k));
  if(!map.selected.length)throw Error('Bitte Elemente auswählen. Für Haftnotizen zusätzlich Notes freigeben.');
  return map
}
function validateTargets(map,changes){
  const allowed=new Set([...map.nodes,...map.edges,...map.pins||[]].map(n=>n.id));
  for(const a of changes){
    if(!a)throw Error('Leere Aktion.');
    const add=['node','edge','pin','note'].includes(a.op);
    const refs=a.op==='edge'?[a.from,a.to]:['pin','note'].includes(a.op)?[a.anchor]:add?[]:[a.id];
    if(refs.some(key=>!allowed.has(key)))throw Error('Ziel außerhalb des freigegebenen Kontexts.');
    if(add)allowed.add(a.id)
  }
}
function canvas(data,name){
  if(!Array.isArray(data.nodes)||!Array.isArray(data.edges))throw Error('Ungültige Canvas.');
  const ids=new Map(data.nodes.map((n,i)=>[n.id,'c'+(i+1)]));
  return {name,nodes:data.nodes.map(n=>({id:ids.get(n.id),title:n.type==='file'?caption(n.file):n.type==='text'?n.text:n.label||n.type})),
    edges:data.edges.map(e=>({from:ids.get(e.fromNode),to:ids.get(e.toNode),label:e.label||''}))}
}
async function extras(v,s,modelSource){
  const result=[],vault=v.app.vault;
  for(const k of s.extra||[]){
    if(k.startsWith('map:')){
      const m=v.p.data.maps.find(m=>m.id===k.slice(4)&&m.id!==s.id);
      if(!m)throw Error('Zusatzkarte nicht mehr verfügbar.');
      const session=modelSource(m),extra=actions.context(m,session,new Set(),s.include);
      if(s.comments)extra.comments=discussion(m,session);
      result.push(extra)
    }else{
      const f=vault.getFiles().find(f=>f.extension==='canvas'&&'canvas:'+f.path===k);
      if(!f||f.stat.size>2000000)throw Error('Canvas fehlt oder ist größer als 2 MB.');
      result.push(canvas(JSON.parse(await vault.read(f)),f.basename))
    }
  }
  return result
}
function options(v,s,box,{el,btn},reset){
  const select=el(box,'select','choice');select.setAttribute('aria-label',uiText('Umfang der aktiven Karte'));
  for(const [key,name] of [['all',uiText('Ganze Karte')],['selection',uiText('Nur Auswahl · ')+v.pickedKeys().size]])el(select,'option',null,name).value=key;
  select.dataset.kkField='scope';select.value=s.only?'selection':'all';select.disabled=!!s.abort;
  select.onchange=()=>{s.only=select.value==='selection';reset()};
  const comments=el(box,'label','chatcheck'),include=el(comments,'input');
  include.dataset.kkField='comments';include.type='checkbox';include.checked=!!s.comments;include.disabled=!!s.abort;
  el(comments,'span',null,uiText('Kommentare ohne Autorennamen mitsenden'));
  include.onchange=()=>{s.comments=include.checked;reset()};
  const sources=[
    ...v.p.data.maps.filter(m=>m.id!==s.id).map(m=>['map:'+m.id,m.name]),
    ...(v.app.vault.getFiles?.()||[]).filter(f=>f.extension==='canvas').map(f=>['canvas:'+f.path,f.path])
  ];
  if(!sources.length&&!s.extra?.length)return;
  const details=el(box,'details','extras');details.open=!!s.more;
  el(details,'summary',null,uiText('Weitere Karten und Canvas · ')+(s.extra?.length||0));
  for(const [key,label] of sources){
    const row=el(details,'label','chatcheck'),check=el(row,'input');
    check.dataset.kkField='extra:'+key;check.type='checkbox';check.checked=s.extra?.includes(key)||false;check.disabled=!!s.abort;
    el(row,'span',null,label);
    check.onchange=()=>{s.more=true;s.extra=check.checked?[...s.extra||[],key]:s.extra.filter(x=>x!==key);reset()}
  }
  if(s.extra?.length)btn(details,uiText('Zusatzkontext entfernen'),()=>{s.extra=[];reset()}).disabled=!!s.abort
}
module.exports={current,validateTargets,extras,scope,options,canvas};
