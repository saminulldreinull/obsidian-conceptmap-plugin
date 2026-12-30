'use strict';
// Preview one frame at a time. Never put intermediate values in the vault,
// history, clipboard or a second view of this map.
const drafts=new WeakMap();
function preview(v,host,m,target,category,key,value){
 cancel(v);
 const win=host.ownerDocument.defaultView;
 const draw=()=>{
  if(!host.isConnected||v.m!==m||v.editing||v.playback)return;
  drafts.set(m,{target,category,key,value});
  try{v.paint()}finally{drafts.delete(m)}
 };
 const state=v.propertyPreview={host,win};
 if(win.requestAnimationFrame)state.frame=win.requestAnimationFrame(draw);else draw()
}
function cancel(v,refresh=false){
 const state=v.propertyPreview;
 if(!state)return;
 v.propertyPreview=null;
 if(state.frame!=null)state.win.cancelAnimationFrame(state.frame);
 if(refresh&&state.host.isConnected)v.paint()
}
function hex(raw){
 const s=raw.trim().replace(/^#/,'').toLowerCase();
 if(/^[a-f0-9]{6}$/.test(s))return '#'+s;
 if(/^[a-f0-9]{3}$/.test(s))return '#'+[...s].map(x=>x+x).join('')
}
function number(raw,min,max,step){
 const text=raw.trim().replace(',','.');
 if(!/^\d+(?:\.\d+)?$/.test(text))return;
 const value=Number(text);
 if(value>=min&&value<=max&&Number.isInteger((value-min)/step))return value
}
function bind(v,kit,{row,label,key,initial,min,max,step,category,target,commit}){
 const {el,id}=kit,win=row.ownerDocument.defaultView,m=v.m;
 const color=min===undefined;
 const slider=el(row,'input',color?'color':'range');
 const field=el(row,'input',color?'hex':'num');
 field.type='text';field.spellcheck=false;field.autocomplete='off';
 if(color){slider.type='color';field.maxLength=7}
 else{
  Object.assign(slider,{type:'range',min,max,step});
  field.inputMode=step<1?'decimal':'numeric';
  field.setAttribute('role','spinbutton');field.setAttribute('aria-valuemin',min);field.setAttribute('aria-valuemax',max)
 }
 const message=el(row,'small','valuehint');message.hidden=true;message.id='value-'+id();message.setAttribute('role','status');
 field.setAttribute('aria-describedby',message.id);
 const suffix=color?' Hex':' · px';
 field.setAttribute('aria-label',label+suffix);slider.setAttribute('aria-label',label);slider.title=label;
 field.title=color?'#RGB / #RRGGBB':min+' – '+max+' px · ↑ ↓ · ⇧ × 10';
 let base=initial,dirty=false,reset;
 const parse=()=>color?hex(field.value):number(field.value,min,max,step);
 const sync=value=>{
  slider.value=value;
  if(!color){
   field.setAttribute('aria-valuenow',value);
   slider.style.setProperty('--progress',100*(value-min)/(max-min)+'%')
  }
 };
 const status=invalid=>{
  field.setAttribute('aria-invalid',String(invalid));
  message.hidden=!invalid;
  if(invalid)message.textContent=color?'#ABC / #AABBCC':min+' – '+max+' px'+(step===1?'':' · Δ '+String(step).replace('.',','))
 };
 const show=value=>{
  sync(value);field.value=value;dirty=false;status(false)
 };
 const discard=()=>{cancel(v,true);show(base)};
 const apply=value=>{
  if(!row.isConnected||v.m!==m)return;
  if(value===undefined){cancel(v,true);sync(base);status(true);return}
  cancel(v);
  const changed=base!==value;
  show(value);
  if(changed){
   base=value;commit(value);row.classList.add('kk-applied');
   win.clearTimeout(reset);reset=win.setTimeout(()=>row.classList.remove('kk-applied'),550)
  }else v.paint()
 };
 const update=value=>{
  dirty=true;status(false);
  if(value===undefined){cancel(v,true);sync(base);return}
  sync(value);preview(v,row,m,target,category,key,value)
 };
 field.oninput=()=>update(parse());
 field.onchange=()=>apply(parse());
 field.onblur=()=>{if(dirty)apply(parse())};
 field.onfocus=()=>field.select();
 field.onkeydown=e=>{
  if(e.isComposing)return;
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();discard();field.select()}
  else if(e.key==='Enter'){e.preventDefault();e.stopPropagation();apply(parse());field.select()}
  else if(!color&&['ArrowUp','ArrowDown'].includes(e.key)){
   e.preventDefault();e.stopPropagation();
   const delta=(e.key==='ArrowUp'?1:-1)*step*(e.shiftKey?10:1);
   const next=Math.min(max,Math.max(min,(parse()??base)+delta));
   field.value=next;update(next);field.select()
  }
 };
 slider.oninput=()=>{field.value=slider.value;update(parse())};
 slider.onchange=()=>apply(color?hex(slider.value):Number(slider.value));
 slider.onpointercancel=discard;
 slider.onkeydown=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();discard()}};
 show(initial);
 return apply
}
module.exports={bind,preview,cancel,drafts,number,hex};
