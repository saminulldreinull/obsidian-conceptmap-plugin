'use strict';
// Use stable IDs for Obsidian hotkeys and the ribbon. Resolve map IDs again
// after navigation: LiveSync may have replaced the object while a menu was open.
module.exports=function registerNavigation(plugin,{Menu,FuzzySuggestModal,Notice,mapPath}){
 const maps=()=>plugin.data.maps;
 const open=async action=>{
  const v=await plugin.show();
  if(!v||!action)return;
  if(!v.clipAllowed()||v.commandPicker){
   new Notice('Schließe zuerst die laufende Bearbeitung oder Präsentation ab.');return
  }
  return action(v)
 };
 const visit=(id,key)=>open(v=>{
  const map=maps().find(m=>m.id===id);
  if(!map||key&&!map.nodes.some(n=>n.id===key)){new Notice('Dieses Ziel ist nicht mehr verfügbar.');return}
  if(v.live)v.leaveModel(true,true);
  if(key)v.goToMap(map,key);
  else if(map!==v.m)v.switchTo(map);
  else v.focus()
 });
 function choose(){
  const picker=new class extends FuzzySuggestModal{
   getItems(){return maps()}
   getItemText(m){return m.name}
   onChooseItem(m){return visit(m.id)}
  }(plugin.app);
  picker.setPlaceholder('Konzeptkarte auswählen …');picker.open()
 }
 const actions=[
  ['open','Karte öffnen','workflow',()=>open()],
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
 for(const [id,name,,callback] of actions)plugin.addCommand({id,name,callback});
 const button=plugin.addRibbonIcon('workflow','Konzeptkarten öffnen',actions[0][3]);
 if(button&&Menu){
  button.addEventListener('contextmenu',event=>{
   event.preventDefault();event.stopPropagation();
   const menu=new Menu();
   const item=(icon,name,run)=>menu.addItem(i=>i.setIcon(icon).setTitle(name).onClick(run));
   for(const [id,name,icon,run] of actions.slice(1)){
    if(id==='search'||id==='transfer')menu.addSeparator();
    item(icon,name,run)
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
   menu.addItem(i=>i.setIcon('workflow').setTitle('In Konzeptkarten öffnen · '+m.name).onClick(()=>visit(m.id,node?.id)))
  }
 }))
};
