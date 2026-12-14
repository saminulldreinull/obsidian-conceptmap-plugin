'use strict';
// Resolve visible inputs before reading any image files. No bounding-box
// cropping of the whole graph: excluded objects must never enter the export.
function select(v,mode){
  const m=v.m;
  if(!mode||mode==='all')return v;
  const ids=new Set(v.pickedKeys());
  const frame=m.frames?.find(g=>g.id===v.activeFrame);
  if(frame){
    ids.add(frame.id);
    for(const k of frame.keys)ids.add(k);
    if(frame.area){
      const a=frame.area;
      for(const [k,r] of [...v.rect,...v.pinRects])if(r.x>=a.x&&r.y>=a.y&&r.x+r.w<=a.x+a.w&&r.y+r.h<=a.y+a.h)ids.add(k)
    }
  }
  if(mode==='branch'){
    if(!v.node)throw Error('Zuerst einen Startknoten wählen.');
    const children=new Map();
    for(const n of m.nodes){
      if(!children.has(n.parent))children.set(n.parent,[]);
      children.get(n.parent).push(n.id)
    }
    for(const k of ids)for(const child of children.get(k)||[])ids.add(child)
  }
  const edges=m.edges.filter(e=>ids.has(e.id)||ids.has(e.a)&&ids.has(e.b));
  for(const e of edges){ids.add(e.id);ids.add(e.a);ids.add(e.b)}
  if(!ids.size)throw Error('Die Auswahl ist leer.');
  const pins=m.pins.filter(p=>ids.has(p.id)||mode==='branch'&&ids.has(p.anchor)).map(p=>({
    ...p,anchor:ids.has(p.anchor)?p.anchor:null,extraAnchors:p.extraAnchors?.filter(id=>ids.has(id))
  }));
  return {area:v.area,app:v.app,rect:v.rect,curves:v.curves,pinRects:v.pinRects,frameBoxes:v.frameBoxes,edgeBoxes:v.edgeBoxes,
    surfaceKey:m,m:{...m,nodes:m.nodes.filter(n=>ids.has(n.id)),edges,pins,frames:m.frames?.filter(f=>ids.has(f.id))}}
}
module.exports={select};
