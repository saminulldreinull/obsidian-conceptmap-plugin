'use strict';
// A whole object is the smallest unit. Never mix two edits of one connector,
// silently resurrect a deleted object or assume that revision numbers prove ancestry.
const groups=['nodes','edges','pins','notes','shots','frames','comments','reminders'];
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function choose(base,left,right){
  if(equal(left,right)||equal(base,right))return left;
  if(equal(base,left))return right;
  throw Error('Dasselbe Objekt wurde auf beiden Geräten geändert.')
}
function mergeThread(base,left,right){
  if(!base||!left||!right||equal(left,right)||equal(base,left)||equal(base,right))return choose(base,left,right);
  const {replies:b,...old}=base,{replies:l,...local}=left,{replies:r,...remote}=right;
  const root=choose(old,local,remote);
  if(!b&&!l&&!r)return root;
  const replies=collection(b,l,r).sort((a,b)=>a.at-b.at||(a.id<b.id?-1:a.id>b.id?1:0));
  return {...root,replies}
}
function collection(base=[],left=[],right=[],resolve=choose){
  function index(list){
    const map=new Map();
    for(const o of list){
      if(!o.id||map.has(o.id))throw Error('Keine eindeutige Objekt-ID.');
      map.set(o.id,o)
    }
    return map
  }
  const b=index(base),l=index(left),r=index(right),result=new Map();
  for(const id of new Set([...b.keys(),...l.keys(),...r.keys()])){
    const o=resolve(b.get(id),l.get(id),r.get(id));
    if(o)result.set(id,o)
  }
  const common=m=>[...m.keys()].filter(k=>b.has(k)&&result.has(k));
  const order=choose(common(b),common(l),common(r));
  const source=equal(common(r),order)?r:l;
  return [...new Set([...source.keys(),...result.keys()])].filter(k=>result.has(k)).map(k=>result.get(k))
}
function merge(base,left,right){
  const b=base.map,l=left.map,r=right.map;
  if(!b.id||b.id!==l.id||l.id!==r.id)throw Error('Falsche Karte.');
  const m=Object.create(null);
  for(const k of new Set([...Object.keys(b),...Object.keys(l),...Object.keys(r)])){
    const next=groups.includes(k)?collection(b[k],l[k],r[k],k==='comments'?mergeThread:choose):choose(b[k],l[k],r[k]);
    if(next!==undefined)m[k]=next
  }
  const nodes=new Set(m.nodes.map(t=>t.id)),edges=new Set(m.edges.map(t=>t.id));
  const ids=new Set(groups.flatMap(k=>(m[k]||[]).map(t=>t.id)));
  const bad=m.nodes.some(t=>t.parent&&!nodes.has(t.parent))||
    m.edges.some(t=>!nodes.has(t.a)||!nodes.has(t.b)||t.tree&&m.nodes.find(n=>n.id===t.b)?.parent!==t.a)||
    (m.pins||[]).some(t=>t.anchor&&!nodes.has(t.anchor)&&!edges.has(t.anchor))||
    [...m.frames||[],...m.shots||[]].some(t=>t.keys.some(k=>!ids.has(k)))||
    [...m.notes||[],...m.comments||[],...m.reminders||[]].some(t=>t.anchor&&!ids.has(t.anchor));
  if(bad)throw Error('Eine Verknüpfung würde verloren gehen.');
  const versions=collection(base.versions,left.versions,right.versions).sort((a,b)=>b.time-a.time);
  let auto=0;
  return {map:m,versions:versions.filter(v=>!v.auto||++auto<=12)}
}
function hash(raw){return hashBytes(new TextEncoder().encode(raw))}
async function hashBytes(data){
  const bytes=await crypto.subtle.digest('SHA-256',data);
  return Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('')
}
async function ancestry(old){
  if(!old)return [];
  const prev=JSON.parse(old.raw).ancestors;
  return [await hash(old.raw),...Array.isArray(prev)?prev.slice(0,23):[]]
}
async function common(old,entry,local){
  if(!old||old.raw===entry.raw||entry.revision<old.revision)return;
  const remote=JSON.parse(entry.raw);
  if(!Array.isArray(remote.ancestors))return;
  if(entry.revision>old.revision&&remote.ancestors.includes(await hash(old.raw))){
    if(local!==old.payload)return old.payload;
    return
  }
  if(old.parent){
    const previous=JSON.parse(old.raw).ancestors;
    const digest=await hash(old.parent.raw);
    if(Array.isArray(previous)&&previous[0]===digest&&remote.ancestors.includes(digest))return old.parent.payload
  }
}
module.exports={merge,ancestry,common,hash,hashBytes};
