'use strict';
const {uiText}=require('./locale');
function preview(v,map,root,{el,svg,title,styleFor,paths}){
  const scene=svg(root,'svg',{class:'kk-portalmap',role:'group','aria-label':uiText('Vorschau ')+map.name});
  const rect=new Map(map.nodes.map(n=>[n.id,{x:n.x,y:n.y,w:styleFor(map,n).span,h:68}]));
  if(!rect.size){scene.remove();el(root,'p','labhelp',uiText('Die Detailkarte ist noch leer.'));return}
  const boxes=[...rect.values()],x=Math.min(...boxes.map(r=>r.x)),y=Math.min(...boxes.map(r=>r.y));
  scene.setAttribute('viewBox',[x-20,y-25,Math.max(...boxes.map(r=>r.x+r.w))-x+40,Math.max(...boxes.map(r=>r.y+r.h))-y+50].join(' '));
  for(const c of paths(map,rect).values())svg(scene,'path',{d:c.path,stroke:'currentColor',opacity:.6,fill:'none','stroke-width':3});
  const search=el(root,'input','labfield');search.type='search';search.placeholder=uiText('In Detailkarte springen …');search.setAttribute('aria-label',search.placeholder);
  const hits=el(root,'div');
  const visit=n=>{if(v.p.data.maps.includes(map))v.goToMap(map,n.id)};
  const controls=[];
  for(const n of map.nodes){
    const s=styleFor(map,n),r=rect.get(n.id),name=title(n);
    const group=svg(scene,'g',{role:'button','aria-label':name,tabindex:map.nodes.length<=20?0:-1});
    svg(group,'title').textContent=name;
    const color=(key,fallback)=>/^#[\da-f]{6}$/i.test(s[key])?s[key]:fallback;
    svg(group,'rect',{x:r.x,y:r.y,rx:10,fill:color('bg','#ffffff'),stroke:color('border','#777777'),'stroke-width':3,width:r.w,height:r.h});
    const label=svg(group,'text',{x:r.x+r.w/2,y:r.y+8+34,'font-size':21,'text-anchor':'middle',fill:color('fg','#222222')});
    label.textContent=name.length>15?name.slice(0,14)+'…':name;
    group.onclick=()=>visit(n);
    group.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();visit(n)}};
    controls.push({group,n,name})
  }
  search.oninput=()=>{
    hits.replaceChildren();
    const q=search.value.trim().toLowerCase();
    for(const {group,n,name} of controls){
      const match=name.toLowerCase().includes(q);
      group.style.opacity=match?'1':'.2';
      if(q&&match&&hits.childElementCount<12){
        const b=el(hits,'button','labrow',name);b.onclick=()=>visit(n)
      }
    }
  };
  search.onkeydown=e=>{if(e.key==='Enter')hits.firstChild?.click()}
}
module.exports={preview};
