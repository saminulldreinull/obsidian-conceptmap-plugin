'use strict';
const {uiText:t}=require('./locale');
module.exports=function objectMenu(v,event,obj,Menu){
  if(!Menu||!v.clipAllowed()||v.binding||v.connect||v.pickSource||v.placing)return;
  event.preventDefault();event.stopPropagation();
  v.closeMenu();v.hand=false;
  if(!v.batch?.has(obj.id))v.sel=obj.id;
  v.draw();v.focus();
  const map=v.m,keys=v.pickedKeys(),menu=new Menu();
  const add=(icon,label,action)=>menu.addItem(i=>i.setIcon(icon).setTitle(t(label)).onClick(()=>{
    const current=v.pickedKeys();
    if(map!==v.m||!v.clipAllowed()||keys.size!==current.size||[...keys].some(k=>!current.has(k)))return;
    action()
  }));
  const line=()=>menu.addSeparator?.();
  if(!v.batch){
    add('pencil','Text bearbeiten',()=>v.edit());
    if(obj.path)add('calendar-range','Zeit planen',()=>v.plan('Roadmap',obj.id));
    if(obj.path)add('file-text','Obsidian-Seite öffnen · O',()=>v.openNote(obj));
    add('sliders-horizontal','Stil · S',()=>{v.panel='object';v.draw();v.focus()});
    if(obj.path||obj.a)add('sticky-note','Haftnotiz anheften · N',()=>v.addPin(obj));
    add('message-circle','Kommentieren',()=>v.composeComment());
    if(obj.path){
      add('move-up-right','Verbindung hinzufügen · L',()=>v.link());
      add('plus','Kind hinzufügen',()=>v.create('child'))
    }
  }else{
    const group=v.frameOfSelection();
    if(keys.size===2&&map.nodes.filter(n=>keys.has(n.id)).length===2)
      add('route','Pfad-Explorer',()=>v.openLab('paths'));
    if(group)add('ungroup','Gruppe auflösen',()=>v.breakGroup(group));
    else if(v.frameMembers().length>=2)add('group','Gruppieren · ⌘ G',()=>v.makeGroup());
    add('scan','Auswahl einpassen',()=>v.fit(v.groupBox))
  }
  line();
  add('scissors','Ausschneiden · ⌘ X',()=>v.cutClip());
  add('copy','Kopieren · ⌘ C',()=>{if(!v.copyClip(null,true))v.copyClip()});
  add('copy-plus','Duplizieren · ⌘ D',()=>v.duplicateSelection());
  line();
  add('trash-2',v.batch?'Auswahl aus Karte entfernen':'Aus Karte entfernen',()=>v.batch?v.removeBatch():v.drop());
  menu.showAtPosition({x:event.clientX,y:event.clientY})
};
