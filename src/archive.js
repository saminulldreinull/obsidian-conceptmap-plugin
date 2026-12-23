'use strict';
const {uiText:t,dateLocale}=require('./locale');
// Local opt-in. Write immutable content first, then publish the verified
// manifest. Never overwrite an existing page, image or map during recovery.
const documents=require('./documents');
const {hashBytes}=require('./merge');
const key='konzeptkarten:archive';
const dir=p=>p.storage.base+'/archiv';
const allowed=path=>typeof path==='string'&&!/[\\:\x00-\x1f]/.test(path)&&path.split('/').every(k=>k&&!k.startsWith('.')&&k.trim()===k);
async function capture(p,map,api){
  if(p.storage.keys?.has(map.id))throw Error('Kein Klartextarchiv für geschützte Karten.');
  const vault=p.app.vault,io=p.storage.io,folder=dir(p);
  const copy=structuredClone(map),files=[],seen=new Set();
  api.validateMap(copy);
  await p.storage.ensure(folder);
  for(const n of copy.nodes)for(const path of [n.path,n.image,n.document]){
    if(!path||seen.has(path))continue;
    if(!allowed(path)||!(path===n.path?/\.md$/i.test(path):path===n.document?documents.validPath(path):api.mediaPath(path)))throw Error('Ungültiger Dateiverweis.');
    const file=vault.getAbstractFileByPath(path);
    if(!file)throw Error('Fehlende Datei. Letzte vollständige Sicherung bleibt erhalten.');
    if(file.stat.size>40000000)throw Error('Einzeldatei über 40 MB.');
    const bytes=await vault.readBinary(file),digest=await hashBytes(bytes),target=folder+'/'+digest+'.bin';
    if(!await io.exists(target))await io.writeBinary(target,bytes);
    if(await hashBytes(await io.readBinary(target))!==digest)throw Error('Prüfung der Dateikopie fehlgeschlagen.');
    files.push({path,digest});seen.add(path)
  }
  const text=JSON.stringify({format:1,map:copy,files});
  const file=folder+'/'+copy.id+'.json';
  if(await io.exists(file))await io.process(file,()=>text);
  else await io.write(file,text);
  if(await io.read(file)!==text)throw Error('Prüfung der Kartensicherung fehlgeschlagen.');
  return files.length
}
async function recover(p,name,api){
  const io=p.storage.io,vault=p.app.vault,folder=dir(p);
  if(!/^[\w-]{1,128}\.json$/.test(name))throw Error('Unbekannte Sicherung.');
  const {format,map,files}=JSON.parse(await io.read(folder+'/'+name));
  api.validateMap(map);
  if(format!==1||map.id+'.json'!==name||!Array.isArray(files))throw Error('Ungültige Sicherung.');
  const targets=new Set(map.nodes.flatMap(n=>[n.path,n.image,n.document].filter(Boolean)));
  const missing=[];
  async function read({digest}){
    const data=await io.readBinary(folder+'/'+digest+'.bin');
    if(await hashBytes(data)!==digest)throw Error('Beschädigte Datei im Archiv.');
    return data
  }
  for(const f of files){
    if(!targets.delete(f.path)||!allowed(f.path)||!(/\.md$/i.test(f.path)||api.mediaPath(f.path)||documents.validPath(f.path))||!/^[a-f0-9]{64}$/.test(f.digest))throw Error('Fehlerhafter Dateiverweis.');
    if(await io.exists(f.path))continue;
    const data=await read(f);
    if(api.mediaPath(f.path))api.rasterType(data);
    missing.push(f)
  }
  if(targets.size)throw Error('Unvollständige Sicherung.');
  for(const f of missing){
    const parts=f.path.split('/');parts.pop();
    let at='';
    for(const k of parts){
      at=at?at+'/'+k:k;
      if(!await io.exists(at))await vault.createFolder(at)
    }
    await vault.createBinary(f.path,await read(f))
  }
  map.id=api.id();map.name+=' · Wiederhergestellt';
  p.data.maps.push(map);await p.save();
  if(p.storageError)throw Error(p.storageError);
  return map
}
function queue(p,api,Notice){
  if(!p.app.loadLocalStorage?.(key)||p.stopped)return;
  clearTimeout(p.archiveTimer);
  p.archiveTimer=setTimeout(async()=>{
    if(p.stopped||!p.app.loadLocalStorage(key))return;
    if(p.archiving){queue(p,api,Notice);return}
    p.archiving=true;
    const failures=[];
    try{
      for(const m of p.data.maps){
        if(p.storage.keys?.has(m.id))continue;
        if(p.stopped||!p.app.loadLocalStorage(key))break;
        const fingerprint=JSON.stringify([m,m.nodes.flatMap(n=>[n.path,n.image,n.document].filter(Boolean).map(path=>p.app.vault.getAbstractFileByPath(path)?.stat?.mtime))]);
        const done=p.archived??=new Map();
        if(done.get(m.id)===fingerprint)continue;
        try{await capture(p,m,api);done.set(m.id,fingerprint)}
        catch(e){failures.push(e.message)}
      }
    }finally{p.archiving=false}
    if(failures.length)new Notice(failures.length+' Karten nicht archiviert. '+failures[0],10000)
  },3500)
}
function show(v,api){
  const {Modal,el,btn,Notice}=api,p=v.p,d=new Modal(v.app),root=d.contentEl;
  d.setTitle(t('Lokales Kartenarchiv'));
  el(root,'p',null,t('Bei Aktivierung wird nach Änderungen pro Karte die letzte vollständige Fassung mit Markdown-Seiten und Knotenbildern im Plugin-Ordner gespeichert. Diese zusätzlichen Kopien sind unverschlüsselt und bleiben nach dem Ausschalten erhalten.'));
  const toggle=btn(root,'',()=>{
    const enabled=!p.app.loadLocalStorage(key);
    p.app.saveLocalStorage(key,enabled);update();
    if(enabled)queue(p,api,Notice)
  });
  function update(){toggle.textContent=p.app.loadLocalStorage(key)?t('Automatik ausschalten'):t('Auf diesem Gerät aktivieren')}
  update();
  el(root,'p',null,t('Wiederherstellung erstellt eine Kartenkopie und ergänzt fehlende Dateien an ihren ursprünglichen Orten. Vorhandene Seiten und Bilder bleiben unverändert.'));
  const status=el(root,'p');status.setAttribute('role','status');
  const list=el(root,'div');
  async function render(){
    list.replaceChildren();
    const folder=dir(p),io=p.storage.io;
    if(!await io.exists(folder)){el(list,'p',null,t('Noch keine lokalen Sicherungen.'));return}
    for(const path of (await io.list(folder)).files){
      const name=path.slice(folder.length+1);
      if(!/^[\w-]{1,128}\.json$/.test(name))continue;
      try{
        const {map}=JSON.parse(await io.read(path)),stat=await io.stat(path);
        const b=btn(list,map.name+' · '+new Date(stat.mtime).toLocaleString(dateLocale()),async()=>{
          if(p.archiving){status.textContent=t('Sicherung läuft …');return}
          if(b.dataset.confirm!=='true'){b.dataset.confirm='true';b.textContent=map.name+' · '+t('Als Kopie wiederherstellen und fehlende Dateien ergänzen');return}
          b.disabled=true;
          try{const copy=await recover(p,name,api);d.close();v.goToMap(copy)}
          catch(e){status.textContent=e.message;b.disabled=false}
        });
        const nameLabel=b.textContent;
        const reset=()=>{delete b.dataset.confirm;b.textContent=nameLabel};
        b.onblur=reset;
        b.onkeydown=e=>{if(e.key==='Escape'&&b.dataset.confirm){e.preventDefault();e.stopPropagation();reset()}};
        b.classList.add('kk-archiveitem')
      }catch{el(list,'p',null,t('Sicherung nicht lesbar.'))}
    }
    if(!list.childElementCount)el(list,'p',null,t('Noch keine lokalen Sicherungen.'))
  }
  const save=btn(root,t('Aktuelle Karte jetzt sichern'),async()=>{
    if(p.archiving){status.textContent=t('Sicherung läuft …');return}
    status.textContent=t('Sicherung läuft …');
    save.disabled=p.archiving=true;
    try{const count=await capture(p,v.m,api);status.textContent=count+t(' Dateien geprüft.');await render()}
    catch(e){status.textContent=t(e.message)}
    finally{save.disabled=p.archiving=false}
  });
  if(p.storage.keys?.has(v.m.id)){save.disabled=true;status.textContent=t('Kein Klartextarchiv für geschützte Karten.')}
  d.open();render().catch(e=>{status.textContent=e.message})
}
module.exports={show,capture,recover,queue};
