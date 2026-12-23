'use strict';
// Preserve authored hierarchy and side. Cross-links between independent roots
// only influence the drawing, never the stored parent relation.
function arrange(m,styleFor,title,rect,part=false){
  const nodes=new Map(m.nodes.map(n=>[n.id,n])),near=new Map(m.nodes.map(n=>[n.id,[]]));
  const height=new Map(),layers=new Map(),pos=new Map();
  let step=340;
  for(const n of m.nodes){
    const s=styleFor(m,n),w=Math.max(s.span,rect?.get(n.id)?.w||0);
    const cols=Math.max(1,Math.floor((w-2*s.pad)/(.63*s.size)));
    const lines=title(n).split('\n').reduce((k,t)=>k+Math.max(1,Math.ceil(t.length/cols)),0);
    height.set(n.id,Math.max(rect?.get(n.id)?.h||0,s.minHeight||0,76,Math.ceil(lines*s.size*1.52)+s.pad*2+(n.image?Math.max(w,260):0)));
    step=Math.max(step,w+155)
  }
  for(const e of m.edges)if(nodes.has(e.a)&&nodes.has(e.b)){
    near.get(e.a).push(e.b);near.get(e.b).push(e.a)
  }
  if(!part){
    // Compact disconnected islands instead of stacking all roots in one column.
    const components=[],seen=new Set(),component=new Map();
    for(const n of m.nodes)if(nodes.has(n.parent)){
      near.get(n.id).push(n.parent);near.get(n.parent).push(n.id)
    }
    for(const n of m.nodes)if(!seen.has(n.id)){
      const members=new Set([n.id]),group={nodes:[],edges:[]};components.push(group);
      for(const key of members){
        seen.add(key);component.set(key,group);group.nodes.push(nodes.get(key));
        for(const other of near.get(key))members.add(other)
      }
    }
    if(components.length>1){
      for(const e of m.edges)component.get(e.a)?.edges.push(e);
      let total=0;
      for(const g of components){
        g.theme=m.theme;arrange(g,styleFor,title,rect,true);
        const xs=g.nodes.map(n=>n.x),ys=g.nodes.map(n=>n.y);
        g.x=Math.min(...xs);g.y=Math.min(...ys);
        g.w=Math.max(...xs)-g.x+step;g.h=Math.max(...g.nodes.map(n=>n.y+height.get(n.id)))-g.y+132;
        total+=g.w*g.h
      }
      const limit=Math.sqrt(total*1.65);let x=0,y=0,row=0;
      for(const g of components){
        if(x&&x+g.w>limit){x=0;y+=row;row=0}
        for(const n of g.nodes){n.x+=x-g.x;n.y+=y-g.y}
        x+=g.w;row=Math.max(row,g.h)
      }
      return
    }
  }
  const roots=m.nodes.filter(n=>!nodes.has(n.parent)),base=new Map();
  for(const r of roots)if(!base.has(r.id)){
    const queue=[r];base.set(r.id,0);
    for(const n of queue)for(const id of near.get(n.id)){
      const o=nodes.get(id);
      if(!base.has(id)&&!nodes.has(o.parent)){base.set(id,base.get(n.id)+1);queue.push(o)}
    }
  }
  const side=new Map();
  for(const n of m.nodes){
    const chain=[];let o=n;
    while(o&&!base.has(o.id)&&chain.length<=m.nodes.length){chain.push(o);o=nodes.get(o.parent)}
    while(chain.length){
      const t=chain.pop(),d=side.get(t.parent)||t.side||1;
      side.set(t.id,d);base.set(t.id,(base.get(t.parent)||0)+d)
    }
    const key=base.get(n.id);
    if(!layers.has(key))layers.set(key,[]);
    layers.get(key).push(n)
  }
  const order=[...layers.keys()].sort((a,b)=>a-b);
  function stack(k){
    const list=layers.get(k),h=list.reduce((sum,n)=>sum+height.get(n.id)+80,0);
    let y=-h/2;
    for(const n of list){pos.set(n.id,y+height.get(n.id)/2);y+=height.get(n.id)+80}
  }
  for(const k of order)stack(k);
  // Alternating barycentric sweeps keep sibling groups close to their neighbours.
  for(let i=0;i<4;i++)for(const k of (i%2?[...order].reverse():order)){
    const score=new Map();
    for(const n of layers.get(k)){
      const ids=near.get(n.id).filter(id=>i%2?base.get(id)>k:base.get(id)<k);
      score.set(n.id,ids.length?ids.reduce((sum,id)=>sum+pos.get(id),0)/ids.length:pos.get(n.id))
    }
    layers.get(k).sort((a,b)=>score.get(a.id)-score.get(b.id));stack(k)
  }
  // Only accept adjacent swaps that strictly reduce crossings on the two
  // neighbouring layers. Keep the work bounded for dense, highly linked hubs.
  const rank=new Map();
  for(const list of layers.values())list.forEach((n,i)=>rank.set(n.id,i));
  for(let pass=0;pass<4;pass++){
    let changed=false;
    for(const k of order){
      const list=layers.get(k);
      for(let i=1;i<list.length;i++){
        const a=list[i-1],b=list[i],left=near.get(a.id),right=near.get(b.id);
        if(left.length*right.length>1024)continue;
        let gain=0;
        for(const x of left){
          const layer=base.get(x);
          if(Math.abs(layer-k)!==1)continue;
          for(const y of right)if(base.get(y)===layer)gain+=Math.sign(rank.get(x)-rank.get(y))
        }
        if(gain>0){
          list[i-1]=b;list[i]=a;rank.set(b.id,i-1);rank.set(a.id,i);changed=true
        }
      }
    }
    if(!changed)break
  }
  for(const k of order)stack(k);
  for(const n of m.nodes){n.x=base.get(n.id)*step;n.y=Math.round(pos.get(n.id)-height.get(n.id)/2)}
}
function check(v,title,styleFor,luminance){
  const m=v.m,issues=[],has=p=>v.app.vault.getAbstractFileByPath(p);
  const keys=new Set([...m.nodes,...m.edges,...m.pins,...m.frames||[]].map(n=>n.id));
  const add=(name,detail,node)=>issues.push({name,detail,node});
  for(const n of m.nodes){
    if(!has(n.path))add(title(n),'Markdown-Seite fehlt',n);
    if(n.image&&!has(n.image))add(title(n),'Bild fehlt',n);
    if(n.linkedMap&&!v.p.data.maps.some(a=>a.id===n.linkedMap))add(title(n),'Verknüpfte Karte fehlt',n)
  }
  for(const e of m.edges)if(!keys.has(e.a)||!keys.has(e.b))add(e.label||'Verbindung','Ein Endpunkt fehlt');
  if(styleFor&&luminance){
    for(const n of m.nodes)if(title(n).length>110)add(title(n),'Langen Titel für den Vortrag prüfen',n);
    for(const e of m.edges)if(!e.tree&&!e.label?.trim()){
      const endpoints=[e.a,e.b].map(k=>m.nodes.find(n=>n.id===k));
      if(endpoints.every(Boolean))add(endpoints.map(title).join(' · '),'Querverbindung ohne Beschriftung',e)
    }
    const labels=[];
    for(const t of [...m.nodes,...m.pins,...m.edges.filter(e=>e.label)]){
      const s=styleFor(m,t),name=t.path?title(t):t.label||t.text||'Zettel';
      if(!(t.image&&t.hideCaption)&&[s.fg,s.bg].every(c=>/^#[0-9a-f]{6}$/i.test(c))){
        const a=luminance(s.fg)+.05,b=luminance(s.bg)+.05;
        if(Math.max(a,b)/Math.min(a,b)<(s.size>=24||s.bold&&s.size>=19?3:4.5))add(name,'Schwacher Textkontrast',t)
      }
      const p=v.curves.get(t.id)?.label,box=v.edgeBoxes.get(t.id);
      if(!p||!box)continue;
      const r={x:p.x-box.w/2,y:p.y-box.h/2,w:box.w,h:box.h};
      const overlap=b=>b.x<r.x+r.w&&r.x<b.x+b.w&&b.y<r.y+r.h&&r.y<b.y+b.h;
      if(labels.some(overlap)||[...v.rect.values(),...v.pinRects.values()].some(overlap))add(name,'Beschriftung überschneidet ein Objekt',t);
      labels.push(r)
    }
    for(const el of v.world?.querySelectorAll('[data-key] > .kk-text')||[]){
      if(el.clientWidth&&el.scrollWidth>el.clientWidth+2){
        const id=el.parentElement.dataset.key,n=m.nodes.find(n=>n.id===id);
        add(n?title(n):'Text','Text breiter als das Objekt',n)
      }
    }
  }
  for(const shot of m.shots||[]){
    if(shot.keys.some(k=>!keys.has(k)))add(shot.name,'Ziel der Ansicht fehlt');
    const r=shot.keys.length?v.shotBox(shot.keys):shot.bounds;
    if(!r||!(r.w>0&&r.h>0)){add(shot.name,'Kein sichtbarer Bereich');continue}
    const visible=[...v.rect.values(),...v.pinRects.values(),...v.frameBoxes.values()].filter(b=>b.x+b.w>r.x&&b.x<r.x+r.w&&b.y+b.h>r.y&&b.y<r.y+r.h);
    if(!shot.keys.length&&!visible.length)add(shot.name,'Leerer Ausschnitt');
    else if(!shot.keys.length&&visible.some(b=>b.x<r.x||b.x+b.w>r.x+r.w||b.y<r.y||b.y+b.h>r.y+r.h))add(shot.name,'Objekt am Bildrand angeschnitten');
    if(Math.min(v.area.clientWidth/r.w,v.area.clientHeight/r.h)<.48)add(shot.name,'Schrift könnte sehr klein erscheinen')
  }
  if(!m.nodes.length&&!m.pins.length)add('Leere Karte','Noch keine Inhalte für die Präsentation.');
  return issues
}
module.exports={arrange,check};
