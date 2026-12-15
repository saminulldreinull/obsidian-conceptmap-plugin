'use strict';
const {uiText}=require('./locale');
// World coordinates anchor the discussion. Keep hit areas and text at screen
// size, independent of zoom, and outside the printable map.
const threads=require('./threads');
const location=p=>p?'xy:'+p.x+','+p.y:'map';
function position(v,comment){
  const k=comment.anchor;
  if(!k)return comment.point;
  const r=v.rect.get(k)||v.pinRects.get(k)||v.frameBoxes?.get(k);
  if(r)return {x:r.x,y:r.y};
  const edge=v.curves.get(k),size=v.edgeBoxes.get(k);
  if(edge)return {x:edge.label.x-(size?.w||0)/2,y:edge.label.y-(size?.h||0)/2}
}
function rebuild(v,{el,iconButton}){
  const layer=v.annotations;
  if(!layer)return;
  layer.replaceChildren();v.bubbles=[];v.pendingMarker=null;
  if(v.playback||v.model||v.hand||v.connect||v.pickSource||v.placing||v.editing||v.binding||v.drawingFrame)return;
  if(v.panel==='discussion'&&v.commentPoint&&!v.m.comments?.some(c=>!c.done&&c.point&&location(c.point)===location(v.commentPoint))){
    v.pendingMarker=el(layer,'span','pendingmarker')
  }
  const groups=new Map();
  for(const c of v.m.comments||[]){
    if(c.done||!c.point&&!c.anchor)continue;
    const key=c.anchor||location(c.point);
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(c)
  }
  for(const list of groups.values()){
    list.sort((a,b)=>threads.activity(b)-threads.activity(a));
    const c=list[0],p=position(v,c);
    if(!p)continue;
    const group=el(layer,'div','bubble');
    const label=uiText('Kommentare anzeigen · ')+list.length+' · '+c.author;
    const open=()=>v.openThread(c);
    const badge=iconButton(group,'message-circle',label,open,label,true);
    // Obsidian turns aria-label into a second tooltip. Supply the same
    // accessible name as text so the preview is the only hover surface.
    badge.removeAttribute('title');badge.removeAttribute('aria-label');
    badge.classList.add('kk-badge');el(badge,'span','a11yname',label);
    if(list.length>1)el(badge,'span',null,list.length).setAttribute('aria-hidden','true');
    const card=el(group,'div','bubblecard');
    card.setAttribute('role','group');
    for(const entry of list){
      const row=el(card,'button','bubbleentry');row.type='button';
      row.onclick=e=>{e.stopPropagation();v.openThread(entry)};
      const head=el(row,'span','bubblehead');
      el(head,'strong',null,entry.author);
      el(head,'small',null,new Date(entry.at).toLocaleDateString('de-DE',{day:'numeric',month:'short'}));
      el(row,'span','bubbletext',entry.text);
      const last=entry.replies?.at(-1);
      if(last)el(row,'span','bubblelast',threads.count(entry)+' · '+last.author+' · '+last.text)
    }
    group.onpointerdown=e=>e.stopPropagation();
    card.onwheel=e=>e.stopPropagation();
    v.bubbles.push({p,group,card,list})
  }
  move(v)
}
function move(v){
  if(v.pendingMarker&&v.commentPoint){
    const p=v.commentPoint;
    v.pendingMarker.style.transform='translate('+(v.ox+p.x*v.z)+'px,'+(v.oy+p.y*v.z)+'px)'
  }
  if(!v.bubbles?.length)return;
  const width=v.area.clientWidth||950,height=v.area.clientHeight||600;
  const w=Math.min(228,Math.max(112,width-28)),occupied=[];
  v.annotations.classList.toggle('kk-expanded',!!v.showComments);
  for(const {p,group,card,list} of v.bubbles){
    const x=Math.round(v.ox+p.x*v.z),y=Math.round(v.oy+p.y*v.z);
    group.hidden=x<-12||y<-12||x>width+12||y>height+12;
    if(group.hidden)continue;
    group.style.transform='translate('+x+'px,'+y+'px)';
    const h=Math.min(184,list.reduce((sum,c)=>sum+(c.replies?.length?118:92),0),height-20);
    const limit=(k,d)=>Math.max(6,Math.min(k,d-6));
    // Keep the preview on the side away from the node and its edit toolbar.
    const leftSide=x>w+18;
    let left=limit(leftSide?x-w-11:x+11,width-w),top=limit(y-10,height-h-54);
    if(v.showComments){
      const free=(a,b)=>occupied.every(r=>a+w+5<=r.x||r.x+w+5<=a||b+h+5<=r.y||r.y+r.h+5<=b);
      const opposite=limit(left>x?x-w-11:x+11,width-w);
      if(!free(left,top)&&free(opposite,top))left=opposite;
      if(!free(left,top)){
        outer:for(let i=1;i<=8;i++)for(const dy of [-1,1]){
          const other=limit(top+i*48*dy,height-h-54);
          if(free(left,other)){top=other;break outer}
        }
      }
      occupied.push({x:left,y:top,h})
    }
    Object.assign(card.style,{left:left-x+'px',top:top-y+'px',width:w+'px',maxHeight:h+'px'})
  }
}
module.exports={location,position,rebuild,move};
