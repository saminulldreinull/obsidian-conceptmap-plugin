'use strict';
// Index visible rectangles once per paint. Very large rectangles stay in
// the fallback list so a malformed document cannot allocate a giant grid.
function obstacles(rect){
  const grid=new Map(),large=[],all=[];
  function cells(x,y,r,b,visit){
    const a=Math.floor(x/320),c=Math.floor(y/320),d=Math.floor(r/320),e=Math.floor(b/320);
    if(![a,c,d,e].every(Number.isSafeInteger)||(d-a+1)*(e-c+1)>256)return false;
    for(let i=a;i<=d;i++)for(let j=c;j<=e;j++)visit(i+':'+j);
    return true
  }
  for(const [id,r] of rect){
    const box={id,x:r.x-12,y:r.y-12,r:r.x+r.w+12,b:r.y+r.h+12};
    all.push(box);
    if(!cells(box.x,box.y,box.r,box.b,k=>{
      if(!grid.has(k))grid.set(k,[]);
      grid.get(k).push(box)
    }))large.push(box)
  }
  return (x,y,r,b)=>{
    const found=new Set(large);
    const ok=cells(x,y,r,b,k=>{for(const t of grid.get(k)||[])found.add(t)});
    return (ok?[...found]:all).filter(t=>t.x<r&&t.y<b&&t.r>x&&t.b>y)
  }
}
function hits(c,boxes){
  if(!boxes.length)return [];
  const path=Array.from({length:25},(_,i)=>c.at(i/24));
  return boxes.filter(b=>path.some((p,i)=>{
    if(!i)return false;
    const q=path[i-1];
    if(Math.max(p.x,q.x)<b.x||Math.min(p.x,q.x)>b.r||Math.max(p.y,q.y)<b.y||Math.min(p.y,q.y)>b.b)return false;
    const interval=(a,z,lo,hi)=>a===z?[-Infinity,Infinity]:a<z?[(lo-a)/(z-a),(hi-a)/(z-a)]:[(hi-a)/(z-a),(lo-a)/(z-a)];
    const [l,h]=interval(p.x,q.x,b.x,b.r),[u,d]=interval(p.y,q.y,b.y,b.b);
    return Math.max(l,u,0)<=Math.min(h,d,1)
  }))
}
function route(e,c,query,build,style){
  const {p,q}=c;
  if(!e.c1&&!e.c2&&!e.fixedBend&&!e.startPort&&!e.endPort&&style.route!=='straight'){
    const vertical=c.start==='top'||c.start==='bottom',axis=vertical?'x':'y';
    const gap=Math.abs(vertical?p.y-q.y:p.x-q.x);
    const candidates=pad=>query(Math.min(p.x,q.x)-pad,Math.min(p.y,q.y)-pad,Math.max(p.x,q.x)+pad,Math.max(p.y,q.y)+pad).filter(b=>b.id!==e.a&&b.id!==e.b);
    const blocks=gap>100?hits(c,candidates(2)):[];
    if(blocks.length){
      const mid=(p[axis]+q[axis])/2,limit=Math.min(520,gap*.78);
      const offsets=[Math.min(...blocks.map(b=>b[axis]))-mid-14,Math.max(...blocks.map(b=>vertical?b.r:b.b))-mid+14];
      const choices=offsets.flatMap(x=>[1.4,1.95,2.8].map(k=>x*k)).filter(x=>Math.abs(x)<limit).sort((a,b)=>Math.abs(a)-Math.abs(b));
      const around=candidates(limit);
      for(const value of choices){
        const off=vertical?{x:value,y:0}:{x:0,y:value};
        const trial=build({...e,c1:off,c2:off,fixedBend:true});
        if(!hits(trial,around).length){c=trial;break}
      }
    }
  }
  if(e.label&&e.at==null){
    const w=Math.min(style.span,e.label.length*style.size*.63+style.pad*2)/2,h=style.size*.8+style.pad;
    for(const t of [.5,.42,.58,.34,.66,.26,.74]){
      const pos=c.at(t);
      if(!query(pos.x-w,pos.y-h,pos.x+w,pos.y+h).length){c.label=pos;break}
    }
  }
  return c
}
module.exports={obstacles,route,hits};
