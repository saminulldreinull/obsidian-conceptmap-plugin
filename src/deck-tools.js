'use strict';
const {uiText:t}=require('./locale');
const discussion=require('./discussion');

// Keep slide numbers absolute, even in the chapter index and search results.
function outline(view,show,root,{el,btn,normQuery}){
 const {slides,index}=show;
 const search=el(root,'input','outlineinput');
 search.type='search';search.placeholder=t('Thema oder Nummer …');search.setAttribute('aria-label',t('Thema suchen'));
 const chapter=s=>s.idx===-1||s.chapterStart;
 const hasChapters=slides.some(chapter)&&slides.some(s=>!chapter(s));
 const tabs=el(root,'div','outlinebar');
 const list=el(root,'nav','outlinelist');list.setAttribute('aria-label',t('Gliederung'));
 const buttons=[];
 const open=i=>{
  if(view.playback!==show)return;
  view.deckDrawer(null,i)
 };
 function filter(){
  const q=normQuery(search.value);
  const number=/^\d+$/.test(q)?Number(q):0;
  const exact=number>0&&number<=slides.length;
  list.replaceChildren();
  const chaptersOnly=!q&&show.chaptersOnly&&hasChapters;
  buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(!!chaptersOnly===!!i)));
  let current;
  const fragment=root.ownerDocument.createDocumentFragment();
  for(const [i,s] of slides.entries()){
   if(chaptersOnly&&!chapter(s))continue;
   // Do not leak solutions into the recall outline, even via search.
   const label=show.mode==='recall'||show.opts.relations===false?'':s.topic?.label?.trim()||'';
   if(exact?i+1!==number:q&&!normQuery(s.name+' '+label).includes(q))continue;
   const b=btn(fragment,'',()=>open(i),s.name);
   b.classList.toggle('kk-chapterrow',chapter(s));
   b.style.setProperty('--depth',chaptersOnly?0:Math.min(3,s.depth||0));
   b.style.setProperty('--item',show.opts.color&&s.color?s.color:'var(--branch)');
   el(b,'span','stepnumber',i+1);
   const name=el(b,'span','stepname');
   if(label&&s.idx>=0)el(name,'small',null,label);
   el(name,'span',null,s.name);
   if(!s.kind&&chapter(s)&&i>0&&slides[i-1].key===s.key)el(name,'small','overviewtag',t('Überblick'));
   if(i===index){b.setAttribute('aria-current','step');current=b}
   else if(chaptersOnly&&i<index)current=b
  }
  list.append(fragment);
  if(!list.children.length)el(list,'p','deckhelp',t('Keine Treffer'));
  list.scrollTop=0;
  if(current&&!q){
   if(chaptersOnly)current.setAttribute('aria-current','location');
   current.scrollIntoView?.({block:'center'})
  }
 }
 if(hasChapters)for(const [i,label] of [t('Alle Schritte'),t('Kapitel')].entries()){
  const b=btn(tabs,label,()=>{search.value='';show.chaptersOnly=!!i;filter()});
  buttons.push(b)
 }
 el(tabs,'span','outlinecount',(index+1)+' / '+slides.length);
 search.oninput=filter;
 root.addEventListener('keydown',e=>{
  if(e.isComposing)return;
  const row=e.target.closest('.kk-outlinelist button');
  if(!row&&e.target!==search)return;
  if(e.key==='Enter'&&!row){e.preventDefault();e.stopPropagation();list.querySelector('button')?.click();return}
  if(!['ArrowUp','ArrowDown'].includes(e.key))return;
  e.preventDefault();e.stopPropagation();
  if(e.key==='ArrowDown')(row?row.nextElementSibling:list.querySelector('button'))?.focus();
  else (row?.previousElementSibling||search).focus()
 });
 filter();search.focus({preventScroll:true})
}

function context(view,show,shot,{el,btn}){
 const {bottom,slides,index,mode}=show;
 const allowed=mode==='cinema'||mode==='chapters'||mode==='story';
 function nearby(direction){
  let i=index+direction;
  while(mode!=='story'&&slides[i]&&shot.key&&slides[i].key===shot.key)i+=direction;
  return i
 }
 function preview(direction,i){
  const other=slides[i];
  const b=btn(bottom,'',()=>view.playShot(i),other.name);
  b.classList.add(direction<0?'kk-previous':'kk-coming');
  el(b,'small',null,direction<0?t('Davor'):t('Als Nächstes'));el(b,'span',null,other.name)
 }
 const prev=allowed?nearby(-1):-1,next=allowed?nearby(1):-1;
 if(slides[prev])preview(-1,prev);else el(bottom,'span',null,view.m.name);
 if(slides[next])preview(1,next);else el(bottom,'span',null,shot.name)
}

// Targets are actual map objects, not a second store of slide annotations.
function targets(view,show,{title,noteTitle}){
 const m=view.m,s=show.slides[show.index],edge=show.activeEdge;
 const all=new Map([...m.nodes,...m.edges,...m.pins,...m.frames||[]].map(o=>[o.id,o]));
 const ids=new Set();
 if(show.mode==='recall'&&s.question)ids.add(s.source.key);
 else{
  if(show.interlude?.kind==='definition')ids.add(show.interlude.key);
  if(show.interlude?.kind==='build')ids.add(edge?.id||s.topic?.edge);
  if(show.detail)ids.add(edge?.id);
  ids.add(s.key);ids.add(s.edge);
  for(const k of s.keys)ids.add(k);
  if(s.idx>=0){ids.add(s.section.key);ids.add(s.topic.edge)}
  if(edge){ids.add(edge.id);ids.add(edge.a);ids.add(edge.b)}
  if(s.idx===-1)for(const child of show.slides.filter(x=>x.idx>=0&&x.section?.key===s.key).slice(0,6))ids.add(child.key)
 }
 return [...ids].filter(k=>all.has(k)).map(k=>{
  const o=all.get(k);
  const label=o.path?title(o):o.a?noteTitle(m,o):o.name||o.text||t('Haftnotiz');
  return {key:k,label:label.replace(/\s+/g,' ')}
 })
}

function composer(view,show,root,ui){
 const {el,btn,id}=ui,m=view.m;
 const choices=targets(view,show,ui);
 const drafts=show[ui.private?'regieDrafts':'drafts']??=new Map();
 const targetsBySlide=show[ui.private?'regieTargets':'commentTargets']??=new Map();
 const scope=JSON.stringify([show.mode,show.index,show.activeEdge?.id,!!show.detail,show.interlude?.kind,show.interlude?.key]);
 const warning=ui.private?t('Eingabe nur in der Regie sichtbar.'):t('Beim Teilen ist deine Eingabe sichtbar.');
 const select=el(root,'select','decktarget');
 select.setAttribute('aria-label',t('Kommentar zu'));
 for(const item of choices)el(select,'option',null,item.label).value=item.key;
 if(!choices.length)el(select,'option',null,m.name).value='';
 const previous=targetsBySlide.get(scope);
 if(choices.some(item=>item.key===previous))select.value=previous;
 const author=el(root,'input','deckauthor');
 author.placeholder=t('Dein Anzeigename');author.maxLength=80;
 author.setAttribute('aria-label',author.placeholder);
 author.value=show.author??view.commentAuthor??view.app.loadLocalStorage?.('konzeptkarten:author')??'';
 author.oninput=()=>show.author=author.value;
 const text=el(root,'textarea','commenttext');text.maxLength=4000;
 text.placeholder=t('Kommentar schreiben …');text.setAttribute('aria-label',t('Kommentar schreiben'));
 const status=el(root,'div','deckhelp',warning);
 status.setAttribute('role','status');
 const submit=btn(root,t('Kommentieren'),async()=>{
  if(view.playback!==show||view.m!==m||!root.isConnected||view.model||view.preview||submit.disabled)return;
  if(!author.value.trim()){status.textContent=t('Bitte einen Anzeigenamen eingeben.');author.focus();return}
  if(!text.value.trim()){status.textContent=t('Bitte einen Kommentar eingeben.');text.focus();return}
  const key=select.value;
  if(key&&!targets(view,show,ui).some(item=>item.key===key)){status.textContent=t('Bitte das Ziel neu wählen.');select.focus();return}
  const c=discussion.add(view,id,author.value,text.value,key);
  drafts.delete(key);text.value='';
  if(ui.private)show.speaker?.update?.();
  submit.disabled=true;
  const update=()=>{if(root.isConnected&&select.value===key&&!text.value)status.textContent=t('Kommentar auf der Karte gespeichert.')};
  try{
   await view.p.save();
   if(view.p.storageError)throw Error();
   update()
  }catch{status.textContent=t('Kommentar im Speicher. Bitte Kartenspeicher prüfen.')}
  finally{submit.disabled=false}
  if(root.isConnected&&view.playback===show&&m.comments.includes(c)&&root.ownerDocument.activeElement===submit)text.focus()
 },t('Kommentieren · ⌘ Enter'));
 submit.classList.add('kk-post');
 if(!ui.private){
  const jump=btn(root,t('Auf Karte zeigen'),()=>view.deckJump(select.value));
  jump.disabled=!choices.length
 }
 text.oninput=()=>{
  if(text.value)drafts.set(select.value,text.value);else drafts.delete(select.value);
  status.textContent=warning
 };
 text.onkeydown=e=>{
  if(!e.isComposing&&(e.metaKey||e.ctrlKey)&&e.key==='Enter'){
   e.preventDefault();e.stopPropagation();if(!e.repeat)submit.click()
  }
 };
 select.onchange=()=>{
  targetsBySlide.set(scope,select.value);
  text.value=drafts.get(select.value)||'';
  status.textContent=warning;
  select.title=select.selectedOptions[0]?.textContent||'';
  if(!ui.private)text.focus()
 };
 select.onchange();
 if(!ui.private&&!author.value)author.focus()
}
module.exports={outline,context,targets,composer};
