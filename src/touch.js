'use strict';
// A single contact keeps the existing tap/drag behaviour. The second
// cancels the tentative drag and owns both pointers until all fingers lift.
function install(v){
  const area=v.area,points=new Map();
  let initial=null,pinching=false;
  function geometry(){
    const [a,b]=points.values(),r=area.getBoundingClientRect();
    return {x:(a.x+b.x)/2-r.left,y:(a.y+b.y)/2-r.top,gap:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))}
  }
  function begin(){
    const p=geometry();
    initial={...p,z:v.z,worldX:(p.x-v.ox)/v.z,worldY:(p.y-v.oy)/v.z}
  }
  function stop(e){e.preventDefault();e.stopImmediatePropagation()}
  area.addEventListener('pointerdown',e=>{
    if(e.pointerType!=='touch'||v.editing||v.busy||v.playback||v.live?.dirty||e.target.closest('button,input,textarea,.kk-mini,.kk-tools,.kk-foot,.kk-flyout'))return;
    points.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(!pinching&&points.size<2)return;
    stop(e);
    if(!pinching){
      pinching=true;
      const first=points.keys().next().value;
      area.onpointercancel?.({type:'pointercancel',pointerId:first});
      v.lastTap=null;v.pauseMapTools()
    }
    for(const id of points.keys())if(!area.hasPointerCapture?.(id))area.setPointerCapture?.(id);
    if(points.size===2)begin()
  },true);
  area.addEventListener('pointermove',e=>{
    if(!points.has(e.pointerId))return;
    points.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(!pinching)return;
    stop(e);
    if(points.size!==2)return;
    const p=geometry();
    v.z=Math.max(.12,Math.min(2.5,initial.z*p.gap/initial.gap));
    v.ox=p.x-v.z*initial.worldX;v.oy=p.y-v.z*initial.worldY;
    v.pauseMapTools();v.transform()
  },true);
  function finish(e){
    if(!points.delete(e.pointerId)||!pinching)return;
    stop(e);
    if(points.size===2)begin();
    if(!points.size){initial=null;pinching=false;v.pauseMapTools()}
  }
  for(const name of ['pointerup','pointercancel','lostpointercapture'])area.addEventListener(name,finish,true)
}
module.exports={install};
