'use strict';
const {bend}=require('./tethers');
const {select}=require('./scope');
const esc=value=>String(value).replace(/[&<>"'\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'})[c]||'');
const ink=(c,fallback='#333333')=>/^#[0-9a-f]{6}$/i.test(c)?c:fallback;
function base64(bytes){
  let str='';
  for(let i=0;i<bytes.length;i+=16384)str+=String.fromCharCode(...bytes.subarray(i,i+16384));
  return btoa(str)
}
function download(doc,blob,name){
  const a=doc.createElement('a'),win=doc.defaultView;
  a.href=win.URL.createObjectURL(blob);a.download=name;doc.body.appendChild(a);a.click();a.remove();
  win.setTimeout(()=>win.URL.revokeObjectURL(a.href),60000)
}
function validateSVG(source,win){
  const tree=new win.DOMParser().parseFromString(source,'image/svg+xml');
  const elements=new Set(['svg','text','rect','polygon','path','image']);
  for(const node of tree.querySelectorAll('*')){
    if(!elements.has(node.tagName))throw Error('Unerwartetes SVG-Element.');
    for(const attr of node.attributes){
      if(/^on|^style$|^src|^xml:base/i.test(attr.name)||/url\s*\(/i.test(attr.value)||
         /href$/i.test(attr.name)&&!/^data:image\/(png|jpeg|webp|gif|avif);base64,[A-Za-z0-9+\/=]+$/.test(attr.value))
        throw Error('Ungültiges SVG-Attribut.')
    }
  }
  if(tree.documentElement.tagName!=='svg'||source.includes('<?')||source.includes('<!'))throw Error('Ungültige Grafik.')
}
function wrap(text,max,measure){
  const result=[];
  for(const line of String(text).split('\n')){
    let row='';
    for(const word of line.split(/(\s+)/)){
      if(row&&measure(row+word)>max){result.push(row.trimEnd());row=''}
      for(const ch of word){
        if(!row&&!ch.trim())continue;
        if(row&&measure(row+ch)>max){result.push(row);row=''}
        row+=ch
      }
    }
    result.push(row)
  }
  return result
}
async function art(v,{title,styleFor,surfaceFor,tipAngles,mediaPath},publicView=false){
  const m=v.m,doc=v.area.ownerDocument,ctx=doc.createElement('canvas').getContext('2d');
  const paper=ink(surfaceFor.get(v.surfaceKey||m)?.paper,'#ffffff');
  const fg=surfaceFor.get(v.surfaceKey||m)?.dark?'#dce1ea':'#393c44';
  const lines=[],nodes=[],labels=[],frames=[],images=[];
  let x=Infinity,y=Infinity,x2=-Infinity,y2=-Infinity;
  function extend(a,b,w=0,h=0){
    x=Math.min(x,a);y=Math.min(y,b);x2=Math.max(x2,a+w);y2=Math.max(y2,b+h)
  }
  function card(t,r,text,out){
    const s=styleFor(m,t);
    if(![s.size,s.width,s.radius,s.pad,r.x,r.y,r.w,r.h].every(Number.isFinite))throw Error('Ungültige Größe oder Position.');
    const w=r.w,font=(s.italic?'italic ':'')+(s.bold?'700 ':'400 ')+s.size+'px Arial, sans-serif';
    ctx.font=font;
    const rows=t.hideCaption&&t.image?[]:wrap(String(text).split('\n').map(l=>s.list?'• '+l:l).join('\n'),Math.max(4,w-2*s.pad),s=>ctx.measureText(s).width);
    const line=s.size*1.32,h=Math.max(r.h,rows.length*line+s.pad*2+(t.image?40:0)),left=r.x,top=r.y;
    extend(left,top,w,h);
    out.push('<rect x="'+left+'" y="'+top+'" width="'+w+'" height="'+h+'" rx="'+s.radius+'" fill="'+ink(s.bg,paper)+'" stroke="'+ink(s.border)+'" stroke-width="'+(t.a?0:s.width)+'"/>');
    const space=t.image?h-rows.length*line-2*s.pad:0;
    if(t.image){
      const file=mediaPath(t.image)&&v.app.vault.getAbstractFileByPath(t.image);
      if(!file)throw Error('Fehlendes Bild bei „'+title(t)+'“. Bitte Präsentationsprüfung öffnen.');
      images.push({file,index:out.length,out});out.push('<image x="'+(left+s.pad)+'" y="'+(top+s.pad)+'" width="'+(w-2*s.pad)+'" height="'+space+'" preserveAspectRatio="xMidYMid meet" ')
    }
    const align=({left:'start',right:'end'})[s.align]||'middle',tx=left+(align==='middle'?w/2:align==='start'?s.pad:w-s.pad);
    const ty=top+(h+space-line*rows.length)/2+s.size;
    for(const [i,l] of rows.entries())out.push('<text x="'+tx+'" y="'+(ty+i*line)+'" text-anchor="'+align+'" fill="'+ink(s.fg,fg)+'" font-family="Arial, Helvetica, sans-serif" font-size="'+s.size+'" font-weight="'+(s.bold?'700':'400')+'" font-style="'+(s.italic?'italic':'normal')+'" text-decoration="'+((s.underline?'underline ':'')+(s.strike?'line-through':'')||'none')+'">'+esc(l)+'</text>')
  }
  for(const g of m.frames||[]){
    const r=v.frameBoxes.get(g.id);if(!r)continue;
    extend(r.x,r.y-24,Math.max(r.w,g.name.length*11),r.h+24);
    frames.push('<rect x="'+r.x+'" y="'+r.y+'" width="'+r.w+'" height="'+r.h+'" rx="12" stroke="'+fg+'" fill="'+fg+'" fill-opacity=".035" stroke-opacity=".5"/><text x="'+r.x+'" y="'+(r.y-6)+'" fill="'+fg+'" font-size="16">'+esc(g.name)+'</text>')
  }
  for(const n of m.nodes)if(v.rect.has(n.id))card(n,v.rect.get(n.id),title(n),nodes);
  for(const e of m.edges){
    const c=v.curves.get(e.id);if(!c)continue;
    const s=styleFor(m,e),color=ink(s.border,fg);
    for(let i=0;i<=80;i++){const p=c.at(i/80);extend(p.x,p.y)}
    lines.push('<path d="'+esc(c.shaft)+'" fill="none" stroke="'+color+'" stroke-width="'+s.width+'" stroke-linecap="round"'+(c.dashes?' stroke-dasharray="'+c.dashes.pattern+'" pathLength="'+c.dashes.length+'"':'')+'/>');
    const tip=(p,k)=>lines.push('<polygon points="'+esc(c.points)+'" fill="'+color+'" transform="translate('+p.x+' '+p.y+') rotate('+tipAngles[k]+')"/>');
    if(c.headA)tip(c.p,c.start);if(c.headB)tip(c.q,c.end);
    if(e.label){
      ctx.font=s.size+'px Arial, sans-serif';
      const b=v.edgeBoxes.get(e.id),w=b?.w>40?b.w:Math.min(s.span,ctx.measureText(e.label).width+2*s.pad+8),h=b?.h||24;
      card(e,{x:c.label.x-w/2,y:c.label.y-h/2,w,h},e.label,labels)
    }
  }
  if(!publicView)for(const p of m.pins){
    const r=v.pinRects.get(p.id);if(!r||!p.text)continue;
    for(const id of [p.anchor,...p.extraAnchors||[]]){
      const a=v.rect.get(id),point=a?{x:a.x+a.w/2,y:a.y+a.h/2}:v.curves.get(id)?.label;
      if(point){
        const q={x:r.x+r.w/2,y:r.y+r.h/2};
        const d=bend(p,id,point,q)||'M '+point.x+' '+point.y+' L '+q.x+' '+q.y;
        lines.push('<path d="'+esc(d)+'" stroke="'+fg+'" stroke-dasharray="6 4" fill="none"/>')
      }
    }
    card(p,r,p.text,labels)
  }
  if(!isFinite(x))throw Error('Keine sichtbaren Inhalte.');
  const width=Math.ceil(x2-x+96),height=Math.ceil(y2-y+96);
  const prefix='<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="'+height+'" viewBox="'+(x-48)+' '+(y-48)+' '+width+' '+height+'" font-family="sans-serif"><rect x="'+(x-48)+'" y="'+(y-48)+'" width="'+width+'" height="'+height+'" fill="'+paper+'"/>';
  let bytes=0;
  for(const {file,out,index} of images){
    if((bytes+=file.stat.size)>40000000)throw Error('Mehr als 40 MB Bilddaten. Bitte den Fokusmodus nutzen.');
    const type=file.extension.toLowerCase().replace(/^jpg$/,'jpeg');
    out[index]+='href="data:image/'+type+';base64,'+base64(new Uint8Array(await v.app.vault.readBinary(file)))+'"/>'
  }
  const source=prefix+[...frames,...lines,...nodes,...labels].join('')+'</svg>';
  validateSVG(source,doc.defaultView);
  return {width,height,source}
}
// Each page has an independent image stream. Number objects in write order
// so cross-reference offsets remain correct with arbitrary binary JPEGs.
function pagesPDF(pages){
  if(!pages.length)throw Error('Keine Seiten für PDF.');
  const parts=[],offsets=[],enc=new TextEncoder();let size=0;
  const put=t=>{const b=typeof t==='string'?enc.encode(t):t;parts.push(b);size+=b.length};
  const obj=(n,t)=>{offsets.push(size);put(n+' 0 obj\n'+t)};
  put('%PDF-1.4\n%âãÏÓ\n');
  obj(1,'<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
  obj(2,'<< /Type /Pages /Count '+pages.length+' /Kids ['+pages.map((_,i)=>(3+i*3)+' 0 R').join(' ')+'] >>\nendobj\n');
  for(const [i,{jpeg,w,h}] of pages.entries()){
    const n=3+i*3,scale=Math.min(1,1440/Math.max(w,h)),a=+(w*scale).toFixed(3),b=+(h*scale).toFixed(3);
    obj(n,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+a+' '+b+'] /Resources << /XObject << /Im '+(n+1)+' 0 R >> >> /Contents '+(n+2)+' 0 R >>\nendobj\n');
    obj(n+1,'<< /Type /XObject /Subtype /Image /Width '+w+' /Height '+h+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+jpeg.length+' >>\nstream\n');
    put(jpeg);put('\nendstream\nendobj\n');
    const draw='q '+a+' 0 0 '+b+' 0 0 cm /Im Do Q\n';
    obj(n+2,'<< /Length '+draw.length+' >>\nstream\n'+draw+'endstream\nendobj\n')
  }
  const start=size,count=offsets.length+1;put('xref\n0 '+count+'\n0000000000 65535 f \n');
  for(const offset of offsets)put(String(offset).padStart(10,'0')+' 00000 n \n');
  put('trailer\n<< /Size '+count+' /Root 1 0 R >>\nstartxref\n'+start+'\n%%EOF\n');
  return new Blob(parts,{type:'application/pdf'})
}
function pdf(jpeg,w,h){return pagesPDF([{jpeg,w,h}])}
async function encode(doc,{width,height,source},format){
  const blob=new Blob([source],{type:'image/svg+xml;charset=utf-8'});
  if(format==='svg')return blob;
  const canvas=doc.createElement('canvas'),win=doc.defaultView,img=new win.Image();
  const scale=Math.min(2,12000/Math.max(width,height),Math.sqrt(32000000/(width*height)));
  canvas.width=Math.max(1,Math.round(width*scale));canvas.height=Math.max(1,Math.round(height*scale));
  const url=win.URL.createObjectURL(blob);
  try{img.src=url;await img.decode();canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height)}
  finally{win.URL.revokeObjectURL(url)}
  const data=await new Promise(resolve=>canvas.toBlob(resolve,format==='png'?'image/png':'image/jpeg',.97));
  if(!data)throw Error('Rasterbild zu groß. Bitte SVG wählen.');
  const w=canvas.width,h=canvas.height;canvas.width=canvas.height=1;
  if(format==='png')return data;
  const jpeg=new Uint8Array(await data.arrayBuffer());
  return format==='page'?{jpeg,w,h}:pdf(jpeg,w,h)
}
async function frameBook(v,api){
  const doc=v.area.ownerDocument,map=v.m,frames=(map.frames||[]).filter(f=>v.frameBoxes.has(f.id));
  if(!frames.length)throw Error('Kein sichtbarer Frame.');
  const pages=[],stamp=JSON.stringify(map);
  let size=0;
  for(const f of frames){
    const view=select({m:map,activeFrame:f.id,pickedKeys:()=>[],area:v.area,app:v.app,rect:v.rect,curves:v.curves,pinRects:v.pinRects,frameBoxes:v.frameBoxes,edgeBoxes:v.edgeBoxes},'selection');
    const page=await encode(doc,await art(view,api),'page');
    if(v.m!==map||stamp!==JSON.stringify(map))throw Error('Karte geändert. Export erneut starten.');
    if((size+=page.jpeg.length)>120000000)throw Error('Mehr als 120 MB. Bitte Frames einzeln ausgeben.');
    pages.push(page)
  }
  return pagesPDF(pages)
}
async function exportFile(v,format,api,scope='all'){
  const doc=v.area.ownerDocument,name=v.m.name.replace(/[\\/:*?"<>|]/g,'-').slice(0,80)||'Karte';
  try{
    const book=format==='frames';
    const blob=book?await frameBook(v,api):await encode(doc,await art(select(v,scope),api),format);
    const filename=name+(book?' - Frames.pdf':(scope==='all'?'':scope==='branch'?' - Zweig':' - Auswahl')+'.'+format);
    if(api.mobile){
      const saved=await v.app.vault.createBinary('Export-'+api.id()+'-'+filename,await blob.arrayBuffer());
      new api.Notice('Gespeichert unter '+saved.path)
    }else download(doc,blob,filename)
  }catch(e){new api.Notice('Export fehlgeschlagen. '+e.message)}
}
module.exports={download,wrap,art,pdf,pagesPDF,encode,exportFile,frameBook};
