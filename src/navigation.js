'use strict';
const {uiText}=require('./locale');
const {registerSidebar}=require('./sidebar');
// Use stable IDs for Obsidian hotkeys and the ribbon. Resolve map IDs again
// after navigation: LiveSync may have replaced the object while a menu was open.
module.exports=function registerNavigation(plugin,api){
 const {Menu,FuzzySuggestModal,Notice,mapPath}=api;
 const {prefs}=plugin.preferences||{prefs:{sidebar:true,ribbon:true}};
 const maps=()=>plugin.data.maps;
 const open=async action=>{
  const v=await plugin.show();
  if(!v||!action)return v;
  if(!v.clipAllowed()||v.commandPicker){
   new Notice(uiText('Schließe zuerst die laufende Bearbeitung oder Präsentation ab.'));return
  }
  return action(v)
 };
 const visit=(id,key)=>open(async v=>{
  const map=maps().find(m=>m.id===id);
  if(!map||key&&!map.nodes.some(n=>n.id===key)){new Notice(uiText('Dieses Ziel ist nicht mehr verfügbar.'));return}
  const other=plugin.views?.().find(o=>o!==v&&o.mapId===id);
  if(other&&v.mapId!==id){
   if(!other.clipAllowed()||other.commandPicker){
    new Notice(uiText('Schließe zuerst die laufende Bearbeitung oder Präsentation ab.'));return
   }
   await plugin.app.workspace.revealLeaf(other.leaf);
   v=other;v.activateMap()
  }
  if(v.live)v.leaveModel(true,true);
  if(key)v.goToMap(map,key);
  else if(map!==v.m)v.switchTo(map);
  else v.focus();
  return v
 });
 function choose(){
  if(sidebar)return sidebar.choose();
  const picker=new class extends FuzzySuggestModal{
   getItems(){return maps()}
   getItemText(m){return m.name}
   onChooseItem(m){return visit(m.id)}
  }(plugin.app);
  picker.setPlaceholder(uiText('Konzeptkarte auswählen …'));picker.open()
 }
 const actions=[
  ['open','Karte öffnen','workflow',async()=>{
   const view=await open();
   if(prefs.sidebar)await sidebar?.show();
   if(view&&!api.Platform?.isMobile&&view.clipAllowed()&&!view.live&&
      !view.side?.contains(view.contentEl.ownerDocument.activeElement))view.focus()
  }],
  ['choose-map','Karte wechseln','list-filter',choose],
  ['new-map','Neue Konzeptkarte','plus',()=>open(v=>v.nameMap(true))],
  ['search','Karten durchsuchen','search',()=>open(v=>v.openLab('findAll'))],
  ['notes','Alle Notes der Karte','notebook-tabs',()=>open(v=>v.allMapNotes())],
  ['text-editor','Live-Texteditor','code-xml',()=>open(v=>v.live?v.live.input.focus():v.openModel(true))],
  ['chat','Kartenchat','sparkles',()=>open(v=>v.openLab('ai'))],
  ['transfer','Import und Export','arrow-right-left',()=>open(v=>v.openLab('transfer'))],
  ['presentation','Präsentation vorbereiten','presentation',()=>open(v=>v.openLab('tour'))],
  ['commands','Alle Kartenbefehle','command',()=>open(v=>v.palette())]
 ];
 const run=id=>actions.find(a=>a[0]===id)[3];
 const menu=require('./map-menu').menuFor(plugin,api,visit);
 plugin.registerObsidianProtocolHandler?.('konzeptkarten',args=>{
  if(!/^[a-zA-Z0-9_-]{1,128}$/.test(args.map||''))return;
  if(plugin.storage.hidden.has(args.map)){sidebar?.show();new Notice(uiText('Karte gesperrt oder im Papierkorb.'));return}
  visit(args.map)
 });
 const sidebar=registerSidebar(plugin,api,{menu,visit,create:run('new-map'),transfer:run('transfer'),search:run('search')});
 if(sidebar)actions.push(['browser','Kartenübersicht öffnen','panel-left',sidebar.show]);
 const commands=[];
 if(plugin.scanMaps)actions.push(['refresh-maps','Kartendateien erneut prüfen','refresh-cw',plugin.scanMaps]);
 if(plugin.storageInfo)actions.push(['storage','Speicherstatus prüfen','hard-drive',()=>plugin.storageInfo()]);
 for(const [id,name,,callback] of actions){
  const cmd=plugin.addCommand({id,name:uiText(name),callback});
  if(cmd)commands.push({cmd,name})
 }
 const button=plugin.addRibbonIcon('workflow','Konzeptkarten öffnen',actions[0][3]);
 function ribbon(){
  if(!button?.classList)return;
  button.classList.toggle('kk-ribbon-disabled',!prefs.ribbon);
  const title=uiText('Konzeptkarten öffnen');
  button.setAttribute('aria-label',title);
 }
 ribbon();
 if(button&&Menu){
  button.addEventListener('contextmenu',event=>{
   event.preventDefault();event.stopPropagation();
   const menu=new Menu();
   const item=(icon,name,run)=>menu.addItem(i=>i.setIcon(icon).setTitle(name).onClick(run));
   for(const [id,name,icon,run] of actions.slice(1)){
    if(id==='search'||id==='transfer')menu.addSeparator();
    item(icon,uiText(name),run)
   }
   if(maps().length<=6){
    menu.addSeparator();
    for(const m of maps())item('workflow',m.name,()=>visit(m.id))
   }
   menu.showAtMouseEvent(event)
  })
 }
 const workspace=plugin.app.workspace;
 if(workspace.on)plugin.registerEvent(workspace.on('file-menu',(menu,file)=>{
  if(!file?.path)return;
  for(const m of maps()){
   const node=file.extension==='md'&&m.nodes.find(n=>n.path===file.path);
   if(!node&&mapPath(m.id)!==file.path)continue;
   menu.addItem(i=>i.setIcon('workflow').setTitle(uiText('In Konzeptkarten öffnen')+' · '+m.name).onClick(()=>visit(m.id,node?.id)))
  }
 }));
 return {
  menu,choose:sidebar?.choose,
  refresh(){
   // A closed sidebar must never interrupt a write or an incoming revision.
   try{sidebar?.refresh()}catch(e){console.error('Konzeptkarten: sidebar refresh',e)}
  },
  update(key){
   if(key==='ribbon'||key==='language')ribbon();
   if(key==='sidebar'&&!prefs.sidebar)sidebar?.close();
   if(key==='language'){
    for(const {cmd,name} of commands)cmd.name=uiText(name);
    for(const v of plugin.views()){
     if(v.clipAllowed()&&!v.live&&!v.noteTimer&&!v.drawingFrame)v.draw()
    }
   }
   sidebar?.refresh(key==='language')
  }
 }
};
