'use strict';
const {uiText:t}=require('./locale');
const arrows={end:'→',start:'←',both:'↔',none:'—'};
function close(v){
 const show=v.playback;
 if(!show?.interlude)return;
 show.interlude.root.remove();show.interlude=null;
 show.screen.classList.remove('kk-paused');show.paper.inert=false;
 v.focus();show.speaker?.update?.()
}
function canReview(show){return ['cinema','chapters','story'].includes(show.mode)}
function boundary(show){
 const a=show.slides[show.index],b=show.slides[show.index+1];
 if(!canReview(show)||!b)return false;
 return show.mode==='story'?a.chapter!==b.chapter:
   show.mode==='cinema'?a.depth>0&&b.depth<=1&&b.key!==a.key&&a.depth>b.depth:
   a.section.key!==b.section.key
}
function go(v,d){
 const show=v.playback,p=show.interlude;
 if(p){
  if(p.kind==='build'&&p.stage+d>=0&&p.stage+d<=3){p.reveal(p.stage+d);return}
  close(v);
  if(p.advance&&d>0)v.playShot(show.index+1);
  return
 }
 if(d===1&&show.opts.recaps&&boundary(show)&&!show.detail){v.lesson('review',true);return}
 v.playShot(show.index+d)
}
function topic(v,shot){
 return v.m.nodes.find(n=>n.id===(shot.key||shot.keys[0]))
}
function edgeFor(v,show){
 const s=show.slides[show.index];
 if(show.mode==='recall'||show.opts.relations===false)return;
 return show.activeEdge||v.m.edges.find(e=>e.id===s.topic?.edge&&s.idx>=0)
}
async function definition(v,n){
 if(n.deckDefinition?.trim())return n.deckDefinition.trim();
 if(!n.path)return '';
 try{
  const vault=v.app.vault,file=vault.getAbstractFileByPath(n.path);
  if(!file||file.extension!=='md')return '';
  const raw=await (vault.cachedRead?vault.cachedRead(file):vault.read(file));
  // Scan once. A longer code fence can contain a shorter one, and an
  // unfinished front matter block or comment must never become public.
  const lines=raw.replace(/^\uFEFF/,'').split(/\r?\n/);
  let yaml=/^---\s*$/.test(lines[0]),fence='',hidden='';
  for(let i=yaml?1:0;i<lines.length;i++){
   const line=lines[i];
   if(yaml){if(/^(?:---|\.\.\.)\s*$/.test(line))yaml=false;continue}
   const mark=/^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
   if(fence){
    if(mark&&mark[1].startsWith(fence)&&!mark[2].trim())fence='';
    continue
   }
   if(!hidden&&mark){fence=mark[1];continue}
   let visible='',start=0;
   while(start<line.length){
    if(hidden){
     const close=line.indexOf(hidden,start);
     if(close<0)break;
     start=close+hidden.length;hidden='';continue
    }
    const a=line.indexOf('%%',start),b=line.indexOf('<!--',start);
    if(a<0&&b<0){visible+=line.slice(start);break}
    const obsidian=b<0||a>=0&&a<b,pos=obsidian?a:b;
    visible+=line.slice(start,pos);
    hidden=obsidian?'%%':'-->';start=pos+(obsidian?2:4)
   }
   const text=visible.match(/^Definition:[ \t]*(.+)/i)?.[1].trim();
   if(text)return text.slice(0,600)
  }
  return ''
 }catch{return ''}
}
function open(v,kind,advance,{el,btn,title,styleFor}){
 const show=v.playback;
 if(!show||show.mode==='recall'||show.drawer)return;
 if(show.interlude){const last=show.interlude.kind;close(v);if(last===kind)return}
 const {screen,slides,index}=show,s=slides[index],n=topic(v,s),edge=edgeFor(v,show);
 if(kind==='build'&&!edge||kind==='definition'&&!n||kind==='review'&&!canReview(show))return;
 const root=el(screen,'section','interlude'),body=el(root,'div','moment');
 root.tabIndex=-1;
 const p=show.interlude={kind,advance,root};
 root.dataset.kind=kind;root.setAttribute('role','region');body.setAttribute('aria-live','polite');
 screen.classList.add('kk-paused');show.paper.inert=true;
 const tag=el(body,'div','chaptertag');
 const nav=el(root,'div','momentnav');
 const back=btn(nav,'‹',()=>go(v,-1),t('Zurück'));
 const count=el(nav,'span');
 btn(nav,'›',()=>go(v,1),t('Weiter'));
 btn(nav,'×',()=>close(v),t('Zurück zur Folie'));
 for(const b of nav.querySelectorAll('button'))b.setAttribute('aria-label',b.title);
 const names=new Map(v.m.nodes.map(n=>[n.id,title(n)]));
 if(kind==='definition'){
  tag.textContent=t('Definition');
  const heading=el(body,'h2'),copy=el(body,'p','definition','…');
  const keys=new Set([n.id,s.section?.key,edge?.a,edge?.b]);
  const tabs=el(body,'div','reviewpath');
  const select=node=>{
   p.key=node.id;
   heading.textContent=title(node);copy.textContent='…';
   show.speaker?.update?.();
   for(const b of tabs.children)b.setAttribute('aria-pressed',String(b.dataset.key===node.id));
   definition(v,node).then(value=>{
    if(show.interlude===p&&p.key===node.id)copy.textContent=value||t('Keine Definition hinterlegt.')
   })
  };
  for(const key of keys){
   const item=v.m.nodes.find(o=>o.id===key);
   if(item)btn(tabs,title(item),()=>select(item)).dataset.key=key
  }
  if(tabs.children.length<2)tabs.hidden=true;
  select(n)
 }else if(kind==='build'){
  const direction=styleFor(v.m,edge).ends||'none';
  const label=edge.label?.trim()||(edge.tree?t('Unterthema'):t('Verbindung'));
  const flow=el(body,'div','relationflow');flow.dataset.direction=direction;
  const left=el(flow,'strong',null,names.get(edge.a)),verb=el(flow,'span','predicate');
  el(verb,'span','verbtext',label);
  const line=el(verb,'span','relationrail');
  const right=el(flow,'strong',null,names.get(edge.b));
  const target=direction==='start'?left:right;
  p.sentence=[names.get(edge.a),label,names.get(edge.b),arrows[direction]].join(' ');
  p.steps=['Ausgangspunkt','Beziehung','Richtung','Zusammenhang'].map(t);
  const parts=[verb,line,target];
  p.reveal=stage=>{
   p.stage=stage;
   tag.textContent=p.steps[stage];
   root.setAttribute('aria-label',tag.textContent);
   count.textContent=(stage+1)+' / 4';
   for(const [i,x] of parts.entries()){
    x.classList.toggle('kk-unseen',stage<=i);
    x.setAttribute('aria-hidden',String(stage<=i))
   }
   line.setAttribute('aria-label',arrows[direction]);
   back.disabled=!stage;
   const forward=nav.children[2];
   forward.title=t(stage===3?'Zurück zur Folie':['Beziehung','Richtung','Zusammenhang'][stage]);
   forward.setAttribute('aria-label',forward.title);
   show.speaker?.update?.()
  };
  p.reveal(0);
  body.onclick=()=>go(v,1)
 }else{
  tag.textContent=t('Zwischenübersicht');
  el(body,'h2',null,s.chapterName||s.section?.title||s.name);
  const recent=new Map();
  const section=s.section?.key;
  for(let i=index;i>=0;i--){
   const item=slides[i];
   if(s.chapter&&item.chapter!==s.chapter)break;
   if(section&&item.section?.key!==section&&item.key!==section)continue;
   if(item.kind&&item.kind!=='topic')continue;
   if(!recent.has(item.key))recent.set(item.key,i);
   if(recent.size===5||section&&item.key===section)break
  }
  if(section&&!recent.has(section)){
   const parent=slides.findIndex(item=>item.key===section);
   if(parent>=0)recent.set(section,parent)
  }
  if(!recent.size)recent.set(s.key,index);
  const path=el(body,'div','reviewpath');
  for(const [key,i] of [...recent].reverse()){
   const b=btn(path,names.get(key),()=>{close(v);v.playShot(i)});
   if(key===s.key)b.setAttribute('aria-current','step')
  }
  const links=v.m.edges.filter(e=>recent.has(e.a)&&recent.has(e.b))
   .sort((a,b)=>Number(!!b.label)-Number(!!a.label)||Number(b.a===s.key||b.b===s.key)-Number(a.a===s.key||a.b===s.key));
  if(edge&&(!s.chapter||recent.has(edge.a)&&recent.has(edge.b))){
   const pos=links.indexOf(edge);if(pos!==-1)links.splice(pos,1);
   links.unshift(edge)
  }
  if(!s.chapter&&!links.length&&s.idx===-1){
   const children=slides.filter(item=>item.section?.key===s.key&&item.idx>=0);
   for(const child of children.slice(0,3)){
    const tree=v.m.edges.find(e=>e.id===child.topic.edge);
    if(tree)links.push(tree)
   }
  }
  if(show.opts.relations)for(const e of links.slice(0,3)){
   const row=el(body,'div','reviewlink');
   el(row,'span',null,names.get(e.a));
   el(row,'strong',null,[e.label||(e.tree?t('Unterthema'):''),arrows[styleFor(v.m,e).ends]||'—'].join(' '));
   el(row,'span',null,names.get(e.b))
  }
  const next=slides.slice(index+1).find(x=>x.kind||x.key!==s.key);
  if(next)el(body,'p','reviewnext',t('Als Nächstes')+'   ·   '+next.name);
  else el(body,'p','reviewnext',t('Ende'))
 }
 root.setAttribute('aria-label',tag.textContent);
 count.textContent||=t('Zurück zur Folie');
 if(advance)count.textContent=t('Weiter');
 if(kind!=='build'){back.hidden=true;nav.children[2].hidden=!advance}
 root.focus({preventScroll:true});show.speaker?.update?.()
}
// Zoom in world coordinates. Momentarily widen the field of view on long
// journeys. The endpoints and their velocities agree with the static camera.
function pullback(before,dest,w,h){
 const offset=(k,size)=>(size/2-before[k])/before.z-(size/2-dest[k])/dest.z;
 const distance=Math.hypot(offset('ox',w),offset('oy',h))*Math.min(before.z,dest.z);
 return Math.max(0,Math.min(1.6,distance/Math.max(1,w,h)-.35))
}
function transition(v,show,prev,s,scene){
 if(!prev||prev===s||!show.opts.zoom||show.drawer||!scene.animate||show.mode==='recall'||
  show.opts.motion==='off'||scene.ownerDocument.defaultView.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return;
 const from=v.rect.get(prev.key),to=v.rect.get(s.key);
 if(!from||!to||s.key===prev.key||prev.section&&prev.section.key===s.section?.key)return;
 const dx=to.x-from.x,dy=to.y-from.y,len=Math.max(1,Math.hypot(dx,dy));
 const zoom=s.depth>prev.depth ? .94 : s.depth<prev.depth ? 1.044 : .976;
 scene.style.animation='none';
 scene.animate([{opacity:.15,transform:'translate3d('+dx/len*36+'px,'+dy/len*28+'px,0) scale('+zoom+')'},
  {opacity:1,transform:'none'}],{duration:show.opts.motion==='quick'?260:520,easing:'cubic-bezier(.18,.72,.2,1)'})
}

// A small, label-free view of the real map connects the old position with
// the new one. Only the transform changes per frame, even on large maps.
function locator(v,show,prev,s,scene){
 const {screen,paper,opts}=show;
 screen.querySelector('.kk-locator')?.remove();
 if(!canReview(show)||screen.dataset.layout!=='full'||show.detail||!opts.zoom||
   !v.rect.has(s.key)||paper.clientWidth<760||scene.offsetTop-paper.scrollTop<182)return;
 const visible=show.storyKeys;
 const points=new Map();
 for(const [key,r] of v.rect)if(visible.has(key))points.set(key,[r.x+r.w/2,r.y+r.h/2]);
 if(points.size<3||points.size>1200)return;
 const doc=paper.ownerDocument;
 function svg(parent,tag,attrs){
  const node=doc.createElementNS('http://www.w3.org/2000/svg',tag);
  for(const [key,value] of Object.entries(attrs))node.setAttribute(key,value);
  parent.append(node);return node
 }
 const root=svg(screen,'svg',{class:'kk-locator',viewBox:'0 0 264 86','aria-hidden':'true'});
 const group=svg(root,'g',{});
 const here=points.get(s.key),before=points.get(prev?.key)||here;
 const parents=new Map(v.m.nodes.map(n=>[n.id,n.parent]));
 const neighbours=new Set([s.key,parents.get(s.key)]);
 for(const [id,parent] of parents)if(parent===s.key||parent&&parent===parents.get(s.key))neighbours.add(id);
 let radius=1;
 for(const [key,[x,y]] of points)if(neighbours.has(key))radius=Math.max(radius,Math.abs(x-here[0])/103,Math.abs(y-here[1])/33);
 const project=([x,y])=>[132+(x-here[0])/radius,43+(y-here[1])/radius];
 let muted='',bright='';
 for(const e of v.m.edges){
  if(!points.has(e.a)||!points.has(e.b))continue;
  const path='M'+project(points.get(e.a)).join(' ')+'L'+project(points.get(e.b)).join(' ');
  if(e.a===s.key||e.b===s.key)bright+=path;else if(e.tree)muted+=path
 }
 for(const [d,opacity] of [[muted,.16],[bright,.65]])svg(group,'path',{d,opacity,fill:'none',stroke:'currentColor'});
 for(const [key,p] of points){
  const [cx,cy]=project(p);
  svg(group,'circle',{cx,cy,r:neighbours.has(key)?2.7:1.55,fill:'currentColor',opacity:neighbours.has(key) ? .83 : .28})
 }
 svg(group,'circle',{cx:132,cy:43,r:10,fill:'var(--branch)',opacity:.35});
 svg(group,'circle',{cx:132,cy:43,r:4.7,fill:'var(--deck-fg)'});
 if(!bright&&!muted){root.remove();return}
 if(!prev||prev.key===s.key||!group.animate||opts.motion==='off'||doc.defaultView.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return;
 const [x,y]=project(before);
 const scale=Math.max(.12,Math.min(.9,110/Math.max(1,Math.abs(132-x)),37/Math.max(1,Math.abs(43-y))));
 group.animate([{transform:'translate('+(132-x)*scale+'px,'+(43-y)*scale+'px) scale('+scale+')'},
   {transform:'none'}],{duration:opts.motion==='quick'?275:610,easing:'cubic-bezier(.22,.72,.26,1)'})
}
module.exports={open,close,go,canReview,edgeFor,topic,definition,transition,pullback,locator};
