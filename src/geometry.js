'use strict';
const {obstacles,route}=require('./routing');
module.exports=({point,plus,minus,mul,mix,clamp,center,styleFor})=>{
function port(r,side,t=.5,radius=0){
  // Stay on the straight part of a rounded outline even when dragging a socket.
  const length=side==='left'||side==='right'?r.h:r.w;
  const inset=length?clamp((Math.min(radius,r.w/2,r.h/2)+1)/length,.09,.5):.5;
  const u=clamp(t,inset,1-inset);
  if(side==='left'||side==='right')return point(r.x+(side==='right'?r.w:0),r.y+u*r.h);
  return point(r.x+u*r.w,r.y+(side==='bottom'?r.h:0))
}
function nearest(r,p){
  const x=(p.x-r.x)/r.w,y=(p.y-r.y)/r.h;
  return Math.abs(x-.5)>Math.abs(y-.5)?{side:x<.5?'left':'right',t:clamp(y,.09,.91)}:{side:y<.5?'top':'bottom',t:clamp(x,.09,.91)};
}
const vectors={top:point(0,-1),bottom:point(0,1),left:point(-1,0),right:point(1,0)};
// Keep legacy bends unchanged until their endpoints actually move.
// Caching the basis outside the file keeps opening, zooming and panning read-only.
const originalBends=new WeakMap();
function bendAt(offset,base,span,normal,reach){
  if(!base||!offset)return offset;
  const from=Math.hypot(base.x,base.y),to=Math.hypot(span.x,span.y);
  if(!Number.isFinite(from)||from<.01)return offset;
  const change=Math.hypot(base.x-span.x,base.y-span.y);
  if(change<.01)return offset;
  if(to<.01)return point(0,0);
  // Rotate with the chord, shrink proportionally, never amplify a long detour.
  const scale=Math.min(1,to/from),cos=(base.x*span.x+base.y*span.y)/(from*to);
  const sin=(base.x*span.y-base.y*span.x)/(from*to);
  let result=mul(point(cos*offset.x-sin*offset.y,sin*offset.x+cos*offset.y),scale);
  // Ease excessive bends back towards the line when the chord gets short.
  const amount=clamp(change/Math.max(32,from*.33),0,1);
  const len=Math.hypot(result.x,result.y),limit=to*.52;
  if(len>limit)result=mul(result,1-amount*(1-limit/len));
  const inward=-(result.x*normal.x+result.y*normal.y)-reach*.88;
  if(inward>0)result=plus(result,mul(normal,inward*amount));
  // Relative displacement, including rotation, fades the manual adjustment.
  // Translating both ends leaves it untouched. Smoothstep has zero end slopes.
  const t=clamp(change/clamp(from*.55,64,270),0,1);
  return mul(result,(1-t)*(1-t)*(1+2*t))
}
function rebaseBend(e,c){
  if(e.c1)e.c1={...c.c1};
  if(e.c2)e.c2={...c.c2};
  e.bendSpan=minus(c.q,c.p)
}
function keepLegacyBends(m){
  let lookup;
  for(const e of m.edges){
    const ref=originalBends.get(e);
    if(!ref||e.bendSpan||e.fixedBend||(!e.c1&&!e.c2))continue;
    lookup??=new Map(m.nodes.map(n=>[n.id,n]));
    const a=lookup.get(e.a),b=lookup.get(e.b);
    if(a&&b&&(b.x-a.x!==ref.dx||b.y-a.y!==ref.dy||styleFor(m,a).span!==ref.wa||styleFor(m,b).span!==ref.wb))
      e.bendSpan={...ref.span}
  }
}
const tipAngles={left:0,right:180,top:90,bottom:-90};
const cubicAt=(a,b,c,d,t)=>plus(plus(mul(a,(1-t)**3),mul(b,3*t*(1-t)**2)),plus(mul(c,3*t*t*(1-t)),mul(d,t**3)));
function connector(p,u,v,q){
  const pair=a=>a.x+' '+a.y;
  return {path:'M '+pair(p)+' C '+pair(u)+' '+pair(v)+' '+pair(q),at:t=>cubicAt(p,u,v,q,t)}
}
// Dragging the whole line shifts its midpoint by the exact pointer delta.
// Two cubics meet with a shared derivative there. The outer controls lie on
// the socket normals so changes to either handle cannot kink the arrow neck.
function bentTurn(A,B,n,m,mid,c1,c2){
  const length=p=>Math.hypot(p.x,p.y);
  const a=minus(mid,A),b=minus(mid,B);
  const grip=(start,v,d)=>{
    const l=length(d),projection=d.x*v.x+d.y*v.y;
    return plus(start,mul(v,clamp(projection*.55,l*.16,l*.46)))
  };
  let tangent=plus(mul(minus(B,A),1/6),mul(minus(c2,c1),1/8));
  const size=length(tangent),limit=.46*Math.min(length(a),length(b));
  if(size>limit)tangent=mul(tangent,limit/size);
  const first=connector(A,grip(A,n,a),minus(mid,tangent),mid);
  const last=connector(mid,plus(mid,tangent),grip(B,m,b),B);
  return {path:first.path+last.path.slice(last.path.indexOf(' C ')),at:t=>t<.5?first.at(2*t):last.at(2*t-1)}
}
// A direct connector has a straight middle and two circular fillets. The
// controls on either side of each join share the same tangent. All projected
// control points stay in travel order, even after trimming two arrowheads.
function directTurn(A,B,n,run){
  const chord=minus(B,A),length=Math.hypot(chord.x,chord.y);
  const reach=Math.min(run*.46,length*.23);
  const x=plus(A,mul(n,reach)),y=minus(B,mul(n,reach));
  const mid=minus(y,x),span=Math.hypot(mid.x,mid.y);
  const d=mul(mid,1/span);
  const cosine=Math.sqrt((1+clamp(n.x*d.x+n.y*d.y,0,1))/2);
  const k=4*cosine/(3*(1+cosine));
  const l=plus(x,mul(d,reach)),h=minus(y,mul(d,reach));
  const p=plus(A,mul(n,k*reach)),u=minus(l,mul(d,k*reach));
  const v=plus(h,mul(d,k*reach)),q=minus(B,mul(n,k*reach));
  const tangent=Math.sqrt(Math.max(0,1-cosine*cosine))/cosine;
  const arc=2*reach*(tangent<1e-6?1:Math.atan(tangent)/tangent);
  return elbows(A,p,u,l,h,v,q,B,arc,span-2*reach)
}
function elbows(A,p,u,l,h,v,q,B,arc,straight){
  const fmt=p=>p.x+' '+p.y;
  const path='M '+fmt(A)+' C '+fmt(p)+' '+fmt(u)+' '+fmt(l)+' L '+fmt(h)+' C '+fmt(v)+' '+fmt(q)+' '+fmt(B);
  const f=arc/(2*arc+Math.max(0,straight));
  const at=t=>t<=f?cubicAt(A,p,u,l,t/f):t>=1-f?cubicAt(h,v,q,B,(t-1+f)/f):mix(l,h,(t-f)/(1-2*f));
  return {path,at}
}
// Two rounded elbows for opposing ports in a shallow corridor. A single
// cubic spends most of its bend in the last few pixels on steep diagonals.
function shallowTurn(A,B,n,run,cross){
  const k=.55228475,side=mul(minus(minus(B,A),mul(n,run)),1/cross);
  const r=run/2,w=Math.min(cross/2,r*1.35);
  const first=plus(A,mul(n,r)),last=minus(B,mul(n,r));
  const l=plus(first,mul(side,w)),h=minus(last,mul(side,w));
  const p=plus(A,mul(n,k*r)),u=minus(l,mul(side,k*w));
  const v=plus(h,mul(side,k*w)),q=minus(B,mul(n,k*r));
  return elbows(A,p,u,l,h,v,q,B,(r+w)*Math.PI/4,cross-2*w)
}
// Normalize SVG distances so the visible shaft always begins and ends with
// a full dash. An estimate chooses the count only. SVG measures the actual path.
function dashPattern(at,style){
  if(!['dash','dot'].includes(style.dash))return;
  let p=at(0),len=0;
  for(let i=1;i<=12;i++){
    const q=at(i/12);len+=Math.hypot(q.x-p.x,q.y-p.y);p=q
  }
  const dot=style.dash==='dot',ink=dot ? .25:Math.max(8,style.width*2.6);
  const gap=Math.max(dot?6:7,style.width+(dot?3:4));
  const spaces=Math.round((len-ink)/(ink+gap));
  if(spaces<1||len<2*ink+gap*.65)return;
  return {length:ink+spaces*(ink+gap),pattern:ink+' '+gap}
}
// The geometric hit path reaches both ports. Visible ink ends at the broad
// base of each triangle, with a solid neck even when the path is dashed.
function arrowShaft(p,u,v,q,start,end,style,ghostSize,c1,c2){
  const n=vectors[start],m=vectors[end],span=minus(q,p);
  const gap=Math.hypot(span.x,span.y),dot=(a,b)=>a.x*b.x+a.y*b.y;
  const headA=['start','both'].includes(style.ends),headB=['end','both'].includes(style.ends);
  const facing=dot(n,m)===-1,along=dot(n,span);
  const across=-dot(m,span);
  const corner=dot(n,m)===0&&along>0&&across>0;
  const room=corner?Math.min(along,across):facing&&along>0?Math.min(gap,along):gap;
  const length=Math.min(ghostSize??(8+style.width*1.6),room*(headA&&headB ? .24 : .46));
  const cross=Math.abs(n.x*span.y-n.y*span.x);
  const auto=!style.manual;
  const narrow=facing&&along>0&&cross>along;
  const neck=Math.min(room*(headA&&headB ? .105 : .14),length*.58,narrow?Math.max(1,room*.105):Infinity);
  const offset=length+neck,la=headA?offset:0,lb=headB?offset:0;
  const A=plus(p,mul(n,la)),B=plus(q,mul(m,lb));
  const reach=room-la-lb;
  const grip=(x,base,normal)=>{
    const projection=dot(minus(x,base),normal);
    const min=Math.max(0,Math.min(reach*.49,Math.hypot(B.x-A.x,B.y-A.y)*.4,110));
    return plus(x,mul(normal,Math.max(0,min-projection)))
  };
  // The straight-line editor handles are on the chord. The visible curve
  // must nevertheless approach custom (including non-facing) ports normally.
  const projected=(x,base,normal)=>plus(base,mul(normal,dot(minus(x,base),normal)));
  const U=grip(projected(u,A,n),A,n),V=grip(projected(v,B,m),B,m);
  let shaft;
  if(corner){
    // One monotone quarter-turn instead of two opposing bends in a tight gap.
    const k=.55228475;
    shaft=connector(A,plus(A,mul(n,(along-la)*k)),plus(B,mul(m,(across-lb)*k)),B)
  }else if(facing&&reach>1e-6&&along>0&&style.route==='straight'){
    shaft=cross<1e-6?{path:'M '+A.x+' '+A.y+' L '+B.x+' '+B.y,at:t=>mix(A,B,t)}:directTurn(A,B,n,reach)
  }else if(narrow&&reach>0)shaft=shallowTurn(A,B,n,reach,cross);
  else shaft=connector(A,U,V,B);
  const fmt=p=>p.x+' '+p.y;
  const f=gap?Math.min(.2,la/gap):0,g=gap?Math.min(.2,lb/gap):0;
  if(!auto){
    const mid=plus(shaft.at((.5-f)/(1-f-g)),mul(plus(c1,c2),.375));
    // Give bare endpoints a small normal lead too, without shortening the
    // visible line or moving an attached label when the line is dragged.
    const lead=Math.min(4,room*.07);
    const begin=headA?A:plus(A,mul(n,lead)),endPoint=headB?B:plus(B,mul(m,lead));
    const bend=bentTurn(begin,endPoint,n,m,mid,c1,c2);
    const before=headA?0:Math.min(.1,lead/(gap||1)),after=headB?0:Math.min(.1,lead/(gap||1));
    const path=(before?'M '+fmt(A)+' L '+bend.path.slice(2):bend.path)+(after?' L '+fmt(B):'');
    const param=t=>t<.5?(t-before)/(1-2*before):.5+(t-.5)/(1-2*after);
    shaft={path,at:t=>t<before?mix(A,begin,t/before):t>1-after?mix(endPoint,B,(t-1+after)/after):bend.at(param(t))}
  }
  const path=(la?'M '+fmt(p)+' L '+shaft.path.slice(2):shaft.path)+(lb?' L '+fmt(q):'');
  const param=t=>auto?(t-f)/(1-f-g):t<.5?(t-f)/(1-2*f):.5+(t-.5)/(1-2*g);
  const at=t=>t<=0?p:t>=1?q:t<f?mix(p,A,t/f):t>1-g?mix(B,q,(t-1+g)/g):shaft.at(param(t));
  const half=Math.min(length*.46,style.width/2);
  const points='0,0 '+(-length)+','+(-length*.48)+' '+(-length)+','+(-half)+' '+(-offset)+','+(-half)+' '+
    (-offset)+','+half+' '+(-length)+','+half+' '+(-length)+','+length*.48;
  return {path,shaft:shaft.path,dashes:dashPattern(shaft.at,style),at,points,headA,headB,length,neck}
}
function curve(m,e,rect,rank=0,ghostSize){
  const a=rect.get(e.a),b=rect.get(e.b),delta=minus(center(b),center(a));
  const gx=Math.abs(delta.x)-(a.w+b.w)/2,gy=Math.abs(delta.y)-(a.h+b.h)/2;
  const vertical=gx<=0&&gy>0||(gx>0&&gy>0?gy>gx*1.18:gx<=0&&gy<=0&&Math.abs(delta.y)>Math.abs(delta.x)*1.25);
  const horizontalSide=delta.x>=0?'right':'left',verticalSide=delta.y>0?'bottom':'top';
  const opposite={top:'bottom',bottom:'top',left:'right',right:'left'};
  const primary=vertical?verticalSide:horizontalSide;
  const axis=vertical?'x':'y',size=vertical?'w':'h',run=vertical?gy:gx;
  const free=!e.startPort&&!e.endPort&&!rank;
  // Prefer one bend when both borders are accessible and the natural exit
  // would otherwise demand a tight S. Independent of the edge's direction.
  const corner=free&&gx>0&&gy>0&&Math.abs(delta[axis])>run*.95;
  const start=e.startPort?.side||(corner?(delta.y>0?horizontalSide:verticalSide):primary);
  const end=e.endPort?.side||opposite[corner?(delta.y>0?verticalSide:horizontalSide):primary];
  const shift=clamp(1-run/120,0,1);
  const slide=(r,sign)=>{
    if(corner)return .5;
    const distance=sign*delta[axis]/r[size];
    // For narrow gaps move toward a common normal. Never pass the other
    // socket, including on nodes of different sizes.
    const weight=free ? .5*shift*shift*(3-2*shift):.34*shift;
    return .5+weight*clamp(distance,-1,1)
  };
  const p=port(a,start,e.startPort?e.startPort.t:slide(a,1),a.radius),q=port(b,end,e.endPort?e.endPort.t:slide(b,-1),b.radius);
  const s=styleFor(m,e),gap=Math.hypot(p.x-q.x,p.y-q.y);
  const sideGap=vertical?gy:gx;
  const d=clamp(Math.min(gap*.43,sideGap>=0?sideGap*.49:gap*.43),0,220);
  const lane=(rank%2?1:-1)*Math.ceil(rank/2)*Math.min(82,gap*.48);
  const offset=vertical?point(lane,0):point(0,lane);
  const span=minus(q,p);
  let base=e.bendSpan;
  if(!base&&!e.fixedBend&&(e.c1||e.c2)){
    if(!originalBends.has(e))originalBends.set(e,{span,dx:b.x-a.x,dy:b.y-a.y,wa:a.w,wb:b.w});
    base=originalBends.get(e).span
  }
  const handle=(raw,side)=>raw?(e.fixedBend?raw:bendAt(raw,base,span,vectors[side],d)):offset;
  const c1=handle(e.c1,start),c2=handle(e.c2,end);
  let u=s.route==='straight'?mix(p,q,1/3):plus(p,mul(vectors[start],d));
  let v=s.route==='straight'?mix(p,q,2/3):plus(q,mul(vectors[end],d));
  u=plus(u,c1);v=plus(v,c2);
  s.manual=!!(rank||c1.x||c1.y||c2.x||c2.y);
  const ink=arrowShaft(p,minus(u,c1),minus(v,c2),q,start,end,ghostSize?{...s,width:ghostSize*2.4/13,ends:'end'}:s,ghostSize,c1,c2);
  return {p,q,u,v,manual:s.manual,...ink,label:ink.at(e.at??.5),start,end,c1,c2};
}
function paths(m,rect){
  const out=new Map(),seen=new Map(),query=rect.size>2&&m.edges.length?obstacles(rect):null;
  for(const e of m.edges){
    if(!rect.has(e.a)||!rect.has(e.b))continue;
    const k=[e.a,e.b].sort().join(' '),rank=seen.get(k)||0;seen.set(k,rank+1);
    const c=curve(m,e,rect,rank);
    out.set(e.id,query&&!rank?route(e,c,query,t=>curve(m,t,rect),styleFor(m,e)):c);
  }return out
}
return {port,nearest,vectors,originalBends,bendAt,rebaseBend,keepLegacyBends,tipAngles,connector,curve,paths}
};
