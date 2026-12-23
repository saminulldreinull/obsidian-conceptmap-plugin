'use strict';
const {uiText}=require('./locale');
const {hashBytes}=require('./merge');
function usage(v,mediaPath){
  const files=v.app.vault.getFiles().filter(f=>mediaPath(f.path));
  const index=new Map(files.map(f=>[f.path,{file:f,nodes:[],refs:0,history:false}]));
  for(const map of v.p.data.maps)for(const n of map.nodes)if(n.image)index.get(n.image)?.nodes.push({map,n});
  for(const {state} of v.p.data.versions||[])for(const n of state.nodes){
    if(index.has(n.image))index.get(n.image).history=true
  }
  for(const refs of Object.values(v.app.metadataCache?.resolvedLinks||{}))for(const path of Object.keys(refs)){
    const row=index.get(path);if(row)row.refs++
  }
  return [...index.values()].sort((a,b)=>b.file.stat.size-a.file.stat.size)
}
async function identical(rows,vault,active){
  const sizes=new Map(),groups=new Map();let skipped=0;
  for(const {file:f} of rows)sizes.set(f.stat.size,(sizes.get(f.stat.size)||0)+1);
  for(const row of rows){
    if(!active())return;
    const f=row.file;
    if(sizes.get(f.stat.size)<2)continue;
    if(f.stat.size>32000000){skipped++;continue}
    try{
      const digest=await hashBytes(await vault.readBinary(f));
      if(!groups.has(digest))groups.set(digest,[]);
      groups.get(digest).push(row)
    }catch{skipped++}
  }
  return {groups:[...groups.values()].filter(g=>g.length>1),skipped}
}
function show(v,{mediaPath,title,el,body,row,help,btn}){
  const rows=usage(v,mediaPath),bar=el(body,'div','labribbon'),list=el(body,'div');
  help(uiText('Grundlage sind Karten, Versionsstände und von Obsidian erkannte Links. Weitere Verweise können bestehen. Diese Übersicht löscht keine Dateien.'));
  let run=0;
  function draw(rows,info){
    list.replaceChildren();el(list,'p','labhelp',info);
    let offset=0;
    function page(){
      for(const {file,nodes,refs,history} of rows.slice(offset,offset+40)){
        const line=row('image',file.name,()=>v.app.workspace.getLeaf('tab').openFile(file),file.path+' · '+Math.ceil(file.stat.size/1024)+' KB · '+refs+uiText(' verlinkende Dateien')+(history?' · Version':''),list);
        const pic=el(line,'img','mediathumb');pic.loading='lazy';pic.alt='';pic.src=v.app.vault.getResourcePath(file);
        for(const {map,n} of nodes)row('locate',title(n),()=>v.goToMap(map,n.id),map.name,list)
      }
      offset+=40;
      if(rows.length>offset){const more=btn(list,uiText('Weitere Bilder'),()=>{more.remove();page()})}
    }
    page()
  }
  const all=()=>{run++;draw(rows,rows.length+' '+uiText('Bilder im Vault'))};
  btn(bar,uiText('Alle'),all);
  btn(bar,uiText('Ohne Verweis'),()=>{run++;draw(rows.filter(r=>!r.nodes.length&&!r.refs&&!r.history),uiText('Kein bekannter Verweis'))});
  btn(bar,uiText('Identische Bilder'),async()=>{
    const token=++run;list.textContent=uiText('Vergleiche Bilddateien lokal …');
    const result=await identical(rows,v.app.vault,()=>token===run&&list.isConnected);
    if(result&&token===run)draw(result.groups.flat(),result.groups.length+uiText(' Gruppen gleicher Dateien · ')+result.skipped+uiText(' übersprungen (über 32 MB oder nicht lesbar)'))
  });
  all()
}
module.exports={usage,identical,show};
