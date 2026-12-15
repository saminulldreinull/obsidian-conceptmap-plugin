'use strict';
const {uiText}=require('./locale');
// A native menu follows Obsidian's theme, keyboard controls and viewport.
function gridMenu(v,event,{Menu,layout,items}){
  if(!Menu||event.target!==v.area||!v.clipAllowed())return;
  event.preventDefault();event.stopPropagation();v.closeMenu();v.focus();
  const here=v.worldPoint(event),m=v.m,menu=new Menu();
  const add=(icon,title,action,disabled=false,checked)=>{
    menu.addItem(entry=>{
      entry.setIcon(icon).setTitle(title).setDisabled(!!disabled);
      if(checked!==undefined)entry.setChecked(checked);
      entry.onClick(()=>{
        if(v.m!==m||!v.clipAllowed())return;
        v.hand=false;v.cancelMode();
        action()
      })
    })
  };
  const change=fn=>{v.remember();fn();v.save()};
  const group=()=>menu.addSeparator();
  add('clipboard-paste',uiText('Hier einfügen'),()=>v.pasteClip(v.p.clip,false,here),!v.p.clip);
  group();
  add('plus-circle',uiText('Hauptknoten hier erstellen'),()=>v.create('root',1,here));
  add('sticky-note',uiText('Haftnotiz hier erstellen'),()=>v.addPin(null,here));
  add('message-circle-plus',uiText('Hier kommentieren'),()=>v.commentAt(here));
  add('frame',uiText('Frame aufziehen'),()=>v.startAreaFrame());
  group();
  add('grid-3x3',uiText('Punktraster'),()=>change(()=>{m.theme.plain=!m.theme.plain}),false,!m.theme.plain);
  add('magnet',uiText('Hilfslinien'),()=>{v.p.data.guides=v.p.data.guides===false;v.save()},false,v.p.data.guides!==false);
  add('network',uiText('Neue Knoten automatisch anordnen'),()=>change(()=>{m.autoLayout=!m.autoLayout}),false,!!m.autoLayout);
  add('workflow',uiText('Jetzt anordnen'),()=>{change(()=>layout(m));v.fit()},!m.nodes.length);
  group();
  const parents=new Set(m.nodes.map(n=>n.parent).filter(Boolean));
  const fold=flag=>change(()=>{v.sel=null;v.spotlight=null;for(const n of m.nodes)if(parents.has(n.id))n.fold=flag});
  add('fold-vertical',uiText('Alle Äste einklappen'),()=>fold(true),!m.nodes.some(n=>parents.has(n.id)&&!n.fold));
  add('unfold-vertical',uiText('Alle Äste ausklappen'),()=>fold(false),!m.nodes.some(n=>n.fold));
  add('select-all',uiText('Alles Sichtbare auswählen'),()=>v.finishSelection(new Set(v.visibleBoxes().keys())),!items(m).length);
  add('scan',uiText('Alles einpassen'),()=>v.fit());
  group();
  add('palette',uiText('Kartendesign'),()=>v.togglePanel('theme'));
  add('eraser',uiText('Objektstile zurücksetzen …'),()=>{
    const ok=new Menu();
    ok.addItem(entry=>entry.setTitle(uiText('Alle individuellen Stile entfernen · ⌘ Z zum Widerrufen')).setIcon('eraser')
      .onClick(()=>{if(v.m===m&&v.clipAllowed())change(()=>{for(const t of items(m))delete t.style})}));
    ok.showAtPosition({x:event.clientX,y:event.clientY})
  },!items(m).some(t=>t.style));
  menu.showAtMouseEvent(event)
}
module.exports=gridMenu;
