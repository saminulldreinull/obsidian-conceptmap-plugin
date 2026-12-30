'use strict';
// The same button owns the action, tooltip, disabled state and shortcut in
// both layouts. The native Obsidian menu only delegates to it.
const importance=new Map([
 ['book-open',89],['calendar-range',83],['mouse-pointer-2',100],['hand',95],['layout-grid',94],['search',90],
 ['focus',88],['move-up-right',86],['square-plus',84],['maximize',82],
 ['notebook-tabs',80],['notebook-pen',80],['paint-bucket',78],['pen-line',78],
 ['arrow-left-right',76],['undo-2',74],['redo-2',73],['group',72],['ungroup',72],
 ['sticky-note',70],['message-circle',68],['message-circle-plus',68],['presentation',66],
 ['sliders-horizontal',64],['arrow-left',62],['trash-2',60],['plus',58],['minus',56]
]);
function priority(b){
 if(b.classList.contains('kk-maps'))return 120;
 if(b.classList.contains('kk-current-options'))return 105;
 if(b.classList.contains('kk-zoom'))return 81;
 if(b.matches('.kk-on,.kk-active,[aria-expanded=true]')&&b.dataset.icon!=='ellipsis')return 110;
 return importance.get(b.dataset.icon)||30
}
function overflow(rows,width,more){
 let used=rows.reduce((sum,r)=>sum+r.width,0);
 const hidden=new Set();
 if(used<=width)return hidden;
 used+=more;
 for(const row of [...rows].sort((a,b)=>a.priority-b.priority||b.order-a.order)){
  if(used<=width)break;
  used-=row.width;hidden.add(row.element)
 }
 return hidden
}
function install(strip,label,iconButton,Menu){
 if(!Menu)return;
 const more=iconButton(strip,'ellipsis',label,()=>{
  const menu=new Menu();
  for(const b of strip.querySelectorAll(':scope > button.kk-away')){
   menu.addItem(i=>{
    i.setTitle(b.getAttribute('aria-label')||b.title||b.textContent);
    if(b.dataset.icon)i.setIcon(b.dataset.icon);
    i.setDisabled(b.disabled);
    if(b.matches('.kk-active,.kk-on,.kk-selected'))i.setChecked(true);
    i.onClick(()=>{if(b.isConnected&&!b.disabled&&!strip.inert)b.click()})
   })
  }
  const r=more.getBoundingClientRect();
  menu.showAtPosition({x:r.left,y:r.bottom+2})
 },label,true);
 more.classList.add('kk-more');more.setAttribute('aria-haspopup','menu');
 strip.moreButton=more;
}
function arrange(strip,width){
 const more=strip.moreButton;
 if(!more||!more.isConnected||strip.hidden||width<1)return;
 const win=strip.ownerDocument.defaultView;
 const children=[...strip.children],focused=strip.ownerDocument.activeElement;
 for(const c of children)c.classList.remove('kk-away');
 strip.classList.add('kk-measure');
 const css=win.getComputedStyle(strip),gap=parseFloat(css.columnGap)||0;
 const space=width-['paddingLeft','paddingRight','borderLeftWidth','borderRightWidth'].reduce((n,k)=>n+(parseFloat(css[k])||0),0);
 const rows=[];
 let fixed=0;
 for(const b of children){
  if(b===more||b.hidden||b.classList.contains('kk-spacer'))continue;
  const w=Math.ceil(b.getBoundingClientRect().width)||b.offsetWidth;
  if(!w)continue;
  const style=win.getComputedStyle(b);
  const size=w+gap+(parseFloat(style.marginLeft)||0)+(parseFloat(style.marginRight)||0);
  if(b.matches('button:not(.kk-storagewarning),.kk-divider,.kk-split,.kk-navsep,.kk-fastlines,.kk-batchcount')){
   rows.push({element:b,width:size,priority:b.tagName==='BUTTON'?priority(b):0,order:rows.length})
  }else fixed+=size
 }
 const hidden=overflow(rows,space-fixed-3,more.offsetWidth+gap);
 if(![...hidden].some(b=>b.tagName==='BUTTON'))hidden.add(more);
 strip.classList.remove('kk-measure');
 for(const b of hidden)b.classList.add('kk-away');
 if(hidden.has(focused)){
  const target=hidden.has(more)?strip.querySelector('button:not(.kk-away,:disabled,[hidden])'):more;
  target?.focus({preventScroll:true})
 }
}
function keyboard(e){
 if(!['Home','End','ArrowLeft','ArrowRight'].includes(e.key)||!e.target.matches('button')||e.metaKey||e.ctrlKey||e.altKey)return;
 const buttons=[...e.currentTarget.querySelectorAll('button:not(:disabled)')].filter(b=>b.getClientRects().length);
 const i=buttons.indexOf(e.target);if(i<0)return;
 e.preventDefault();e.stopPropagation();
 const j=e.key==='Home'?0:e.key==='End'?buttons.length-1:(i+(e.key==='ArrowRight'?1:-1)+buttons.length)%buttons.length;
 buttons[j].focus()
}
module.exports={install,arrange,overflow,keyboard};
