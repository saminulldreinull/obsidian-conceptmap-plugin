'use strict';
const {uiText:t}=require('./locale');

// Read the visible diagram only. Speaker notes, page contents and comments
// never supply missing labels for the audience.
function describe(edge,ends){
 return {ends,label:edge.label?.trim()||''}
}
// Tree captions stay next to their child. The hierarchy is already visible,
// so an unlabelled branch needs no extra generic caption.
function caption(host,info,el){
 if(!info?.label)return;
 const verb=el(host,'small','relationverb');
 const arrow=({start:'←',both:'↔',end:'→'})[info.ends];
 if(arrow)el(verb,'span','verbmark',arrow);
 el(verb,'span','verbtext',info.label)
}
function relations(view,show,shot){
 if(show.mode==='recall'||show.opts.relations===false)return [];
 if(show.mode==='story'){
  if(shot.kind!=='topic')return [];
  const previous=show.slides.slice(0,show.index).reverse().find(s=>s.kind==='topic');
  const keys=show.storyKeys;
  const rank=e=>Number(e.a===previous?.key||e.b===previous?.key)*2+Number(!!e.label);
  return view.m.edges.filter(e=>(e.a===shot.key||e.b===shot.key)&&keys.has(e.a)&&keys.has(e.b))
    .sort((a,b)=>rank(b)-rank(a))
 }
 const map=show.mode==='map',keys=new Set(shot.keys);
 const bounds=[];
 if(map){
  if(!keys.size&&shot.bounds)bounds.push(shot.bounds);
  for(const frame of view.m.frames||[])if(keys.has(frame.id)){
   for(const id of frame.keys||[])keys.add(id);
   if(frame.area&&view.frameBoxes.has(frame.id))bounds.push(view.frameBoxes.get(frame.id))
  }
  for(const box of bounds)for(const [id,r] of view.rect){
   const x=r.x+r.w/2,y=r.y+r.h/2;
   if(x>=box.x&&x<=box.x+box.w&&y>=box.y&&y<=box.y+box.h)keys.add(id)
  }
 }
 const single=map&&keys.size===1;
 return view.m.edges.filter(e=>{
  if(!view.curves.has(e.id)||!view.rect.has(e.a)||!view.rect.has(e.b))return false;
  const a=keys.has(e.a),b=keys.has(e.b);
  if(map)return keys.has(e.id)||(single?a||b:a&&b);
  return !e.tree&&(a||b)
 }).sort((a,b)=>Number(keys.has(b.id))-Number(keys.has(a.id))||
   Number(!!b.label?.trim())-Number(!!a.label?.trim()))
}
function render(view,show,shot,scene,{el,btn,title,styleFor}){
 const {screen,mode}=show,world=view.world;
 show.activeEdge=show.relationToggle=show.relationMove=null;
 show.activeSentence='';
 screen.classList.remove('kk-detail');
 screen.querySelector('.kk-maprelation')?.remove();
 const keys=new Set(shot.keys);
 if(shot.idx>=0&&shot.section){keys.add(shot.section.key);keys.add(shot.topic.edge)}
 const links=relations(view,show,shot);
 function highlight(edge){
  const active=new Set(keys);
  if(edge)for(const id of [edge.a,edge.id,edge.b])active.add(id);
  for(const box of world.querySelectorAll('.kk-node,.kk-pin,.kk-edge,[data-edge]'))
   box.classList.toggle('kk-currenttopic',active.has(box.dataset.key||box.dataset.edge))
 }
 if(!links.length){show.detail=false;show.relationShot=null;highlight();return}
 const names=new Map(view.m.nodes.map(n=>[n.id,title(n)]));
 const map=mode==='map';
 const root=el(map?screen:scene,'div',map?'maprelation':'crossrelation');
 const group=map?t('Beziehungen'):t('Querverbindungen');
 root.setAttribute('role','group');root.setAttribute('aria-label',group);
 const line=el(root,map?'div':'button','relationline');
 const nav=el(root,'div','relationnav');
 const more=links.length>1;
 const arrow=(delta,icon,name)=>{
  const button=btn(nav,icon,()=>update(delta),t(name)+' · '+(delta<0?'[':']'));
  button.setAttribute('aria-label',t(name))
 };
 if(more)arrow(-1,'‹','Vorherige Beziehung');
 const counter=more?el(nav,'span','relationcount'):null;
 if(more)arrow(1,'›','Nächste Beziehung');
 if(show.relationShot!==shot){show.relationShot=shot;show.relationIndex=0}
 if(show.resumeRelation){
  show.relationIndex=Math.max(0,links.findIndex(e=>e.id===show.resumeRelation));
  show.resumeRelation=null
 }
 const live=el(root,'span','deckstatus');live.setAttribute('aria-live','polite');
 function update(delta){
  const i=show.relationIndex=((show.relationIndex||0)+delta+links.length)%links.length;
  const edge=show.activeEdge=links[i],{ends,label}=describe(edge,styleFor(view.m,edge).ends);
  // A label can describe the inverse of the arrow. Keep the written order
  // independent of arrowheads, just like the editor.
  const {a,b}=edge,direction=ends;
  const verb=label||(edge.tree?t('Unterthema'):'');
  const spoken=verb||t(direction==='both'?'Beidseitige Verbindung':
    direction==='none'?'Ungerichtete Verbindung':'Gerichtete Verbindung');
  const sentence=[names.get(a),spoken,names.get(b)].join(' ');
  const directionText=({start:'←',end:'→',both:'↔',none:'—'})[direction];
  const accessible=sentence+' · '+directionText;
  line.replaceChildren();
  const flow=el(line,'span','relationflow');
  if(delta)flow.classList.add('kk-switched');
  flow.dataset.direction=direction;
  const endpoint=id=>{
   const name=el(flow,'strong',null,names.get(id));
   if(id===shot.key)name.classList.add('kk-subject')
  };
  endpoint(a);
  const bridge=el(flow,'span','predicate');
  if(verb)el(bridge,'span','verbtext',verb);
  const rail=el(bridge,'span','relationrail');
  rail.setAttribute('aria-hidden','true');
  endpoint(b);
  if(counter)counter.textContent=(i+1)+' / '+links.length;
  live.textContent=show.activeSentence=accessible;
  if(map)line.setAttribute('aria-label',accessible);
  else{
   const hint=t(show.detail?'Zurück zur Folie':'Beziehung vergrößern');
   line.setAttribute('aria-label',accessible+' · '+hint);
   line.setAttribute('aria-expanded',String(!!show.detail));
   line.title=hint+' · R'
  }
  highlight(edge);
  if(delta)show.speaker?.update?.();
  if(delta&&show.drawer==='comment')view.deckDrawer('comment')
 }
 if(more)show.relationMove=update;
 if(!map){
  line.type='button';
  const back=btn(nav,t('Zurück zur Folie'),()=>show.relationToggle());
  back.classList.add('kk-returnslide');
  show.relationToggle=()=>{
   const before=moveStart(line,show);
   if(!show.detail)show.overviewScroll=show.paper.scrollTop;
   show.detail=!show.detail;
   screen.classList.toggle('kk-detail',show.detail);
   show.paper.scrollTop=show.detail?0:show.overviewScroll||0;
   update(0);view.focus();show.speaker?.update?.();
   if(show.drawer==='comment')view.deckDrawer('comment');
   moveEnd(line,before,show)
  };
  line.onclick=e=>{e.stopPropagation();show.relationToggle()};
  screen.classList.toggle('kk-detail',!!show.detail)
 }
 update(0)
}
// Measure only the persistent element. Animate the inverse offset back to
// its final position so that a changing scene never moves the reading anchor abruptly.
function moveStart(element,show){
 if(!element?.animate||show.opts.motion==='off'||
    element.ownerDocument.defaultView.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return;
 const box=element.getBoundingClientRect();
 return box.width&&box.height?box:null
}
function moveEnd(element,before,show){
 if(!before||!element?.animate)return;
 const box=element.getBoundingClientRect();
 if(!box.width||!box.height)return;
 const dy=before.top+before.height/2-box.top-box.height/2;
 const dx=before.left+before.width/2-box.left-box.width/2;
 const scale=Math.min(1.7,Math.max(.55,before.width/box.width));
 if(Math.abs(dx)+Math.abs(dy)<1&&Math.abs(1-scale)<.01)return;
 element.animate([{transform:'translate('+dx+'px,'+dy+'px) scale('+scale+')'},{transform:'none'}],
  {duration:show.opts.motion==='quick'?240:455,easing:'cubic-bezier(.2,.8,.2,1)'})
}
module.exports={describe,render,caption,moveStart,moveEnd};
