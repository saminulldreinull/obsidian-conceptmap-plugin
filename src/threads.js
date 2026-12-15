'use strict';
const {uiText}=require('./locale');
// Replies belong to their root. No second anchor, no independent resolved state.
function validateThreads(comments=[]){
 const seen=new Set();
 const message=c=>{
  if(!c||typeof c.id!=='string'||!c.id||seen.has(c.id)||typeof c.text!=='string'||
     typeof c.author!=='string'||!Number.isFinite(c.at))throw Error('Ungültiger Kommentar.');
  seen.add(c.id)
 };
 for(const c of comments){
  message(c);
  if(c.point&&(!Number.isFinite(c.point.x)||!Number.isFinite(c.point.y)||c.anchor))throw Error('Ungültige Kommentarposition.');
  if(c.replies===undefined)continue;
  if(!Array.isArray(c.replies))throw Error('Ungültiger Verlauf.');
  for(const r of c.replies){
   message(r);
   if(r.replies||r.point||r.anchor)throw Error('Ungültige Antwort.')
  }
 }
}
function activity(c){return c.replies?.at(-1)?.at??c.at}
function count(c){
 const n=c.replies?.length||0;
 return n===1?uiText('1 Antwort'):n+uiText(' Antworten')
}
function renderThread(v,card,c,api,fmt,author){
 const {btn,el,id,iconButton}=api;
 const replies=c.replies||[],m=v.m,active=v.threadId===c.id;
 const icon=(p,i,n,f)=>iconButton(p,i,n,f,n,true);
 const drafts=v.commentDrafts,key=JSON.stringify([m.id,c.id,'reply']);
 const rerender=()=>{
  v.inspector();
  const next=v.side.querySelector('.kk-threadfocus');
  next?.scrollIntoView?.({block:'nearest'});
  return next
 };
 const fresh=()=>m===v.m&&card.isConnected&&m.comments.includes(c);
 const toggle=btn(card,(active?'▾ ':'▸ ')+count(c)+(drafts.has(key)?uiText(' · Entwurf'):''),()=>{
  v.threadId=active?null:c.id;rerender()
 });
 toggle.classList.add('kk-threadtoggle');toggle.setAttribute('aria-expanded',String(active));
 toggle.hidden=!replies.length&&!drafts.has(key);
 if(active){
  const list=el(card,'div','replies');
  for(const r of replies){
   const item=el(list,'div','reply');
   const head=el(item,'div','replyhead');
   el(head,'strong',null,r.author);el(head,'small',null,fmt(r.at));
   icon(head,'trash-2',uiText('Antwort löschen'),()=>{
    if(!fresh()||!c.replies.includes(r))return;
    v.remember();c.replies=c.replies.filter(x=>x!==r);v.save()
   });
   el(item,'div','commentbody',r.text)
  }
 }
 const actions=el(card,'div','labribbon');
 if(!c.done){
  const reply=btn(actions,uiText('Antworten'),()=>{
   v.threadId=c.id;
   const box=rerender()?.querySelector('textarea');
   if(box){const field=author.value.trim()?box:v.side.querySelector('.kk-composer input');field.focus();field.scrollIntoView?.({block:'nearest'})}
  });
  reply.classList.add('kk-answer');reply.hidden=active;
  if(active){
   const field=el(card,'textarea','commenttext');
   field.placeholder=uiText('Antwort schreiben …');field.maxLength=4000;
   field.setAttribute('aria-label',uiText('Antwort an ')+c.author);
   field.value=drafts.get(key)||'';
   const send=()=>{
    if(!fresh()||c.done)return;
    const name=author.value.trim(),text=field.value.trim();
    if(!name){author.focus();return}
    if(!text){field.focus();return}
    v.commentAuthor=name;
    try{v.app.saveLocalStorage('konzeptkarten:author',name)}catch{}
    v.remember();
    (c.replies??=[]).push({id:id(),at:Date.now(),author:name,text});
    drafts.delete(key);v.save();
    v.side.querySelector('.kk-threadfocus .kk-reply:last-child')?.scrollIntoView?.({block:'nearest'})
   };
   const submit=btn(card,uiText('Antwort senden'),send,uiText('Antwort senden · ⌘ / Strg + Enter'));
   submit.classList.add('mod-cta','kk-sendreply');
   field.oninput=()=>{
    if(field.value)drafts.set(key,field.value);else drafts.delete(key);
    submit.disabled=!field.value.trim()
   };
   field.oninput();
   field.onkeydown=e=>{
    if(e.isComposing)return;
    if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){
     e.preventDefault();e.stopPropagation();if(!e.repeat)send()
    }else if(e.key==='Escape'){
     e.preventDefault();e.stopPropagation();v.threadId=null;rerender();v.focus()
    }
   }
  }
 }
 return actions
}
module.exports={validateThreads,renderThread,activity,count};
