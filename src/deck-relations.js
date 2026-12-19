'use strict';
const {uiText:t}=require('./locale');

// Read the visible diagram only. Speaker notes, page contents and comments
// never supply missing labels for the audience.
function describe(edge,ends){
 const label=edge.label?.trim();
 const arrow=({start:'←',end:'→',both:'↔',none:'—'})[ends]||'—';
 const fallback=edge.tree?t('Unterthema'):ends==='both'?t('Beidseitige Verbindung'):
  ends==='none'?t('Ungerichtete Verbindung'):t('Gerichtete Verbindung');
 return {arrow,label:label||fallback}
}
function relations(view,show,shot){
 if(show.mode==='recall'||show.opts.relations===false)return [];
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
 if(!links.length){highlight();return}
 const names=new Map(view.m.nodes.map(n=>[n.id,title(n)]));
 const map=mode==='map';
 const root=el(map?screen:scene,'div',map?'maprelation':'crossrelation');
 const header=el(root,'div','relationhead');
 const heading=el(header,'span',null,map?t('Beziehungen'):t('Querverbindungen'));
 const line=el(root,'div','relationline');line.setAttribute('aria-live','polite');
 const from=el(line,'strong'),label=el(line,'span'),to=el(line,'strong');
 const counter=el(header,'span','relationcount');
 if(show.relationShot!==shot){show.relationShot=shot;show.relationIndex=0}
 function update(delta){
  const i=show.relationIndex=((show.relationIndex||0)+delta+links.length)%links.length;
  const edge=links[i],info=describe(edge,styleFor(view.m,edge).ends);
  from.textContent=names.get(edge.a);to.textContent=names.get(edge.b);
  label.textContent=info.arrow+' '+info.label+' '+info.arrow;
  counter.textContent=links.length>1?(i+1)+' / '+links.length:'';
  line.setAttribute('aria-label',[from.textContent,label.textContent,to.textContent].join(' '));
  highlight(edge)
 }
 if(links.length>1)for(const [delta,icon,name] of [[-1,'‹','Vorherige Beziehung'],[1,'›','Nächste Beziehung']]){
  const button=btn(header,icon,()=>update(delta),t(name));button.setAttribute('aria-label',t(name))
 }
 root.setAttribute('role','group');root.setAttribute('aria-label',heading.textContent);
 update(0)
}
module.exports={describe,render};
