'use strict';
const locker=require('./locker');
const reconciliation=require('./merge');
// A hidden document stays at the same path. This makes trash/restore and
// locking ordinary revisioned changes, including on offline peers.
module.exports=function lifecycle(p,{mapPath,encodeDocument,validateDocument,blank}){
 const s=p.storage,hidden=s.hidden,keys=s.keys;
 const find=id=>p.data.maps.find(m=>m.id===id);
 function detach(entry){
  const key=entry.hidden.id,d=p.data,active=d.active===key;
  if(p.clip?.source===key)p.clip=null;
  p.pages?.cache?.delete(key);
  hidden.set(key,entry);keys.delete(key);s.entries.delete(key);s.seeds.delete(key);
  d.maps=d.maps.filter(m=>m.id!==key);
  if(d.versions)d.versions=d.versions.filter(v=>v.map!==key);
  const empty=!d.maps.length;
  if(empty)d.maps.push(blank('Meine Karte'));
  if(active)d.active=d.maps[0].id;
  for(const v of p.views()){
   v.stacks?.delete(key);
   if(v.chat?.id===key){v.chat.abort?.abort();v.chat=null}
   const replace=v.mapId===key;
   if(replace){
    const alternate=d.maps.find(m=>!p.views().some(o=>o!==v&&o.mapId===m.id));
    v.mapId=alternate?.id||d.active;
    if(active)d.active=v.mapId;
    if(v.live)v.leaveModel(true,true);
    v.sel=v.panel=v.batch=v.spotlight=v.activeFrame=null;
    v.undo=[];v.redo=[];v.trail=[];v.commentDrafts?.clear();
   }
   if(replace&&p.views().some(o=>o!==v&&o.mapId===v.mapId)&&v.leaf?.detach){
    v.leaf.detach();continue
   }
   v.draw();if(replace)v.fit()
  }
  s.rememberDevice(d.active,d.maps.map(m=>m.id));
  if(empty)p.save();
  p.navigation?.refresh()
 }
 function attach(raw,doc,session){
  const key=doc.map.id;
  validateDocument(doc,mapPath(key));
  const entry={map:doc.map,versions:doc.versions,revision:doc.revision,raw,payload:JSON.stringify({map:doc.map,versions:doc.versions})};
  if(session)keys.set(key,session);
  try{p.acceptMap(entry,mapPath(key),true)}
  catch(e){keys.delete(key);throw e}
  hidden.delete(key);p.navigation?.refresh()
 }
 async function incoming(entry,key){
  const prior=hidden.get(key)||s.entries.get(key);
  if(!entry.hidden&&!hidden.has(key))return false;
  if(prior?.raw===entry.raw)return true;
  if(prior){
   const digest=await reconciliation.hash(prior.raw);
   if(entry.revision<=prior.revision||!JSON.parse(entry.raw).ancestors?.includes(digest)||
      prior!==(hidden.get(key)||s.entries.get(key))||p.writing||p.resolving||p.stopped||
      p.views().some(v=>v.deferRefresh()||v.live?.dirty)||
      find(key)&&JSON.stringify({map:find(key),versions:(p.data.versions||[]).filter(v=>v.map===key)})!==prior.payload)
    throw Error('Abweichender Stand. Gesperrte oder gelöschte Karte zuerst prüfen.')
  }
  if(entry.hidden)detach(entry);
  else{
   if(hidden.get(key)?.hidden.kind==='kk-lock-v1')throw Error('Unverschlüsselte Änderung an einer gesperrten Karte.');
   attach(entry.raw,entry)
  }
  return true
 }
 async function change(key,action,password){
  await p.pending;
  if(p.resolving||p.storageError||p.readWarnings.has(mapPath(key))||p.reading||p.stopped||p.writing||
    p.views().some(v=>!v.clipAllowed()||v.live||v.noteTimer||v.chat?.abort))throw Error('Bearbeitung abschließen und erneut versuchen.');
  const holder=hidden.get(key),old=holder||s.entries.get(key),path=mapPath(key);
  if(!old||s.recovered.has(key))throw Error('Kartenstand prüfen.');
  const check=()=>{
   if(p.stopped||p.writing||old!==(hidden.get(key)||s.entries.get(key))||(!holder&&p.localRecord(key)!==old.payload))throw Error('Karte wurde geändert.')
  };
  check();p.resolving=true;
  const roots=p.views().map(v=>[v.contentEl,v.contentEl.inert]);
  try{
   for(const [root] of roots)root.inert=true;
   if(await s.io.read(path)!==old.raw)throw Error('Karte wurde extern geändert.');
   if(action==='unlock'&&holder?.hidden.kind==='kk-lock-v1'){
    const session=await locker.derive(password,holder.hidden.salt);
    const raw=await locker.unlock(holder.hidden,session);
    if(await s.io.read(path)!==old.raw)throw Error('Karte wurde extern geändert.');
    check();attach(old.raw,JSON.parse(raw),session);return
   }
   const revision=old.revision+1,ancestors=await reconciliation.ancestry(old);
   if(action==='restore'&&holder?.hidden.kind==='kk-trash-v1'){
    const raw=encodeDocument(holder.hidden.data,revision,ancestors);
    check();await s.replace(path,old.raw,raw);attach(raw,JSON.parse(raw));return
   }
   if(holder||!['lock','trash'].includes(action))throw Error('Aktion nicht verfügbar.');
   const name=find(key).name;
   let next;
   if(action==='lock'){
    if(keys.has(key)){detach({hidden:JSON.parse(old.raw),raw:old.raw,revision:old.revision});return}
    const session=await locker.derive(password);
    const raw=encodeDocument(old.payload,revision,ancestors);
    next=await locker.seal(raw,session);
    if(await locker.unlock(JSON.parse(next),session)!==raw)throw Error('Verschlüsselung prüfen.')
   }else{
    if(keys.has(key))throw Error('Geschützte Karten bleiben verschlüsselt.');
    next=JSON.stringify({kind:'kk-trash-v1',id:key,name,revision,ancestors,data:old.payload})
   }
   check();await s.replace(path,old.raw,next);
   detach({hidden:JSON.parse(next),raw:next,revision})
  }finally{
   for(const [root,inert] of roots)root.inert=inert;
   p.resolving=false;p.scheduleRead()
  }
 }
 return {change,incoming}
};
