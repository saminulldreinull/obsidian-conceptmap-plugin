'use strict';
// Export a separate 0.10-compatible file. Never modify a source or replace a target.
const fs=require('node:fs'),path=require('node:path');
function exportLegacy(root,config='.obsidian'){
  const base=path.join(root,'Konzeptkarten');
  const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
  const {konzeptkartenStorage,...settings}=read(path.join(root,config,'plugins','konzeptkarten','data.json'));
  if(konzeptkartenStorage!==1||'maps' in settings||'versions' in settings)throw Error('Unerwartetes Datenformat.');
  const maps=[],versions=[],ids=new Set();
  for(const name of fs.readdirSync(base).filter(n=>n.endsWith('.kmap.json')).sort()){
    const doc=read(path.join(base,name)),m=doc.map;
    if(doc.format!==1||!m?.id||name!=='map-'+m.id+'.kmap.json'||ids.has(m.id)||
       !Array.isArray(m.nodes)||!Array.isArray(m.edges)||!Array.isArray(doc.versions)||
       doc.versions.some(v=>v.map!==m.id||v.state?.id!==m.id))throw Error('Datei prüfen. '+name);
    ids.add(m.id);maps.push(m);versions.push(...doc.versions)
  }
  if(!maps.length)throw Error('Keine Karten gefunden.');
  return {...settings,active:maps[0].id,maps,versions}
}
if(require.main===module){
  const [root,out,config]=process.argv.slice(2);
  if(!root||!out)throw Error('Aufruf mit Vault-Pfad und neuer Ausgabedatei.');
  const data=exportLegacy(root,config);
  fs.writeFileSync(out,JSON.stringify(data,null,2)+'\n',{flag:'wx',mode:0o600});
  console.log(data.maps.length+' Karten und '+data.versions.length+' Versionsstände exportiert.')
}
module.exports=exportLegacy;
