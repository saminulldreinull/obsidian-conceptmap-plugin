'use strict';
const {uiText:t}=require('./locale');
let nextId=0;
// The committed value is always a node ID. Typing filters candidates without
// moving the map. Blur and Escape discard only the unconfirmed query.
function choice(parent,caption,entries,selected,change,{el,normQuery}){
 const wrap=el(parent,'div','conceptchoice'),label=el(wrap,'label',null,t(caption));
 const input=el(wrap,'input','labfield'),list=el(wrap,'div','choicelist');
 input.id='kk-choice-'+(++nextId);label.htmlFor=input.id;
 input.placeholder=t('Begriff suchen …');input.autocomplete='off';input.spellcheck=false;
 input.setAttribute('role','combobox');input.setAttribute('aria-autocomplete','list');
 list.id=input.id+'-list';list.setAttribute('role','listbox');list.setAttribute('aria-label',t(caption));
 input.setAttribute('aria-controls',list.id);
 let value=selected,index=0,rows=[];
 function close(){
  input.value=entries.find(x=>x.key===value)?.name||'';input.title=input.value;
  list.hidden=true;list.replaceChildren();rows=[];input.setAttribute('aria-expanded','false');
  input.removeAttribute('aria-activedescendant')
 }
 function commit(key){
  const was=value;value=key;close();input.select();
  if(was!==value)change(value)
 }
 function move(i){
  if(!rows.length)return;
  rows[index]?.node.setAttribute('aria-selected','false');
  index=Math.max(0,Math.min(rows.length-1,i));
  const row=rows[index].node;row.setAttribute('aria-selected','true');
  input.setAttribute('aria-activedescendant',row.id);row.scrollIntoView?.({block:'nearest'})
 }
 function open(query=''){
  list.hidden=false;list.replaceChildren();input.setAttribute('aria-expanded','true');
  input.removeAttribute('aria-activedescendant');
  const q=normQuery(query),matches=entries.filter(x=>x.text.includes(q));
  if(q)matches.sort((a,b)=>Number(!a.text.startsWith(q))-Number(!b.text.startsWith(q)));
  rows=matches.map((x,i)=>{
   const node=el(list,'div','choiceitem',x.name);
   if(x.detail)el(node,'small',null,x.detail);
   node.id=list.id+'-'+i;node.setAttribute('role','option');
   node.onpointerdown=e=>{if(e.pointerType==='mouse')e.preventDefault()};
   node.onmousedown=e=>e.preventDefault();
   node.onclick=()=>commit(x.key);
   return {node,key:x.key}
  });
  if(!rows.length)el(list,'p','labhelp',t('Keine Treffer'));
  move(q?0:rows.findIndex(x=>x.key===value))
 }
 input.onfocus=()=>{input.select();open()};
 input.onclick=()=>{if(list.hidden){input.select();open()}};
 input.oninput=()=>open(input.value);
 input.onblur=close;
 input.onkeydown=e=>{
  e.stopPropagation();if(e.isComposing)return;
  if(e.key==='Escape'){e.preventDefault();close();input.select()}
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){
   e.preventDefault();if(list.hidden)open();else move(index+(e.key==='ArrowDown'?1:-1))
  }
  if(e.key==='Enter'&&!list.hidden){
   e.preventDefault();if(rows[index])commit(rows[index].key)
  }
 };
 close();
 return key=>{value=key;close()}
}
module.exports={choice};
