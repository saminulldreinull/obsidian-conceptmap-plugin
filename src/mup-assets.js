'use strict';
// A template keeps imported markup inert. Only the editor's text model leaves it.
function richNote(note,doc,encode){
  const fallback=String(note?.text||'');
  if(note?.html&&doc&&encode&&typeof note.html==='string'&&note.html.length<1000000){
    const t=doc.createElement('template');t.innerHTML=note.html;
    for(const n of t.content.querySelectorAll('script,style,svg,iframe,object,form,template,link,meta,noscript'))n.remove();
    const clean=s=>s.replace(/\s+/g,'');
    if(t.content.textContent.trim()&&(!fallback.trim()||clean(fallback)===clean(t.content.textContent)))return encode(t.content)
  }
  return fallback.trim()?fallback.split(/\r?\n/).map(line=>({tag:'div',kids:[line]})):null
}
function embedded(a,resources,detect){
  const ref=a.icon?.url||a.icon?.src||a.image?.url||a.image?.src||a.image||a.icon||a.attachment?.content;
  if(typeof ref!=='string'||!detect)return;
  const key=ref.replace(/^internal:\/\//,'');
  const data=Object.hasOwn(resources,key)?resources[key]:ref;
  const match=typeof data==='string'&&data.match(/^data:image\/(png|jpe?g|gif|webp|avif);base64,([A-Za-z0-9+/]+=*)$/i);
  if(!match||match[2].length>12000000)return;
  try{
    const bytes=Uint8Array.from(atob(match[2]),c=>c.charCodeAt(0));
    const ext=detect(bytes.buffer);
    if(ext===match[1].toLowerCase().replace('jpeg','jpg'))return {bytes:bytes.buffer,ext}
  }catch{}
}
function graphLinks(plan){
  const pages=new Map(plan.map.nodes.map((n,i)=>[n.id,plan.pages[i]])),links=new Map();
  for(const e of plan.map.edges){
    const dir=e.style.ends;
    for(const [a,b] of dir==='both'?[[e.a,e.b],[e.b,e.a]]:dir==='start'?[[e.b,e.a]]:[[e.a,e.b]]){
      const target=pages.get(b).path.slice(0,-3);
      if(!links.has(a))links.set(a,new Set());
      const name=(e.label||(e.tree?'Unterthema':'Bezug')).replace(/[\r\n]+/g,' ').replace(/([\\\x60*_{}[\]()<>!|#])/g,'\\$1');
      links.get(a).add('- '+name+(dir==='none'?' — ':' → ')+'[['+target+']]')
    }
  }
  for(const [id,lines] of links)pages.get(id).text+='\n'+[...lines].join('\n')+'\n'
}
module.exports={richNote,embedded,graphLinks};
