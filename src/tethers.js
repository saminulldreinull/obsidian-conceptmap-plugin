'use strict';
// Store a signed, relative bend per sticky connection, independent of screen zoom.
function bend(pin,id,p,q){
  const k=pin.tethers?.find(t=>t.id===id)?.bend;
  if(!Number.isFinite(k))return;
  const x=(p.x+q.x)/2-(q.y-p.y)*k,y=(p.y+q.y)/2+(q.x-p.x)*k;
  return 'M '+p.x+' '+p.y+' Q '+x+' '+y+' '+q.x+' '+q.y
}
function repair(m,rect,curves,pinPos){
  const live=new Set([...m.nodes,...m.edges].map(t=>t.id));
  for(const p of m.pins){
    if(p.extraAnchors)p.extraAnchors=p.extraAnchors.filter(k=>live.has(k));
    if(p.tethers)p.tethers=p.tethers.filter(t=>live.has(t.id));
    if(!p.anchor||live.has(p.anchor))continue;
    const pos=pinPos(p,rect,curves);
    delete p.anchor;
    const next=p.extraAnchors?.shift();
    if(next)p.anchor=next;
    const origin=pinPos({...p,x:0,y:0},rect,curves);
    p.x=pos.x-origin.x;p.y=pos.y-origin.y
  }
}
module.exports={bend,repair};
