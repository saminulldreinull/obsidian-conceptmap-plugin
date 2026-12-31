'use strict';
const {uiText}=require('./locale');
const {Plugin, ItemView, Notice, TFile, setIcon, Scope} = require('obsidian');
const {scopedModal,focusKey,fieldKey}=require('./interface');
const Modal=scopedModal(require('obsidian').Modal),FuzzySuggestModal=scopedModal(require('obsidian').FuzzySuggestModal);
const {PageMirror}=require('./pages');
const locker=require('./locker');
const documents=require('./documents');
const lifecycle=require('./lifecycle');
const gridMenu=require('./grid');
const deckRelations=require('./deck-relations');
const objectMenu=require('./object-menu');
const strips=require('./strips');
const registerNavigation=require('./navigation');
const preferences=require('./preferences');
const drafts=require('./drafts');
const comparison=require('./compare');
const reconciliation=require('./merge');
function showComparison(app,left,right,labels,action){
  const api={Modal,el,svg,btn,paths,pinPos,styleFor,title,noteText,tipAngles};
  return comparison.show(app,structuredClone(left),structuredClone(right),labels,api,action)
}
const {renderChat}=require('./chat');
const brief=require('./brief');
const properties=require('./properties');
const schedule=require('./schedule');
const TYPE = 'konzeptkarten-editor', W = 212, H = 68, DX = 390, DY = 154;
const id = () => crypto.randomUUID().replaceAll('-','').slice(0,16);
const title = n => n.alias || n.path.split('/').pop().replace(/\.md$/i,'');
const blank = name => ({id:id(), name, nodes:[], edges:[],theme:{
  node:{bg:'#ffffff',fg:'#343431',border:'#d7d7d3',width:1,radius:7,bold:false,shadow:1},
  root:{bg:'#e9f2ee',fg:'#224b40',border:'#b8d5c9',bold:true},
  edge:{border:'#949693',fg:'#555854',radius:4,width:1.5},
  pin:{bg:'#fdf3d5',fg:'#65512b',border:'#efe0b3',radius:5,shadow:0}
}});
function el(parent, tag, cls, value) {
  const x = parent.ownerDocument.createElement(tag);
  if(cls) x.className = 'kk-'+cls;
  if(value != null) x.textContent = value;
  parent.appendChild(x); return x;
}
function btn(p, label, action, hint) {
  const b = el(p,'button','btn',label); b.type='button'; b.title=hint||label;
  b.onclick=e=>{e.stopPropagation(); action(e)}; return b;
}
function childIndex(m){
  const children=new Map();
  for(const a of m.nodes)if(a.parent){
    if(!children.has(a.parent))children.set(a.parent,[]);
    children.get(a.parent).push(a.id)
  }
  return children
}
function descendants(m,n,children=childIndex(m)){
  const keys=new Set([n.id]);
  for(const key of keys)for(const child of children.get(key)||[])keys.add(child);
  return keys
}
function visible(m) {
  if(!m.nodes.some(n=>n.fold))return m.nodes.slice();
  const children=childIndex(m),hidden=new Set();
  for(const n of m.nodes)if(n.fold)for(const child of children.get(n.id)||[])hidden.add(child);
  for(const key of hidden)for(const child of children.get(key)||[])hidden.add(child);
  return m.nodes.filter(n=>!hidden.has(n.id));
}
function navigate(m,n,key,available=visible(m)){
  const [dx,dy]={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[key];
  let best=n,score=Infinity;
  for(const o of available) {
    const x=o.x-n.x,y=o.y-n.y,d=x*dx+y*dy,t=Math.abs(x*dy-y*dx);
    if(d>0.1 && d+2.5*t<score){score=d+2.5*t;best=o}
  }
  return best;
}
function attach(m,n,parent) {
  if(!parent) return;
  if(descendants(m,n).has(parent.id))throw Error('Zyklus in der Hierarchie');
  n.parent=parent.id; parent.fold=false;
  m.edges.push({id:id(),a:parent.id,b:n.id,label:'',tree:true});
}
// The map owns geometry and formatting. Files stay independent of this view.
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
const point=(x,y)=>({x,y});
const plus=(a,b)=>point(a.x+b.x,a.y+b.y);
const minus=(a,b)=>point(a.x-b.x,a.y-b.y);
const mul=(a,s)=>point(a.x*s,a.y*s);
const mix=(a,b,t)=>plus(mul(a,1-t),mul(b,t));
const center=r=>point(r.x+r.w/2,r.y+r.h/2);
const kind=t=>t?.path?'node':t?.a?'edge':t?'pin':'canvas';
const ink='#193447';
const defaults={
  node:{bg:'#ffffff',fg:ink,border:'#8db7b2',width:1.5,radius:14,pad:13,size:15,align:'center',bold:true,shadow:1,span:212},
  edge:{bg:'#f7faf9',fg:'#345763',border:'#62978e',width:2,radius:7,pad:5,size:12,align:'center',shadow:0,ends:'end',dash:'solid',route:'curve',span:152},
  pin:{bg:'#fff0b5',fg:'#584421',border:'#e4c978',width:0,radius:5,pad:11,size:13,align:'center',shadow:1,span:180}
};
// Derived view colors never enter the map, history or sync payload.
const surfaceFor=new WeakMap();
function paperMode(m){
  return m.theme?.surface||(m.theme?.paper&&m.theme.paper!=='#f7faf9'?'custom':'obsidian')
}
function luminance(hex){
  const rgb=hex.slice(1).match(/../g).map(s=>parseInt(s,16)/255)
    .map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
  return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722
}
const surfaceChoices=()=>[['system','System'],['light',uiText('Hell')],['dark',uiText('Dunkel')],
  ['obsidian','Obsidian'],['custom',uiText('Feste Farbe')]];
function canvasColors(view){
  const doc=view.area.ownerDocument,win=doc.defaultView,m=view.m;
  const draft=properties.drafts.get(m),custom=draft?.key==='paper';
  const mode=custom?'custom':paperMode(m);
  const darkOS=!!win.matchMedia?.('(prefers-color-scheme: dark)').matches;
  const nativeDark=doc.body.classList.contains('theme-dark')||(!doc.body.classList.contains('theme-light')&&darkOS);
  const useDark=mode==='system'?darkOS:mode==='obsidian'?nativeDark:mode==='dark';
  let paper=custom?draft.value:mode==='custom'?m.theme.paper:useDark?'#1e1e1e':'#ffffff';
  if(mode==='obsidian'){
    const c=win.getComputedStyle(doc.body).getPropertyValue('--background-primary').trim();
    if(/^#[a-f0-9]{6}$/i.test(c))paper=c;
    else if(/^rgba?\(/.test(c))paper='#'+c.match(/[\d.]+/g).slice(0,3).map(v=>Math.round(Number(v)).toString(16).padStart(2,'0')).join('')
  }
  if(!/^#[a-f0-9]{6}$/i.test(paper))paper='#ffffff';
  const dark=luminance(paper)<.18;
  surfaceFor.set(m,{dark,paper});
  return {mode,dark,paper}
}
function styleFor(m,t){
  const k=kind(t);
  // The host theme may change the canvas. Object defaults are taken from the
  // shared map, so a dark device cannot silently restyle an unformatted object.
  const surface=surfaceFor.get(m);
  const draft=properties.drafts.get(m);
  const fixed=draft?.key==='paper'||paperMode(m)==='custom';
  const dark=fixed&&!m.theme?.lockPalette&&!!surface?.dark,paper=surface?.paper;
  const root=k==='node'&&!t.parent;
  const auto=dark?(k==='node'?{bg:'#2d333b',fg:'#f0f3f6',border:'#739d9a'}:
    k==='edge'?{bg:paper,fg:'#f1f5f8',border:'#80c9bb'}:{bg:'#554325',fg:'#fff1bb',border:'#e4c978'}):{};
  // The accent belongs to controls and selection overlays only. Preserve
  // stored colours, including the original root preset, in every view.
  const override={...m.theme?.[k]};
  if(draft?.category===k&&draft.key!=='paper')override[draft.key]=draft.value;
  if(k==='edge'&&override.bg==='#f7faf9'&&!override.fixedFill&&paperMode(m)!=='custom')delete override.bg;
  const result={...defaults[k],...auto,...(k==='edge'&&!t.tree?{border:dark?'#c2a8f4':'#8667b0',dash:'dash'}:{}),
    ...override,...(root?{bg:'#155a55',fg:'#ffffff',border:dark?'#6ac9bc':'#155a55',...m.theme?.root}:{}),...t.style};
  const direct=draft?.target===t||draft?.category==='root'&&root&&!Object.hasOwn(t.style||{},draft.key);
  if(direct&&draft.key!=='paper')result[draft.key]=draft.value;
  if(!(direct&&draft.key==='fg')&&!t.style?.fg&&!(root?m.theme?.root:override)?.fg&&/^#[a-f0-9]{6}$/i.test(result.bg)&&/^#[a-f0-9]{6}$/i.test(result.fg)){
    const bg=luminance(result.bg)+.05,fg=luminance(result.fg)+.05;
    if(Math.max(bg,fg)/Math.min(bg,fg)<4.5)result.fg=bg>.229?'#000000':'#ffffff'
  }
  return result;
}
function migrate(m){
  m.pins??=[];m.theme??={};
  for(const t of [...m.nodes,...m.edges]){
    if(t.memo){m.pins.push({id:id(),anchor:t.id,text:t.memo,x:0,y:t.a?24:12});delete t.memo}
  }
}
function items(m){return [...m.nodes,...m.edges,...m.pins]}
function pinPos(p,rect,curves){
  const r=rect.get(p.anchor),c=curves.get(p.anchor);
  const a=r?point(r.x+r.w/2,r.y+r.h):c?c.label:point(0,0);
  return plus(a,p);
}
function remove(m,t,rect,curves){
  m.nodes=m.nodes.filter(n=>n!==t);
  for(const n of m.nodes)if(n.parent===t.id||(t.tree&&t.b===n.id))delete n.parent;
  m.edges=m.edges.filter(e=>e!==t&&e.a!==t.id&&e.b!==t.id);
  m.pins=m.pins.filter(p=>p!==t);
  tethers.repair(m,rect,curves,pinPos)
}
const analysis=require('./analysis');
const mediaIndex=require('./media');
const tethers=require('./tethers');
const archive=require('./archive');
const portal=require('./portal');
const touch=require('./touch');
const planning=require('./layout');
const output=require('./output');
const guest=require('./guest');
const discussion=require('./discussion');
const deckTools=require('./deck-tools');
const presenter=require('./presenter');
const story=require('./story');
const lesson=require('./lesson');
const graphPanel=require('./graph-panel');
const annotations=require('./annotations');
const search=require('./search');
const mindmup=require('./mindmup');
function layout(m,rect){planning.arrange(m,styleFor,title,rect)}
function kit(){return {noteText,mobile:!!require('obsidian').Platform?.isMobile,el,btn,id,iconButton,title,noteTitle,styleFor,surfaceFor,tipAngles,mediaPath,Modal,Notice,validateMap,encodeNote,rasterType}}
function add(m,path,parent,near,direction=1){
  const side=near?.side||direction;
  const n={id:id(),path,side,x:parent?parent.x+side*Math.max(DX,styleFor(m,parent).span+175):0,y:near?near.y+DY:parent?.y||0};
  while(m.nodes.some(o=>Math.abs(n.x-o.x)<Math.max(W,styleFor(m,o).span)+36&&Math.abs(n.y-o.y)<DY-1))n.y+=DY;
  m.nodes.push(n);attach(m,n,parent);return n;
}
const {port,nearest,vectors,originalBends,bendAt,rebaseBend,keepLegacyBends,tipAngles,connector,curve,paths}=require('./geometry')({point,plus,minus,mul,mix,clamp,center,styleFor});
function nativeCanvas(m,live=new Map()){
  const rect=new Map(m.nodes.map(n=>[n.id,live.get(n.id)||{x:n.x,y:n.y,w:styleFor(m,n).span,h:styleFor(m,n).minHeight||H}]));
  const curves=paths(m,rect);
  const nodes=m.nodes.map(n=>({id:n.id,type:'file',file:n.path,x:Math.round(n.x),y:Math.round(n.y),width:rect.get(n.id).w,height:Math.max(rect.get(n.id).h,100),color:styleFor(m,n).border}));
  const edges=m.edges.map(e=>{
    const c=curves.get(e.id),s=styleFor(m,e);
    return {id:e.id,fromNode:e.a,toNode:e.b,fromSide:c.start,toSide:c.end,fromEnd:['start','both'].includes(s.ends)?'arrow':'none',
      toEnd:['end','both'].includes(s.ends)?'arrow':'none',label:e.label||'',color:s.border}
  });
  for(const t of m.pins){
    const p=pinPos(t,rect,curves),s=styleFor(m,t);
    for(const source of [t.anchor,...t.extraAnchors||[]])if(rect.has(source))
      edges.push({id:id(),fromNode:source,toNode:t.id,fromEnd:'none',toEnd:'none',color:s.border});
    nodes.push({id:t.id,type:'text',color:s.bg,x:Math.round(p.x-s.span/2),y:Math.round(p.y),width:s.span,height:s.minHeight||Math.max(88,t.text.split('\n').length*22+36),text:t.text})
  }
  const groups=(m.frames||[]).filter(g=>g.area).map(({id,name,area:r})=>({
    id,type:'group',label:name,x:Math.round(r.x),y:Math.round(r.y),width:Math.round(r.w),height:Math.round(r.h)
  }));
  return {nodes:[...groups,...nodes],edges}
}
function linkPlan(m,app) {
  const files=new Map(m.nodes.map(n=>[n.id,app.vault.getAbstractFileByPath(n.path)])),result=new Map();
  for(const edge of m.edges){
    const a=files.get(edge.a),b=files.get(edge.b),dir=styleFor(m,edge).ends;
    if(!(a instanceof TFile)||!(b instanceof TFile)||a.extension!=='md'||b.extension!=='md')throw Error('Mindestens eine Notiz fehlt.');
    if(a.path===b.path)continue;
    const text=(edge.label||(edge.tree?'Unterthema':'Bezug')).replace(/[\r\n]+/g,' ');
    for(const [from,to] of dir==='both'?[[a,b],[b,a]]:dir==='start'?[[b,a]]:[[a,b]]){
      const line='- '+text+(dir==='none'?' — ':' → ')+app.fileManager.generateMarkdownLink(to,from.path);
      if(!result.has(from)) result.set(from,new Set());result.get(from).add(line)
    }
  }return result
}
function svg(parent,tag,attrs={}){
  const a=parent.ownerDocument.createElementNS('http://www.w3.org/2000/svg',tag);
  for(const [key,value] of Object.entries(attrs))a.setAttribute(key,value);
  parent.appendChild(a);return a;
}
// One set of samples for both the context toolbar and the style inspector.
const samples={
  ends:[['none','Keine'],['end','Zum Ziel'],['start','Zur Quelle'],['both','Beide']],
  align:[['left','Links'],['center','Zentriert'],['right','Rechts']],
  dash:[['solid','Durchgezogen'],['dash','Gestrichelt'],['dot','Gepunktet']],
  route:[['curve','Kurve'],['straight','Gerade']],
  shadow:[[0,'Aus'],[1,'Dezent'],[2,'Kräftig']]
};
function swatchIcon(parent,key,v){
  const pic=svg(parent,'svg',{viewBox:'0 0 36 22',width:36,height:22,class:'kk-sample','aria-hidden':'true',
    fill:'none',stroke:'currentColor','stroke-width':1.65,'stroke-linecap':'round','stroke-linejoin':'round'});
  const path=(d,attrs={})=>svg(pic,'path',{d,...attrs});
  if(key==='ends'){
    path('M3 11H33');
    if(v==='start'||v==='both')path('M9 5L3 11L9 17');
    if(v==='end'||v==='both')path('M27 5L33 11L27 17')
  }else if(key==='align'){
    [23,15,23,11].forEach((w,i)=>{
      const x=v==='left'?6.5:v==='right'?29.5-w:18-w/2;
      path('M'+x+' '+(3.5+i*5)+'h'+w)
    })
  }else if(key==='route'){
    path(v==='straight'?'M3 18L33 4':'M3 18C23 18 13 4 33 4');
    for(const [cx,cy] of [[3,18],[33,4]])svg(pic,'circle',{cx,cy,r:2,fill:'currentColor',stroke:'none'})
  }else if(key==='dash'){
    path('M2 11H34',{'stroke-width':v==='dot'?3:2,'stroke-dasharray':v==='dash'?'5 4':v==='dot'?'.1 6.3':'none'})
  }else if(key==='width'){
    svg(pic,'circle',{cx:18,cy:11,r:1+Number(v)*.77,fill:'currentColor',stroke:'none'})
  }else if(key==='shadow'){
    if(v)path('M9 17H28V6',{'stroke-width':v===1?3:5,opacity:v===1?.26:.48});
    svg(pic,'rect',{x:6,y:3,width:20,height:12,rx:3})
  }else if(key==='arrange'){
    const [axis,mode]=v.split('-');
    const g=svg(pic,'g',{transform:axis==='y'?'translate(18 11) rotate(90) translate(-18 -11)':''});
    if(mode==='space'){
      for(const x of [9,16,23])svg(g,'rect',{x,y:5,width:4,height:12,rx:1,stroke:'none',fill:'currentColor'});
      svg(g,'path',{d:'M6 3V19 M30 3V19','stroke-width':1.2})
    }else{
      const k=mode==='start'?9:mode==='end'?27:18;
      svg(g,'path',{d:'M'+k+' 2V20','stroke-width':1.3});
      [15,9].forEach((w,i)=>svg(g,'rect',{x:mode==='start'?k:mode==='end'?k-w:k-w/2,y:5+i*8,width:w,height:4,rx:1,stroke:'none',fill:'currentColor'}))
    }
  }
  return pic
}
function choiceGroup(parent,key,label,value,select,compact=false,choices=samples[key]){
  const list=el(parent,'div','samplegroup');list.dataset.kind=key;
  list.setAttribute('role','group');list.setAttribute('aria-label',label);
  list.classList.toggle('kk-miniopts',compact);
  for(const [v,caption] of choices){
    const name=uiText(caption);
    const b=btn(list,'',()=>select(v),name);b.classList.add('kk-samplebutton');
    b.dataset.value=String(v);b.setAttribute('aria-label',name);b.setAttribute('aria-pressed',String(value===v));
    swatchIcon(b,key,v);
    if(!compact)el(b,'span','samplelabel',name);
  }
  return list
}
function toolSample(b,key,value){
  b.replaceChildren();b.classList.add('kk-sampletool');swatchIcon(b,key,value);
  const title=samples[key]?.find(([v])=>v===value)?.[1];
  if(title)b.title=b.getAttribute('aria-label')+' · '+uiText(title)
}
function miniStyle(parent,s,k){
  const w=el(parent,'span','stylethumb');w.setAttribute('aria-hidden','true');
  if(k!=='edge'){
    const a=el(w,'span',null,'Aa');
    Object.assign(a.style,{backgroundColor:s.bg,color:s.fg,borderStyle:'solid',borderWidth:Math.min(3,s.width)+'px',borderColor:s.border,
      borderRadius:Math.min(14,s.radius*.4)+'px',fontFamily:s.family||'inherit',fontWeight:s.bold?'700':'400',fontStyle:s.italic?'italic':'normal',textAlign:s.align,
      textDecoration:[s.strike?'line-through':'',s.underline?'underline':''].join(' ').trim()||'none',
      boxShadow:['none','0 2px 3px #16243430','0 4px 5px #16243457'][s.shadow]})
  }else{
    const line=svg(w,'svg',{viewBox:'0 0 58 32',width:58,height:32,fill:'none'});
    const straight=s.route==='straight',color=s.border;
    const weight=Math.max(1,Math.min(5,s.width*.82));
    svg(line,'path',{d:straight?'M5 24L53 8':'M5 24C39 24 19 8 53 8',stroke:color,'stroke-linecap':'round','stroke-width':weight,
      'stroke-dasharray':s.dash==='dash'?'5 4':s.dash==='dot'?'.2 '+(weight+3):'none'});
    for(const end of ['start','end'])if(s.ends===end||s.ends==='both'){
      const rotate=(straight?-18.43:0)+(end==='start'?180:0);
      svg(line,'path',{d:'M0 0L-8 -4V4Z',fill:color,transform:'translate('+(end==='end'?'55 8':'3 24')+') rotate('+rotate+')'})
    }
  }
  parent.prepend(w);return w
}
const actionIcons={
  'Kommentieren':['message-square-plus'],'Duplizieren · ⌘ D':['copy-plus','⌘ D'],'Beschriftung einfügen · ⇧ ⌘ V':['clipboard-type','⇧ ⌘ V'],
  'Text bearbeiten':['pencil','F2'],'Fokusmodus · Z':['focus','Z'],'Referenzen & Detailkarte':['waypoints'],
  'Obsidian-Seite öffnen · O':['file-text','O'],'Kind hinzufügen':['corner-down-right','Tab'],
  'Geschwister hinzufügen':['arrow-down-to-line','↵'],'Elternknoten einfügen':['corner-left-up','P'],
  'Ast einklappen':['chevrons-down-up','F'],'Ast ausklappen':['chevrons-up-down','F'],
  'Formatvorlagen':['swatch-book'],'Für Präsentation speichern':['presentation'],
  'Stil kopieren':['copy'],'Stil einfügen':['clipboard-paste'],'Stil zurücksetzen':['rotate-ccw'],
  'Note löschen':['trash-2'],'Aus Karte entfernen':['trash-2','⌫'],'Bogen fixieren':['lock'],'Bogen wieder anpassen':['unlock'],'Kurve zurücksetzen':['rotate-ccw']
};
function actionRow(b,text){
  const data=actionIcons[text];if(!data)return;
  const [icon,key]=data;
  b.classList.add('kk-actionrow');b.replaceChildren();
  const i=el(b,'span','icon');i.setAttribute('aria-hidden','true');if(setIcon)setIcon(i,icon);
  const caption=uiText(text.split(' · ')[0]);el(b,'span','actionname',caption);
  b.setAttribute('aria-label',caption);
  if(key){const k=el(b,'kbd',null,key);k.setAttribute('aria-hidden','true')}
  if(['Kind hinzufügen','Formatvorlagen','Aus Karte entfernen','Kurve zurücksetzen'].includes(text))b.classList.add('kk-newblock');
  if(text==='Aus Karte entfernen')b.classList.add('kk-destructive')
}

function rich(box,text,s,k){
  if(Number.isFinite(s.minHeight))box.style.minHeight=clamp(s.minHeight,32,800)+"px";
  Object.assign(box.style,{color:s.fg,backgroundColor:s.bg,borderRadius:s.radius+'px',
    borderWidth:(k==='edge'?0:s.width)+'px',borderColor:s.border,padding:s.pad+'px',
    fontSize:s.size+'px',fontWeight:s.bold?'700':'450',fontStyle:s.italic?'italic':'normal',
    textDecoration:[s.underline?'underline':'',s.strike?'line-through':''].join(' ').trim()||'none',
    fontFamily:s.family||'inherit',textAlign:s.align,boxShadow:['none','0 3px 9px #102e4215','0 8px 20px #132f4630'][s.shadow]});
  box.style[k==='edge'?'maxWidth':'width']=s.span+'px';
  if(s.mup){
    box.classList.add('kk-mup');
    box.style.lineHeight=k==='pin'?'1.5':'1.2';
    if(!s.family)box.style.fontFamily=k==='pin'?'"Architects Daughter", Inter, sans-serif':'Inter, sans-serif';
    if(!s.bold)box.style.fontWeight='400';
    if(s.shadow===1)box.style.boxShadow='0 1px 2px #00000010'
  }
  const inner=el(box,'div','text');
  for(const line of String(text).split('\n')){
    const bullet=/^\s*[-*•]\s+/.test(line);
    el(inner,'div','rowtext',(bullet||s.list?'•  ':'')+(bullet?line.replace(/^\s*[-*•]\s+/,''):line)||'\u00a0')
  }
}
function iconButton(parent,icon,label,action,hint,small=false){
  const b=btn(parent,'',action,hint||label);b.dataset.icon=icon;b.setAttribute('aria-label',label);
  const i=el(b,'span','icon');if(setIcon)setIcon(i,icon);else i.textContent=icon.slice(0,1);
  if(!small)el(b,'span','caption',label);else b.classList.add('kk-compact');return b;
}
function missing(body,lines) {
  const have=new Set(body.split(/\r?\n/)); return [...lines].filter(line=>!have.has(line));
}
// Only render raster files resolved through the vault.
const imageTypes={png:'image/png',jpg:'image/jpeg',webp:'image/webp',gif:'image/gif',avif:'image/avif'};
const mediaPath=path=>typeof path==='string'&&/^[^:\\]+[.](png|jpe?g|gif|webp|avif)$/i.test(path)&&!path.split('/').some(s=>!s||s==='..'||s==='.');
function rasterType(buffer){
  const b=new Uint8Array(buffer,0,Math.min(16,buffer.byteLength));
  const tag=(i,len)=>String.fromCharCode(...b.slice(i,i+len));
  if(tag(0,8)==='\x89PNG\r\n\x1a\n')return 'png';
  if(tag(0,3)==='\xff\xd8\xff')return 'jpg';
  if(/^GIF8[79]a$/.test(tag(0,6)))return 'gif';
  if(tag(0,4)==='RIFF'&&tag(8,4)==='WEBP')return 'webp';
  if(['ftypavif','ftypavis'].includes(tag(4,8)))return 'avif';
  throw Error('Bitte PNG, JPEG, GIF, WebP oder AVIF verwenden.')
}
class ImagePicker extends FuzzySuggestModal {
  constructor(app,callback){super(app);this.callback=callback;this.setPlaceholder(uiText('Bild im Vault suchen …'))}
  getItems(){return this.app.vault.getFiles().filter(f=>mediaPath(f.path))}
  getItemText(f){return f.path}
  onChooseItem(f){this.callback(f)}
}
class Picker extends FuzzySuggestModal {
  constructor(app,callback){super(app);this.callback=callback;this.setPlaceholder(uiText('Vorhandene Markdown-Notiz suchen …'))}
  getItems(){return this.app.vault.getMarkdownFiles()}
  getItemText(f){return f.path}
  onChooseItem(f){this.callback(f)}
}
class Publish extends Modal {
  constructor(view){super(view.app);this.v=view}
  async onOpen(){
    const area=this.contentEl;this.setTitle(uiText('Beziehungen in Notizen ergänzen'));
    el(area,'p',null,'Diese Zeilen werden am Ende der jeweiligen Markdown-Datei angefügt. Bereits vorhandene Zeilen bleiben erhalten, auch wenn du später eine Beziehung in der Karte entfernst.');
    const changes=[];
    try {
      for(const [f,lines] of linkPlan(this.v.m,this.app)){
        const before=await this.app.vault.read(f),diff=missing(before,lines);
        if(!diff.length)continue;
        changes.push({f,before,diff,path:f.path});el(area,'strong',null,f.path);el(area,'pre','diff',diff.join('\n'));
      }
    }catch(e){el(area,'p',null,e.message);return}
    if(!changes.length){el(area,'p',null,uiText('Keine neuen Verknüpfungen.'));return}
    const ok=btn(area,'In '+changes.length+' Notiz(en) ergänzen',async()=>{
      ok.disabled=true;let done=0;
      try{
        for(const c of changes){
          await this.app.vault.process(c.f,body=>{
            if(c.f.path!==c.path || body!==c.before)throw Error('Datei geändert. Bitte Vorschau neu öffnen.');
            return body+'\n\n'+c.diff.join('\n')+'\n';
          });done++;
        }
        new Notice(uiText('Links ergänzt.')); this.close()
      }catch(e){new Notice(done+' Dateien geändert. '+e.message)}
    });ok.classList.add('mod-cta');
    btn(area,uiText('Abbrechen'),()=>this.close());
  }
  onClose(){this.v.focus()}
}
// Nearest feasible position in screen pixels. Each forbidden rectangle contributes
// four possible separating boundaries, so even small gaps between grips can be used.
function floatSpot(width,height,w,h,goals,avoid){
  const maxX=width-w-8,maxY=height-h-8;
  if(maxX<8||maxY<8)return null;
  const X=x=>clamp(x,8,maxX),Y=y=>clamp(y,8,maxY);
  const xs=new Set(goals.map(g=>X(g.x))),ys=new Set(goals.map(g=>Y(g.y)));
  for(const r of avoid){xs.add(X(r.x-w));xs.add(X(r.x+r.w));ys.add(Y(r.y-h));ys.add(Y(r.y+r.h))}
  let best=null,score=Infinity;
  for(const x of xs)for(const y of ys){
    if(avoid.some(r=>x<r.x+r.w&&r.x<x+w&&y<r.y+r.h&&r.y<y+h))continue;
    for(const g of goals){
      const cost=Math.hypot(x-X(g.x),y-Y(g.y))+(g.bias||0);
      if(cost<score){score=cost;best={x,y,w,h}}
    }
  }
  return best
}
function padded(r,gap){return {x:r.x-gap,y:r.y-gap,w:r.w+gap*2,h:r.h+gap*2}}
// Notes use a small data-only rich text format. Never inject saved HTML or
// Markdown into the view. Keep browser editing commands local to the editor.
const noteTags=new Set(['p','div','br','b','strong','i','em','s','strike','u','h1','h2','ul','ol','li','a']);
function noteURL(s){
  try{const u=new URL(String(s));return ['http:','https:','mailto:'].includes(u.protocol)?u.href:''}catch{return ''}
}
function encodeNote(node,depth=0){
  if(depth>32)return [node.textContent];
  return Array.from(node.childNodes).flatMap(n=>{
    if(n.nodeType===3)return [n.data];
    if(n.nodeType!==1)return [];
    const tag=n.localName,kids=encodeNote(n,depth+1);
    if(!noteTags.has(tag))return kids;
    if(tag==='a'){
      const url=noteURL(n.getAttribute('href'));
      return url?[{tag,url,kids}]:kids
    }
    return [{tag,kids}]
  })
}
function showNote(box,body,depth=0){
  if(depth>32||!Array.isArray(body))return;
  for(const entry of body){
    if(typeof entry==='string'){box.appendChild(box.ownerDocument.createTextNode(entry));continue}
    if(!noteTags.has(entry?.tag))continue;
    const link=entry.tag==='a',href=link&&noteURL(entry.url);
    const child=el(box,link&&!href?'span':entry.tag);
    if(href){child.href=href;child.target='_blank';child.rel='noopener noreferrer'}
    showNote(child,entry.kids,depth+1)
  }
}
function noteText(body,md=false,depth=0){
  if(depth>32||!Array.isArray(body))return '';
  return body.map(o=>{
    if(typeof o==='string')return o;
    if(!o||!noteTags.has(o.tag))return '';
    const s=noteText(o.kids,md,depth+1),t=o.tag;
    if(t==='br')return '\n';
    if(t==='ol'||t==='ul'){
      const rows=(o.kids||[]).filter(n=>n?.tag==='li');
      return '\n'+rows.map((n,i)=>(t==='ol'?(i+1)+'. ':'- ')+noteText(n.kids,md,depth+1).trim().replace(/\n/g,'\n  ')).join('\n')+'\n'
    }
    if(['div','p','h1','h2'].includes(t))return '\n'+(md&&t==='h1'?'### ':md&&t==='h2'?'#### ':'')+s+'\n';
    if(!md)return s;
    if(t==='a'&&noteURL(o.url))return '['+s+']('+noteURL(o.url).replaceAll(')','%29')+')';
    if(t==='u')return '<u>'+s+'</u>';
    const mark=({strong:'**',b:'**',em:'*',i:'*',s:'~~',strike:'~~'})[t]||'';
    return mark+s+mark
  }).join('')
}
function noteTitle(m,t,names){
  if(t?.path)return title(t);
  if(t?.a){
    const name=key=>{if(names)return names.get(key)||'…';const n=m.nodes.find(n=>n.id===key);return n?title(n):'…'};
    const arrow=({both:' ↔ ',start:' ← ',none:' — ',end:' → '})[styleFor(m,t).ends]||' → ';
    return name(t.a)+arrow+name(t.b)+(t.label?' · '+t.label:'')
  }
  return 'Freie Note'
}

const shortcutSections=[
  ['Orientierung',[
    ['⌘ K','Befehlsmenü auf der Karte'],['⇧ Ziehen','Elternknoten einzeln bewegen'],['⌘ Enter','Note abschließen oder Kommentar speichern'],
    ['?','Tastenkürzel öffnen oder schließen'],['/','Suche in dieser oder allen Karten'],['↑ ↓ · Enter','Treffer wählen und öffnen'],
    ['⇧ K','Kartenchat öffnen'],['⌘ Enter','Nachricht im Kartenchat senden'],['⇧ E','Texteditor mit Live-Vorschau'],['V','Auswählen'],['H','Hand zum Verschieben'],
    ['← ↑ ↓ →','Benachbarten Knoten wählen · mit Hand die Ansicht bewegen'],
    ['0','Alles einpassen'],['+ / −','Vergrößern oder verkleinern'],['⌘ + Scrollen','Am Mauszeiger zoomen'],
    ['M','Minimap umschalten'],['Z','Nur das Umfeld zeigen'],['⇧ Z','Umfeld hervorheben'],['Esc','Fokus beenden oder Aktion abbrechen']
  ]],
  ['Knoten und Verbindungen',[
    ['Tab','Kind erstellen oder ohne Auswahl ein Hauptthema anlegen'],['⇧ Tab','Freien Knoten erstellen'],
    ['Enter','Geschwister anlegen · gewählten Pfeil oder Zettel bearbeiten'],['P','Elternknoten einfügen'],
    ['I','Vorhandene Seite einfügen'],['O / ⌘ Enter','Obsidian-Seite öffnen'],['F','Ast ein- oder ausklappen'],
    ['Leertaste / F2','Auswahl bearbeiten'],['S','Formatierung oder Kartendesign'],
    ['L','Verbindung starten oder beenden'],['Pfeiltasten · Enter','Start oder Ziel auswählen und bestätigen'],
    ['B','Verbindungen durchgehen'],['T','Notes öffnen'],['N','Haftnotiz anheften oder bearbeiten'],['⌘ V','Bild aus Zwischenablage einfügen']
  ]],
  ['Auswahl und Frames',[
    ['⌘ X','Auswahl ausschneiden · Markdown-Seiten bleiben erhalten'],
    ['⌘ C / ⌘ V','Auswahl oder aktiven Frame kopieren und einfügen · auch zwischen Karten'],
    ['⌘ D','Auswahl oder Frame duplizieren'],['⌘ ⇧ V','Nur die kopierte Beschriftung auf die Auswahl übertragen'],
    ['⌘ A','Alles Sichtbare auswählen'],['⇧ / ⌘ + Klick oder Ziehen','Auswahl erweitern'],
    ['⇧ + Ziehen','Knoten ohne Kinder bewegen'],['⌥ + Ziehen','Ohne Einrasten verschieben · am Frametitel nur die Fläche'],
    ['Pfeiltasten · ⇧','Mehrfachauswahl um 1 oder mit Umschalt um 10 verschieben'],
    ['⌘ G / ⇧ ⌘ G','Gruppieren oder Gruppe auflösen'],['⇧ F','Freien Frame aufziehen'],['Bild ↑ / Bild ↓','Frame wechseln · Mac auch fn + ↑ oder ↓'],
    ['F2 / Enter','Freien Frame umbenennen'],['⌫ / Entf','Auswahl entfernen · Seiten und Inhalte freier Frames bleiben erhalten'],
    ['⌘ Z / ⇧ ⌘ Z','Rückgängig oder wiederholen']
  ]],
  ['Texteingabe und Notes',[
    ['Enter / Esc','Eingabe übernehmen oder verwerfen'],['⇧ Enter','Zeilenumbruch in bestehender Beschriftung'],
    ['Tab','Eingabe übernehmen · bei Knoten ein Kind anlegen'],['⌘ ⇧ 8','Aufzählung umschalten'],
    ['⌘ B / I / U','Note fett, kursiv oder unterstrichen'],['⌘ K','Link in Note einfügen'],
    ['⌘ ⇧ 7 / 8','Nummerierte Liste oder Aufzählung in Notes'],['⌘ Enter / Esc','Note verlassen'],
    ['⌥ + Ziehen','Anschluss ohne Mittelrastung verschieben'],['Doppelklick','Anschlusspunkt automatisch setzen'],
    ['⌘ Enter','Textmodell übernehmen'],['Esc','Textvorschau schließen · bei Änderungen erneut bestätigen']
  ]],
  ['Präsentation',[
    ['F5','Präsentation starten oder fortsetzen'],['→ ↓ · Bild ↓ · Enter · Leertaste','Weiter oder Antwort aufdecken'],
    ['← ↑ · Bild ↑','Zurück'],['Pos1 / Ende','Erste oder letzte Ansicht'],
    ['Z','Räumlicher Zoom'],['E','Beziehung aufbauen'],['M','Zwischenübersicht'],['D','Definition'],['P','Private Regie'],
    ['G','Auf Karte zeigen'],['C','Kommentieren'],['R','Beziehung vergrößern'],
    ['B','Steuerung ein- oder ausblenden'],['O oder /','Gliederung öffnen'],['S','Einstellungen'],
    ['Esc','Menü schließen oder Präsentation beenden']
  ]]
];

const {modelSource,compileModel}=require('./model')({id,items,title,noteText,noteTitle,defaults,styleFor,mediaPath,TFile,originalBends,validateMap,DX,DY});
const labSections={
  ...Object.fromEntries(Object.entries(graphPanel.sections).map(([k,[icon,label]])=>[k,[label,icon]])),
  analysis:['Kartenanalyse','scan-search'],media:['Bilder im Vault','images'],
  discussion:['Kommentare','messages-square'],transfer:['Import & Export','arrow-right-left'],check:['Präsentationsprüfung','list-checks'],
  ai:['Kartenchat','sparkles'],shortcuts:["Tastenkürzel","keyboard"],
  lab:['Werkzeuge','layout-grid'],findAll:['Suche','search'],groups:['Gruppen & Frames','group'],
  links:['Referenzen','waypoints'],presets:['Formatvorlagen','swatch-book'],versions:['Versionshistorie','history'],tour:['Präsentation','presentation']
};
function unionBox(rectangles){
  let x=Infinity,y=Infinity,x2=-Infinity,y2=-Infinity;
  for(const r of rectangles)if(r){
    x=Math.min(x,r.x);y=Math.min(y,r.y);x2=Math.max(x2,r.x+r.w);y2=Math.max(y2,r.y+r.h)
  }
  return isFinite(x)?{x,y,w:x2-x,h:y2-y}:null
}
const normQuery=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replaceAll('ß','ss').trim();
const objectTitle=(m,t)=>t?.path||t?.a?noteTitle(m,t):t?.text||'Haftnotiz';
function mapMatches(m){
  const names=new Map(m.nodes.map(n=>[n.id,title(n)]));
  const found=[],by=new Map(items(m).map(t=>[t.id,t]));
  const push=(type,caption,key,detail='',extra={})=>found.push({m,type,caption,key,detail,...extra});
  push('Karte',m.name);
  for(const n of m.nodes)push('Knoten',title(n),n.id,n.path);
  for(const e of m.edges)push('Verbindung',noteTitle(m,e,names),e.id);
  for(const pin of m.pins)push('Haftnotiz',pin.text||'Leere Haftnotiz',pin.id);
  for(const g of m.frames||[])push('Frame',g.name,null,'',{frame:g.id});
  for(const n of m.notes||[]){
    const t=by.get(n.anchor);push('Note',t?noteTitle(m,t,names):n.title||'Freie Note',t?.id,noteText(n.body).trim(),{note:n.id})
  }
  for(const c of m.comments||[]){
    const t=by.get(c.anchor)||m.frames?.find(g=>g.id===c.anchor);
    const name=t?.name||t?.text||(t?noteTitle(m,t,names):c.point?'Auf der Karte':'Karte');
    push('Kommentar',c.author+' · '+name,t?.id,[c.text,...(c.replies||[]).map(r=>r.author+' · '+r.text)].join('\n'),{comment:c.id})
  }
  return found
}
function nearKeys(m,key,depth){
  const seen=new Set([key]);
  for(let i=0;i<depth;i++){
    const start=new Set(seen);
    for(const e of m.edges){
      if(start.has(e.a))seen.add(e.b);
      if(start.has(e.b))seen.add(e.a)
    }
  }
  return seen
}
function fitCamera(r,width,height,max=1.6){
  const z=clamp(Math.min((width-92)/Math.max(r.w,1),(height-92)/Math.max(r.h,1)),.025,max);
  return {z,ox:width/2-(r.x+r.w/2)*z,oy:height/2-(r.y+r.h/2)*z}
}

const deckModes=[
  ['recall','brain','Lernmodus','Beziehungen abfragen und Antworten aufdecken'],
  ['cinema','monitor-play','Kino','Ein Thema nach dem anderen aufbauen'],
  ['map','map','Kartentour','Eigene Ausschnitte, Frames oder Knoten'],
  ['chapters','book-open','Kapitel','Geschwister im Zusammenhang sehen']
];
const ClipboardView=require('./clipboard')(ItemView,{Notice,id,title,items,defaults,clamp,pinPos,validateMap});
class MapView extends ClipboardView {
  constructor(leaf,plugin){super(leaf);this.p=plugin;this.undo=[];this.redo=[];this.z=1;this.ox=60;this.oy=130}
  // Snap in viewport pixels to keep the same tolerance at every zoom.
  guidePlan(keys){
    if(this.p.data.guides===false)return null;
    const boxes=new Map([...this.rect,...this.pinRects]);
    const moving=unionBox([...keys].map(k=>boxes.get(k)));
    if(!moving)return null;
    const skip=new Set(keys);
    for(const e of this.m.edges)if(keys.has(e.a)||keys.has(e.b))skip.add(e.id);
    for(const p of this.m.pins)if(skip.has(p.anchor))skip.add(p.id);
    const others=[...boxes].filter(([key])=>!skip.has(key)).map(([,r])=>r);
    const lines=axis=>{
      const size=axis==='x'?'w':'h';
      return others.flatMap(r=>[r[axis],r[axis]+r[size]/2,r[axis]+r[size]])
    };
    return {moving,x:lines('x'),y:lines('y')}
  }
  alignDelta(plan,d,off){
    this.guideLayer.replaceChildren();
    if(!plan||off)return d;
    const out={...d};
    for(const [key,sz,offset] of [['x','w',this.ox],['y','h',this.oy]]){
      const start=plan.moving[key]+d[key],size=plan.moving[sz];
      let best=5.5/this.z,at,delta=0;
      for(const value of plan[key])for(const p of [start,start+size/2,start+size]){
        const diff=value-p;
        if(Math.abs(diff)<best){best=Math.abs(diff);delta=diff;at=value}
      }
      if(at===undefined)continue;
      out[key]+=delta;
      const line=el(this.guideLayer,'div','guide'+key);
      line.style[key==='x'?'left':'top']=Math.round(offset+at*this.z)+'px'
    }
    return out
  }
  // Free frames describe a region of the map. Groups keep their explicit membership.
  startAreaFrame(){
    if(this.tracking||this.busy||this.editing||this.playback)return;
    this.flushMapNotes();this.spotlight=null;this.panel=null;this.hand=this.pickSource=false;
    this.connect=this.binding=this.lastTap=null;this.sel=null;
    this.drawingFrame=true;this.draw();this.focus()
  }
  visitFrame(g){
    if(!g||this.tracking||this.editing||this.playback||this.busy)return;
    this.spotlight=null;this.hand=this.pickSource=false;this.connect=this.binding=null;
    this.lastTap=null;this.sel=null;this.activeFrame=this.lastFrame=g.id;
    this.draw();this.fit(this.frameBoxes.get(g.id));this.focus()
  }
  stepFrame(step){
    const list=this.m.frames||[];if(!list.length)return;
    const i=list.findIndex(g=>g.id===(this.activeFrame||this.lastFrame));
    this.visitFrame(list[i<0?(step>0?0:list.length-1):(i+step+list.length)%list.length])
  }
  nameArea(g){
    if(this.naming||this.tracking||this.playback)return;
    const r=g.area,a=this.area;
    const input=el(a,'input','areatitle');
    input.type='text';input.maxLength=110;input.value=g.name;input.setAttribute('aria-label',uiText('Name des Frames'));
    input.style.left=clamp(this.ox+r.x*this.z+5,4,Math.max(4,a.clientWidth-249))+'px';
    input.style.top=clamp(this.oy+r.y*this.z+4,4,Math.max(4,a.clientHeight-44))+'px';
    this.naming=true;
    const finish=accept=>{
      input.onblur=null;this.naming=false;
      const name=input.value.trim();input.remove();
      if(accept&&name&&name!==g.name&&this.m.frames?.includes(g)){
        this.remember();g.name=name;this.p.save();this.draw()
      }
      this.focus()
    };
    input.onkeydown=e=>{
      e.stopPropagation();
      if(!e.isComposing&&['Enter','Tab','Escape'].includes(e.key)){e.preventDefault();finish(e.key!=='Escape')}
    };
    input.onblur=()=>finish(true);input.focus({preventScroll:true});input.select()
  }
  frameGesture(e,g,corner){
    if(e.button!==0||this.tracking||this.editing||this.busy||this.hand||this.playback||this.connect||this.binding||this.pickSource)return;
    e.preventDefault();e.stopPropagation();this.focus();
    const a=this.area,start=this.worldPoint(e),r=g&&{...g.area},initial=point(e.clientX,e.clientY);
    const inside=b=>b&&b.x>=r.x&&b.y>=r.y&&b.x+b.w<=r.x+r.w&&b.y+b.h<=r.y+r.h;
    const moving=new Set();
    if(g&&!corner&&!e.altKey){
      for(const [k,b] of this.rect)if(inside(b))moving.add(k);
      for(const p of this.m.pins)if(!p.anchor&&inside(this.pinRects.get(p.id)))moving.add(p.id)
    }
    const move=moving.size?this.startBatchMotion(moving):null;
    const draft=g?null:el(a,'div','framedraft');
    let original,moved=false,box;
    this.tracking=true;a.setPointerCapture?.(e.pointerId);
    const track=q=>{
      if(q.pointerId!==e.pointerId)return;
      if(!moved&&Math.hypot(q.clientX-initial.x,q.clientY-initial.y)<4)return;
      if(!moved){moved=true;if(g){original=structuredClone(this.m);this.tools.hidden=true}}
      const p=this.worldPoint(q),d=minus(p,start);
      if(!g){
        box={x:Math.min(start.x,p.x),y:Math.min(start.y,p.y),w:Math.abs(d.x),h:Math.abs(d.y)};
        Object.assign(draft.style,{left:this.ox+box.x*this.z+'px',top:this.oy+box.y*this.z+'px',width:box.w*this.z+'px',height:box.h*this.z+'px'});
        draft.textContent=Math.round(box.w)+' × '+Math.round(box.h);return
      }
      if(corner){
        const left=corner.includes('w'),top=corner.includes('n');
        const x=left?Math.min(r.x+d.x,r.x+r.w-160):r.x,y=top?Math.min(r.y+d.y,r.y+r.h-96):r.y;
        g.area={x,y,w:left?r.x+r.w-x:Math.max(160,r.w+d.x),h:top?r.y+r.h-y:Math.max(96,r.h+d.y)}
      }else{
        const delta=point(Math.round(d.x),Math.round(d.y));
        g.area={...r,...plus(r,delta)};move?.(delta)
      }
      this.paint()
    };
    const finish=q=>{
      if(q.pointerId!==e.pointerId)return;
      const cancel=q.type!=='pointerup';if(!cancel)track(q);
      a.onpointermove=a.onpointerup=a.onpointercancel=a.onlostpointercapture=null;
      this.cancelFrame=null;this.tracking=this.drawingFrame=false;draft?.remove();
      if(a.hasPointerCapture?.(e.pointerId))a.releasePointerCapture(e.pointerId);
      if(cancel){
        if(original)this.p.data.maps[this.p.data.maps.indexOf(this.m)]=original;
        this.draw();this.focus();return
      }
      this.sel=null;this.lastTap=null;
      if(!g){
        const bounds=box?{...box,w:Math.max(160,box.w),h:Math.max(96,box.h)}:{...start,w:520,h:320};
        this.remember();const frames=this.m.frames??=[];
        let i=frames.length+1;while(frames.some(o=>o.name==='Frame '+i))i++;
        const next={id:id(),name:'Frame '+i,keys:[],area:bounds};
        frames.push(next);this.activeFrame=this.lastFrame=next.id;
        this.save();this.nameArea(next);return
      }
      this.activeFrame=this.lastFrame=g.id;
      if(moved){this.remember(original);this.save();return}
      const again=this.frameTap?.key===g.id&&Date.now()-this.frameTap.time<380;
      this.frameTap=again?null:{key:g.id,time:Date.now()};
      this.draw();if(again)this.nameArea(g)
    };
    this.cancelFrame=()=>finish({type:'pointercancel',pointerId:e.pointerId});
    a.onpointermove=track;a.onpointerup=a.onpointercancel=a.onlostpointercapture=finish
  }
  drawAreaFrame(frame,g){
    frame.classList.add('kk-freeframe');
    const active=this.activeFrame===g.id&&!this.playback;
    frame.classList.toggle('kk-currentframe',active);
    const head=el(frame,'div','framehead');
    head.onpointerdown=e=>e.stopPropagation();
    const title=btn(head,g.name,e=>{if(e.detail===0)this.visitFrame(g)},uiText('Ziehen mit Inhalt · ⌥ nur Frame · Doppelklick zum Benennen'));
    title.classList.add('kk-framecaption');title.onpointerdown=e=>this.frameGesture(e,g);
    if(!active)return;
    iconButton(head,'copy-plus',uiText('Frame mit Inhalt duplizieren · ⌘ D'),()=>this.duplicateSelection(),null,true);
    iconButton(head,'pencil',uiText('Frame umbenennen'),()=>this.nameArea(g),null,true);
    iconButton(head,'scan',uiText('Frame einpassen'),()=>this.visitFrame(g),null,true);
    for(const dir of ['nw','ne','se','sw']){
      const grip=el(frame,'div','framegrip');grip.dataset.corner=dir;
      grip.title=uiText('Frame skalieren');grip.onpointerdown=e=>this.frameGesture(e,g,dir)
    }
  }
  frameOfSelection(){
    const keys=this.pickedKeys();
    return (this.m.frames||[]).find(g=>!g.area&&g.keys.every(k=>keys.has(k))&&[...keys].every(k=>g.keys.includes(k)||this.curves.has(k)))
  }
  frameMembers(){
    return [...this.pickedKeys()].filter(k=>this.rect.has(k)||this.pinRects.has(k))
  }
  cleanGroups(){
    const m=this.m;if(!m.frames)return;
    const live=new Set([...m.nodes,...m.pins].map(t=>t.id));
    for(const g of m.frames)g.keys=g.keys.filter(k=>live.has(k));
    m.frames=m.frames.filter(g=>g.area||g.keys.length>=2)
  }
  makeGroup(name){
    const keys=this.frameMembers();if(keys.length<2)return;
    if((this.m.frames||[]).some(g=>g.keys.some(k=>keys.includes(k)))){
      new Notice('Ein Element gehört bereits zu einem Frame. Löse den bisherigen Frame zuerst auf.');return
    }
    this.remember();
    const groups=this.m.frames??=[];
    const g={id:id(),name:name?.trim()||'Frame '+(groups.length+1),keys,closed:false};
    groups.push(g);this.assignKeys(new Set(keys));this.save();return g
  }
  breakGroup(g){
    if(!g)return;
    this.remember();this.m.frames=this.m.frames.filter(o=>o.id!==g.id);
    if(this.activeFrame===g.id)this.activeFrame=null;
    this.save()
  }
  foldGroup(g){
    if(this.tracking||this.busy||this.editing)return;
    const r=unionBox(g.keys.map(k=>this.rect.get(k)||this.pinRects.get(k)));
    if(!g.closed&&!r){new Notice(uiText('Klappe zuerst den zugehörigen Ast auf.'));return}
    this.remember();if(!g.closed)g.bounds=r;g.closed=!g.closed;this.sel=null;this.save()
  }
  pickGroup(g,centerIt=false){
    if(g.area)return this.visitFrame(g);
    if(this.editing||this.busy||this.tracking||this.playback)return;
    if(g.closed){this.remember();g.closed=false;this.p.save()}
    for(const key of g.keys)this.ensureVisible(this.m,items(this.m).find(t=>t.id===key));
    this.hand=false;this.spotlight=null;this.draw();
    const keys=g.keys.filter(k=>this.rect.has(k)||this.pinRects.has(k));
    this.finishSelection(new Set(keys));
    if(centerIt)this.fit(this.groupBox||this.frameBoxes.get(g.id))
  }
  displayNodes(){
    const m=this.m;
    const blocked=this.blockedKeys=new Set();
    if(!this.spotlight||this.spotlight.dim)for(const g of m.frames||[])if(g.closed)for(const k of g.keys)blocked.add(k);
    if(this.spotlight&&!this.spotlight.dim){
      const set=nearKeys(m,this.spotlight.key,this.spotlight.depth);
      return m.nodes.filter(n=>set.has(n.id))
    }
    const standard=visible(m).filter(n=>!blocked.has(n.id));
    const reveal=this.openForTour||this.briefUI?.highlight||graphPanel.active(this)?.reveal;
    if(!reveal)return standard;
    for(const k of reveal)blocked.delete(k);
    const show=new Set(standard.map(n=>n.id));
    return m.nodes.filter(n=>show.has(n.id)||reveal.has(n.id))
  }
  drawGroups(){
    this.frameBoxes=new Map();
    if(!this.m.frames||(this.spotlight&&!this.spotlight.dim))return;
    const layer=el(this.world,'div','frames');
    const m=this.m,boxes=new Map([...this.rect,...this.pinRects]);
    for(const g of m.frames){
      const full=g.area||(g.closed?g.bounds:unionBox(g.keys.map(k=>boxes.get(k))));
      if(!full)continue;
      const r=g.area||{x:full.x-23,y:full.y-56,w:g.closed?Math.max(210,Math.min(full.w+46,320)):full.w+46,h:g.closed?44:full.h+79};
      this.frameBoxes.set(g.id,r);
      const frame=el(layer,'div','mapframe');frame.dataset.frame=g.id;
      Object.assign(frame.style,{left:r.x+'px',top:r.y+'px',width:r.w+'px',height:r.h+'px'});
      if(g.area){this.drawAreaFrame(frame,g);continue}
      frame.classList.toggle('kk-currentframe',this.activeFrame===g.id&&!this.playback);
      frame.classList.toggle('kk-folded',!!g.closed);
      const head=el(frame,'div','framehead');
      iconButton(head,g.closed?'chevron-right':'chevron-down',g.closed?uiText('Frame aufklappen'):uiText('Frame einklappen'),()=>this.foldGroup(g),null,true);
      const title=btn(head,g.name,ev=>{if(ev.detail===0||g.closed)this.pickGroup(g)},uiText('Frame auswählen oder ziehen'));
      title.classList.add('kk-framecaption');
      title.onpointerdown=e=>{
        if(e.button!==0||g.closed||this.hand||this.tracking||this.editing||this.binding||this.connect||this.pickSource)return;
        e.preventDefault();e.stopPropagation();this.pickGroup(g);
        if(this.batch)this.selectionDrag(e,{frameKey:g.id})
      };
      el(head,'span','framecount',String(g.keys.length));
      head.onpointerdown=e=>e.stopPropagation();
    }
  }
  captureView(){
    return {focus:this.spotlight??null,frame:this.activeFrame??null,map:this.m.id,ox:this.ox,oy:this.oy,z:this.z,keys:[...this.pickedKeys()]}
  }
  applyView(v){
    this.z=v.z;this.ox=v.ox;this.oy=v.oy;
    const keys=new Set(items(this.m).map(o=>o.id));
    this.assignKeys(new Set(v.keys.filter(k=>keys.has(k))));
    if(v.map===this.m.id){
      this.spotlight=v.focus&&keys.has(v.focus.key)?v.focus:null;
      if(v.frame&&this.m.frames?.some(g=>g.id===v.frame))this.activeFrame=v.frame
    }
    this.draw();this.focus()
  }
  highlight(n=this.node){
    if(!n?.path||this.editing||this.tracking||this.playback||this.busy)return;
    if(this.spotlight?.dim&&this.spotlight.key===n.id)return this.leaveFocus();
    this.flushMapNotes();
    this.spotlight={dim:true,key:n.id,depth:1,prior:this.spotlight?.prior||this.captureView()};
    this.hand=false;this.binding=this.connect=null;this.pickSource=false;
    this.sel=n.id;this.draw();this.focus()
  }
  focusAround(n=this.node,depth=1){
    if(!n?.path)return;
    this.spotlight={key:n.id,depth,prior:this.spotlight?.prior||this.captureView()};
    this.hand=false;this.binding=this.connect=null;this.pickSource=false;
    this.panel=null;this.sel=n.id;this.draw();this.fit();this.focus()
  }
  leaveFocus(){
    const v=this.spotlight?.prior,dim=this.spotlight?.dim;this.spotlight=null;
    if(dim){this.draw();this.focus();return}
    if(v)this.applyView(v)
  }
  ensureVisible(m,obj,navigation=false){
    if(!obj)return;
    const ids=new Set([obj.id]);if(obj.anchor)ids.add(obj.anchor);
    for(const e of m.edges)if(ids.has(e.id)){ids.add(e.a);ids.add(e.b)}
    const parents=new Map(m.nodes.map(n=>[n.id,n.parent]));
    const needed=new Set();
    for(const key of ids){
      let p=parents.get(key);
      while(p&&!needed.has(p)){needed.add(p);p=parents.get(p)}
    }
    const nodes=m.nodes.filter(n=>n.fold&&needed.has(n.id));
    const groups=(m.frames||[]).filter(g=>g.closed&&g.keys.some(k=>ids.has(k)));
    if(!nodes.length&&!groups.length)return;
    if(navigation)this.remember();
    for(const n of nodes)n.fold=false;
    for(const g of groups)g.closed=false;
    this.p.save();
    if(navigation)new Notice(uiText('Für den Sprung aufgeklappt · Rückgängig mit ⌘ Z'),2600)
  }
  goToMap(m,key,options={}){
    if(!m||this.busy||this.editing)return;
    const existing=this.p.views().find(v=>v!==this&&v.mapId===m.id);
    if(existing&&this.mapId!==m.id){
      if(!existing.clipAllowed()){new Notice(uiText('Beende zuerst die laufende Aktion im anderen Tab.'));return}
      this.app.workspace.revealLeaf(existing.leaf);
      existing.activateMap();
      if(key||options.back||options.note||options.frame||options.comment)existing.goToMap(m,key,options);
      else existing.focus();
      return
    }
    this.flushMapNotes();
    const trail=this.trail??=[];
    if(!options.back){trail.push(this.captureView());if(trail.length>30)trail.shift()}
    this.spotlight=null;this.panel=null;this.hand=false;this.binding=this.connect=null;this.pickSource=false;
    this.switchTo(m,true);
    if(options.back){this.spotlight=options.back.focus;this.applyView(options.back);return}
    const t=items(m).find(o=>o.id===key);
    this.ensureVisible(m,t,true);
    this.sel=t?.id;
    if(options.note){this.activeNoteId=options.note;this.noteVisibility[t?.a?'edges':'notes']=true;this.panel='notes';this.noteSearch='';this.freeNoteKey=t?null:options.note}
    this.draw();
    const g=m.frames?.find(g=>g.id===options.frame);
    if(g){this.pickGroup(g,true);return}
    const r=this.rect.get(key)||this.pinRects.get(key);
    const p=r?center(r):this.curves.get(key)?.label;
    if(p){this.z=clamp(this.z,.75,1.15);this.panCenter(p)}
    if(options.comment){
      const c=m.comments?.find(x=>x.id===options.comment);
      if(c)this.openThread(c,true);return
    }
    if(options.note)this.focusNoteEditor();else this.focus()
  }
  goBackMap(){
    const v=this.trail?.pop();if(v)this.goToMap(this.p.data.maps.find(a=>a.id===v.map),null,{back:v})
  }
  linkMap(n,map){
    if(!n?.path||map===this.m)return;
    this.remember();if(map)n.linkedMap=map.id;else delete n.linkedMap;this.save()
  }
  newDetail(n){
    if(!n?.path)return;
    const m=blank(title(n));migrate(m);
    const child=add(m,n.path);if(n.alias)child.alias=n.alias;
    if(n.image){child.image=n.image;child.hideCaption=n.hideCaption}
    this.p.data.maps.push(m);this.linkMap(n,m);this.goToMap(m,child.id)
  }
  showPortal(box,n){
    const map=n.linkedMap&&this.p.data.maps.find(m=>m.id===n.linkedMap);
    if(!map||this.playback||this.editing||this.hand||this.connect||this.pickSource||this.binding)return;
    box.classList.add('kk-withportal');const go=iconButton(box,'arrow-up-right',uiText('Detailkarte öffnen'),()=>this.goToMap(map),uiText('Öffnen · ')+map.name,true);
    go.classList.add('kk-portal');go.onpointerdown=e=>{e.preventDefault();e.stopPropagation()};
    el(go,'span',null,map.name)
  }
  checkpoint(label,source=this.m,auto=false,force=false){
    const data=this.p.data, list=data.versions??=[];
    const prior=list.find(v=>v.map===source.id&&v.auto);
    if(auto&&!force&&prior&&Date.now()-prior.time<600000)return;
    const record={id:id(),map:source.id,label:label||'Zwischenstand',time:Date.now(),auto,state:structuredClone(source)};
    list.unshift(record);
    let count=0;
    data.versions=list.filter(v=>v.map!==source.id||!v.auto||++count<=12);
    if(!auto){this.p.save();this.draw();this.focus()}
    return record
  }
  loadCheckpoint(v,copy){
    if(!v||v.map!==this.m.id)return;
    const restored=structuredClone(v.state);migrate(restored);
    this.spotlight=null;this.flushMapNotes();
    if(copy){
      restored.id=id();restored.name+=' · Kopie';
      this.p.data.maps.push(restored);this.goToMap(restored);return
    }
    const current=this.m;
    this.checkpoint('Vor Wiederherstellung',current,true,true);
    this.remember();this.p.data.maps[this.p.data.maps.indexOf(current)]=restored;
    this.sel=null;this.panel=null;this.save();this.fit()
  }
  savePreset(name){
    if(!this.target||!name?.trim())return;
    const presets=this.p.data.presets??=[];
    presets.push({id:id(),name:name.trim(),type:kind(this.target),style:styleFor(this.m,this.target)});
    this.save()
  }
  usePreset(preset){
    const selected=this.pickedKeys(),targets=items(this.m).filter(o=>selected.has(o.id)&&kind(o)===preset.type);
    if(!targets.length)return;
    this.remember();
    for(const t of targets){
      t.style=structuredClone(preset.style);
      if(preset.relation&&t.a)t.label=preset.name
    }
    this.save()
  }
  shotBox(keys){
    const r=[];
    for(const k of keys){
      const b=this.rect.get(k)||this.pinRects.get(k)||this.frameBoxes.get(k);
      if(b)r.push(b);
      const c=this.curves.get(k);
      if(c)for(let i=0;i<=24;i++)r.push({...c.at(i/24),w:0,h:0})
    }
    return unionBox(r)
  }
  addShot(name,useSelection){
    const keys=useSelection?[...this.pickedKeys()]:[];
    const a=this.area;
    const bounds=keys.length?this.shotBox(keys):{x:-this.ox/this.z,y:-this.oy/this.z,w:a.clientWidth/this.z,h:a.clientHeight/this.z};
    if(!bounds)return;
    this.remember();const slides=this.m.shots??=[];
    slides.push({id:id(),name:name?.trim()||'Ansicht '+(slides.length+1),keys,bounds});this.save()
  }
  // Build steps from the live hierarchy, independently of the order of the file.
  autoSlides(mode,opts){
    const map=this.m;
    const available=opts.folded?map.nodes:visible(map).filter(n=>!map.frames?.some(g=>g.closed&&g.keys.includes(n.id)));
    const by=new Map(available.map(n=>[n.id,n])),children=new Map();
    for(const n of available){
      const k=by.has(n.parent)?n.parent:null;
      if(!children.has(k))children.set(k,[]);
      children.get(k).push(n)
    }
    for(const [k,list] of children)if(k||list.some(n=>n.outlineOrder!==undefined))list.sort((a,b)=>(a.outlineOrder??Infinity)-(b.outlineOrder??Infinity)||a.y-b.y||a.x-b.x);
    const slides=[],seen=new Set(),palette=['#ad99ff','#70dacc','#f4ac70','#fa95b9','#89c7ff','#e1cf72'];
    const edges=new Map(map.edges.filter(e=>e.tree).map(e=>[e.b,e]));
    const detail=n=>{
      const edge=edges.get(n.id);
      return {key:n.id,title:title(n),label:edge?.label||'',edge:edge?.id,
        relation:edge?deckRelations.describe(edge,styleFor(map,edge).ends):null}
    };
    const add=(n,depth,branch,parent=null,idx=-1,siblings=[])=>{
      const section=parent||n;
      slides.push({name:title(n),key:n.id,keys:[n.id],depth,branch,section:detail(section),siblings,idx,
        color:palette[branch%palette.length],topic:detail(n)})
    };
    const roots=children.get(null)||[];
    const walk=(root,index)=>{
      let queue=[{n:root,depth:0,branch:index}];
      if(!seen.has(root.id)){add(root,0,index);seen.add(root.id)}
      while(queue.length){
        if(queue.at(-1).reveal){queue.pop().reveal();continue}
        const {n,depth,branch}=queue.pop();
        const kids=(children.get(n.id)||[]).filter(k=>!seen.has(k.id));
        if(!kids.length)continue;
        if(depth>0&&mode==='cinema')add(n,depth,branch);
        const siblings=kids.map(detail);
        const tasks=kids.map((k,i)=>({n:k,depth:depth+1,branch:depth===0?i:branch,i}));
        for(const t of tasks)seen.add(t.n.id);
        const reveal=t=>add(t.n,t.depth,t.branch,n,t.i,siblings);
        if(opts.order==='level'){
          tasks.forEach(reveal);
          for(const t of tasks.reverse())queue.push(t)
        }else{
          for(const t of tasks.reverse())queue.push(t,{reveal:()=>reveal(t)})
        }
        while(queue.at(-1)?.reveal)queue.pop().reveal()
      }
    };
    roots.forEach(walk);
    for(const n of available)if(!seen.has(n.id))walk(n,0);
    return slides
  }
  slideList(mode,opts){
    if(mode==='story')return story.slides(this.m,opts.storyId,title);
    if(mode==='recall'){
      const sequence=this.autoSlides('chapters',opts),by=new Map(sequence.map(s=>[s.key,s]));
      const edges=new Map(this.m.edges.map(e=>[e.id,e])),seen=new Set(),out=[];
      const groups=new Map();
      const push=(e,reverse,back=false)=>{
        const source=by.get(reverse?e.b:e.a),target=by.get(reverse?e.a:e.b);
        const relation=e.label?.trim()||(!reverse&&e.tree?uiText('hat als Unterthema'):uiText('ist verbunden mit'));
        const key=JSON.stringify([source.key,relation,back,opts.bundle?'':e.id]);
        if(!groups.has(key))groups.set(key,[]);
        groups.get(key).push({keys:[source.key,e.id,target.key],key:target.key,edge:e.id,source:source.topic,topic:target.topic,
          relation:back?'↔ '+relation:relation,color:target.color})
      };
      const add=e=>{
        if(!e||seen.has(e.id)||!by.has(e.a)||!by.has(e.b))return;
        seen.add(e.id);
        const ends=styleFor(this.m,e).ends;
        push(e,!e.label?.trim()&&ends==='start');
        if(opts.reverse&&ends==='both'&&e.a!==e.b)push(e,true,true)
      };
      for(const s of sequence)add(edges.get(s.topic.edge));
      for(const e of edges.values())add(e);
      let number=0;
      for(const answers of groups.values()){
        number++;
        const name=number+' · '+answers[0].source.title;
        out.push({...answers[0],name:uiText('Frage ')+name,question:true,number,total:groups.size,count:answers.length});
        const solutions=answers.map(a=>a.topic.title);
        answers.forEach((a,i)=>out.push({...a,name:uiText('Auflösung ')+name,question:false,number,total:groups.size,
          count:answers.length,revealed:i+1,solutions}))
      }
      return out
    }
    if(mode==='map'){
      if(this.m.shots?.length)return this.m.shots.slice();
      const groups=(this.m.frames||[]).filter(g=>this.frameBoxes.has(g.id)).map(g=>({name:g.name,keys:[g.id]}));
      if(groups.length)return groups
    }
    return this.autoSlides(mode,opts)
  }
  changeSurface(mode){
    if(mode===paperMode(this.m)||this.model||this.preview||!surfaceChoices().some(([id])=>id===mode))return;
    const {paper}=canvasColors(this);
    this.remember();
    const theme=this.m.theme;
    theme.surface=mode;
    if(mode==='custom')theme.paper??=paper;
    if(this.playback){
      this.p.save();this.paint();this.playShot(this.playback.index)
    }else this.save()
  }
  deckSurface(){
    const {screen}=this.playback,{dark,paper,mode}=canvasColors(this);
    screen.dataset.theme=dark?'dark':'light';
    screen.dataset.surface=mode;
    screen.style.setProperty('--deck-bg',mode==='obsidian'?'var(--background-primary, '+paper+')':paper);
    this.area.style.backgroundColor=screen.style.getPropertyValue('--deck-bg');
    this.area.classList.toggle('kk-darkpaper',dark)
  }
  deckJump(key){
    const show=this.playback;
    if(!show||this.model||this.preview)return;
    const shot=show.slides[show.index],m=this.m;
    const targets=deckTools.targets(this,show,{title,noteTitle});
    key??=targets[0]?.key;
    if(key&&!targets.some(item=>item.key===key))return;
    if(!key&&!shot.bounds)return;
    const resume={storyId:show.opts.storyId,map:m.id,index:show.index,mode:show.mode,step:shot.id||shot.key,
      section:shot.section?.key,edge:shot.edge,question:shot.question,detail:show.detail,
      relation:show.activeEdge?.id,drafts:show.drafts,author:show.author};
    this.stopTour();
    this.resumeDeck=resume;
    this.spotlight=null;this.panel=null;this.hand=false;
    const target=items(m).find(item=>item.id===key);
    this.sel=target?.id;
    const frame=m.frames?.find(g=>g.id===key);
    if(frame)this.activeFrame=frame.id;
    if(target)this.ensureVisible(m,target,true);
    this.draw();
    const bounds=target?.a?this.shotBox([target.a,target.id,target.b]):this.shotBox([key]);
    if(bounds||shot.bounds)this.fit(bounds||shot.bounds);
    this.focus()
  }
  continueTour(){
    const saved=this.resumeDeck;
    if(!saved||saved.map!==this.m.id)return this.startTour();
    this.startTour(saved.index,saved.mode,saved)
  }
  lesson(kind,advance=false){lesson.open(this,kind,advance,{el,btn,title,styleFor})}
  deckGo(d){if(this.playback)lesson.go(this,d)}
  startTour(from=0,mode,resume,storyId){
    if(this.tracking||this.busy||this.editing||this.playback)return;
    this.flushMapNotes();this.closeMenu();
    const opts=this.deckPrefs??={bundle:false,reverse:false,zoom:true,recaps:false,relations:true,layout:'full',order:'path',color:true,folded:false,notes:false,motion:'soft',bounce:false};
    mode=mode||(this.m.shots?.length>1?'map':'cinema');
    if(mode==='story')opts.storyId=storyId||resume?.storyId||opts.storyId;
    let slides=this.slideList(mode,opts);
    if(!slides.length&&mode==='story'){new Notice(uiText('Keine verfügbaren Themen im Vortragsweg.'));return}
    if(!slides.length&&mode==='recall'){new Notice(uiText('Verbinde zuerst zwei sichtbare Themen für eine Lernfrage.'));return}
    if(!slides.length&&mode!=='map'){mode='map';slides=this.slideList(mode,opts)}
    if(!slides.length){new Notice(uiText('Erstelle zuerst einen Knoten oder eine Ansicht.'));return}
    if(resume){
      const found=slides.findIndex(s=>(s.id||s.key)===resume.step&&s.section?.key===resume.section&&
        s.edge===resume.edge&&s.question===resume.question);
      if(found>=0&&resume.step)from=found;
      from=clamp(from,0,slides.length-1)
    }
    this.resumeDeck=null;
    const old=this.captureView(),show=this.playback={started:Date.now(),old,slides,mode,opts,from:this.panel,hand:this.hand,index:from,focus:this.spotlight};
    if(resume)Object.assign(show,{drafts:resume.drafts,author:resume.author,detail:resume.detail,
      relationShot:slides[from],resumeRelation:resume.relation});
    this.spotlight=null;this.world.inert=true;this.hand=false;this.connect=this.binding=null;this.pickSource=false;this.sel=null;this.panel=null;
    this.contentEl.classList.add('kk-playing');
    const d=show.screen=el(this.contentEl,'dialog','screen');
    d.setAttribute('aria-label',uiText('Präsentation · ')+this.m.name);
    d.oncancel=e=>{e.preventDefault();this.deckEscape()};
    d.append(this.area);
    show.paper=el(d,'div','paper');
    show.top=el(d,'div','decktop');show.bottom=el(d,'div','deckbottom');
    show.aside=el(d,'aside','deckaside');show.aside.hidden=true;
    show.progress=el(d,'div','deckprogress');
    show.status=el(d,'div','deckstatus');show.status.setAttribute('role','status');
    const go=delta=>{if(!show.drawer)this.deckGo(delta)};
    show.paper.onclick=e=>{
      if(!e.target.closest('button,a,input')&&!d.ownerDocument.getSelection()?.toString())go(1)
    };
    let swipe;
    d.addEventListener('touchstart',e=>{
      swipe=e.touches.length===1&&!e.target.closest('button,input,aside')?e.touches[0]:null
    },{passive:true});
    d.addEventListener('touchend',e=>{
      if(!swipe||!e.changedTouches.length)return;
      const p=e.changedTouches[0],dx=p.clientX-swipe.clientX,dy=p.clientY-swipe.clientY;
      swipe=null;if(Math.abs(dx)>60&&Math.abs(dx)>2*Math.abs(dy))go(dx<0?1:-1)
    },{passive:true});
    d.addEventListener('focusin',e=>{if(e.target.matches('button,input'))d.classList.remove('kk-quiet')});
    d.addEventListener('pointermove',()=>d.classList.remove('kk-quiet'));
    d.append(this.tourbar);
    d.onpointerdown=e=>{if(e.target.closest('button'))e.preventDefault()};
    d.addEventListener('keydown',e=>{
      if(e.isComposing||e.target===this.area||e.key==='Tab')return;
      if(e.key==='Escape'){e.preventDefault();e.stopPropagation();this.deckEscape();return}
      if(e.target.closest('input,textarea,select,[contenteditable=true]'))return;
      if(e.target.matches('button')&&!['ArrowLeft','ArrowRight'].includes(e.key))return;
      this.labKey(e)
    });
    if(d.showModal)d.showModal();else d.setAttribute('open','');
    this.rebuildDeck(from)
  }
  rebuildDeck(i){
    const show=this.playback;
    show.storyKeys=new Set(show.slides.map(s=>s.key));
    show.parentNames=new Map(show.slides.filter(s=>s.idx>=0).map(s=>[s.key,s.section.title]));
    this.openForTour=new Set(show.slides.flatMap(a=>a.keys));
    for(const p of this.m.pins)if(this.openForTour.has(p.id)&&p.anchor)this.openForTour.add(p.anchor);
    for(const e of this.m.edges)if(this.openForTour.has(e.id)){this.openForTour.add(e.a);this.openForTour.add(e.b)}
    this.draw();this.focus();this.playShot(i)
  }
  deckEscape(){
    if(!this.playback)return;
    if(this.playback.interlude)lesson.close(this);
    else if(this.playback.drawer)this.deckDrawer(null);
    else if(this.playback.detail)this.playback.relationToggle?.();
    else this.stopTour()
  }
  deckDrawer(which,step){
    const show=this.playback;if(!show)return;
    if(which&&show.speaker)return;
    const opts=show.opts,a=show.aside;
    show.screen.classList.remove('kk-quiet');
    show.drawer=which;show.screen.classList.toggle('kk-draweropen',!!which);
    show.screen.dataset.drawer=which||'';
    a.replaceChildren();a.hidden=!which;this.focus();
    if(!which){this.playShot(step??show.index);return}
    const head=el(a,'div','deckhead');
    el(head,'strong',null,which==='outline'?uiText('Gliederung'):which==='comment'?uiText('Kommentieren'):uiText('Präsentation'));
    iconButton(head,'x',uiText('Schließen'),()=>this.deckDrawer(null),null,true);
    if(which==='outline'||which==='comment'){
      this.playShot(show.index);
      const root=el(a,'div',which==='outline'?'outlinebody':'deckcomposer');
      if(which==='outline')deckTools.outline(this,show,root,{el,btn,normQuery});
      else deckTools.composer(this,show,root,{el,btn,title,noteTitle,id});
      return
    }
    const change=(key,value)=>{
      if(key==='mode'&&value===show.mode&&value!=='story')return;
      const control=a.contains(a.ownerDocument.activeElement)&&a.ownerDocument.activeElement.dataset.kkField;
      const old=show.slides[show.index],mode=key==='mode'?value:show.mode;
      const slides=['mode','order','folded','bundle','reverse'].includes(key)?this.slideList(mode,{...opts,[key]:value}):show.slides;
      if(!slides.length){new Notice(uiText('Keine sichtbaren Themen. Blende eingeklappte Äste ein.'));return}
      // A reordered presentation follows its subject, even when chapter overviews
      // disappear. Changing to a different authored path starts at its opening.
      let target=show.index;
      if(slides!==show.slides){
        const topic=old.key||old.keys?.[0];
        const same=s=>topic&&(s.key||s.keys?.[0])===topic;
        target=mode==='story'&&key==='mode'?0:slides.findIndex(s=>old.id?s.id===old.id:
          same(s)&&s.question===old.question&&s.edge===old.edge&&s.section?.key===old.section?.key);
        if(target<0&&mode==='recall')target=slides.findIndex(s=>s.question&&s.source?.key===topic);
        if(target<0)target=slides.findIndex(s=>same(s)&&s.question!==false);
        if(target<0&&old.section)target=slides.findIndex(s=>s.key===old.section.key);
        if(target<0)target=mode==='recall'?0:Math.min(show.index,slides.length-1)
      }
      opts[key]=value;show.mode=mode;show.slides=slides;show.index=target;
      this.rebuildDeck(target);
      const oldTop=a.scrollTop;this.deckDrawer('settings');a.scrollTop=oldTop;focusKey(a,control)
    };
    const heading=t=>el(a,'div','decklabel',t);
    const group=(key,values)=>{
      const row=el(a,'div','decksegments');
      for(const [v,title] of values){
        const b=fieldKey(btn(row,title,()=>change(key,v)),key+':'+v);b.setAttribute('aria-pressed',String(opts[key]===v))
      }
    };
    const toggle=(key,name)=>{
      const b=fieldKey(btn(a,name,()=>change(key,!opts[key])),key);b.classList.add('kk-deckswitch');b.setAttribute('role','switch');b.setAttribute('aria-checked',String(opts[key]));
      el(b,'span','switchtrack')
    };
    heading(uiText('Modus · ')+show.slides.length+uiText(' Schritte'));
    for(const [mode,icon,label,description] of deckModes){
      const name=uiText(label),info=uiText(description);
      const b=iconButton(a,icon,name,()=>change('mode',mode),name,true);fieldKey(b,'mode:'+mode);b.classList.add('kk-deckmode');
      const wrap=el(b,'span');el(wrap,'strong',null,name);el(wrap,'small',null,info);
      b.setAttribute('aria-pressed',String(mode===show.mode))
    }
    for(const path of this.m.stories||[]){
      const option=btn(a,path.name,()=>{if(show.mode==='story'&&opts.storyId===path.id)return;opts.storyId=path.id;change('mode','story')});
      fieldKey(option,'story:'+path.id);option.classList.add('kk-deckmode');
      option.setAttribute('aria-pressed',String(show.mode==='story'&&opts.storyId===path.id));
      option.disabled=!story.slides(this.m,path.id,title).length
    }
    heading(uiText('Karte und Präsentation'));
    const surfaces=el(a,'div','decksegments');surfaces.classList.add('kk-surfacechoices');
    for(const [id,label] of surfaceChoices()){
      const choice=btn(surfaces,label,()=>{
        this.changeSurface(id);
        for(const item of surfaces.children)item.setAttribute('aria-pressed',String(item.dataset.surface===paperMode(this.m)))
      });
      choice.dataset.surface=id;choice.setAttribute('aria-pressed',String(id===paperMode(this.m)));
      choice.disabled=!!(this.model||this.preview)
    }
    heading(uiText('Darstellung'));
    if(show.mode!=='recall')toggle('relations',uiText('Beziehungen anzeigen'));
    else{
      toggle('bundle',uiText('Gleiche Fragen bündeln'));
      toggle('reverse',uiText('Doppelpfeile rückwärts abfragen'))
    }
    toggle('color',uiText('Zweigfarben'));if(!show.speaker&&show.mode!=='story')toggle('notes',uiText('Notes einblenden'));else heading(uiText('Notes bleiben in der Regie'));
    heading(uiText('Übergänge'));group('motion',[['off',uiText('Aus')],['soft',uiText('Sanft')],['quick',uiText('Schnell')]]);
    if(lesson.canReview(show))toggle('recaps',uiText('Automatische Zwischenübersichten'));
    if(opts.motion!=='off'){
      toggle('zoom',uiText('Räumlicher Zoom'));
      toggle('bounce',uiText('Nachfedern'))
    }
    if(show.mode==='story')return this.playShot(show.index);
    if(show.mode!=='map'||(!this.m.shots?.length&&!this.m.frames?.length)){
      heading(uiText('Reihenfolge'));group('order',[['path',uiText('Ast für Ast')],['level',uiText('Geschwister zuerst')]]);
      toggle('folded',uiText('Eingeklappte Äste zeigen'))
    }
    this.playShot(show.index)
  }
  deckStep(show,shot){
    const {paper,screen,opts,mode,slides,index,top,bottom}=show;
    const map=mode==='map',recall=mode==='recall',wide=!recall&&screen.clientWidth-(show.drawer?316:0)>720;
    const sameSlide=show.lastShot===shot&&show.lastDetail===!!show.detail;
    const scroll=sameSlide?[paper.scrollTop,paper.scrollLeft]:null;
    show.lastDetail=!!show.detail;
    paper.scrollTop=0;paper.scrollLeft=0;
    const layout=wide&&mode!=='story'?opts.layout:'full';
    this.deckSurface();screen.dataset.mode=mode;screen.dataset.layout=layout;
    screen.style.setProperty('--branch',opts.color?(shot.color||'#ad99ff'):'#b9bdc9');
    screen.style.setProperty('--move',opts.motion==='off'?'0ms':opts.motion==='quick'?'230ms':'490ms');
    screen.style.setProperty('--ease',opts.bounce?'cubic-bezier(.22,.85,.25,1.08)':'cubic-bezier(.18,.75,.22,1)');
    const group=(parent,icon,name,fn,pressed)=>{
      const b=iconButton(parent,icon,name,fn,name,true);
      if(pressed!==undefined)b.setAttribute('aria-pressed',String(pressed));
      return b
    };
    top.replaceChildren();bottom.replaceChildren();
    const display=el(top,'div','deckcluster');
    for(const [k,icon,name] of [['full','maximize',uiText('Vollansicht')],['split','columns-2',uiText('Geteilte Ansicht')],['pip','picture-in-picture-2',uiText('Bild im Bild')]]){
      if(!wide&&k!=='full')continue;
      group(display,icon,name,()=>{opts.layout=k;this.playShot(index);this.focus()},layout===k)
    }
    if(recall||mode==='story')display.hidden=true;
    const right=el(top,'div','deckcluster');
    if(!recall){
      const tools=el(top,'div','deckcluster');
      tools.classList.add('kk-lessonbar');
      const action=(icon,label,kind,key)=>group(tools,icon,uiText(label)+' · '+key,()=>this.lesson(kind));
      if(lesson.canReview(show))action('waypoints','Zwischenübersicht','review','M');
      if(lesson.topic(this,shot))action('book-open','Definition','definition','D');
      show.buildButton=action('step-forward','Beziehung aufbauen','build','E')
    }
    if(!this.model&&!this.preview){
      const jump=group(right,'locate-fixed',uiText('Auf Karte zeigen'),()=>this.deckJump());
      jump.title=uiText('Auf Karte zeigen')+' · G';
      jump.disabled=!shot.key&&!shot.keys.length&&!shot.bounds&&!this.m.edges.length;
      const comment=group(right,'message-square-plus',uiText('Kommentieren'),()=>this.deckDrawer(show.drawer==='comment'?null:'comment'),show.drawer==='comment');
      comment.title=uiText('Kommentieren')+' · C'
    }
    if(!require('obsidian').Platform?.isMobile)group(right,'monitor-play',uiText('Private Regie')+' · P',()=>presenter.open(this,show,Notice));
    group(right,'eye-off',uiText('Steuerung ausblenden'),()=>{this.focus();screen.classList.add('kk-quiet')}).title=uiText('Steuerung ausblenden · B · Maus bewegen zum Anzeigen');
    group(right,'settings-2',uiText('Präsentation einstellen'),()=>this.deckDrawer(show.drawer==='settings'?null:'settings'),show.drawer==='settings');
    const end=btn(right,uiText('Beenden'),()=>this.stopTour(),uiText('Präsentation beenden · Esc'));end.classList.add('kk-deckend');end.setAttribute('aria-label',uiText('Präsentation beenden'));
    deckTools.context(this,show,shot,{el,btn});
    show.status.textContent=uiText('Schritt ')+(index+1)+uiText(' von ')+slides.length+' · '+shot.name;
    show.progress.style.width=((index+1)*100/slides.length)+'%';
    const bar=this.tourbar;bar.replaceChildren();
    group(bar,'rotate-ccw',uiText('Neu starten'),()=>this.playShot(0)).disabled=!index;
    group(bar,'chevron-left',uiText('Vorherige Ansicht'),()=>this.deckGo(-1)).disabled=!index;
    el(bar,'span','slidecount',(index+1)+' / '+slides.length);
    if(index===slides.length-1)group(bar,'check',uiText('Vortrag abschließen'),()=>this.stopTour());
    else group(bar,'chevron-right',uiText('Nächste Ansicht'),()=>this.deckGo(1));
    group(bar,'list-tree',uiText('Gliederung'),()=>this.deckDrawer(show.drawer==='outline'?null:'outline'),show.drawer==='outline');
    const prior=show.lastShot,carry=prior&&prior!==shot&&shot.section&&prior.section&&
      (prior.section.key===shot.section.key||prior.key===shot.section.key);
    const origin=carry&&(prior.section.key===shot.section.key?paper.querySelector('h1'):
      paper.querySelector('.kk-now .kk-concept > span:last-child'));
    const priorTitle=origin?deckRelations.moveStart(origin,show):null;
    // Keep siblings in place as emphasis moves from one concept to another.
    const positions=new Map();
    if(priorTitle&&prior.section.key===shot.section.key){
      for(const row of paper.querySelectorAll('.kk-branchlist > button')){
        const box=deckRelations.moveStart(row,show);
        if(box)positions.set(row.dataset.topic,box)
      }
    }
    paper.replaceChildren();
    const scene=el(paper,'section','scene');
    const n=shot.topic,section=shot.section;
    const previous=show.lastShot;
    if(previous===shot)scene.classList.add('kk-still');
    else if(carry)scene.classList.add('kk-continuation');
    show.lastShot=shot;
    const noteKeys=new Set((recall?[shot.key,shot.edge]:[...shot.keys,n?.edge]).filter(Boolean));
    const notes=opts.notes&&!show.speaker&&!shot.question&&mode!=='story'?(this.m.notes||[]).filter(r=>noteKeys.has(r.anchor)).map(r=>noteText(r.body).trim()).filter(Boolean):[];
    const media=this.m.nodes.find(x=>x.id===shot.key&&x.image);
    if(recall){
      scene.classList.add('kk-recall');
      el(scene,'div','chaptertag',(shot.question?uiText('Frage '):uiText('Auflösung '))+shot.number+uiText(' von ')+shot.total+(shot.count>1?'   ·   '+(shot.revealed||0)+' / '+shot.count:''));
      el(scene,'h1',null,shot.source.title);
      el(scene,'div','relationship',shot.relation);
      if(shot.question){
        const reveal=btn(scene,uiText('Antwort aufdecken'),()=>this.playShot(index+1),uiText('Antwort aufdecken · Leertaste'));
        reveal.classList.add('kk-reveal')
      }else{
        for(const text of shot.solutions.slice(0,shot.revealed))el(scene,'div','answer',text);
        this.renderImage(scene,media,true);
        show.status.textContent+=' · '+shot.topic.title
      }
    }else if(map){
      el(scene,'div','chaptertag',uiText('Ansicht ')+(index+1));
      el(scene,'h1',null,shot.name);
      if(layout==='split')slides.forEach((s,i)=>{
        const b=btn(scene,s.name,()=>this.playShot(i));b.classList.toggle('kk-now',i===index)
      })
    }else if(mode==='story'){
      scene.classList.add('kk-storyscene');
      el(scene,'div','chaptertag',shot.pathName+'   ·   '+shot.chapterNumber+'   /   '+(shot.kind==='ask'?uiText('Leitfrage'):shot.kind==='take'?uiText('Kernaussage'):shot.chapterName));
      el(scene,'h1',null,shot.name);
      if(shot.kind==='topic')this.renderImage(scene,media,true)
    }else if(shot.idx===-1){
      const parent=show.parentNames?.get(shot.key);
      if(parent||this.m.name!==shot.name)el(scene,'div','chaptertag',parent||this.m.name);
      el(scene,'h1',null,shot.name);
      this.renderImage(scene,media,true);
      const children=[];
      for(let j=0;j<slides.length;j++){
        const s=slides[j];if(s.section?.key===shot.key&&s.idx>=0)children.push([s,j])
      }
      if(children.length&&!media){
        const agenda=el(scene,'nav','agenda');agenda.setAttribute('aria-label',uiText('Überblick'));
        agenda.dataset.count=String(Math.min(children.length,6));
        const labelled=children.filter(([child])=>/^.{0,18}\b\d+[.:)]\s/u.test(child.name)).length>=2;
        for(const [s,j] of children.slice(0,6)){
          const b=btn(agenda,'',()=>this.playShot(j),s.name);
          b.style.setProperty('--item',s.color&&opts.color?s.color:'var(--branch)');
          const marker=el(b,'span','topicmark');
          if(labelled)marker.classList.add('kk-tick');
          else marker.textContent=String(s.idx+1);
          const concept=el(b,'strong');
          if(opts.relations!==false&&s.topic.label?.trim())
            deckRelations.caption(concept,s.topic.relation,el);
          el(concept,'span','agendaname',s.name)
        }
        if(children.length>6)btn(agenda,'+ '+(children.length-6)+' '+uiText('weitere'),()=>this.deckDrawer('outline')).classList.add('kk-moretopics')
      }
    }else{
      scene.classList.add('kk-pair');
      const left=el(scene,'div','topictitle');
      el(left,'div','chaptertag',uiText('Thema ')+(shot.idx+1)+uiText(' von ')+shot.siblings.length);
      el(left,'h1',null,section.title);
      this.renderImage(left,media||this.m.nodes.find(x=>x.id===section.key&&x.image),true);
      const stack=el(scene,'div','branchlist');
      const long=shot.siblings.some(s=>s.title.length+(s.label?.length||0)>65);
      const compact=paper.clientHeight<675||paper.clientWidth<660||long;
      const pageSize=compact?(mode==='chapters'?4:2):mode==='chapters'?6:3;
      const start=Math.floor(shot.idx/pageSize)*pageSize;
      const shown=shot.siblings.slice(start,mode==='chapters'?start+pageSize:shot.idx+1);
      shown.forEach((s,j)=>{
        const active=s.key===shot.key;
        const row=btn(stack,'',()=>{
          const i=slides.findIndex(x=>x.key===s.key&&x.section?.key===section.key);if(i>=0)this.playShot(i)
        },s.title);
        row.dataset.topic=s.key;
        if(positions.has(s.key))row.style.animation='none';
        row.classList.toggle('kk-now',active);
        if(active)row.setAttribute('aria-current','step');
        el(row,'span','ordinal',String(start+j+1));
        const text=el(row,'span','concept');
        if(opts.relations!==false&&s.label?.trim())deckRelations.caption(text,s.relation,el);
        el(text,'span',null,s.title)
      })
    }
    deckRelations.render(this,show,shot,scene,{el,btn,title,styleFor});
    if(show.buildButton)show.buildButton.disabled=!lesson.edgeFor(this,show);
    for(const text of notes)el(scene,'p','speakernote',text);
    screen.classList.toggle('kk-withnotes',!!notes.length);
    const sceneWide=paper.clientWidth||800;
    const h=scene.querySelector('h1');
    const pair=scene.classList.contains('kk-pair');
    const size=Math.min(recall?64:pair?76:94,sceneWide*(pair?.046:.074));
    const maxTitle=paper.clientHeight*(pair?.45:scene.querySelector('.kk-agenda')?.32:.60);
    h.style.fontSize=Math.max(24,size)+'px';
    for(let i=0;i<8&&h.scrollHeight>maxTitle&&parseFloat(h.style.fontSize)>24;i++)h.style.fontSize=Math.max(24,parseFloat(h.style.fontSize)*.82)+'px';
    const active=scene.querySelector('.kk-now')||scene.querySelectorAll('.kk-answer')[shot.revealed-1]||scene.querySelector('.kk-reveal');
    if(active&&paper.clientHeight&&paper.scrollHeight>paper.clientHeight){
      const offset=active.getBoundingClientRect().bottom-paper.getBoundingClientRect().bottom+94;
      if(offset>0)paper.scrollTop=offset
    }
    if(scroll){paper.scrollTop=scroll[0];paper.scrollLeft=scroll[1]}
    if(!carry)lesson.transition(this,show,previous,shot,scene);
    lesson.locator(this,show,previous,shot,scene);
    deckRelations.moveEnd(h,priorTitle,show);
    if(positions.size)for(const row of scene.querySelectorAll('.kk-branchlist > button')){
      deckRelations.moveEnd(row,positions.get(row.dataset.topic),show)
    }
  }
  playShot(i){
    const show=this.playback;if(!show)return;
    const win=this.area.ownerDocument.defaultView;
    if(show.raf)win.cancelAnimationFrame(show.raf);
    const next=clamp(i,0,show.slides.length-1);
    if(next!==show.index&&show.interlude)lesson.close(this);
    if(next!==show.index&&show.drawer)return this.deckDrawer(null,next);
    show.index=next;
    const shot=show.slides[show.index];
    if(show.relationShot!==shot)show.detail=false;
    const cameraKeys=shot.idx>=0&&shot.section?[...shot.keys,shot.section.key,shot.topic.edge]:shot.keys;
    const b=this.shotBox(cameraKeys)||shot.bounds;
    this.deckStep(show,shot);show.speaker?.update?.();
    if(!b||show.mode==='recall')return;
    if(show.screen.dataset.layout==='full'&&show.mode!=='map')return;
    const dock=show.screen.querySelector('.kk-maprelation');
    const width=this.area.clientWidth,height=Math.max(40,this.area.clientHeight-(dock?92+dock.offsetHeight:show.screen.dataset.layout==='pip'?0:68));
    const dest=fitCamera(b,width,height,2.1);
    const before=this.captureView();
    const dip=show.opts.zoom?lesson.pullback(before,dest,width,height):0;
    let start;
    const instant=show.opts.motion==='off'||!win.requestAnimationFrame||win.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const step=time=>{
      if(this.playback!==show)return;
      start??=time;
      const t=instant?1:clamp((time-start)/(show.opts.motion==='quick'?260:520+dip*140),0,1),p=t*t*(3-2*t);
      this.z=before.z*Math.pow(dest.z/before.z,p)/(1+dip*Math.sin(Math.PI*p)**2);
      for(const [k,size] of [['ox',width],['oy',height]]){
        const a=(size/2-before[k])/before.z,y=(size/2-dest[k])/dest.z;
        this[k]=size/2-(a+(y-a)*p)*this.z
      }
      this.transform();
      if(t<1)show.raf=win.requestAnimationFrame(step)
    };
    step(win.performance.now())
  }
  stopTour(){
    const show=this.playback;if(!show)return;
    if(show.raf)this.area.ownerDocument.defaultView.cancelAnimationFrame(show.raf);
    show.speaker?.leaf.detach();
    if(show.screen.open)show.screen.close?.();
    this.stage.prepend(this.area);this.area.append(this.tourbar);
    show.screen.remove();this.tourbar.replaceChildren();
    this.world.inert=false;this.openForTour=null;this.playback=null;this.contentEl.classList.remove('kk-playing');
    this.panel=show.from;this.hand=show.hand;this.spotlight=show.focus;this.applyView(show.old)
  }
  labKey(e){
    const k=e.key,mod=e.metaKey||e.ctrlKey;
    if(this.playback){
      if(mod||k==='Tab')return true;
      e.preventDefault();e.stopPropagation();
      if(k==='Escape')this.deckEscape();
      else if(this.playback.interlude){
        if(['ArrowRight','ArrowDown',' ','Enter','PageDown'].includes(k))this.deckGo(1);
        else if(['ArrowLeft','ArrowUp','PageUp'].includes(k))this.deckGo(-1);
        else if(['e','d','m'].includes(k.toLowerCase()))lesson.close(this)
      }
      else if(k.toLowerCase()==='p'&&!require('obsidian').Platform?.isMobile)presenter.open(this,this.playback,Notice);
      else if(k.toLowerCase()==='c'&&this.playback.speaker)this.playback.speaker.focusComment?.();
      else if(this.playback.speaker&&['g','s','o','/','b'].includes(k.toLowerCase()))return true;
      else if(k.toLowerCase()==='c'&&!this.model&&!this.preview)this.deckDrawer(this.playback.drawer==='comment'?null:'comment');
      else if(k.toLowerCase()==='g'&&!this.model&&!this.preview)this.deckJump();
      else if(k.toLowerCase()==='b'&&!this.playback.drawer)this.playback.screen.classList.toggle('kk-quiet');
      else if(k==='/'||k==='o')this.deckDrawer(this.playback.drawer==='outline'?null:'outline');
      else if(k==='s')this.deckDrawer(this.playback.drawer==='settings'?null:'settings');
      else if(this.playback.drawer)this.deckDrawer(null);
      else if(k.toLowerCase()==='e')this.lesson('build');
      else if(k.toLowerCase()==='m')this.lesson('review');
      else if(k.toLowerCase()==='d')this.lesson('definition');
      else if(k.toLowerCase()==='z'){
        const show=this.playback;show.opts.zoom=!show.opts.zoom;this.playShot(show.index);
        new Notice(uiText('Räumlicher Zoom')+' · '+uiText(show.opts.zoom?'An':'Aus'))
      }
      else if(k.toLowerCase()==='r'&&this.playback.relationToggle)this.playback.relationToggle();
      else if(this.playback.relationMove&&(k==='['||k===']'))this.playback.relationMove(k==='['?-1:1);
      else if(['ArrowRight','ArrowDown',' ','Enter','PageDown'].includes(k))this.deckGo(1);
      else if(['ArrowLeft','ArrowUp','PageUp'].includes(k))this.deckGo(-1);
      else if(k==='Home'||k==='End')this.playShot(k==='Home'?0:this.playback.slides.length-1);
      return true
    }
    if(this.connect||this.binding||this.pickSource)return false;
    let fn;
    if(mod&&!e.shiftKey&&k.toLowerCase()==='k')fn=()=>this.palette();
    else if(!mod&&k==='?')fn=()=>this.openLab(this.panel==='shortcuts'?null:'shortcuts');
    else if(!mod&&e.shiftKey&&k.toLowerCase()==='k')fn=()=>this.openLab(this.panel==='ai'?null:'ai');
    else if(!mod&&e.shiftKey&&k.toLowerCase()==='e')fn=()=>this.openModel(true);
    else if(!mod&&k==='Escape'&&(Object.hasOwn(graphPanel.sections,this.panel)||this.panel==='shortcuts'))fn=()=>this.openLab(null);
    else if(mod&&k.toLowerCase()==='g')fn=()=>e.shiftKey?this.breakGroup(this.frameOfSelection()):this.makeGroup();
    else if(!mod&&k==='/')fn=()=>this.openLab('findAll');
    else if(!mod&&k==='Escape'&&this.spotlight)fn=()=>this.leaveFocus();
    else if(!mod&&k==='F5')fn=()=>this.continueTour();
    else if(!mod&&k.toLowerCase()==='z'&&e.shiftKey&&this.node)fn=()=>this.highlight();
    else if(!mod&&k==='z'&&this.node)fn=()=>this.focusAround();
    if(!fn)return false;
    e.stopPropagation();e.preventDefault();if(!e.repeat)fn();return true
  }
  // In live mode the canvas and text are two projections of the same map.
  // Only an unfinished edit is isolated. Incoming revisions can replace a
  // clean model even when the text field still has focus.
  syncLive(force=false,keepSource=false){
    const s=this.live;
    if(!s||this.model||this.preview||this.tracking||this.editing||this.playback||s.composing)return;
    const m=this.m,snapshot=JSON.stringify(m);
    if(!force&&s.snapshot===snapshot)return;
    const same=s.base.id===m.id,prev=same?s.names:null;
    const prevMap=same?JSON.parse(s.snapshot):null;
    const details=same?s.details:new Set();
    if(prevMap&&!keepSource){
      const ids=new Map(items(prevMap).map(t=>[t.id,t]));
      for(const obj of items(m)){
        const old=ids.get(obj.id);
        if(!old||obj.x!==old.x||obj.y!==old.y||JSON.stringify(obj.style)!==JSON.stringify(old.style)||
          ['startPort','endPort','c1','c2','fixedBend','fold','at'].some(k=>JSON.stringify(obj[k])!==JSON.stringify(old[k])))details.add(obj.id)
      }
    }
    const next=modelSource(m,prev,details);
    const input=s.input,from=input.selectionStart,to=input.selectionEnd,x=input.scrollLeft,y=input.scrollTop;
    // Keep typed spacing, comments and caret until the next visual change.
    if(keepSource&&s.result.rows.every(r=>!r.name.startsWith('$')))next.text=input.value;
    if(input.value!==next.text){
      const oldLines=input.value.split('\n'),lines=next.text.split('\n');
      const mapCursor=pos=>{
        const prefix=input.value.slice(0,pos).split('\n'),i=prefix.length-1;
        const key=oldLines[i]?.match(/^([^ :=]+(?: [^ :=]+)?)\s*[:=]/)?.[0];
        let j=key?lines.findIndex(l=>l.startsWith(key)):-1;
        if(j<0)j=Math.min(i,lines.length-1);
        return lines.slice(0,j).reduce((a,l)=>a+l.length+1,0)+Math.min(lines[j].length,prefix.at(-1).length)
      };
      const a=mapCursor(from),b=mapCursor(to);
      input.value=next.text;input.setSelectionRange(a,b);input.scrollTop=y;input.scrollLeft=x
    }
    Object.assign(s,next,{details,snapshot,draft:null,dirty:false,confirm:null,arrange:false,result:null,valid:true});
    s.refreshDrafts?.();
    s.apply.disabled=true;s.apply.textContent=uiText('Speichern');s.cancel.textContent=uiText('Schließen');
    s.layoutButton.setAttribute('aria-pressed','false');s.layoutButton.disabled=false;s.mode.disabled=false;
    s.status(m.nodes.length+' Knoten · '+m.edges.length+uiText(' Verbindungen · lokal'));
  }
  beginLive(s){
    if(!s.live||this.model===s)return;
    s.dirty=true;s.mode.disabled=true;
    s.draft=structuredClone(s.base);this.model=s;
    this.world.inert=this.foot.inert=this.bar.inert=this.side.inert=this.tools.inert=true;
    this.contentEl.classList.add('kk-pendingtext');this.closeMenu()
  }
  resumeLive(s,keepSource=false){
    const win=this.area.ownerDocument.defaultView;
    win.clearTimeout(s.timer);win.clearTimeout(s.autoTimer);
    this.model=null;this.contentEl.classList.remove('kk-pendingtext');
    this.world.inert=this.foot.inert=this.bar.inert=this.side.inert=this.tools.inert=false;
    s.saving=false;s.pane.inert=false;s.input.readOnly=false;
    this.syncLive(true,keepSource);this.draw()
  }
  liveSelection(){
    const s=this.live,key=this.activeFrame||this.sel;
    if(!s||this.model||s.input===this.contentEl.ownerDocument.activeElement||this.editing||!key)return;
    const name=s.names.get(key);if(!name)return;
    const lines=s.input.value.split('\n');
    const line=lines.findIndex(l=>l.startsWith(name+' =')||l.startsWith(name+':')||
      ['frame','gruppe','pin','note','sicht'].some(k=>l.startsWith(k+' '+name+' ')));
    if(line<0)return;
    const start=lines.slice(0,line).reduce((a,l)=>a+l.length+1,0);
    s.input.setSelectionRange(start,start+lines[line].length);
    const h=parseFloat(s.input.ownerDocument.defaultView.getComputedStyle(s.input).lineHeight)||19;
    if(line*h<s.input.scrollTop||line*h>s.input.scrollTop+s.input.clientHeight-32)s.input.scrollTop=Math.max(0,line*h-s.input.clientHeight/2)
  }

  keepDraft(){
    try{drafts.remember(this)}
    catch{new Notice(uiText('Textentwurf konnte auf diesem Gerät nicht gesichert werden.'),9000)}
  }
  openModel(live=false,recovery=null){
    if(this.live){this.leaveModel();return}
    if(this.model||this.busy||this.tracking||this.editing||this.playback||this.naming)return;
    this.flushMapNotes();this.closeMenu();
    const base=this.m,prior=this.captureView(),win=this.area.ownerDocument.defaultView;
    const session=modelSource(base,recovery?new Map(recovery.names):undefined);
    this.spotlight=null;this.panel=null;this.connect=this.binding=null;this.pickSource=false;this.hand=true;this.sel=null;
    this.draw();
    const pane=el(this.stage,'aside','modelpane'),head=el(pane,'div','labhead');
    Object.assign(session,{pane,prior,opened:JSON.stringify(base),draft:structuredClone(base)});
    session.snapshot=session.opened;
    this.model=session;session.live=live;session.details=new Set();
    if(live){this.live=session;this.contentEl.classList.add('kk-livetext')}
    else this.contentEl.classList.add('kk-modeling');
    this.bar.inert=this.foot.inert=this.world.inert=true;
    const icon=(p,i,label,action)=>iconButton(p,i,label,action,label,true);
    el(head,'strong',null,uiText('Texteditor'));
    const mode=btn(head,live?'Live':uiText('Entwurf'),()=>{
      if(session.saving||session.dirty||input.value!==session.text||session.arrange)return;
      const prior=session.prior,opened=session.opened;
      this.leaveModel(true,true);this.openModel(!live);
      const next=this.model||this.live;
      if(next&&next.opened===opened)next.prior=prior
    },live?uiText('Zur geschützten Vorschau wechseln'):uiText('Zum automatischen Speichern wechseln'));
    mode.classList.add('kk-livemode');mode.setAttribute('aria-pressed',String(live));
    session.mode=mode;
    icon(head,'scan',uiText('Vorschau einpassen'),()=>this.fit());
    icon(head,'x',uiText('Texteditor schließen'),()=>this.leaveModel());
    const help=el(pane,'details','modelhelp');
    el(help,'summary',null,uiText('So schreibst du eine Karte'));
    el(help,'p',null,'Ein Objekt pro Zeile. Kürzel verbinden die Einträge. Groß- und Kleinschreibung zählen.');
    const example='idee = Idee\nziel = Ziel\nweg: idee => ziel : führt zu\npin merker @weg = Prüfen';
    el(help,'pre',null,example);
    el(help,'p',null,'=> Kind   ·   -> Pfeil   ·   <-> beide   ·   <- zurück   ·   -- Linie');
    el(help,'p',null,'Mit „note info @ziel = Text“ ergänzt du eine Note. Mit „frame f = Bereich“ legst du eine Fläche an. # beginnt eine Kommentarzeile.');
    el(help,'p',null,'Setze den Cursor auf ein Objekt und wähle „Zeilendetails“, um Position und eigene Stile einzufügen.');
    el(help,'p',null,'Optionen hinter | als JSON ergänzen, etwa | {"x":0,"y":50,"bg":"#e5efff"}. Die Startseite im Vault erklärt alle Formate.');
    el(help,'p',null,'Die Kürzel bestehender Zeilen beibehalten. Veränderte Note-Texte werden als Klartext übernommen. Kommentare gelten für diese Sitzung.');
    el(help,'p',null,'Live speichert gültige Änderungen nach einer kurzen Pause, auch neue Markdown-Seiten. Für einen Versuch ohne Schreibzugriff zuerst auf „Live“ klicken und zum Entwurf wechseln.');
    const actions=el(pane,'div','modelactions');
    const insert=btn(help,uiText('Beispiel einfügen'),()=>{
      let i=1;
      while(new RegExp('\\b(?:idee|ziel|weg|merker)'+i+'\\b').test(input.value))i++;
      const sample=example.replace(/\b(idee|ziel|weg|merker)\b/g,'$1'+i).replace('= Idee','= Idee '+i).replace('= Ziel','= Ziel '+i);
      this.beginLive(session);input.value=input.value.trimEnd()+'\n\n'+sample+'\n';input.focus();input.setSelectionRange(input.value.length,input.value.length);
      input.scrollTop=input.scrollHeight;refresh()
    });
    insert.title=uiText('Beispiel unten ergänzen');
    btn(actions,uiText('Zeilendetails'),()=>{
      this.beginLive(session);const cursor=input.selectionStart,line=input.value.slice(0,cursor).split('\n').length;
      refresh(true);if(!session.valid)return;
      const row=session.result.rows.find(r=>r.line===line);
      if(!row||!['node','edge','pin'].includes(row.type)){
        if(live&&!session.arrange&&input.value===session.text)this.resumeLive(session);
        status('Setze den Cursor in eine Zeile mit einem Knoten, einem Pfeil oder einer Haftnotiz.');input.focus();return
      }
      const lines=input.value.split('\n'),prev=lines[line-1],obj=row.obj;
      session.details.add(obj.id);
      const data={};
      const fields=row.edge?['at','c1','c2','startPort','endPort','fixedBend']:['x','y','image','linkedMap','fold','side','hideCaption'];
      for(const k of fields)if(obj[k]!=null)data[k]=obj[k];

      for(const k of ['bg','fg','border','width','dash','route','size','align','radius','pad','span','bold','italic','shadow','list','underline','strike','family','ends'])
        if(obj.style?.[k]!=null)data[k]=obj.style[k];
      if(row.edge&&data.at==null)data.at=.5;
      const prefix=row.prefix+(row.edge&&row.edge[5]===undefined?' :':'')+' | ';
      const rendered=prefix+JSON.stringify({...data,...row.options});
      const start=input.value.lastIndexOf('\n',Math.max(0,cursor-1))+1;
      input.setRangeText(rendered,start,start+prev.length,'end');
      input.focus();input.setSelectionRange(start+prefix.length+1,start+prefix.length+1);refresh()
    },uiText('Position und gesetzte Stile für die aktuelle Zeile einfügen'));
    const layoutButton=btn(actions,uiText('Anordnen'),()=>{
      if(!session.valid)return;
      this.beginLive(session);session.arrange=!session.arrange;
      layoutButton.setAttribute('aria-pressed',String(session.arrange));refresh()
    },uiText('Positionen für die gesamte Vorschau automatisch berechnen'));
    el(actions,'div','spacer');
    const guide=icon(actions,'circle-help',uiText('Schreibhilfe'),()=>{help.open=!help.open});
    help.ontoggle=()=>guide.setAttribute('aria-expanded',String(help.open));
    actions.after(help);
    layoutButton.setAttribute('aria-pressed','false');
    session.recoveryId=recovery?.id;
    const saved=el(pane,'div','savedtext');
    const source=el(pane,'div','source');
    const gutter=el(source,'div','linenumbers');gutter.setAttribute('aria-hidden','true');
    const input=el(source,'textarea','modelinput');session.input=input;
    let lines=0;
    const numbers=()=>{
      const count=input.value.split('\n').length;
      if(lines!==count){
        gutter.textContent=Array.from({length:count},(_,i)=>i+1).join('\n');lines=count
      }
      gutter.scrollTop=input.scrollTop
    };
    input.onscroll=()=>{gutter.scrollTop=input.scrollTop};
    input.value=session.text;input.setAttribute('aria-label',uiText('Karte als Text'));input.spellcheck=false;
    input.setAttribute('autocorrect','off');input.setAttribute('autocapitalize','off');input.wrap='off';
    const info=el(pane,'div','modelstatus');info.setAttribute('role','status');
    const foot=el(pane,'div','modelfoot');
    const cancel=btn(foot,uiText('Abbrechen'),()=>this.leaveModel());
    const apply=btn(foot,uiText('Übernehmen'),()=>this.applyModel(),uiText('Übernehmen · ⌘ Enter'));apply.classList.add('mod-cta');
    const status=(s,error=false)=>{
      numbers();info.textContent=s;info.classList.toggle('kk-invalid',error);
      const n=error&&Number(/^Zeile (\d+) ·/.exec(s)?.[1]);
      input.setAttribute('aria-invalid',String(!!n));
      if(n)btn(info,uiText('Zur Zeile'),()=>{
        const rows=input.value.split('\n');
        if(!rows[n-1]&&n>rows.length)return;
        const start=rows.slice(0,n-1).reduce((sum,line)=>sum+line.length+1,0);
        input.focus();input.setSelectionRange(start,start+rows[n-1].length);
        const h=parseFloat(win.getComputedStyle(input).lineHeight)||21;
        input.scrollTop=Math.max(0,(n-1)*h-input.clientHeight/2)
      })
    };
    const refresh=(details=false)=>{
      win.clearTimeout(session.timer);win.clearTimeout(session.autoTimer);
      if(this.model!==session||session.saving)return;
      session.valid=false;session.confirm=null;apply.textContent=uiText('Übernehmen');cancel.textContent=uiText('Abbrechen');
      const last=session.draft;
      if(live&&!details&&session.ready&&input.value===session.text&&!session.arrange){
        this.resumeLive(session);return
      }
      try{
        const result=compileModel(session,input.value,this.app.vault);
        if(session.arrange||result.map.autoLayout&&result.map.nodes.length>session.base.nodes.length)layout(result.map);
        session.draft=result.map;this.paint();
        if(!session.rendered||session.count!==items(result.map).length||session.arrange!==session.lastLayout)this.fit();
        session.count=items(result.map).length;session.rendered=true;session.lastLayout=session.arrange;
        const {map,create,removed}=result;
        session.result=result;session.valid=true;
        const changed=input.value!==session.text||!!session.arrange;
        apply.disabled=!changed;layoutButton.disabled=false;
        mode.disabled=changed;
        if(live&&changed){
          const pause=create.length?1250:260;
          apply.textContent=removed.length?uiText('Entfernen prüfen'):uiText('Jetzt speichern');
          cancel.textContent=uiText('Zurücksetzen');
          status(removed.length?removed.length+' Einträge entfernt · Bitte vor dem Speichern bestätigen.':
            create.length?'Live · '+create.length+' neue Markdown-Seite(n) nach der Eingabepause.':'Live · Speichere nach der Eingabepause …');
          if(!removed.length)session.autoTimer=win.setTimeout(()=>{
            if(this.model===session&&!session.saving&&!session.composing)this.applyModel()
          },pause);
          return
        }
        status(uiText('Vorschau · ')+map.nodes.length+' Knoten · '+map.edges.length+' Verbindungen'+
          (create.length?' · '+create.length+' neue Markdown-Datei(en)':'')+
          (removed.length?' · '+removed.length+' aus Karte entfernen':'')+
          (changed?' · Noch nicht übernommen':''))
      }catch(err){
        if(session.draft!==last){session.draft=last;this.paint()}
        apply.disabled=layoutButton.disabled=true;status(err.message+' Letzte gültige Ansicht bleibt sichtbar.',true)
      }
    };
    Object.assign(session,{refresh,apply,cancel,status,layoutButton});
    input.onfocus=()=>{if(live&&!session.dirty)this.syncLive()};
    input.oninput=()=>{
      session.generated=false;
      numbers();info.querySelector('button')?.remove();win.clearTimeout(session.autoTimer);this.beginLive(session);
      mode.disabled=true;session.valid=false;session.confirm=null;apply.disabled=true;win.clearTimeout(session.timer);
      if(!session.composing)session.timer=win.setTimeout(refresh,130)
    };
    input.oncompositionstart=()=>{this.beginLive(session);session.composing=true;win.clearTimeout(session.timer);win.clearTimeout(session.autoTimer)};
    input.oncompositionend=()=>{session.composing=false;input.oninput()};
    pane.onkeydown=e=>{
      e.stopPropagation();if(e.isComposing)return;
      if(e.key==='Escape'){e.preventDefault();this.leaveModel()}
      if((e.metaKey||e.ctrlKey)&&e.key==='Enter'){e.preventDefault();if(!e.repeat)this.applyModel()}
    };
    if(recovery){input.value=recovery.source;session.arrange=!!recovery.arrange;layoutButton.setAttribute('aria-pressed',String(session.arrange))}
    refresh();session.ready=true;
    session.openCamera=[this.z,this.ox,this.oy];
    if(live){this.hand=false;this.resumeLive(session)}
    session.refreshDrafts=drafts.offer(this,session,saved,{el,btn,Notice});
    const cursor=recovery?.cursor||0;
    input.focus({preventScroll:true});input.setSelectionRange(cursor,cursor)
  }
  leaveModel(force=false,closing=false){
    const s=this.model||this.live;if(!s||s.saving&&!force)return;
    const win=this.area.ownerDocument.defaultView;
    win.clearTimeout(s.timer);win.clearTimeout(s.autoTimer);
    if(!force&&s.confirm==='discard'&&s.recoveryId){
      try{drafts.forget(this.app,s.base.id,s.recoveryId)}
      catch{new Notice(uiText('Lokaler Entwurf konnte nicht entfernt werden.'));return}
    }
    if(!force&&s.live&&s.dirty&&s.confirm==='discard'){
      this.resumeLive(s);s.input.focus();return
    }
    if(!force&&(s.input.value!==s.text||s.arrange)&&s.confirm!=='discard'){
      s.confirm='discard';s.cancel.textContent=uiText('Verwerfen');s.apply.textContent=uiText('Übernehmen');
      s.status(uiText('Entwurf verwerfen? Erneut Esc drücken oder „Verwerfen“ wählen.'),true);return
    }
    this.area.ownerDocument.defaultView.clearTimeout(s.timer);
    this.model=this.live=null;s.pane.remove();this.contentEl.classList.remove('kk-modeling','kk-livetext','kk-pendingtext');
    this.side.inert=this.tools.inert=false;
    this.bar.inert=this.foot.inert=this.world.inert=false;this.hand=false;
    if(!closing){
      if(!s.live)this.applyView(s.prior);
      else{
        const [z,x,y]=s.openCamera||[];
        if(this.z===z&&this.ox===x&&this.oy===y&&s.prior.map===this.m.id){
          if(!this.activeFrame&&!this.sel&&!this.batch&&!this.spotlight&&JSON.stringify(this.m)===s.opened)return this.applyView(s.prior);
          this.z=s.prior.z;this.ox=s.prior.ox;this.oy=s.prior.oy
        }
        this.draw();this.focus()
      }
    }
  }
  async applyModel(){
    const s=this.model;if(!s||s.saving||s.composing)return;
    const confirmed=s.confirm==='remove';
    s.refresh();this.area.ownerDocument.defaultView.clearTimeout(s.autoTimer);
    if(this.model!==s||!s.valid||s.apply.disabled)return;
    const {map,create,removed}=s.result;
    if(removed.length&&!confirmed){
      s.confirm='remove';s.apply.textContent=uiText('Entfernen und übernehmen');
      s.status(removed.length+' Einträge aus dieser Karte entfernen? Markdown-Dateien bleiben erhalten.',true);return
    }
    const p=this.p,vault=this.app.vault,source=s.input.value;
    const check=()=>{
      if(s.live&&s.input.value!==source)throw Error('Eingabe wurde fortgesetzt.');
      if(this.model!==s||p.stopped||this.mapId!==s.base.id||!p.data.maps.includes(s.base)||JSON.stringify(s.base)!==s.snapshot)
        throw Error('Die Karte wurde inzwischen geändert. Entwurf kopieren und erneut öffnen.')
    };
    let written=0;
    s.saving=true;if(!s.live)s.pane.inert=true;s.status(uiText('Änderungen werden geprüft …'));
    try{
      await p.pending;check();
      const entry=p.storage.entries.get(s.base.id);
      if(p.storageError||p.readWarnings.has(mapPath(s.base.id))||!entry||entry.raw!==await p.storage.io.read(mapPath(s.base.id)))
        throw Error('Die Kartendatei wurde geändert oder ist nicht verfügbar. Entwurf kopieren und die Karte erneut prüfen.');
      check();
      if(s.live&&create.length)s.input.readOnly=true;
      if(create.length&&!vault.getAbstractFileByPath('Konzeptnotizen'))await vault.createFolder('Konzeptnotizen');
      for(const node of create){
        check();if(vault.getAbstractFileByPath(node.path))throw Error('Datei ist inzwischen vorhanden. Vorschau erneut prüfen.');
        const file=await vault.create(node.path,(node.image?'![['+node.image+']]\n':''));
        if(!(file instanceof TFile))throw Error('Seite konnte nicht angelegt werden.');
        written++
      }
      check();
      if(entry.raw!==await p.storage.io.read(mapPath(s.base.id)))throw Error('Die Kartendatei wurde während der Übernahme geändert.');
      check();
      this.remember(structuredClone(s.base));p.data.maps[p.data.maps.indexOf(s.base)]=map;
      if(s.live){
        if(this.sel&&!items(map).some(t=>t.id===this.sel))this.sel=null;
        if(this.batch)this.assignKeys(new Set(items(map).filter(o=>this.batch.has(o.id)).map(o=>o.id)));
        this.resumeLive(s,!s.arrange&&!map.autoLayout);p.save()
      }else{this.leaveModel(true,true);this.sel=null;this.save();this.fit()}
      await p.pending;
      if(!p.storageError&&s.recoveryId){
        try{drafts.forget(this.app,s.base.id,s.recoveryId)}
        catch{new Notice('Die Karte ist gespeichert. Der lokale Entwurf konnte nicht entfernt werden.')}
      }
      if(s.live){
        if(this.live===s&&!s.dirty)s.status(p.storageError||'Live · Lokal gespeichert · '+map.nodes.length+' Knoten · '+map.edges.length+' Verbindungen',!!p.storageError)
      }else if(!p.storageError)new Notice(uiText('Textmodell übernommen · ⌘ Z zum Rückgängigmachen'),2800)
    }catch(err){
      s.saving=false;s.pane.inert=false;s.input.readOnly=false;
      if(s.live&&this.model===s&&source!==s.input.value&&!written){s.input.oninput();return}
      s.status(err.message+(written?' '+written+' neu erstellte Seite(n) bleiben im Vault.':''),true)
    }
  }

  plan(mode='Roadmap',selected){schedule.open(this,mode,kit(),selected)}
  overview(){this.openLab(this.panel==='brief'?null:'brief')}
  palette(){
    // Obsidian's keymap and the window listener can receive the same shortcut.
    if(this.commandPicker||!this.clipAllowed()||this.playback)return;
    const v=this,entries=new Map(),add=(label,fn)=>entries.set(label,fn);
    add('Canvas-Überblick · Executive Summary',()=>v.openLab('brief'));
    for(const mode of ['Roadmap','Timeline','Gantt'])add(mode,()=>v.plan(mode));
    for(const [key,[name]] of Object.entries(labSections))add(uiText(name),()=>v.openLab(key));
    for(const root of [v.bar,v.foot,v.tools])if(!root.hidden)for(const b of root.querySelectorAll('button:not(:disabled,.kk-more)')){
      const title=b.getAttribute('aria-label')||b.title;
      if(title&&!b.hidden)add(title,()=>b.click())
    }
    for(const fmt of ['svg','pdf','png'])add(uiText('Als ')+fmt.toUpperCase()+' exportieren',()=>output.exportFile(v,fmt,kit()));
    add(uiText('MindMup importieren'),()=>mindmup.choose(v,kit()));
    if(!kit().mobile)add(uiText('Kartenfeedback im Browser'),()=>guest.show(v,kit()));
    add(uiText('Texteditor'),()=>v.openModel(true));
    add(uiText('Präsentation starten'),()=>v.startTour());
    add(uiText('Frame aufziehen'),()=>v.startAreaFrame());
    add(uiText('Freie Note schreiben'),()=>v.showMapNotes(null,true));
    add(uiText('Kartenspeicher'),()=>v.p.storageInfo());
    if(v.target){
      add(uiText('Auswahl duplizieren'),()=>v.duplicateSelection());
      add(uiText('Text bearbeiten'),()=>v.edit());
      if(v.node){add(uiText('Kind rechts'),()=>v.create('child',1));add(uiText('Kind links'),()=>v.create('child',-1));add(uiText('Obsidian-Seite öffnen'),()=>v.openNote(v.node))}
    }
    const picker=new class extends FuzzySuggestModal{
      getItems(){return [...entries.keys()]}
      getItemText(item){return item}
      onChooseItem(item){v.focus();entries.get(item)?.()}
      onClose(){
        if(v.commandPicker===this)v.commandPicker=null;
        super.onClose()
      }
    }(this.app);
    picker.setPlaceholder(uiText('Kartenbefehl suchen …'));
    this.commandPicker=picker;
    try{picker.open()}catch(error){this.commandPicker=null;throw error}
  }
  toggleComments(){
    this.showComments=!this.showComments;
    annotations.move(this);
    if(this.panel==='discussion')this.inspector();
    this.commentToggle?.setAttribute('aria-pressed',String(this.showComments));
    this.commentToggle?.classList.toggle('kk-active',this.showComments)
  }
  commentAt(point){
    this.sel=null;this.commentPoint=point;this.composeComment();
    this.reveal({x:point.x-14,y:point.y-14,w:28,h:28})
  }
  composeComment(){
    this.completed=false;this.discussionTab='comments';this.threadId=null;
    this.onlyThreads=!!(this.target||this.activeFrame||this.commentPoint);
    this.openLab('discussion');this.side.scrollTop=0;
    const author=this.side.querySelector('input');
    (author?.value?this.side.querySelector('textarea'):author)?.focus()
  }
  openThread(c,centerIt=false){
    const t=items(this.m).find(x=>x.id===c.anchor);
    const frame=this.m.frames?.find(x=>x.id===c.anchor);
    if(t)this.ensureVisible(this.m,t,true);
    this.sel=t?.id;this.activeFrame=frame?.id;this.commentPoint=c.point;
    this.threadId=c.id;this.discussionTab='comments';this.onlyThreads=!!(t||frame||c.point);
    this.completed=!!c.done;this.openLab('discussion');
    const p=annotations.position(this,c);
    if(p){if(centerIt)this.panCenter(p);else this.reveal({x:p.x-16,y:p.y-16,w:32,h:32})}
    this.side.querySelector('.kk-threadfocus')?.scrollIntoView?.({block:'nearest'})
  }
  openLab(section){
    if(this.model)return;
    if(this.busy||this.editing||this.tracking)return;
    graphPanel.leave(this,section);
    if(section!=='discussion'){this.commentPoint=null;this.threadId=null;this.discussionTab=null}
    if(section==='ai'&&this.live)this.leaveModel(true,true);
    if(section!=='ai'&&this.panel==='ai')this.chat?.abort?.abort();
    this.stopPlacement();this.flushMapNotes();this.pickSource=false;this.binding=this.connect=null;
    if(Object.hasOwn(graphPanel.sections,section)){
      const state=graphPanel.state(this);
      if(this.panel===section)return;
      if(!Object.hasOwn(graphPanel.sections,this.panel)){
        state.origin={...this.captureView(),hand:this.hand};state.committed=false
      }
      state.highlight=state.reveal=null;state.panel=section;state.index=0;
      if(section==='paths'){state.fit=true;state.seed=null;state.before=this.captureView()}
      this.spotlight=null;this.hand=false
    }
    this.panel=section;this.draw();this.focus();
    if(section==='ai')this.side.querySelector('.kk-question')?.focus();
    if(section==='findAll'||section==='shortcuts'){const q=this.side.querySelector('input');q.focus();q.select()}
  }
  renderLab(panel){
    const section=this.panel,m=this.m,data=this.p.data;
    const hd=el(panel,'div','labhead');
    const icon=(p,i,label,fn)=>iconButton(p,i,label,fn,label,true);
    if(section!=='lab')icon(hd,'arrow-left',uiText('Alle Werkzeuge'),()=>this.openLab('lab'));
    el(hd,'strong',null,uiText(labSections[section][0]));
    icon(hd,'x',uiText('Werkzeuge schließen'),()=>this.openLab(null));
    const body=el(panel,'div','labbody');
    const help=txt=>el(body,'p','labhelp',txt);
    const heading=txt=>el(body,'div','labsub',txt);
    const row=(i,label,fn,detail='',parent=body)=>{
      const b=iconButton(parent,i,label,fn,label,true);b.classList.add('kk-labrow');
      const wrap=el(b,'span','rowwrap');el(wrap,'strong',null,label);if(detail)el(wrap,'small',null,detail);
      return b
    };
    const field=(label,value='',parent=body)=>{
      const input=el(parent,'input','labfield');input.placeholder=label;input.value=value;
      input.setAttribute('aria-label',label);input.maxLength=110;
      input.onkeydown=e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();if(section==='findAll')this.openLab(null);else this.focus()}};
      return input
    };
    const entry=(label,init,button,fn)=>{
      const group=el(body,'div','labentry'),q=field(label,init,group);
      const accept=()=>{if(q.value.trim())fn(q.value.trim());else q.focus()};
      icon(group,'check',button,accept);q.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing)accept()})
    };
    const confirm=(b,label,run)=>{
      b.parentElement.querySelector('.kk-confirmbar')?.remove();const box=el(b.parentElement,'div','confirmbar');
      el(box,'span',null,label);
      btn(box,uiText('Abbrechen'),()=>box.remove());btn(box,uiText('Bestätigen'),()=>{box.remove();run()});
      b.after(box)
    };
    if(Object.hasOwn(graphPanel.sections,section)){
      graphPanel.render(this,{el,btn,body,icon,heading,row,field,help,title,id,styleFor,normQuery});return
    }
    if(section==='analysis'){analysis.show(this,{title,styleFor,heading,row,help,compare:showComparison,validateMap,Notice});return}
    if(section==='media'){mediaIndex.show(this,{mediaPath,title,el,body,row,help,btn});return}
    if(section==='ai'&&kit().mobile){help(uiText('Der Kartenchat benötigt die Desktop-App. Du kannst diese Karte hier vollständig lokal bearbeiten.'));return}
    if(section==='ai'){renderChat(this,body,{modelSource,compileModel,el,btn,iconButton,showComparison,layout});return}
    if(section==='shortcuts'){
      const q=field(uiText('Tastenkürzel suchen')),results=el(body,'div','keylist');
      q.type='search';
      const filter=()=>{
        results.replaceChildren();
        const query=normQuery(q.value).replace(/cmd|command|strg|ctrl/g,'⌘').replace(/shift|umschalt/g,'⇧').replace(/alt|option/g,'⌥');
        for(const [sectionTitle,entries] of shortcutSections){
          const name=uiText(sectionTitle);
          const visible=entries.map(pair=>pair.map(uiText)).filter(([keys,label])=>normQuery(name+' '+keys+' '+label).includes(query));
          if(!visible.length)continue;
          el(results,'div','labsub',name);
          for(const [keys,label] of visible){
            const r=el(results,'div','keyrow');
            el(r,'span',null,label);el(r,'kbd',null,keys)
          }
        }
        if(!results.childElementCount)el(results,'p','labhelp',uiText('Keine passenden Tastenkürzel.'))
      };
      q.oninput=filter;q.onkeydown=e=>{
        e.stopPropagation();
        if(e.key==='Escape'||e.key==='?'&&!q.value){e.preventDefault();this.openLab(null)}
      };
      help(uiText('⌘ steht unter Windows und Linux für Strg. Die Kürzel gelten bei Fokus auf der Karte.'));filter();return
    }
    if(section==='discussion'){discussion.render(this,body,kit());return}
    if(section==='transfer'){
      heading('Import');
      row('file-input',uiText('MindMup importieren'),()=>mindmup.choose(this,kit()),uiText('Eine oder mehrere .mup-Dateien · Format 3'));
      heading('Export');
      row('panels-top-left','Obsidian Canvas',()=>this.exportMap(),uiText('Als native .canvas im Vault öffnen'));
      const scope=el(body,'select','labfield');scope.setAttribute('aria-label',uiText('Exportbereich'));
      el(scope,'option',null,uiText('Gesamte sichtbare Karte')).value='all';
      if(this.activeFrame||this.pickedKeys().size)el(scope,'option',null,this.activeFrame?uiText('Aktiver Frame'):uiText('Nur Auswahl')).value='selection';
      if(this.node)el(scope,'option',null,uiText('Zweig mit Haftnotizen')).value='branch';
      help(uiText('Exportiert sichtbare Elemente. Ausgewählte Pfeile nehmen beide Endpunkte mit. Separate Notes und Kommentare bleiben privat.'));
      for(const [fmt,i,description] of [['svg','pen-tool',uiText('Skalierbare Grafik mit Text')],['png','image',uiText('Hochauflösendes Bild')],['pdf','file-text',uiText('Eine Seite als hochauflösendes Bild')]])
        row(i,fmt.toUpperCase(),()=>output.exportFile(this,fmt,kit(),scope.value),description);
      if(m.frames?.length)row('files',uiText('Frames als PDF'),()=>output.exportFile(this,'frames',kit()),uiText('Eine Seite je sichtbarem Frame · in Frame-Reihenfolge'));
      if(kit().mobile){help(uiText('Browser-Freigaben werden am Desktop erstellt.'));return}
      heading(uiText('Zusammenarbeit'));
      row('messages-square',uiText('Feedback im Browser'),()=>guest.show(this,kit()),uiText('Verschlüsselte Prüfdatei und Antwortimport'));return
    }
    if(section==='check'){
      const issues=planning.check(this,title,styleFor,luminance);
      for(const path of m.stories||[]){
        for(const stop of path.stops){
          const n=m.nodes.find(n=>n.id===stop.key);
          if(!n)issues.push({name:path.name,path,detail:uiText('Thema fehlt')});
          else if([stop.ask,stop.take].some(text=>text?.length>180))issues.push({name:path.name,path,detail:uiText('Langen Text für den Vortrag prüfen'),node:n})
        }
      }
      heading(issues.length?issues.length+' '+uiText('Hinweise'):uiText('Keine Auffälligkeiten gefunden'));
      help(uiText('Prüft Seiten, Bilder, Verweise, Kontrast, Beschriftungen und Bildausschnitte. Probiere den Ablauf zusätzlich im Präsentationsmodus aus.'));
      for(const issue of issues){
        if(issue.path&&!this.preview&&!this.model)row('pencil',issue.name,()=>story.edit(this,issue.path,{el,btn,title,id,normQuery,Modal}),issue.detail+' · '+uiText('Vortragsweg bearbeiten'));
        else if(issue.node)row('locate',issue.name,()=>{
          this.ensureVisible(m,issue.node,true);this.select(issue.node);
          const box=issue.node.a&&this.shotBox([issue.node.a,issue.node.b,issue.node.id]);
          if(box)this.fit(box)
        },uiText(issue.detail));
        else help(issue.name+' · '+issue.detail)
      }
      row('play',uiText('Präsentation starten'),()=>this.startTour());return
    }
    if(section==='lab'){
      const go=(key,detail)=>row(labSections[key][1],uiText(labSections[key][0]),()=>this.openLab(key),detail);
      row('book-open',uiText('Canvas-Überblick'),()=>this.openLab('brief'),uiText('Executive Summary, Canvas-Notizen und Arbeitsstand'));
      row('calendar-range','Zeitansicht',()=>this.plan(),'Roadmap, Timeline und Gantt');
      go('outline',uiText('Objekte suchen, bearbeiten und verschachteln'));
      go('paths',uiText('Zwei Konzepte über Pfeile verbinden'));
      go('lint',uiText('Struktur und Begriffe prüfen'));
      go('findAll',uiText('Karten, Knoten, Pfeile, Zettel und Notes · /'));
      row('sparkles',uiText('Kartenchat'),()=>this.openLab('ai'),uiText('Fragen, Vorschläge und Änderungen · ⇧ K'));
      row('code-xml',uiText('Texteditor'),()=>this.openModel(true),uiText('Text und Karte gleichzeitig bearbeiten · ⇧ E'));
      go('discussion',uiText('Kommentare, Gastfeedback und Erinnerungen'));
      row('command',uiText('Befehlsmenü'),()=>this.palette(),uiText('Kartenaktionen suchen · ⌘ K'));
      go('shortcuts',uiText('Nach Aktion oder Taste suchen · ?'));
      go('links',uiText('Vorkommen und verknüpfte Detailkarten'));
      go('analysis',uiText('Doppelte Titel, ähnliche Pfeile und isolierte Knoten'));
      go('media',uiText('Verwendung und identische Bilddateien prüfen'));
      const focus=row('focus',this.spotlight?uiText('Fokus beenden'):uiText('Fokusmodus'),()=>this.spotlight?this.leaveFocus():this.focusAround(),this.spotlight?uiText('Gesamte Karte wieder anzeigen'):this.node?uiText('Nachbarn dieses Knotens · Z'):uiText('Zuerst einen Knoten auswählen'));
      focus.disabled=!this.node&&!this.spotlight;
      heading(uiText('Gestalten'));
      const zoom=data.semanticZoom!==false;
      row('scan-eye',uiText('Details beim Herauszoomen reduzieren'),()=>{data.semanticZoom=!zoom;this.save()},zoom?uiText('Aktiv · Auswahl bleibt sichtbar'):uiText('Aus')).setAttribute('aria-pressed',String(zoom));
      const branch=data.moveChildren!==false;
      row('git-branch',uiText('Unterknoten mitbewegen'),()=>{data.moveChildren=!branch;this.save()},branch?uiText('Aktiv · ⇧ ziehen bewegt nur den Elternknoten'):uiText('Aus · ⇧ ziehen bewegt den ganzen Zweig')).setAttribute('aria-pressed',String(branch));
      const active=data.guides!==false;
      row(active?'magnet':'move',uiText('Smart Guides'),()=>{data.guides=!active;this.save()},active?uiText('Aktiv · Mit ⌥ vorübergehend frei ziehen'):uiText('Aus · Zum Einrasten aktivieren')).setAttribute('aria-pressed',String(active));
      go('groups',uiText('Frame aufziehen · ⇧ F   /   Gruppieren · ⌘ G'));
      go('presets',uiText('Stile in allen Karten wiederverwenden'));
      heading(uiText('Zeigen und sichern'));
      go('tour',uiText('Ansichten und Reihenfolge festlegen'));
      go('check',uiText('Fehlende Dateien und Bildausschnitte prüfen'));
      go('transfer',uiText('MindMup, Canvas, SVG, PNG, PDF und Gastfeedback'));
      go('versions',uiText('Stände vergleichen und wiederherstellen'));
      row('hard-drive',uiText('Kartenspeicher'),()=>this.p.storageInfo(),uiText('Dateien und mögliche Konflikte prüfen'));return
    }
    if(section==='findAll')return search.render(this,body,{el,btn,row,field,heading,mapMatches,normQuery});
    if(section==='groups'){
      row('frame',uiText('Frame aufziehen'),()=>this.startAreaFrame(),uiText('Freie Fläche · ⇧ F'));
      const frames=m.frames||[];
      if(frames.length){
        const nav=el(body,'div','framenav');
        icon(nav,'chevron-left',uiText('Vorheriger Frame · Bild ↑'),()=>this.stepFrame(-1));
        const i=frames.findIndex(o=>o.id===this.activeFrame);
        el(nav,'span',null,i<0?frames.length+' Frames':(i+1)+' / '+frames.length);
        icon(nav,'chevron-right',uiText('Nächster Frame · Bild ↓'),()=>this.stepFrame(1))
      }
      if(this.frameMembers().length>=2&&!this.frameOfSelection()){
        entry(uiText('Frame benennen'),'Frame '+((m.frames?.length||0)+1),uiText('Gruppieren'),s=>this.makeGroup(s))
      }else help(uiText('Titel ziehen bewegt die Fläche mit ihrem Inhalt. Mit ⌥ verschiebst du nur die Fläche. ⌘ G gruppiert eine Auswahl.'));
      for(const g of m.frames||[]){
        const line=el(body,'div','labribbon');
        if(!g.area)icon(line,g.closed?'chevron-right':'chevron-down',g.closed?uiText('Aufklappen'):uiText('Einklappen'),()=>this.foldGroup(g));
        const link=row(g.area?'frame':'group',g.name,()=>this.visitFrame(g),g.area?Math.round(g.area.w)+' × '+Math.round(g.area.h):g.keys.length+uiText(' Elemente'),line);
        link.setAttribute('aria-pressed',String(g.id===this.activeFrame));
        icon(line,'pencil',uiText('Frame umbenennen'),()=>{
          if(g.area){this.visitFrame(g);this.nameArea(g);return}
          const q=field(uiText('Neuer Name'),g.name,line);q.focus();q.select();
          let done=false;
          const finish=save=>{if(done)return;done=true;
            if(save&&q.value.trim()&&q.value.trim()!==g.name){this.remember();g.name=q.value.trim();this.save()}else q.remove()};
          q.onkeydown=e=>{e.stopPropagation();if(!e.isComposing&&['Enter','Escape'].includes(e.key)){e.preventDefault();finish(e.key==='Enter')}};
          q.onblur=()=>finish(true)
        });
        icon(line,g.area?'trash-2':'ungroup',g.area?uiText('Frame entfernen · Inhalt behalten'):uiText('Gruppe auflösen'),()=>this.breakGroup(g))
      }
      return
    }
    if(section==='links'){
      const n=this.node;
      if(n){
        heading(title(n));
        const linked=data.maps.find(a=>a.id===n.linkedMap);
        if(linked){
          row('arrow-up-right',linked.name,()=>this.goToMap(linked),uiText('Detailkarte öffnen'));
          const details=el(body,'details','portalpreview');
          el(details,'summary',null,uiText('Detailkarte hier ansehen'));
          details.ontoggle=()=>{
            if(details.open&&details.childElementCount===1)portal.preview(this,linked,details,{el,svg,title,styleFor,paths})
          };
          row('unlink',uiText('Verweis lösen'),()=>this.linkMap(n,null))
        }else{
          row('file-plus-2',uiText('Neue Detailkarte'),()=>this.newDetail(n),uiText('Mit derselben Markdown-Seite als Startknoten'));
          const s=el(body,'select','labfield');s.setAttribute('aria-label',uiText('Bestehende Detailkarte'));
          el(s,'option',null,uiText('Bestehende Karte verknüpfen …')).value='';
          for(const other of data.maps)if(other!==m)el(s,'option',null,other.name).value=other.id;
          s.onchange=()=>{if(s.value)this.linkMap(n,data.maps.find(a=>a.id===s.value))}
        }
        heading(uiText('Weitere Vorkommen'));
        let total=0;
        for(const other of data.maps)if(other!==m)for(const obj of other.nodes){
          if(obj.path!==n.path&&normQuery(title(obj))!==normQuery(title(n)))continue;
          row('file-text',other.name,()=>this.goToMap(other,obj.id),obj.path===n.path?uiText('Dieselbe Seite · ')+title(obj):uiText('Gleicher Titel · ')+obj.path);total++
        }
        if(!total)help(uiText('In keiner anderen Karte gefunden.'))
      }else help(uiText('Wähle einen Knoten, um dessen Vorkommen zu sehen oder eine Detailkarte zu verknüpfen.'));
      heading(uiText('Verweise auf diese Karte'));
      let any=false;
      for(const other of data.maps)for(const obj of other.nodes)if(obj.linkedMap===m.id){
        row('corner-up-left',title(obj),()=>this.goToMap(other,obj.id),other.name);any=true
      }
      if(!any)help(uiText('Keine eingehenden Kartenverweise.'));
      return
    }
    if(section==='presets'){
      const labels={node:uiText('Knoten'),edge:uiText('Verbindung'),pin:uiText('Haftnotiz')};
      if(this.target)entry(uiText('Vorlage benennen'),'',uiText('Vorlage speichern'),s=>this.savePreset(s));
      if(this.target?.a)entry(uiText('Beziehungstyp benennen'),this.target.label||'',uiText('Beziehungstyp speichern'),name=>{
        (data.presets??=[]).push({id:id(),name,type:'edge',relation:true,style:styleFor(m,this.target)});this.save()
      });
      else help(uiText('Wähle ein Objekt als Vorlage aus. Eine gespeicherte Vorlage lässt sich auch auf eine Mehrfachauswahl anwenden.'));
      heading(uiText('In allen Karten'));
      const kinds=new Set(items(m).filter(t=>this.pickedKeys().has(t.id)).map(kind));
      for(const v of data.presets||[]){
        const line=el(body,'div','labribbon');
        const b=row('palette',v.name,()=>this.usePreset(v),v.relation?uiText('Beziehung · setzt Text und Stil'):labels[v.type],line);b.disabled=!kinds.has(v.type);
        b.querySelector('.kk-icon').remove();miniStyle(b,v.style,v.type);
        icon(line,'trash-2',uiText('Vorlage entfernen'),()=>confirm(line,uiText('Vorlage entfernen?'),()=>{data.presets=data.presets.filter(o=>o.id!==v.id);this.save()}))
      }
      return
    }
    if(section==='versions'){
      row('archive',uiText('Lokales Kartenarchiv'),()=>archive.show(this,kit()),uiText('Mit Markdown-Seiten und Bildern · optional'));
      entry(uiText('Stand benennen'),'',uiText('Version sichern'),s=>this.checkpoint(s));
      help(uiText('Automatisch vor dem Ausschneiden und vor der ersten Änderung nach zehn Minuten. Die letzten zwölf automatischen Stände bleiben erhalten. Markdown-Dateien bleiben unverändert.'));
      const snapshots=(data.versions||[]).filter(v=>v.map===m.id);
      if(!snapshots.length)heading(uiText('Noch keine Versionen'));
      for(const v of snapshots){
        const line=el(body,'div','versionitem');
        el(line,'strong',null,v.label);
        const state=v.state;
        el(line,'small',null,new Date(v.time).toLocaleString('de-DE')+' · '+state.nodes.length+' Knoten · '+state.edges.length+' Pfeile · '+(state.notes?.length||0)+' Notes');
        const actions=el(line,'div','labribbon');
        icon(actions,'columns-2',uiText('Mit aktueller Karte vergleichen'),()=>showComparison(this.app,state,m,[uiText('Gesicherte Version'),uiText('Aktuelle Karte')]));
        btn(actions,uiText('Als Kopie'),()=>this.loadCheckpoint(v,true));
        btn(actions,uiText('Wiederherstellen'),()=>confirm(actions,uiText('Aktuellen Stand sichern und Version laden?'),()=>this.loadCheckpoint(v,false)));
        icon(actions,'trash-2',uiText('Version löschen'),()=>confirm(actions,uiText('Diesen Stand löschen?'),()=>{data.versions=data.versions.filter(x=>x!==v);this.save()}))
      }
      return
    }
    if(section==='tour'){
      const shots=m.shots||[];
      row('list-checks',uiText('Präsentationsprüfung'),()=>this.openLab('check'),uiText('Dateien, Verweise und Ausschnitte'));
      const start=row('play',uiText('Präsentation starten'),()=>this.startTour(),shots.length>1?shots.length+uiText(' eigene Ansichten · F5'):uiText('Kino aus der Karte · F5'));
      start.classList.add('kk-tourstart');
      story.panel(this,{el,btn,body,heading,row,icon,confirm,title,id,normQuery,Modal});
      heading(uiText('Modus wählen'));
      for(const [mode,icon,name,hint] of deckModes)row(icon,uiText(name),()=>this.startTour(0,mode),uiText(hint));
      help(uiText('Weiter mit Leertaste oder →, zurück mit ←. O öffnet die Gliederung, S die Einstellungen. B blendet die Steuerung aus, Esc beendet die Präsentation.'));
      help(uiText('Mit G zur Karte und mit F5 zurück. C öffnet einen Kommentar, R vergrößert die Beziehung. In der Gliederung führt eine Nummer mit Enter direkt zum Schritt.'));
      help(uiText('Z bewegt die Kamera, E baut eine Beziehung auf, M zeigt den Rückblick, D erklärt einen Begriff und P öffnet die Regie.'));
      heading(uiText('Eigene Kartentour'));
      help(uiText('Wähle Elemente aus oder positioniere die Karte und speichere den Ausschnitt. Die Pfeiltasten wechseln die Ansicht. Esc bringt dich zurück.'));
      const name=field(uiText('Name der Ansicht'),this.target?objectTitle(m,this.target).slice(0,55):'');
      row('scan',uiText('Auswahl speichern'),()=>this.addShot(name.value,true),uiText('Folgt den ausgewählten Objekten')).disabled=!this.pickedKeys().size;
      row('camera',uiText('Ausschnitt speichern'),()=>this.addShot(name.value,false),uiText('Behält den aktuellen Bereich bei'));
      if(shots.length)heading(uiText('Reihenfolge'));
      shots.forEach((s,i)=>{
        const line=el(body,'div','labribbon');
        const move=d=>{this.remember();shots.splice(i,1);shots.splice(i+d,0,s);this.save()};
        row('play',(i+1)+' · '+s.name,()=>this.startTour(i,'map'),'',line);
        icon(line,'arrow-up',uiText('Nach oben'),()=>move(-1)).disabled=!i;
        icon(line,'arrow-down',uiText('Nach unten'),()=>move(1)).disabled=i===shots.length-1;
        icon(line,'x',uiText('Ansicht entfernen'),()=>{this.remember();shots.splice(i,1);this.save()})
      });
      return
    }
  }
  labBar(b){
    const button=(i,label,fn,small=true)=>iconButton(b,i,label,fn,label,small);
    if(this.trail?.length){
      const last=this.trail.at(-1),map=this.p.data.maps.find(a=>a.id===last.map);
      button('arrow-left',uiText('Zurück zu ')+(map?.name||uiText('Karte')),()=>this.goBackMap())
    }
    if(this.spotlight){
      const s=this.spotlight;
      const n=this.m.nodes.find(o=>o.id===s.key);
      button('focus',uiText('Fokus beenden'),()=>this.leaveFocus(),false).classList.add('kk-active');
      if(s.dim)btn(b,uiText('Nur Umfeld'),()=>this.focusAround(n),uiText('Rest ausblenden · Z'));
      else btn(b,s.depth===1?uiText('1 Ebene'):uiText('2 Ebenen'),()=>this.focusAround(n,s.depth===1?2:1),uiText('Nachbarschaft wechseln'))
    }
    button('search',uiText('Suche'),()=>this.openLab('findAll'));
    button('list-tree',uiText('Canvas-Gliederung'),()=>this.openLab(this.panel==='outline'?null:'outline')).classList.toggle('kk-active',this.panel==='outline');
    button('layout-grid',uiText('Werkzeuge'),()=>this.openLab(this.panel==='lab'?null:'lab'),false).classList.toggle('kk-active',!!labSections[this.panel]);
    button('presentation',uiText('Präsentation'),()=>this.openLab('tour'))
  }
  getViewType(){return TYPE}
  getDisplayText(){return this.p?.data?.maps.find(m=>m.id===this.mapId)?.name||uiText('Konzeptkarten')}
  getState(){return {mapId:this.mapId}}
  async setState(state){
    const map=this.p.data.maps.find(m=>m.id===state?.mapId);
    if(!map||map.id===this.mapId)return;
    if(!this.area)this.mapId=map.id;
    else if(this.clipAllowed())this.switchTo(map)
  }
  activateMap(){
    if(!this.mapId||this.p.data.active===this.mapId)return;
    this.p.data.active=this.mapId;
    this.p.navigation?.refresh()
  }
  shareMap(){
    if(kit().mobile)this.openLab('transfer');
    else guest.show(this,kit())
  }
  getIcon(){return 'workflow'}
  // Only transient view state. The map schema and Markdown files remain unchanged.
  get sel(){return this.singleKey}
  set sel(key){if(this.briefUI)this.briefUI.highlight=null;this.commentPoint=null;this.threadId=null;this.activeNoteId=null;this.activeFrame=null;this.drawingFrame=false;this.noteOverview=false;this.singleKey=key;this.batch=null;this.freeNoteKey=this.freeNoteDraft=null}
  pickedKeys(){return new Set(this.batch||(this.sel?[this.sel]:[]))}
  assignKeys(keys){
    this.freeNoteKey=this.freeNoteDraft=null;this.sel=keys.size===1?[...keys][0]:null;
    if(keys.size>1)this.batch=new Set(keys)
  }
  finishSelection(keys){
    this.lastTap=null;this.binding=this.connect=null;this.pickSource=false;
    this.assignKeys(keys);this.draw();this.focus()
  }
  toggleKey(key){
    const keys=this.pickedKeys();if(!keys.delete(key))keys.add(key);
    this.finishSelection(keys)
  }
  visibleBoxes(){
    const boxes=new Map([...this.rect,...this.pinRects]);
    for(const [key,c] of this.curves){
      const size=this.edgeBoxes.get(key);
      const w=size?.w||0,h=size?.h||0;
      boxes.set(key,{x:c.label.x-w/2,y:c.label.y-h/2,w,h})
    }
    return boxes
  }
  highlightKeys(keys){
    for(const b of this.world.querySelectorAll('[data-key],[data-line-key]')){
      b.classList.toggle('kk-multi',keys.has(b.dataset.key||b.dataset.lineKey))
    }
  }
  drawSelection(){
    this.groupBox=null;
    if(!this.batch)return;
    const boxes=this.visibleBoxes();
    let x=Infinity,y=Infinity,x2=-Infinity,y2=-Infinity;
    for(const key of this.batch){
      const r=boxes.get(key);if(!r)continue;
      x=Math.min(x,r.x);y=Math.min(y,r.y);x2=Math.max(x2,r.x+r.w);y2=Math.max(y2,r.y+r.h)
    }
    if(!Number.isFinite(x))return;
    for(const key of this.batch){
      const c=this.curves.get(key);if(!c)continue;
      for(let i=0;i<=32;i++){
        const p=c.at(i/32);x=Math.min(x,p.x);y=Math.min(y,p.y);x2=Math.max(x2,p.x);y2=Math.max(y2,p.y)
      }
    }
    this.highlightKeys(this.batch);
    this.groupBox={x,y,w:x2-x,h:y2-y};
    const pad=10/this.z,f=el(this.world,'div','groupbox');
    Object.assign(f.style,{left:(x-pad)+'px',top:(y-pad)+'px',width:(x2-x+pad*2)+'px',height:(y2-y+pad*2)+'px',borderWidth:1.5/this.z+'px'});
  }
  removeBatch(keys=this.batch,cut=null){
    if(!keys)return;
    const m=this.m,orphans=new Set();
    if(cut)this.checkpoint('Vor Ausschneiden',m,true,true);
    this.remember();
    m.edges=m.edges.filter(e=>{
      if(!keys.has(e.id)&&!keys.has(e.a)&&!keys.has(e.b))return true;
      if(e.tree)orphans.add(e.b);
      return false
    });
    m.nodes=m.nodes.filter(n=>!keys.has(n.id));
    for(const n of m.nodes)if(keys.has(n.parent)||orphans.has(n.id))delete n.parent;
    m.pins=m.pins.filter(p=>!keys.has(p.id));
    tethers.repair(m,this.rect,this.curves,pinPos);
    if(cut){
      const notes=new Set(cut.notes.map(n=>n.id)),frames=new Set(cut.frames.map(g=>g.id));
      if(notes.size)m.notes=m.notes.filter(n=>!notes.has(n.id));
      if(frames.size)m.frames=m.frames.filter(g=>!frames.has(g.id));
      this.spotlight=null;this.binding=this.connect=null
    }
    this.cleanGroups();this.sel=null;this.edgeOrigin=null;this.lastTap=null;this.save()
  }
  // Compute every move from the original geometry. A selected sticky and its anchor
  // move by a single delta, even when the anchor is a bent or reoriented line.
  startBatchMotion(keys=this.batch){
    const m=this.m,boxes=new Map(this.rect),curves=this.curves;
    const moving=new Set(keys);
    for(const n of m.nodes)if(keys.has(n.id)&&n.fold)for(const k of descendants(m,n))moving.add(k);
    const nodes=m.nodes.filter(n=>moving.has(n.id)).map(n=>[n,n.x,n.y]);
    const pins=m.pins.filter(p=>keys.has(p.id)).map(p=>[p,pinPos(p,boxes,curves)]);
    const edges=m.edges.filter(e=>keys.has(e.id)&&!moving.has(e.a)&&!moving.has(e.b)&&curves.has(e.id));
    return (delta,placements)=>{
      const next=new Map(boxes);
      for(const [n,x,y] of nodes){
        const d=placements?.get(n.id)||delta;
        n.x=x+d.x;n.y=y+d.y;
        if(boxes.has(n.id))next.set(n.id,{...boxes.get(n.id),x:n.x,y:n.y})
      }
      if(!placements)for(const e of edges){
        const t=clamp(e.at??.5,.07,.93),v=mul(delta,1/(3*t*(1-t))),c=curves.get(e.id);
        rebaseBend(e,c);e.c1=plus(c.c1,v);e.c2=plus(c.c2,v)
      }
      if(pins.length){
        const lines=paths(m,next);
        for(const [pin,at] of pins){
          const d=placements?.get(pin.id)||delta;
          const base=pinPos({anchor:pin.anchor,x:0,y:0},next,lines);
          Object.assign(pin,minus(plus(at,d),base))
        }
      }
    }
  }
  arrangeBatch(axis,how){
    const list=[...this.batch].map(key=>[key,this.rect.get(key)||this.pinRects.get(key)]).filter(([,r])=>r);
    const size=axis==='x'?'w':'h';
    list.sort((a,b)=>a[1][axis]-b[1][axis]);
    const first=list[0][1][axis],last=Math.max(...list.map(([,r])=>r[axis]+r[size]));
    const spacing=Math.max(12,(last-first-list.reduce((n,[,r])=>n+r[size],0))/(list.length-1));
    let cursor=first;
    const moves=new Map();
    for(const [key,r] of list){
      const to=how==='space'?cursor:how==='start'?first:how==='end'?last-r[size]:(first+last-r[size])/2;
      moves.set(key,{x:0,y:0,[axis]:to-r[axis]});cursor+=r[size]+spacing
    }
    this.remember();this.startBatchMotion()(point(0,0),moves);this.save()
  }
  batchKey(e){
    const k=e.key,mod=e.metaKey||e.ctrlKey;
    if(this.hand||this.connect||this.binding||this.pickSource)return false;
    if(mod&&k.toLowerCase()==='a'){
      e.stopPropagation();e.preventDefault();this.finishSelection(new Set(this.visibleBoxes().keys()));return true
    }
    if(!this.batch||mod)return false;
    const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[k];
    if(d){
      if(!e.repeat)this.remember();
      this.startBatchMotion()(mul(point(...d),e.shiftKey?10:1));this.save()
    }else if(k==='Delete'||k==='Backspace'){if(!e.repeat)this.removeBatch()}
    else if(k==='Escape')this.finishSelection(new Set());
    else if(!['Tab','Enter',' ','F2','p','f','s','b','o'].includes(k))return false;
    e.stopPropagation();e.preventDefault();return true
  }
  // Capture on the stable canvas, never on a child replaced during repaint.
  selectionDrag(e,t){
    const a=this.area,origin=this.worldPoint(e),start=point(e.clientX,e.clientY);
    const extend=e.metaKey||e.ctrlKey||e.shiftKey;
    const initial=this.pickedKeys(),boxes=this.visibleBoxes();
    const plan=t?this.guidePlan(initial):null;let free=e.altKey;
    let moved=false,frame,caption,keys,move,original,latest,raf;
    const win=a.ownerDocument.defaultView;
    this.tracking=true;a.setPointerCapture?.(e.pointerId);
    const update=()=>{
      raf=null;
      const p=latest;
      if(t){
        const delta=this.alignDelta(plan,minus(p,origin),free);
        move(point(Math.round(delta.x),Math.round(delta.y)));this.paint();return
      }
      const x=Math.min(p.x,origin.x),y=Math.min(p.y,origin.y);
      const right=Math.max(p.x,origin.x),bottom=Math.max(p.y,origin.y);
      Object.assign(frame.style,{left:(this.ox+x*this.z)+'px',top:(this.oy+y*this.z)+'px',
        width:((right-x)*this.z)+'px',height:((bottom-y)*this.z)+'px'});
      keys=new Set(extend?initial:[]);
      for(const [key,r] of boxes){
        if(r.x<=right&&r.x+r.w>=x&&r.y<=bottom&&r.y+r.h>=y)keys.add(key)
      }
      caption.textContent=keys.size+uiText(' ausgewählt');
      caption.style.top=this.oy+y*this.z<32?'5px':'-29px';
      this.highlightKeys(keys)
    };
    const track=q=>{
      if(q.pointerId!==e.pointerId)return;
      if(!moved&&Math.hypot(q.clientX-start.x,q.clientY-start.y)<4)return;
      latest=this.worldPoint(q);free=!!q.altKey;
      if(!moved){
        moved=true;this.tools.hidden=true;this.lastTap=null;
        if(t){original=structuredClone(this.m);move=this.startBatchMotion()}
        else{
          a.classList.add('kk-sweeping');frame=el(a,'div','marquee');caption=el(frame,'span','tally')
        }
      }
      if(!raf){if(win.requestAnimationFrame)raf=win.requestAnimationFrame(update);else update()}
    };
    const end=q=>{
      if(q.pointerId!==e.pointerId)return;
      const cancel=q.type!=='pointerup';
      if(!cancel)track(q);
      a.onpointermove=a.onpointerup=a.onpointercancel=a.onlostpointercapture=null;
      this.cancelSelectionDrag=null;this.tracking=false;
      if(a.hasPointerCapture?.(e.pointerId))a.releasePointerCapture(e.pointerId);
      if(raf){win.cancelAnimationFrame(raf);if(!cancel)update()}
      this.guideLayer.replaceChildren();frame?.remove();a.classList.remove('kk-sweeping');
      if(cancel){
        if(original)this.p.data.maps[this.p.data.maps.indexOf(this.m)]=original;
        this.assignKeys(initial);this.draw();this.focus();return
      }
      if(moved){
        if(t){this.remember(original);this.save()}
        else this.finishSelection(keys);
        return
      }
      if(t?.frameKey){this.draw();this.focus();return}
      if(t){this.sel=t.id;this.lastTap={id:t.id,time:Date.now()};this.draw();this.focus();return}
      if(extend){this.draw();return}
      const now=Date.now(),twice=this.lastTap?.empty&&now-this.lastTap.time<350&&Math.hypot(start.x-this.lastTap.x,start.y-this.lastTap.y)<6;
      this.sel=null;this.lastTap={empty:true,time:now,...start};this.draw();
      if(twice){this.lastTap=null;this.create('root',1,origin)}
    };
    this.cancelSelectionDrag=()=>end({type:'pointercancel',pointerId:e.pointerId});
    a.onpointermove=track;a.onpointerup=a.onpointercancel=a.onlostpointercapture=end
  }
  get m(){return this.model?.draft||this.preview||this.p.data.maps.find(x=>x.id===(this.mapId||this.p.data.active))||this.p.data.maps[0]}
  get node(){return this.m.nodes.find(n=>n.id===this.sel)}
  get target(){return this.node||this.m.edges.find(e=>e.id===this.sel)||this.m.pins.find(p=>p.id===this.sel)}
  async onOpen(){
    this.mapId=this.m.id;
    const c=this.contentEl;c.replaceChildren();c.classList.add('kk-root');
    c.addEventListener('focusin',()=>this.activateMap());
    this.bar=el(c,'div','bar');this.mapShelf=el(c,'div','shelf');this.stage=el(c,'div','stage');this.area=el(this.stage,'div','area');this.side=el(this.stage,'div','panel');this.area.tabIndex=0;
    this.guideLayer=el(this.area,'div','guides');this.tourbar=el(this.area,'div','tourbar');
    this.tourbar.setAttribute('aria-live','polite');this.tourbar.onpointerdown=e=>{e.preventDefault();e.stopPropagation()};
    this.world=el(this.area,'div','world');this.annotations=el(this.area,'div','annotations');this.foot=el(this.area,'div','foot');
    this.foot.setAttribute('role','toolbar');
    this.hint=el(this.area,'div','modehint');this.hint.setAttribute('role','status');
    this.hand=false;this.pickSource=false;
    this.area.addEventListener('pointermove',e=>this.pointAt(e));
    this.area.addEventListener('pointerdown',e=>{
      if(e.button!==0||this.tracking||this.busy||this.editing||this.playback||this.live?.dirty||
         !(this.connect||this.pickSource||this.placing))return;
      if(e.target!==this.area&&!this.world.contains(e.target))return;
      e.preventDefault();e.stopPropagation();this.focus();this.toolClick(e)
    },true);
    this.area.addEventListener('pointerleave',()=>{if(this.cursorPreview)this.cursorPreview.hidden=true;if(this.connect){this.hoverNode=null;this.ghost()}});
    // Commit inline input before switching tools, even if the click would re-render the button.
    for(const strip of [this.bar,this.foot])strip.addEventListener('pointerdown',e=>{
      if(this.placing&&e.button===0&&!e.target.closest('[data-place]')){this.stopPlacement();this.modeHint()}
      if(!this.editing||e.button!==0)return;
      const b=e.target.closest('button');
      if(!b)return;
      e.preventDefault();e.stopPropagation();
      this.endInline?.(true,false,true);
      if(!this.busy&&!this.editing)b.click()
    },true);
    this.tools=el(this.area,'div','tools');this.tools.setAttribute('role','toolbar');
    this.flyout=el(this.area,'div','flyout');this.flyout.id='kk-options-'+id();
    const menuKeys=e=>{
      if(!['ArrowDown','ArrowUp','ArrowLeft','ArrowRight','Escape','Home','End'].includes(e.key)||e.target.matches('input'))return;
      if(e.key==='Escape'){e.preventDefault();e.stopPropagation();this.closeMenu();this.focus();return}
      const buttons=[...this.flyout.querySelectorAll('button:not(:disabled)')];if(!buttons.length)return;
      e.preventDefault();e.stopPropagation();
      let i=buttons.indexOf(e.target),step=['ArrowDown','ArrowRight'].includes(e.key)?1:-1;
      if(i<0)i=step===1?-1:0;
      buttons[e.key==='Home'?0:e.key==='End'?buttons.length-1:(i+step+buttons.length)%buttons.length].focus()
    };
    this.flyout.addEventListener('keydown',menuKeys);
    this.tools.addEventListener('keydown',e=>{if(!this.flyout.hidden)menuKeys(e)});
    this.bar.setAttribute('role','toolbar');
    for(const strip of [this.bar,this.foot,this.tools])strip.addEventListener('keydown',e=>{
      if(!e.defaultPrevented)strips.keyboard(e)
    });
    this.initOverview();touch.install(this);
    this.area.addEventListener('keydown',e=>{
      if(e.key==='Escape'&&(this.flyout.contains(e.target)||this.tools.contains(e.target)||!this.flyout.hidden)){
        this.closeMenu();this.focus();e.stopPropagation()
      }
    },true);
    this.area.onkeydown=e=>this.key(e);
    this.area.oncontextmenu=e=>gridMenu(this,e,{Menu:require('obsidian').Menu,layout,items});
    const canImport=()=>!this.model&&!this.busy&&!this.editing&&!this.tracking&&!this.playback;
    c.addEventListener('copy',e=>{if(this.boardTarget(e.target))this.copyClip(e)},true);
    c.addEventListener('cut',e=>{if(this.boardTarget(e.target))this.cutClip(e)},true);
    c.addEventListener('paste',e=>{
      if(!canImport()||!this.boardTarget(e.target)||e.defaultPrevented)return;
      const data=e.clipboardData,clip=this.p.clip;
      if(clip&&data&&this.clipAllowed()&&
         (data.getData?.('application/x-konzeptkarten')===clip.token||data.getData?.('text/html')?.includes('data-kk-copy="'+clip.token+'"'))){
        e.stopPropagation();e.preventDefault();this.pasteClip(clip);return
      }
      const files=Array.from(e.clipboardData?.files||[]).filter(f=>f.type.startsWith('image/'));
      if(files.length){e.preventDefault();e.stopPropagation();this.importImages(files)}
    },true);
    this.area.addEventListener('dragover',e=>{
      if(!canImport()||!Array.from(e.dataTransfer?.types||[]).includes('Files'))return;
      e.preventDefault();e.stopPropagation();e.dataTransfer.dropEffect='copy'
    });
    this.area.addEventListener('drop',e=>{
      if(!canImport())return;
      const files=Array.from(e.dataTransfer?.files||[]).filter(f=>f.type.startsWith('image/')||mediaPath(f.name)||documents.supported(f.name));
      if(files.length){e.preventDefault();e.stopPropagation();this.importImages(files,this.worldPoint(e))}
    });
    // Obsidian turns aria-label on the whole map into a floating tooltip over the bottom tools.
    const mapName=el(c,'span',null,'Konzeptkarte. V wählt aus. Auf freier Fläche einen Auswahlrahmen ziehen. H verschiebt die Ansicht. Tab legt ein Kind an. S öffnet die Formatierung.');
    mapName.hidden=true;mapName.id='kk-name-'+id();
    this.area.setAttribute('aria-labelledby',mapName.id);
    this.area.setAttribute('role','application');
    if(Scope&&this.app.keymap?.pushScope){
      const own=new Scope(this.app.scope);let active=false;
      this.exitAreaScope=()=>{if(active){active=false;this.app.keymap.popScope(own)}};
      c.addEventListener('focusin',e=>{
        if(!active&&(e.target===this.area||this.tools.contains(e.target)||this.flyout.contains(e.target)||this.playback?.screen.contains(e.target))){
          this.app.keymap.pushScope(own);active=true
        }
      });
      c.addEventListener('focusout',this.exitAreaScope);
      const handle=e=>{
        if(e.isComposing)return;
        const target=c.ownerDocument.activeElement;
        if(c.contains(target)&&this.abortTool(e))return false;
        if(e.key==='Escape'&&this.playback){e.preventDefault();e.stopPropagation();this.deckEscape();return false}
        if(e.key==='Escape'&&(!this.flyout.hidden||this.flyout.contains(target)||this.tools.contains(target))){this.closeMenu();e.preventDefault();e.stopPropagation();this.focus();return false}
        if(target!==this.area)return;
        if(e.key==='Escape'&&!this.flyout.hidden){this.closeMenu();e.preventDefault();e.stopPropagation()}
        else this.key(e);
        if(e.defaultPrevented)return false
      };
      own.register([],'Escape',handle);own.register([],'F5',handle);
      own.register(['Mod'],'k',handle);own.register(['Mod'],'g',handle);own.register(['Mod','Shift'],'g',handle)
    }
    // Keep host-level shortcuts inside the notes editor only while it has focus.
    if(Scope&&this.app.keymap?.pushScope){
      const scope=new Scope(this.app.scope);
      let active=false;
      this.exitNotesScope=()=>{
        if(!active)return;
        active=false;this.app.keymap.popScope(scope)
      };
      this.side.addEventListener('focusin',e=>{
        if((this.panel!=='notes'&&!labSections[this.panel])||active||!e.target.matches('input,.kk-noteeditor'))return;
        this.app.keymap.pushScope(scope);active=true
      });
      this.side.addEventListener('focusout',()=>this.exitNotesScope());
      const handle=e=>{
        const target=c.ownerDocument.activeElement;
        if(!this.side.contains(target)){this.exitNotesScope();return}
        if(this.panel!=='notes'&&e.key!=='Escape')return;
        e.preventDefault();e.stopPropagation();
        if(e.key==='Escape'&&target.matches('input')&&target.onkeydown)target.onkeydown(e);
        else if(e.key==='Enter'&&target.matches('.kk-noteeditor,.kk-freetitle'))this.finishNote();
        else if(e.key==='Escape'||e.key==='Enter'){this.flushMapNotes();this.focus()}
        else target.onkeydown?.(e);
        return false
      };
      scope.register([],'Escape',handle);
      for(const key of ['b','i','u','k','Enter'])scope.register(['Mod'],key,handle)
    }
    this.registerDomEvent?.(c,'pointerdown',e=>{
      if(!e.target.closest?.('.kk-objectname'))graphPanel.endPeek(this)
    },true);
    // Handle editing shortcuts before the host's document-level focus commands.
    this.registerDomEvent?.(c.ownerDocument.defaultView,'keydown',e=>{
      if(e.target?.nodeType&&c.contains(e.target)&&!this.side.contains(e.target))graphPanel.endPeek(this);
      if(e.key==='Escape'&&e.target?.nodeType&&c.contains(e.target)&&this.abortTool(e))return;
      if(e.key==='Backspace'||e.key==='Delete'||e.metaKey||e.ctrlKey){
        this.boardShortcut(e);
        if(e.defaultPrevented)return
      }
      if(!e.isComposing&&(e.metaKey||e.ctrlKey)&&!e.altKey&&!e.shiftKey){
        if(this.panel==='discussion'&&e.key==='Enter'&&this.side.contains(e.target)&&e.target.matches?.('.kk-commenttext')){
          e.stopImmediatePropagation();e.target.onkeydown(e);return
        }
        if(!e.defaultPrevented&&e.target===this.area&&e.key.toLowerCase()==='k'&&this.clipAllowed()){
          e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)this.palette();return
        }
        if(this.panel==='notes'&&e.key==='Enter'&&this.side.contains(e.target)&&e.target.matches?.('.kk-noteeditor,.kk-freetitle')){
          e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)this.finishNote();return
        }
        if(this.panel==='ai'&&e.key==='Enter'&&e.target.matches?.('.kk-question')&&this.side.contains(e.target)){
          e.stopImmediatePropagation();e.target.onkeydown(e);return
        }
      }
      const session=this.model||this.live;
      if(session&&session.input===e.target&&!e.isComposing){
        if(e.key==='Escape'||((e.metaKey||e.ctrlKey)&&e.key==='Enter')){
          e.stopImmediatePropagation();session.pane.onkeydown(e)
        }else if((e.metaKey||e.ctrlKey)&&['z','a','c','x','v','y'].includes(e.key.toLowerCase()))e.stopImmediatePropagation();
        return
      }
      if(this.panel!=='notes'||e.isComposing||!this.side.contains(e.target))return;
      const k=e.key.toLowerCase(),editor=e.target.closest?.('.kk-noteeditor');
      if(k==='escape'){
        e.preventDefault();e.stopImmediatePropagation();
        if(e.target.matches('input')&&e.target.onkeydown)e.target.onkeydown(e);
        else{this.flushMapNotes();this.focus()}
        return
      }
      if(!editor)return;
      if(e.metaKey||e.ctrlKey){
        if(['b','i','u','k','enter'].includes(k)||(e.shiftKey&&['Digit7','Digit8'].includes(e.code))){
          e.stopImmediatePropagation();editor.onkeydown?.(e);return
        }
        if(['a','z','y','x','c','v'].includes(k))e.stopImmediatePropagation()
      }
    },true);
    this.registerDomEvent?.(c.ownerDocument,'keydown',e=>{
      if(e.target!==this.area||e.isComposing||e.altKey)return;
      if(e.key==='Escape'&&!this.flyout.hidden){this.closeMenu();e.stopPropagation();return}
      if(e.ctrlKey||e.metaKey){if(['z','a','g','d'].includes(e.key.toLowerCase())||(e.shiftKey&&e.key.toLowerCase()==='v')||e.key==='Enter')this.key(e);return}
      if(['Tab','Enter','ArrowLeft','F5','/','ArrowRight','ArrowUp','ArrowDown',' ','Backspace','Delete','Escape'].includes(e.key))this.key(e);
    },true);
    this.area.onpointerdown=e=>{if(this.live?.dirty)return;if(e.target===this.area){if(this.drawingFrame)this.frameGesture(e);else this.drag(e)}};
    for(const strip of [this.bar,this.foot])strip.addEventListener('pointerdown',()=>{
      if(this.drawingFrame&&!this.tracking){this.drawingFrame=false;this.area.classList.remove('kk-drawingframe');this.hint.hidden=true}
    },true);
    this.area.onwheel=e=>{
      if(this.playback){e.preventDefault();return}
      if(this.flyout.contains(e.target)&&this.flyout.scrollHeight>this.flyout.clientHeight)return;
      if(this.editing||this.tracking)return;
      e.preventDefault();
      this.pauseMapTools();
      if(e.ctrlKey||e.metaKey)this.zoom(Math.exp(-e.deltaY*.01),e.clientX,e.clientY);
      else{this.ox-=e.deltaX;this.oy-=e.deltaY;this.transform()}
      if(this.connect)this.pointAt(e)
    }

    const win=c.ownerDocument.defaultView;
    this.registerDomEvent?.(win,'pagehide',()=>this.keepDraft());
    const refresh=()=>{
      if(!this.area.isConnected||this.editing||this.tracking||this.naming||this.model)return;
      if(this.playback){
        this.deckSurface()
      }else{
        this.paint();this.quick();
        if(this.panel==='theme'&&!this.side.contains(c.ownerDocument.activeElement))this.inspector()
      }
    };
    this.appearanceObserver=new win.MutationObserver(refresh);
    this.appearanceObserver.observe(c.ownerDocument.body,{attributes:true,attributeFilter:['class','style']});
    const media=win.matchMedia?.('(prefers-color-scheme: dark)');
    if(media?.addEventListener)this.registerDomEvent(media,'change',refresh);
    this.sel=null;this.draw();this.fit();this.fitted=this.area.clientWidth>150;this.focus();
    if(win.ResizeObserver){
      this.resizeObserver=new win.ResizeObserver(()=>this.onResize());
      this.resizeObserver.observe(c);
      this.resizeObserver.observe(this.area)
    }
  }
  async onClose(){
    properties.cancel(this);brief.stop(this);this.schedule?.close(false);
    this.resizeObserver?.disconnect();
    const win=this.area?.ownerDocument.defaultView;
    if(this.resizeFrame)win.cancelAnimationFrame(this.resizeFrame);
    if(this.frame)win.cancelAnimationFrame(this.frame);
    this.commandPicker?.close();this.keepDraft();this.chat?.abort?.abort();this.chat=null;this.leaveModel(true,true);this.cancelFrame?.();this.appearanceObserver?.disconnect();if(this.playback)this.stopTour();this.exitAreaScope?.();this.exitNotesScope?.();this.flushMapNotes();this.cancelMini?.();this.area?.ownerDocument.defaultView.clearTimeout(this.mapIdle);this.cancelSelectionDrag?.();if(this.editing)this.endInline?.(true,false,true);await this.p.pending}
  focus(){this.area.focus({preventScroll:true})}
  rememberSelection(snapshot){
    this.keyHistory??=new WeakMap();
    this.keyHistory.set(snapshot,{keys:this.pickedKeys(),frame:this.activeFrame})
  }
  remember(snapshot=structuredClone(this.m)){
    this.checkpoint('Automatisch',snapshot,true);
    this.rememberSelection(snapshot);
    this.undo.push(snapshot);if(this.undo.length>60)this.undo.shift();this.redo=[];
  }
  restore(from,to){
    if(!from.length||!this.clipAllowed()||from.at(-1).id!==this.m.id)return;
    this.flushMapNotes();this.closeMenu();this.stopPlacement();
    const old=this.m,snapshot=from.pop();
    this.rememberSelection(old);
    to.push(old);this.p.data.maps[this.p.data.maps.indexOf(old)]=snapshot;
    const state=this.keyHistory.get(snapshot),valid=new Set(items(snapshot).map(o=>o.id));
    this.assignKeys(new Set([...(state?.keys||[])].filter(k=>valid.has(k))));
    if(state?.frame&&snapshot.frames?.some(g=>g.id===state.frame))this.activeFrame=state.frame;
    this.pickSource=this.hand=false;this.connect=this.binding=this.lastTap=this.edgeOrigin=null;
    this.lastFit=null;this.save()
  }
  save(){this.p.save();this.draw();this.focus()}
  select(t){this.sel=t?.id;this.draw();this.focus();if(this.node)this.reveal(this.node)}
  updateGrid(){
    // Dyadic levels share a world origin. The next coarse lattice is the
    // current fine lattice at the transition, so the grid never jumps.
    const z=this.z,style=this.area.style;
    if(z<=.125||this.m.theme?.plain){
      style.backgroundImage='none';return
    }
    style.removeProperty('background-image');
    const base=24*z,step=base*2**Math.ceil(Math.log2(18/base));
    const smooth=x=>{const t=clamp(x,0,1);return t*t*(3-2*t)};
    const a=smooth((z-.125)/.35),fine=smooth((step-18)/7);
    style.setProperty('--kk-fine',String(a*fine));
    style.setProperty('--kk-coarse',String(a*(1-fine)));
    const size=d=>d+'px '+d+'px',pos=d=>(this.ox-d/2)+'px '+(this.oy-d/2)+'px';
    style.backgroundSize=size(step)+', '+size(step*2);
    style.setProperty('--kk-grid-pos',pos(step)+', '+pos(step*2))
  }
  transform(){
    this.placeMapGrips();this.updateOverview();
    const simplify=this.p.data.semanticZoom!==false&&!this.playback&&!this.editing;
    this.world.classList.toggle('kk-far',simplify&&this.z<.46);
    this.world.classList.toggle('kk-distant',simplify&&this.z<.24);
    this.world.style.setProperty('--kk-grip-scale',String(1/this.z));
    this.world.style.transform='translate('+this.ox+'px,'+this.oy+'px) scale('+this.z+')';
    this.updateGrid();annotations.move(this);
    if(this.connect)this.ghost();if(!this.zoomLabel)return;this.positionTools();
    const scale=Math.round(this.z*100)+' %';if(this.zoomLabel.textContent!==scale)this.zoomLabel.textContent=scale;
  }
  reveal(n){
    if(!n)return;const rect=this.rect.get(n.id)||n;
    for(const [k,v,len,size] of [['ox',rect.x,rect.w||W,this.area.clientWidth],['oy',rect.y,(rect.h||H)+26,Math.max(80,this.area.clientHeight-64)]]){
      const p=this[k]+v*this.z;
      if(p<30)this[k]+=30-p;else if(p+len*this.z>size-30)this[k]+=size-30-p-len*this.z;
    }this.transform();
  }
  zoom(f,x,y){
    if(this.batch||this.target)this.pauseMapTools();
    const r=this.area.getBoundingClientRect();x=x==null?r.width/2:x-r.left;y=y==null?r.height/2:y-r.top;
    const z=Math.max(.12,Math.min(2.5,this.z*f));this.ox=x-(x-this.ox)*z/this.z;this.oy=y-(y-this.oy)*z/this.z;this.z=z;this.transform()
  }
  // A draft is never part of saveData. Only commit after the editor accepts the text.
  inline(target,value,placeholder,apply,options={}){
    const was=this.sel;
    this.lastTap=null;this.connect=this.binding=null;
    this.hand=false;this.pickSource=false;this.sel=target.id;this.editing=true;this.draw();
    const box=this.world.querySelector('.kk-chosen');
    if(!box){this.editing=false;this.preview=null;this.sel=was;this.draw();return}
    const r=this.rect.get(target.id)||this.pinRects.get(target.id);
    if(r)this.reveal(r);
    else if(this.curves.has(target.id)){
      const p=this.curves.get(target.id).label;
      this.reveal({x:p.x-78,y:p.y-24,w:156,h:48})
    }
    const s=styleFor(this.m,target);
    this.side.inert=true;
    box.replaceChildren();box.classList.add('kk-writing');
    if(target.a)box.style.width=Math.max(110,s.span)+'px';
    if(target.image)this.renderImage(box,target);
    const f=el(box,'textarea','inline');
    if(!target.path&&!target.a){f.classList.add('kk-noteinput');f.placeholder=uiText('Notiz schreiben …');placeholder=uiText('Notiz schreiben …')}
    f.rows=1;f.value=value;f.placeholder=placeholder;f.setAttribute('aria-label',placeholder);
    f.maxLength=options.fresh?140:12000;f.spellcheck=true;
    const resize=()=>{
      f.style.height='1px';
      f.style.height=Math.min(Math.max(24,f.scrollHeight+2),Math.max(120,(this.area.clientHeight-95)/this.z))+'px';
      const bottom=f.getBoundingClientRect().bottom-this.area.getBoundingClientRect().bottom;
      if(bottom>0){this.oy-=bottom+18;this.transform()}
      if(target.path){
        const original=this.rect.get(target.id);
        const delta=(box.offsetHeight||H)-original.h;
        for(const pin of this.m.pins.filter(p=>p.anchor===target.id)){
          const item=this.world.querySelector('[data-key="'+pin.id+'"]');
          if(item)item.style.top=(this.pinRects.get(pin.id).y+delta)+'px'
        }
      }
      this.drawTethers();
    };
    let done=false;
    const close=(accept,chain=false,leave=false)=>{
      if(done)return;
      const str=f.value.trim();
      if(accept&&options.fresh&&str&&(/[\\/:*?"<>|\[\]#^\r\n]/.test(str)||str.startsWith('.')||str.endsWith('.')||new TextEncoder().encode(str+'.md').length>250)){
        new Notice('Bitte einen kürzeren gültigen Dateinamen ohne Sonderzeichen verwenden.');
        f.focus();return
      }
      done=true;this.endInline=null;this.editing=false;this.side.inert=false;
      f.onblur=null;this.preview=null;this.sel=leave?null:was;
      if(accept&&(str||options.empty)){
        apply(str,chain,leave);
      }else{this.draw();if(!leave)this.focus()}
    };
    this.endInline=close;
    f.onpointerdown=e=>e.stopPropagation();
    f.oncontextmenu=e=>e.stopPropagation();
    f.oninput=resize;
    f.onblur=()=>close(true,false,true);
    f.onkeydown=e=>{
      e.stopPropagation();
      if(e.isComposing||e.keyCode===229)return;
      if(e.key==='Escape'){e.preventDefault();close(false)}
      else if(e.key==='Tab'||(e.key==='Enter'&&(!e.shiftKey||options.fresh))){
        e.preventDefault();if(!e.repeat)close(true,e.key==='Tab'&&!!target.path&&!e.shiftKey)
      }else if((e.metaKey||e.ctrlKey)&&e.shiftKey&&(e.code==='Digit8'||e.key==='8')){
        e.preventDefault();this.toggleList(f);resize()
      }
    };
    resize();f.focus({preventScroll:true});f.select();
  }
  toggleList(f){
    const a=f.selectionStart,b=f.selectionEnd,from=f.value.lastIndexOf('\n',a-1)+1,until=f.value.indexOf('\n',b);
    const end=until<0?f.value.length:until,lines=f.value.slice(from,end).split('\n'),off=lines.every(l=>l.startsWith('- '));
    f.setRangeText(lines.map(l=>off?l.slice(2):'- '+l).join('\n'),from,end,'select')
  }
  create(kind,direction,origin){
    if(this.editing||this.busy)return;
    this.spotlight=null;
    const base=this.node,side=direction||base?.side||1;
    const parent=kind==='child'?base:(kind==='sibling'||kind==='parent')?this.m.nodes.find(n=>n.id===base?.parent):null;
    const preview=structuredClone(this.m);this.preview=preview;
    const temp=add(preview,'Entwurf.md',preview.nodes.find(n=>n.id===parent?.id),kind==='sibling'?base:null,side);
    if(origin){temp.x=Math.round(origin.x-W/2);temp.y=Math.round(origin.y-H/2)}
    if(kind==='parent'&&base){temp.x=base.x-DX*side;temp.y=base.y-100}
    this.inline(temp,'',kind==='parent'?'Elternknoten':parent?'Neuer Begriff':'Neues Thema',async(name,chain,leave)=>{
      this.busy=true;this.buffer=chain?{text:''}:null;
      this.bar.inert=this.foot.inert=this.world.inert=this.side.inert=true;
      if(!leave)this.focus();
      try{
        const vault=this.app.vault,dir='Konzeptnotizen',path=dir+'/'+name+'.md';
        if(!vault.getAbstractFileByPath(dir))await vault.createFolder(dir);
        let file=vault.getAbstractFileByPath(path);
        if(!file)file=await vault.create(path,'');
        if(!(file instanceof TFile))throw Error('Dateiname belegt.');
        this.insert(file,parent,kind==='sibling'?base:null,side,kind==='parent'?base:null,origin,leave);
      }catch(e){this.buffer=null;this.draw();new Notice(e.message)}
      finally{
        this.busy=false;this.bar.inert=this.foot.inert=this.world.inert=this.side.inert=false;
        if(!chain)this.quick();
        if(chain&&this.buffer){
          const pending=this.buffer.text;this.buffer=null;this.create('child');
          const input=this.area.querySelector('.kk-inline');if(input){input.value=pending;input.oninput()}
        }
      }
    },{fresh:true})
  }
  edit(k){
    if(this.editing||this.busy)return;
    const t=this.target;
    if(k==='memo'&&(!t||t.path||t.a))return this.addPin(t);
    if(!t)return;
    const prop=t.path?'alias':t.a?'label':'text',old=t.path?title(t):t[prop]||'';
    this.inline(t,old,t.path?uiText('Kartentitel'):t.a?uiText('Beziehung'):uiText('Haftnotiz'),(str,chain,leave)=>{
      if(str!==old){this.remember();t[prop]=str;this.p.save()}
      this.draw();if(!leave)this.focus();if(chain)this.create('child')
    },{empty:true})
  }
  finishLink(n){
    const a=this.connect;this.connect=null;this.pickSource=false;this.tip=this.hoverNode=null;
    if(!a||a===n.id){this.draw();return}
    const edge={id:id(),a,b:n.id,label:''};
    this.remember();this.m.edges.push(edge);this.edgeOrigin=a;
    this.sel=edge.id;this.p.save();
    this.inline(edge,'',uiText('Beziehung'),(text,chain,leave)=>{
      edge.label=text;
      this.sel=leave?null:edge.id;this.p.save();this.draw();if(!leave)this.focus()
    },{empty:true})
  }
  addPin(anchor,at){
    if(this.editing||this.busy)return;
    const p={id:id(),text:''};
    if(anchor){
      const count=this.m.pins.filter(o=>o.anchor===anchor.id).length;
      p.anchor=anchor.id;p.x=count%2===0?0:38;p.y=(anchor.a?54:43)+count*88
    }else{
      p.x=at?.x??(this.area.clientWidth/2-this.ox)/this.z;
      p.y=at?.y??(this.area.clientHeight/2-this.oy)/this.z
    }
    if(!anchor)this.spotlight=null;
    this.preview=structuredClone(this.m);this.preview.pins.push(p);
    this.inline(p,'',uiText('Haftnotiz'),(text,chain,leave)=>{
      this.remember();p.text=text;this.m.pins.push(p);this.sel=leave?null:p.id;
      this.p.save();this.draw();if(!leave){this.focus();this.reveal(this.pinRects.get(p.id))}
    })
  }
  nameMap(fresh){
    if(this.busy||this.editing||this.naming)return;
    const map=this.m;
    const f=el(this.bar,'input','mapname');f.maxLength=100;
    f.placeholder=uiText('Name der Karte');f.setAttribute('aria-label',fresh?uiText('Neue Karte benennen'):uiText('Karte umbenennen'));
    f.value=fresh?'':map.name;
    this.bar.querySelector('.kk-maps').replaceWith(f);
    this.naming=true;
    const finish=accept=>{
      if(!this.naming)return;
      f.onblur=null;this.naming=false;
      const name=f.value.trim();
      if(accept&&name&&(fresh||name!==map.name)){
        if(fresh){const next=blank(name);this.p.data.maps.push(next);this.switchTo(next);return}
        this.remember();map.name=name;this.p.save()
      }
      this.draw();this.focus()
    };
    f.onblur=()=>finish(true);
    f.onkeydown=e=>{
      e.stopPropagation();if(e.isComposing)return;
      if(['Enter','Escape','Tab'].includes(e.key)){e.preventDefault();finish(e.key!=='Escape')}
    };
    f.focus();f.select()
  }
  insert(file,parent,near,side=parent?.side||1,under,origin,leave=false){
    this.spotlight=null;
    const found=this.m.nodes.find(n=>n.path===file.path);
    if(found){
      for(const n of this.m.nodes)if(n.fold&&descendants(this.m,n).has(found.id))n.fold=false;
      this.ensureVisible(this.m,found);this.select(found);new Notice(uiText('Notiz ist schon auf der Karte.'));return;
    }
    this.remember();const n=add(this.m,file.path,parent,near,side);
    if(origin){n.x=Math.round(origin.x-W/2);n.y=Math.round(origin.y-H/2)}
    if(under){
      n.x=under.x;n.y=under.y;
      const branch=descendants(this.m,under);
      for(const child of this.m.nodes)if(branch.has(child.id))child.x+=DX*side;
      const old=this.m.edges.find(t=>t.tree&&t.b===under.id);
      if(old){old.a=n.id;this.resetBend(old);under.parent=n.id}
      else attach(this.m,under,n)
    }
    if(this.m.autoLayout)layout(this.m);
    this.sel=leave?null:n.id;this.p.save();this.draw();if(!leave){this.focus();this.reveal(n)}
  }
  edge(){
    const n=this.node?.id||this.edgeOrigin||this.target?.a;
    const show=new Set(this.displayNodes().map(o=>o.id));
    const edges=this.m.edges.filter(t=>(t.a===n||t.b===n)&&show.has(t.a)&&show.has(t.b));
    if(edges.length){
      this.edgeOrigin=n;this.connect=null;
      this.select(edges[(edges.indexOf(this.target)+1)%edges.length])
    }
  }
  pick(){
    if(this.hand||this.connect||this.pickSource||this.binding)this.setMapHand(false);
    const parent=this.node;
    new Picker(this.app,file=>this.insert(file,parent)).open()
  }
  stopPlacement(){
    this.placing=null;this.cursorPreview?.remove();this.cursorPreview=null;
    this.area?.classList.remove('kk-placing')
  }
  beginPlacement(kind){
    if(this.tracking||this.editing||this.playback||this.busy)return;
    if(this.placing===kind){this.cancelMode();return}
    this.stopPlacement();this.flushMapNotes();this.closeMenu();
    this.hand=this.pickSource=false;this.binding=this.connect=this.lastTap=null;
    this.sel=null;this.panel=null;this.placing=kind;
    this.draw();this.focus();
    this.area.classList.add('kk-placing');
    const cursor=this.cursorPreview=el(this.area,'div','cursorpreview');
    cursor.hidden=true;cursor.setAttribute('aria-hidden','true');
    setIcon?.(cursor,kind==='pin'?'sticky-note':'message-circle')
  }
  placeAt(here){
    const kind=this.placing;this.stopPlacement();
    if(kind==='pin')this.addPin(null,here);
    else this.commentAt(here)
  }
  abortTool(e){
    if(e.key!=='Escape'||e.isComposing||this.editing||this.tracking||
       !(this.placing||this.pickSource||this.connect||this.binding||this.drawingFrame))return false;
    e.preventDefault();e.stopImmediatePropagation?.();e.stopPropagation();
    this.closeMenu();this.cancelMode();return true
  }
  hitNode(e,p){
    const key=e.target?.closest?.('.kk-node')?.dataset.key;
    if(key&&this.rect.has(key))return key;
    let best=null,dist=9/this.z;
    for(const [id,r] of this.rect){
      const d=Math.hypot(Math.max(0,r.x-p.x,p.x-r.x-r.w),Math.max(0,r.y-p.y,p.y-r.y-r.h));
      if(d<=dist){dist=d;best=id}
    }
    return best
  }
  toolClick(e,t){
    if(this.placing){this.placeAt(this.worldPoint(e));return}
    const p=this.worldPoint(e),key=t?.path?t.id:this.hitNode(e,p);
    const n=this.m.nodes.find(x=>x.id===key);
    if(this.pickSource&&n){this.sel=n.id;this.pickSource=false;this.link()}
    else if(this.connect&&n&&key!==this.connect)this.finishLink(n);
    else if(this.connect){this.hoverNode=null;this.tip=p;this.ghost()}
  }
  cancelMode(){
    this.stopPlacement();this.sel=null;
    this.connect=this.binding=this.tip=this.hoverNode=this.lastTap=null;
    this.pickSource=false;this.draw();this.focus()
  }
  setMapHand(hand){
    if(this.tracking||this.busy)return;
    if(this.editing){this.endInline?.(true,false,true);if(this.editing||this.busy)return}
    this.hand=hand;
    if(hand&&this.panel!=='notes')this.panel=null;
    this.cancelMode()
  }
  link(){
    this.stopPlacement();this.flushMapNotes();this.closeMenu();
    if(this.connect||this.pickSource){this.cancelMode();return}
    this.hand=false;this.binding=null;this.lastTap=null;this.panel=null;
    this.tip=this.hoverNode=null;
    this.connect=this.node?.id||null;this.pickSource=!this.connect;
    this.sel=this.connect;
    this.draw();this.focus()
  }
  pointAt(e){
    if(this.cursorPreview){
      const r=this.area.getBoundingClientRect();
      this.cursorPreview.hidden=!!e.target?.closest?.('.kk-mini,.kk-foot,.kk-modehint');
      this.cursorPreview.style.transform='translate('+(e.clientX-r.left+6)+'px,'+(e.clientY-r.top+6)+'px)';
      return
    }
    if(!this.connect||this.tracking)return;
    if(this.mini.contains(e.target)||this.foot.contains(e.target)||this.hint.contains(e.target)){if(this.hoverNode){this.hoverNode=null;this.ghost()}return}
    const p=this.worldPoint(e);
    const key=this.hitNode(e,p);
    this.hoverNode=key&&key!==this.connect&&this.rect.has(key)?key:null;
    this.tip=p;
    this.ghost()
  }
  ghost(){
    const layer=this.world?.querySelector('.kk-lines');if(!layer)return;
    let group=layer.querySelector('.kk-ghost');
    const src=this.rect.get(this.connect);
    const hot=this.hoverNode!==this.connect?this.hoverNode:null;
    const prev=this.world.querySelector('.kk-destination');
    if(prev&&prev.dataset.key!==hot)prev.classList.remove('kk-destination');
    if(!src){group?.remove();return}
    const target=this.rect.get(hot);
    const start=center(src);
    const direction=(this.ox+start.x*this.z>this.area.clientWidth*.68)?-1:1;
    const cursor=this.tip;
    const inside=cursor&&cursor.x>=src.x&&cursor.x<=src.x+src.w&&cursor.y>=src.y&&cursor.y<=src.y+src.h;
    const q=target?center(target):cursor&&!inside?cursor:point(start.x+direction*(src.w/2+108/this.z),start.y-46/this.z);
    const stop=target||{x:q.x,y:q.y,w:0,h:0};
    const c=curve(this.m,{a:'a',b:'b'},new Map([['a',src],['b',stop]]),0,13/Math.max(this.z,.12));
    const zoom=Math.max(this.z,.12),tone=target?'var(--ka)':'#c5682a';
    if(!group){
      group=svg(layer,'g',{class:'kk-ghost','pointer-events':'none'});
      svg(group,'path',{fill:'none',stroke:'#ffffff','stroke-width':5,'vector-effect':'non-scaling-stroke',opacity:.8});
      svg(group,'path',{fill:'none','stroke-width':2.4,'stroke-linecap':'round','vector-effect':'non-scaling-stroke'});
      svg(group,'polygon',{points:'0,0 -13,-6 -10,0 -13,6'});
      svg(group,'circle',{fill:'#ffffff','stroke-width':2,'vector-effect':'non-scaling-stroke'})
    }
    const [halo,line,arrow,origin]=group.children;
    halo.setAttribute('d',c.shaft);line.setAttribute('d',c.shaft);arrow.setAttribute('points',c.points);
    line.setAttribute('stroke',tone);line.setAttribute('stroke-dasharray',target?'none':'6 5');
    const angle=tipAngles[c.end];
    arrow.setAttribute('fill',tone);arrow.setAttribute('transform','translate('+c.q.x+' '+c.q.y+') rotate('+angle+')');
    origin.setAttribute('stroke',tone);origin.setAttribute('cx',c.p.x);origin.setAttribute('cy',c.p.y);origin.setAttribute('r',4/zoom);
    if(target&&prev?.dataset.key!==hot){
      const box=[...this.world.querySelectorAll('.kk-node')].find(x=>x.dataset.key===hot);
      box?.classList.add('kk-destination')
    }
  }
  modeKey(e){
    const k=e.key;
    if(k==='h'||k==='v'){e.preventDefault();e.stopPropagation();this.setMapHand(k==='h');return true}
    if(this.hand){
      const moves={ArrowUp:[0,80],ArrowDown:[0,-80],ArrowLeft:[80,0],ArrowRight:[-80,0]};
      if(moves[k]){const [x,y]=moves[k];this.ox+=x;this.oy+=y;this.transform()}
      else if(k==='Escape')this.setMapHand(false);
      else if(k==='0')this.fit();
      else if(k==='+'||k==='=')this.zoom(1.2);
      else if(k==='-')this.zoom(1/1.2);
      else if(k==='l')this.link();
      else if(k==='Tab')return true;
      e.stopPropagation();e.preventDefault();return true
    }
    if(this.placing&&!['0','+','=','-'].includes(k)){e.preventDefault();e.stopPropagation();return true}
    if(!this.connect&&!this.pickSource)return false;
    e.stopPropagation();e.preventDefault();
    if(k==='Escape'||k==='l'){this.cancelMode();return true}
    if(k==='Enter'&&this.node){
      if(this.pickSource){this.pickSource=false;this.link()}
      else if(this.node.id!==this.connect)this.finishLink(this.node);
    }else if(k.startsWith('Arrow')){
      const n=this.node?navigate(this.m,this.node,k,this.displayNodes()):this.displayNodes()[0];
      if(n){this.hoverNode=n.id;this.select(n)}
    }else if(k==='0')this.fit();
    else if(k==='+'||k==='=')this.zoom(1.2);
    else if(k==='-')this.zoom(1/1.2);
    return true
  }
  chooseImage(){
    if(this.busy||this.editing||this.playback)return;
    const modal=new Modal(this.app),box=modal.contentEl;
    modal.setTitle(uiText('Bild einfügen'));
    const picker=el(box,'input');picker.type='file';picker.hidden=true;picker.multiple=true;
    picker.accept=Object.values(imageTypes).join(',');
    const map=this.m;
    picker.onchange=()=>{
      const files=Array.from(picker.files);if(!files.length)return;
      modal.close();if(this.m===map)this.importImages(files)
    };
    const actions=el(box,'div','imageactions');
    btn(actions,uiText('Vom Gerät …'),()=>picker.click()).classList.add('mod-cta');
    btn(actions,uiText('Aus dem Vault …'),()=>{
      modal.close();
      new ImagePicker(this.app,f=>{if(this.m===map)this.importImages([f])}).open()
    });
    el(box,'p',null,'Du kannst Bilder auch direkt auf die Karte ziehen oder aus der Zwischenablage einfügen. Pro Bild entsteht eine verknüpfte Markdown-Notiz.');
    modal.open()
  }
  async importImages(files,where){
    if(!files.length||this.busy||this.tracking||this.editing||this.playback)return;
    const map=this.m,vault=this.app.vault,added=[],failed=[];
    const origin=where||point((this.area.clientWidth/2-this.ox)/this.z,(this.area.clientHeight/2-this.oy)/this.z);
    const folder=async path=>{if(!vault.getAbstractFileByPath(path))await vault.createFolder(path)};
    this.flushMapNotes();this.busy=true;
    const locked=[this.bar,this.world,this.foot,this.side];
    for(const x of locked)x.inert=true;
    try{
      for(const src of files){
        try{
          const key=id(),base='Konzeptnotizen',dir=base+'/Bilder';
          const name=(src.name||src.path?.split('/').pop()||'Bild').replace(/\.[^.]+$/,'')
            .replace(/[\u0000-\u001f\\/:*?"<>|#^[\]\x60]/g,' ').replace(/\s+/g,' ').trim().slice(0,80)||'Bild';
          if(documents.supported(src.name)){
            documents.check(src.name,src.size);
            const bytes=await src.arrayBuffer(),folderName=base+'/Dokumente';
            documents.check(src.name,bytes.byteLength);
            await folder(base);await folder(folderName);
            const path=base+'/'+name+' – '+key+'.md';
            const doc=await vault.createBinary(folderName+'/'+name+' – '+key+documents.extension(src.name),bytes);
            const page=await vault.create(path,this.app.fileManager.generateMarkdownLink(doc,path)+'\n');
            added.push({path:page.path,document:doc.path,alias:name});continue
          }
          let image=src;
          if(src instanceof TFile){
            if(!mediaPath(src.path)||vault.getAbstractFileByPath(src.path)!==src)throw Error('Bild im Vault nicht gefunden.')
          }else{
            const bytes=await src.arrayBuffer(),ext=rasterType(bytes);
            await folder(base);await folder(dir);
            image=await vault.createBinary(dir+'/'+key+'.'+ext,bytes)
          }
          await folder(base);
          const path=base+'/'+name+' – '+key+'.md';
          const embed=this.app.fileManager.generateMarkdownLink(image,path);
          const page=await vault.create(path,(embed.startsWith('!')?'':'!')+embed+'\n');
          added.push({path:page.path,image:image.path,alias:name})
        }catch(e){failed.push(e.message)}
      }
      if(added.length){
        if(this.m!==map||!this.area.isConnected){new Notice('Dateien und Notizen gespeichert. Die Karte wurde inzwischen gewechselt.');return}
        this.remember();this.spotlight=null;this.hand=this.pickSource=false;this.connect=this.binding=null;
        const cols=Math.ceil(Math.sqrt(added.length)),keys=new Set();
        for(const [i,item] of added.entries()){
          const n=add(map,item.path);Object.assign(n,item,{style:{span:264,pad:9}});
          n.x=Math.round(origin.x-132+(i%cols-(cols-1)/2)*302);
          n.y=Math.round(origin.y-102+(Math.floor(i/cols)-(Math.ceil(added.length/cols)-1)/2)*254);
          if(!where)while(map.nodes.some(o=>o!==n&&o.x<n.x+280&&o.x+(this.rect.get(o.id)?.w||264)>n.x-16&&o.y<n.y+228&&o.y+(this.rect.get(o.id)?.h||208)>n.y-16))n.y+=250;
          keys.add(n.id)
        }
        this.assignKeys(keys);this.p.save()
      }
    }finally{
      this.busy=false;for(const x of locked)x.inert=false;
      if(this.area.isConnected){
        this.draw();this.focus();
        if(added.length>1&&this.batch)this.fit(this.shotBox(this.batch));
        else if(this.node)this.reveal(this.rect.get(this.node.id)||this.node)
      }
      if(failed.length)new Notice(failed.length+' Datei(en) nicht eingefügt. '+failed[0],7500)
    }
  }
  renderImage(parent,node,slide=false){
    if(!node?.image)return;
    const file=mediaPath(node.image)&&this.app.vault.getAbstractFileByPath(node.image);
    const frame=el(parent,'div',slide?'slideimage':'nodeimage');
    const fallback=()=>{frame.replaceChildren();el(frame,'span',null,uiText('Bild nicht verfügbar'))};
    if(!(file instanceof TFile)){fallback();return}
    const img=el(frame,'img');img.alt=title(node);img.draggable=false;img.decoding='async';
    img.onerror=fallback;img.src=this.app.vault.getResourcePath(file)
  }
  renderMapDock(){
    const f=this.foot;
    const add=(icon,label,fn,tip,active)=>{
      const b=iconButton(f,icon,label,fn,tip||label,true);
      if(active!==undefined){
        b.setAttribute('aria-pressed',String(!!active));b.classList.toggle('kk-on',!!active)
      }
      return b
    };
    const sep=()=>el(f,'span','navsep');
    const create=fn=>{if(this.hand||this.connect||this.pickSource||this.binding)this.setMapHand(false);fn()};
    add('mouse-pointer-2',uiText('Auswählen'),()=>this.setMapHand(!this.hand&&!this.connect&&!this.pickSource&&!this.binding&&!this.placing),uiText('Auswählen · V · Rahmen ziehen oder erneut klicken zum Verschieben'),!this.hand&&!this.connect&&!this.pickSource&&!this.binding&&!this.placing);
    add('hand',uiText('Verschieben'),()=>this.setMapHand(!this.hand),uiText('Hand · H · Ansicht verschieben'),this.hand);
    sep();
    add('square-plus',uiText('Knoten erstellen'),()=>create(()=>this.create('root')),uiText('Freier Knoten · ⇧ Tab'));
    add('image-plus',uiText('Bild einfügen'),()=>create(()=>this.chooseImage()),uiText('Bild einfügen · Datei oder Vault'));
    add('sticky-note',uiText('Freie Haftnotiz'),()=>this.beginPlacement('pin'),uiText('Haftnotiz platzieren'),this.placing==='pin').dataset.place='pin';
    add('message-circle-plus',uiText('Kommentar platzieren'),()=>this.beginPlacement('comment'),uiText('Kommentar platzieren'),this.placing==='comment').dataset.place='comment';
    add('move-up-right',uiText('Verbindung hinzufügen'),()=>this.link(),uiText('Verbindung hinzufügen · L'),!!this.connect||this.pickSource);
    sep();
    add('minus',uiText('Verkleinern'),()=>{this.zoom(1/1.2);this.focus()});
    this.zoomLabel=btn(f,'100 %',()=>{this.pauseMapTools();this.z===1?this.fit():this.zoom(1/this.z);this.focus()},uiText('Originalgröße / einpassen'));
    this.zoomLabel.classList.add('kk-zoom');
    add('plus',uiText('Vergrößern'),()=>{this.zoom(1.2);this.focus()});
    add('maximize',uiText('Alles einpassen'),()=>{this.pauseMapTools();this.fit();this.focus()},uiText('Alles einpassen · 0'));
    this.modeHint()
  }
  modeHint(){
    const h=this.hint;h.replaceChildren();
    this.area.classList.toggle('kk-drawingframe',!!this.drawingFrame);
    if(this.drawingFrame){
      h.hidden=false;el(h,'span',null,uiText('Frame aufziehen oder zum Platzieren klicken'));
      btn(h,'Esc',()=>this.cancelMode(),uiText('Abbrechen'));return
    }
    if(this.placing){
      h.hidden=false;el(h,'span',null,(this.placing==='pin'?uiText('Haftnotiz'):uiText('Kommentar'))+uiText(' per Klick platzieren'));
      btn(h,'Esc',()=>this.cancelMode(),uiText('Abbrechen'));return
    }
    h.hidden=!this.binding&&!this.connect&&!this.pickSource;
    if(h.hidden)return;
    const text=this.binding?uiText('Knoten oder Linie zum Anheften wählen'):this.pickSource?uiText('Startknoten wählen'):
      uiText('Zielknoten wählen');
    el(h,'span',null,text);
    btn(h,'Esc',()=>this.cancelMode(),uiText('Abbrechen'))
  }
  fold(){
    if(!this.node||!this.m.nodes.some(n=>n.parent===this.sel))return;this.remember();this.node.fold=!this.node.fold;this.save()
  }
  drop(){
    if(!this.target)return;this.remember();const t=this.target;this.sel=t.anchor||t.parent||t.a;remove(this.m,t,this.rect,this.curves);this.cleanGroups();this.connect=this.binding=null;this.sel??=this.m.nodes[0]?.id;this.save()
  }
  finishNote(){
    this.flushMapNotes();this.freeNoteKey=this.freeNoteDraft=null;this.noteOverview=true;this.noteSearch='';
    this.panel='notes';this.draw();this.focus()
  }
  flushMapNotes(){
    if(!this.noteTimer)return;
    this.area.ownerDocument.defaultView.clearTimeout(this.noteTimer);
    this.noteTimer=null;this.p.save();this.syncLive()
  }
  removeMapNote(n){
    const m=this.m;
    if(!n||!m.notes?.includes(n))return;
    this.flushMapNotes();this.remember();
    m.notes=m.notes.filter(a=>a!==n);
    if(m.reminders)m.reminders=m.reminders.filter(r=>r.anchor!==n.id);
    if(this.freeNoteKey===n.id)this.freeNoteKey=this.freeNoteDraft=null;
    if(this.panel==='notes'){this.noteOverview=true;this.noteSearch=''}
    this.save();new Notice(uiText('Note gelöscht · ⌘ Z zum Rückgängigmachen'),3500)
  }
  get noteVisibility(){
    const states=this.noteSections??=new Map(),key=this.m.id;
    if(!states.has(key))states.set(key,{notes:true,pins:true,edges:true});
    return states.get(key)
  }
  allMapNotes(){
    if(this.editing||this.busy||this.tracking)return;
    this.flushMapNotes();this.panel='notes';this.noteSearch='';this.noteOverview=true;
    this.freeNoteKey=this.freeNoteDraft=null;this.draw();this.focus()
  }
  notesForTarget(t=this.target){return t&&(t.path||t.a)?t:null}
  showMapNotes(t=this.notesForTarget(),fresh=false,focus=true,noteId=null){
    if(this.busy||this.editing||this.tracking)return;
    this.flushMapNotes();
    this.hand=false;this.binding=this.connect=this.hoverNode=this.tip=null;this.pickSource=false;this.lastTap=null;
    if(t||fresh)this.noteVisibility[t?.a?'edges':'notes']=true;
    this.panel='notes';this.noteOverview=false;this.noteSearch='';
    if(t){this.sel=t.id;this.activeNoteId=noteId}
    if(fresh){this.sel=null;this.freeNoteDraft={id:id(),title:'',body:[]};this.freeNoteKey=this.freeNoteDraft.id
    }else this.freeNoteKey=this.freeNoteDraft=null;
    this.draw();
    if(t?.path)this.reveal(t);
    if(t?.a){const c=this.curves.get(t.id);if(c)this.reveal({x:c.label.x-45,y:c.label.y-20,w:90,h:40})}
    if(focus&&(t||fresh))this.focusNoteEditor(fresh);else this.focus()
  }
  focusNoteEditor(heading=false){
    const ed=this.side.querySelector(heading?'.kk-currentnote .kk-freetitle':'.kk-currentnote .kk-noteeditor');
    if(!ed)return;
    ed.focus({preventScroll:true});
    if(!heading){
      const doc=ed.ownerDocument,range=doc.createRange(),sel=doc.getSelection();
      range.selectNodeContents(ed);range.collapse(false);sel.removeAllRanges();sel.addRange(range)
    }
    ed.closest('.kk-notecard')?.scrollIntoView?.({block:'nearest'})
  }
  markNote(box,t){
    if(!this.noteAnchors?.has(t.id)||this.editing||this.connect||this.pickSource||this.binding||this.hand)return;
    const b=iconButton(box,'notebook-pen',uiText('Notes öffnen'),()=>this.showMapNotes(t),uiText('Notes öffnen · T'),true);
    b.classList.add('kk-hasnote');b.onpointerdown=e=>{e.preventDefault();e.stopPropagation()}
  }
  async exportMapNotes(){
    const m=this.m;this.flushMapNotes();
    if(!m.notes?.length){new Notice(uiText('Diese Karte enthält noch keine Notes.'));return}
    const start=(m.name||uiText('Karte')).replace(/[\\/:*?"<>|\[\]#^\r\n]/g,'-').replace(/^[. ]+|[. ]+$/g,'').slice(0,70)+' – Notes';
    const sections=m.notes.map(n=>{
      const t=n.anchor&&items(m).find(t=>t.id===n.anchor);
      const h=t?noteTitle(m,t):n.title||uiText('Freie Note');
      return '## '+h.replace(/\s+/g,' ')+'\n\n'+noteText(n.body,true).trim()
    });
    let path=start+'.md',i=2;
    try{
      while(this.app.vault.getAbstractFileByPath(path))path=start+' ('+(i++)+').md';
      const f=await this.app.vault.create(path,'# '+m.name+' – Notes\n\n'+sections.join('\n\n')+'\n');
      new Notice(uiText('Export gespeichert unter ')+f.path)
    }catch(e){new Notice(uiText('Export fehlgeschlagen. ')+e.message)}
  }
  noteFormat(card,ed,record){
    const row=el(card,'div','noteformat'),doc=ed.ownerDocument;
    row.setAttribute('role','toolbar');row.setAttribute('aria-label',uiText('Note formatieren'));
    const actions=[];
    const sync=()=>{
      for(const [b,cmd,v] of actions){
        let enabled=false;
        try{enabled=cmd==='formatBlock'?String(doc.queryCommandValue(cmd)).toLowerCase()===v:doc.queryCommandState(cmd)}catch{}
        b.classList.toggle('kk-lit',!!enabled&&doc.activeElement===ed)
      }
    };
    const cmd=(name,val)=>{
      ed.focus({preventScroll:true});
      if(typeof doc.execCommand!=='function')return;
      doc.execCommand('styleWithCSS',false,false);
      doc.execCommand(name,false,val??null);record();sync()
    };
    const format=(icon,label,action,v)=>{
      const b=iconButton(row,icon,label,()=>{
        if(action==='formatBlock'&&doc.queryCommandValue?.('formatBlock')===v)cmd(action,'p');
        else cmd(action,v)
      },label,true);
      b.onmousedown=e=>e.preventDefault();actions.push([b,action,v])
    };
    const divider=()=>el(row,'span','notevr');
    format('heading-1',uiText('Überschrift 1'),'formatBlock','h1');
    format('heading-2',uiText('Überschrift 2'),'formatBlock','h2');divider();
    format('bold',uiText('Fett'),'bold');format('italic',uiText('Kursiv'),'italic');format('underline',uiText('Unterstreichen'),'underline');
    format('strikethrough',uiText('Durchstreichen'),'strikeThrough');divider();
    format('list',uiText('Aufzählung'),'insertUnorderedList');format('list-ordered',uiText('Nummerierte Liste'),'insertOrderedList');divider();
    const link=iconButton(row,'link',uiText('Link einfügen'),()=>{
      if(card.querySelector('.kk-linkrow'))return;
      ed.focus({preventScroll:true});
      const sel=doc.getSelection();if(!sel.rangeCount||!ed.contains(sel.anchorNode))return;
      const range=sel.getRangeAt(0).cloneRange();
      const bar=el(card,'div','linkrow'),input=el(bar,'input');
      input.placeholder='https://…';input.setAttribute('aria-label',uiText('Linkziel'));
      const current=sel.anchorNode.parentElement?.closest('a');
      if(current)input.value=current.href;
      const restore=()=>{
        bar.remove();ed.focus();sel.removeAllRanges();sel.addRange(range)
      };
      const save=()=>{
        const url=noteURL(input.value);
        if(!url){input.setCustomValidity(uiText('Bitte eine vollständige Webadresse oder mailto-Adresse eingeben.'));input.reportValidity();return}
        restore();
        if(current&&range.collapsed)range.selectNodeContents(current);
        if(range.collapsed){
          const n=doc.createTextNode(url);range.insertNode(n);range.selectNodeContents(n)
        }
        sel.removeAllRanges();sel.addRange(range);cmd('createLink',url)
      };
      iconButton(bar,'check',uiText('Link übernehmen'),save,null,true);
      if(current)iconButton(bar,'unlink',uiText('Link entfernen'),()=>{restore();cmd('unlink')},null,true);
      iconButton(bar,'x',uiText('Abbrechen'),restore,null,true);
      input.oninput=()=>input.setCustomValidity('');
      input.onkeydown=e=>{e.stopPropagation();if(e.key==='Enter'||e.key==='Escape'){e.preventDefault();e.key==='Escape'?restore():save()}};
      input.focus()
    },uiText('Link einfügen · ⌘ K'),true);link.onmousedown=e=>e.preventDefault();
    ed.onkeyup=ed.onmouseup=ed.onfocus=sync;
    ed.onpaste=e=>{e.preventDefault();cmd('insertText',e.clipboardData?.getData('text/plain')||'')};
    ed.ondrop=e=>e.preventDefault();
    ed.onkeydown=e=>{
      e.stopPropagation();if(e.isComposing)return;
      if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();this.finishNote();return}
      if(e.key==='Escape'){e.preventDefault();this.focus();return}
      if(!e.metaKey&&!e.ctrlKey)return;
      const k=e.key.toLowerCase(),name=({b:'bold',i:'italic',u:'underline'})[k];
      if(k==='k'){e.preventDefault();link.click()}
      else if(name){e.preventDefault();cmd(name)}
      else if(e.shiftKey&&['Digit7','Digit8'].includes(e.code)){e.preventDefault();cmd(e.code==='Digit7'?'insertOrderedList':'insertUnorderedList')}
    }
  }
  mapNotesPanel(panel){
    const m=this.m,win=panel.ownerDocument.defaultView;
    const chosen=this.notesForTarget(),target=this.noteOverview?null:chosen,entries=m.notes||[],byId=new Map([...m.nodes,...m.edges].map(t=>[t.id,t]));
    if(this.lastNoteMap!==m.id){this.noteSearch='';this.lastNoteMap=m.id}
    if(target)this.freeNoteKey=this.freeNoteDraft=null;
    const current=target?(entries.find(n=>n.id===this.activeNoteId&&n.anchor===target.id)||entries.find(n=>n.anchor===target.id)):entries.find(n=>n.id===this.freeNoteKey);
    const draft=target&&!current?{id:id(),anchor:target.id,title:noteTitle(m,target),body:[]}:
      !current&&this.freeNoteDraft?.id===this.freeNoteKey?this.freeNoteDraft:null;
    const active=current||draft;
    const header=el(panel,'div','noteshead');el(header,'strong',null,'Notes');
    const icon=(p,i,label,action)=>iconButton(p,i,label,action,label,true);
    const menu=el(panel,'div','notesmenu');menu.hidden=true;
    const option=(name,action)=>btn(menu,name,()=>{menu.hidden=true;action()});
    const more=icon(header,'ellipsis',uiText('Notes-Einstellungen'),()=>{menu.hidden=!menu.hidden});
    more.setAttribute('aria-haspopup','true');
    option(this.longNotes?uiText('Vorschauen kürzen'):uiText('Vollständige Notes anzeigen'),()=>{this.longNotes=!this.longNotes;this.inspector()});
    option(uiText('Freie Note erstellen'),()=>this.showMapNotes(null,true));
    option(uiText('Alle Notes als Markdown exportieren'),()=>this.exportMapNotes());
    icon(header,'plus',draft?.anchor?uiText('Note zur Auswahl schreiben'):uiText('Freie Note erstellen'),()=>draft?.anchor?this.showMapNotes(target):this.showMapNotes(null,true));
    icon(header,'x',uiText('Notes schließen'),()=>this.togglePanel('notes'));
    const tabs=el(panel,'div','notetabs');
    btn(tabs,'Canvas',()=>this.openLab('brief'),uiText('Canvas-Notizen und Überblick'));
    const all=btn(tabs,uiText('Alle Notes'),()=>this.allMapNotes(),uiText('Alle Notes dieser Karte'));
    all.setAttribute('aria-label',uiText('Alle Notes dieser Karte'));
    all.setAttribute('aria-pressed',String(!active));
    const selected=btn(tabs,uiText('Zur Auswahl'),()=>this.showMapNotes(chosen),uiText('Note zum ausgewählten Objekt bearbeiten'));
    tabs.append(all);selected.disabled=!chosen;selected.setAttribute('aria-pressed',String(!!target));
    const deleteActive=option(uiText('Aktuelle Note löschen'),()=>this.removeMapNote(active));
    deleteActive.classList.add('kk-note-delete');deleteActive.hidden=!current;
    const search=el(panel,'div','notessearch');
    const glass=el(search,'span','icon');if(setIcon)setIcon(glass,'search');
    const input=el(search,'input');input.type='search';input.placeholder=uiText('Notes und Beziehungen durchsuchen');input.setAttribute('aria-label',input.placeholder);
    input.value=this.noteSearch||'';
    const visibility=this.noteVisibility,bar=el(panel,'div','notefilters');
    bar.setAttribute('role','group');bar.setAttribute('aria-label',uiText('Sichtbare Notizarten'));
    const list=el(panel,'div','noteslist');
    let draftPending=!!draft;
    const toggle=(key,name,glyph)=>{
      const b=btn(bar,'',()=>{
        visibility[key]=!visibility[key];
        menu.hidden=true;
        for(const x of list.querySelectorAll('.kk-noteextras'))x.hidden=true;
        for(const x of list.querySelectorAll('.kk-notetop button[aria-expanded]'))x.setAttribute('aria-expanded','false');
        filter()
      });
      b.dataset.kind=key;b.setAttribute('aria-label',name);
      const symbol=el(b,'span','icon');symbol.setAttribute('aria-hidden','true');
      if(setIcon)setIcon(symbol,glyph);
      el(b,'span','filterlabel',name);
      const badge=el(b,'span','filtercount');
      const arrow=el(b,'span','filterarrow');arrow.setAttribute('aria-hidden','true');
      return (hits,total,q)=>{
        b.setAttribute('aria-pressed',String(visibility[key]));
        badge.textContent=String(q?hits:total);
        b.title=name+(visibility[key]?uiText(' ausblenden'):uiText(' einblenden'))+' · '+(q?hits+uiText(' von '):'')+total;
        b.setAttribute('aria-description',b.title)
      }
    };
    const syncNotes=toggle('notes','Notes','notebook-pen'),syncEdges=toggle('edges',uiText('Beziehungen'),'git-fork'),syncPins=toggle('pins',uiText('Haftnotizen'),'sticky-note');
    const regular=el(list,'section','regularnotes'),relations=el(list,'section','relationnotes');
    const normalHead=el(regular,'div','othernotes','Notes'),edgeHead=el(relations,'div','othernotes',uiText('Beziehungen'));
    if(target?.a)list.prepend(relations);
    const activeKind=target?.a?'edges':'notes';
    const linked=new Set(entries.map(n=>n.anchor));
    const names=new Map(m.nodes.map(n=>[n.id,title(n)]));
    const edgeText=t=>[names.get(t.a),t.label,names.get(t.b)].filter(Boolean).join(' ');
    const matches=(value,terms)=>{const text=value.toLocaleLowerCase();return terms.every(term=>text.includes(term))};
    const rows=[];
    const activate=(n,t)=>{
      this.flushMapNotes();this.noteSearch='';this.lastTap=null;
      this.sel=t?.id||null;this.activeNoteId=n.id;this.freeNoteKey=t?null:n.id;this.hand=false;
      if(this.spotlight?.dim)this.spotlight=null;
      if(t&&!this.rect.has(t.id)&&!this.curves.has(t.id)){this.spotlight=null;this.ensureVisible(m,t)}
      this.draw();
      const p=t?.path?this.rect.get(t.id):this.curves.get(t?.id)?.label;
      if(p)this.panCenter(t.path?center(p):p);
      this.focusNoteEditor()
    };
    const ordered=active?[active,...entries.filter(x=>x!==active)]:entries;
    for(const n of ordered){
      const t=byId.get(n.anchor),name=t?noteTitle(m,t,names):n.title||uiText('Freie Note');
      const card=el(t?.a?relations:regular,'article','notecard'),hot=n===active;
      const head=el(card,'div','notetop');
      const heading=el(head,'h3',null,name);
      rows.push({card,n,t,kind:t?.a?'edges':'notes'});
      const extras=el(card,'div','noteextras');extras.hidden=true;
      const remove=()=>{
        if(m.notes?.includes(n))this.removeMapNote(n);
        else if(n===draft)this.allMapNotes()
      };
      const erase=icon(head,'trash-2',uiText('Note löschen'),remove);
      erase.classList.add('kk-erasenote');
      const moreNote=icon(head,'ellipsis',uiText('Aktionen für Note'),()=>{
        const open=extras.hidden;
        for(const box of list.querySelectorAll('.kk-noteextras'))box.hidden=true;
        for(const b of list.querySelectorAll('.kk-notetop button[aria-expanded]'))b.setAttribute('aria-expanded','false');
        extras.hidden=!open;menu.hidden=true;moreNote.setAttribute('aria-expanded',String(open));
        if(open)extras.scrollIntoView?.({block:'nearest'})
      });
      moreNote.setAttribute('aria-expanded','false');moreNote.title=uiText('Aktionen für ')+name;
      const remind=btn(extras,uiText('Erinnerung setzen'),()=>{this.flushMapNotes();discussion.remind(this,n.id,kit())});
      remind.hidden=n===draft;
      if(!hot)btn(extras,uiText('Note bearbeiten'),()=>activate(n,t));
      if(t?.path)btn(extras,uiText('Obsidian-Seite öffnen'),()=>{extras.hidden=true;this.openNote(t)});
      if(t)btn(extras,uiText('Auf Karte zeigen'),()=>activate(n,t));
      const del=btn(extras,'',remove);del.classList.add('kk-note-delete');
      const caption=el(del,'span');
      // Keep the draft and saved actions in sync without replacing the editor.
      const refreshDelete=saved=>{
        remind.hidden=!saved;
        const label=saved?uiText('Note löschen'):uiText('Entwurf verwerfen');
        erase.setAttribute('aria-label',label);erase.title=label+' · '+(n.title||name);
        caption.textContent=label;del.title=label;del.setAttribute('aria-label',label)
      };
      refreshDelete(n!==draft);

      const trash=el(del,'span','icon');trash.setAttribute('aria-hidden','true');if(setIcon)setIcon(trash,'trash-2');del.prepend(trash);
      if(!hot&&n===ordered[0]&&!active)card.classList.add('kk-firstnote');
      if(!hot&&n.anchor===chosen?.id&&chosen)card.classList.add('kk-notereference');

      if(!hot){
        const preview=el(card,'div','notepreview');
        if(!this.longNotes)preview.classList.add('kk-short');
        showNote(preview,n.body);
        if(!preview.textContent.trim())preview.textContent=uiText('Zum Schreiben anklicken …');
        card.tabIndex=0;
        card.onclick=e=>{e.preventDefault();activate(n,t)};
        card.onkeydown=e=>{if(e.target===card&&(e.key==='Enter'||e.key===' ')){e.preventDefault();activate(n,t)}};
        continue
      }
      card.classList.add('kk-currentnote');
      let changed=false,free;
      if(!t){
        free=el(head,'input','freetitle');heading.remove();free.placeholder=uiText('Titel der Note');free.value=n.title||'';
        free.setAttribute('aria-label',uiText('Titel der Note'));free.maxLength=180;
      }
      const ed=el(card,'div','noteeditor');ed.setAttribute('contenteditable','true');ed.setAttribute('role','textbox');
      ed.setAttribute('aria-multiline','true');ed.setAttribute('aria-label',uiText('Note bearbeiten'));ed.spellcheck=true;
      ed.dataset.hint='Notiz schreiben …';showNote(ed,n.body);
      const record=()=>{
        if(this.m!==m||!panel.contains(ed)||this.editing)return;
        const body=ed.textContent.trim()?encodeNote(ed):[],label=t?noteTitle(m,t):free.value;
        ed.classList.toggle('kk-noteempty',!body.length);
        if(label===n.title&&JSON.stringify(body)===JSON.stringify(n.body))return;
        if(!m.notes?.includes(n)&&!body.length&&!free?.value?.trim())return;
        if(!changed){
          this.remember();changed=true;
          this.undoButton.disabled=false;this.redoButton.disabled=true
        }
        if(!m.notes?.includes(n)){
          (m.notes??=[]).unshift(n);refreshDelete(true);deleteActive.hidden=false;
          this.freeNoteDraft=null
        }
        const contentChanged=!!noteText(n.body).trim()!==!!noteText(body).trim();
        n.body=body;n.title=label;
        if(t&&contentChanged){this.paint();this.quick()}
        if(n===draft&&draftPending){draftPending=false;filter()}
        if(free)erase.title=uiText('Note löschen · ')+(label.trim()||uiText('Freie Note'));
        win.clearTimeout(this.noteTimer);
        this.noteTimer=win.setTimeout(()=>this.flushMapNotes(),150)
      };
      ed.classList.toggle('kk-noteempty',!ed.textContent.trim());
      ed.oninput=record;
      ed.onblur=()=>this.flushMapNotes();
      ed.onclick=e=>{
        const a=e.target.closest('a');if(!a)return;
        if(!e.metaKey&&!e.ctrlKey)e.preventDefault()
      };
      if(free){
        free.oninput=record;free.onblur=()=>this.flushMapNotes();
        free.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();ed.focus()}if(e.key==='Escape')this.focus()}
      }
      this.noteFormat(card,ed,record)
    }
    const unnoted=el(relations,'details','withoutnotes'),summary=el(unnoted,'summary');

    // Create controls only for visible matches. A map can contain thousands
    // of unannotated edges even when the notes panel holds just a few notes.
    const bare=m.edges.filter(e=>!linked.has(e.id)&&e.id!==draft?.anchor)
      .map(edge=>({edge,text:edgeText(edge).toLocaleLowerCase()}));
    const results=el(unnoted,'div','edgehits');
    let filtered=[],rendered=0;
    const showEdges=()=>{
      if(!unnoted.open||!visibility.edges||rendered>=filtered.length)return;
      results.querySelector('.kk-loadmore')?.remove();
      const end=Math.min(filtered.length,rendered+50);
      for(;rendered<end;rendered++){
        const {edge}=filtered[rendered],caption=noteTitle(m,edge,names);
        const b=btn(results,'',()=>{
          this.flushMapNotes();this.spotlight=null;this.ensureVisible(m,edge);
          this.showMapNotes(edge)
        },uiText('Note hinzufügen · ')+caption);
        b.classList.add('kk-writenote');b.setAttribute('aria-label',uiText('Note hinzufügen · ')+caption);
        el(b,'span',null,caption);
        const plus=el(b,'span','icon');if(setIcon)setIcon(plus,'plus')
      }
      if(rendered<filtered.length)btn(results,uiText('Weitere Beziehungen anzeigen'),showEdges).classList.add('kk-loadmore')
    };
    unnoted.ontoggle=()=>{if(!rendered)showEdges()};
    const stickies=[],pinned=el(list,'section','stickylist');
    const pinHead=el(pinned,'div','othernotes',uiText('Haftnotizen'));
    for(const pin of m.pins){
      const anchor=byId.get(pin.anchor),label=anchor?noteTitle(m,anchor):uiText('Freie Haftnotiz');
      const card=el(pinned,'article','stickcard'),head=el(card,'div','pinhead');
      const i=el(head,'span','icon');if(setIcon)setIcon(i,'sticky-note');
      el(head,'strong',null,label);
      const extras=el(card,'div','noteextras');extras.hidden=true;
      const showPin=()=>{
        this.flushMapNotes();this.spotlight=null;this.hand=false;this.noteSearch='';
        this.ensureVisible(m,pin);this.select(pin);
        const box=this.pinRects.get(pin.id);if(box)this.panCenter(center(box))
      };
      const morePin=icon(head,'ellipsis',uiText('Aktionen für Haftnotiz'),()=>{
        const open=extras.hidden;
        for(const x of list.querySelectorAll('.kk-noteextras'))x.hidden=true;
        extras.hidden=!open;menu.hidden=true;
        if(open)extras.scrollIntoView?.({block:'nearest'})
      });
      morePin.title=uiText('Haftnotiz · ')+label;
      btn(extras,uiText('Auf Karte zeigen'),showPin);
      btn(extras,uiText('Haftnotiz bearbeiten'),()=>{showPin();this.edit()});
      btn(extras,uiText('Haftnotiz löschen'),()=>{
        if(!m.pins.includes(pin))return;
        this.flushMapNotes();this.remember();m.pins=m.pins.filter(x=>x!==pin);this.cleanGroups();
        if(this.sel===pin.id)this.sel=null;
        if(this.batch?.has(pin.id))this.assignKeys(new Set([...this.batch].filter(k=>k!==pin.id)));
        if(this.binding===pin.id)this.binding=null;
        this.save();new Notice(uiText('Haftnotiz gelöscht · ⌘ Z zum Rückgängigmachen'),3500)
      }).classList.add('kk-note-delete');
      el(card,'div','notepreview',pin.text||uiText('Leere Haftnotiz'));
      card.tabIndex=0;card.onclick=showPin;
      card.onkeydown=e=>{if(e.target===card&&['Enter',' '].includes(e.key)){e.preventDefault();showPin()}};
      stickies.push({card,showPin,text:(label+' '+pin.text).toLocaleLowerCase()})
    }
    const empty=el(list,'div','notesempty');
    const filter=()=>{
      const q=input.value.trim().toLocaleLowerCase(),terms=q.split(/\s+/);this.noteSearch=input.value;
      const hits={notes:0,edges:0,pins:0},shown={notes:0,edges:0,pins:0};
      let without=0,totalNotes=0;
      for(const {card,n,t,kind} of rows){
        const match=matches((t?.a?edgeText(t):t?title(t):n.title||'')+' '+noteText(n.body),terms);
        const saved=!(draftPending&&n===draft);
        if(saved&&kind==='notes')totalNotes++;
        if(match&&(saved||kind==='edges'))hits[kind]++;
        card.hidden=!visibility[kind]||!match;
        if(!card.hidden)shown[kind]++
      }
      filtered=q?bare.filter(row=>matches(row.text,terms)):bare;
      results.replaceChildren();rendered=0;without=filtered.length;
      summary.textContent=uiText('Ohne Note · ')+without;
      unnoted.hidden=!without;
      if(q||!visibility.notes&&!visibility.pins)unnoted.open=true;
      else if(unnoted.dataset.search)unnoted.open=false;
      unnoted.dataset.search=q;showEdges();
      for(const pin of stickies){
        const match=matches(pin.text,terms);
        if(match)hits.pins++;
        pin.card.hidden=!visibility.pins||!match;
        if(!pin.card.hidden)shown.pins++
      }
      normalHead.textContent='Notes · '+hits.notes;
      edgeHead.textContent=uiText('Beziehungen · ')+(hits.edges+without);
      pinHead.textContent=uiText('Haftnotizen · ')+hits.pins;
      normalHead.hidden=draftPending&&activeKind==='notes'&&!hits.notes;
      regular.hidden=!shown.notes;
      relations.hidden=!visibility.edges||!(shown.edges+without);
      pinned.hidden=!shown.pins;
      syncNotes(hits.notes,totalNotes,q);syncPins(hits.pins,m.pins.length,q);syncEdges(hits.edges+without,m.edges.length,q);
      deleteActive.hidden=!visibility[activeKind]||!active||draftPending;
      empty.hidden=!(regular.hidden&&relations.hidden&&pinned.hidden);
      empty.textContent=!visibility.notes&&!visibility.pins&&!visibility.edges?uiText('Alle Bereiche sind eingeklappt. Wähle oben einen Bereich aus.'):
        q?(hits.notes+hits.pins+hits.edges+without?uiText('Treffer im eingeklappten Bereich.'):uiText('Keine passenden Einträge.')):
        uiText('Keine Einträge in der aktuellen Auswahl. Wähle einen Knoten oder Pfeil und drücke T für eine Note.');
    };
    input.oninput=filter;input.onkeydown=e=>{
      if(e.isComposing)return;
      if(e.key==='Escape'){e.preventDefault();input.value='';filter();this.focus()}
      if(e.key==='Enter'){
        e.preventDefault();
        const first=list.querySelector('.kk-notecard:not([hidden]),.kk-stickcard:not([hidden]),section:not([hidden]) details[open]:not([hidden]) .kk-writenote:not([hidden])');
        const row=rows.find(r=>r.card===first);
        if(row)activate(row.n,row.t);else first?.click()
      }
    };
    panel.onpointerdown=e=>{
      if(!menu.contains(e.target)&&!more.contains(e.target))menu.hidden=true;
      if(!e.target.closest('.kk-notetop,.kk-noteextras,.kk-pinhead')){
        for(const x of list.querySelectorAll('.kk-noteextras'))x.hidden=true;
        for(const b of list.querySelectorAll('.kk-notetop button[aria-expanded]'))b.setAttribute('aria-expanded','false')
      }
    };
    filter();
    if(active&&visibility[activeKind]&&!this.noteSearch)list.querySelector('.kk-currentnote')?.scrollIntoView?.({block:'nearest'});
  }
  async openNote(t=this.node){
    if(!t?.path)return;this.flushMapNotes();
    if(this.p.pages){await this.p.pending;await this.p.pages.flush()}
    const f=this.app.vault.getAbstractFileByPath(t.path);
    if(f instanceof TFile)this.app.workspace.getLeaf('tab').openFile(f);else new Notice(uiText('Notiz fehlt.'));
  }
  switchTo(m,travel=false){
    if(m&&m!==this.m){brief.stop(this);this.schedule?.close(false)}
    this.graphState=null;this.resumeDeck=null;this.stopPlacement();this.connect=null;this.commentPoint=null;this.threadId=null;
    this.cancelFrame?.();
    if(this.playback)this.stopTour();
    if(!travel)this.trail=[];
    const others=this.p.views().filter(view=>view!==this);
    for(const view of others)view.stacks?.delete(m.id);
    this.lastFrame=this.frameTap=null;this.stacks??=new Map();
    this.stacks.delete(this.m.id);
    // A freshly opened tab can briefly inherit the active map before setState.
    if(!others.some(view=>view.mapId===this.m.id))
      this.stacks.set(this.m.id,{undo:this.undo,redo:this.redo});
    if(this.stacks.size>10)this.stacks.delete(this.stacks.keys().next().value);
    const stack=this.stacks.get(m.id);
    this.spotlight=null;this.lastTap=null;this.panel=labSections[this.panel]?null:this.panel;
    this.flushMapNotes();this.freeNoteKey=null;this.noteSearch='';migrate(m);this.hand=this.pickSource=false;this.binding=null;this.mapId=this.p.data.active=m.id;this.edgeOrigin=null;this.undo=stack?.undo||[];this.redo=stack?.redo||[];this.connect=null;this.sel=null;this.save();this.fit()
  }
  async exportMap(){
    try{
      const data=nativeCanvas(this.m,this.rect);
      const slug=this.m.name.replace(/[\\/:*?"<>|\[\]#^]/g,'-').replace(/^[. ]+|[. ]+$/g,'').slice(0,68)||uiText('Konzeptkarte');
      let path=slug+'.canvas',i=2;
      while(this.app.vault.getAbstractFileByPath(path))path=slug+' ('+(i++)+').canvas';
      const f=await this.app.vault.create(path,JSON.stringify(data,null,2));
      await this.app.workspace.getLeaf('tab').openFile(f)
    }catch(e){new Notice(e.message)}
  }
  key(e){
    if(this.abortTool(e))return;
    if(this.model){
      if(e.target!==this.area||e.isComposing)return;
      if(e.key==='Escape'){e.preventDefault();e.stopPropagation();this.leaveModel()}
      else if(!this.live&&!this.tracking&&['0','+','-','=','ArrowLeft','ArrowUp','ArrowDown','ArrowRight'].includes(e.key))this.modeKey(e);
      return
    }
    if(this.live&&e.target===this.area&&e.key==='Escape'&&!this.sel&&!this.batch&&!this.activeFrame&&!this.panel&&!this.tracking&&!this.editing&&!this.connect&&!this.playback&&!this.drawingFrame){
      e.preventDefault();e.stopPropagation();this.leaveModel();return
    }
    if(this.cancelFrame&&e.key==='Escape'){e.preventDefault();e.stopPropagation();this.cancelFrame();return}
    if(this.cancelMini&&e.key==='Escape'){e.preventDefault();e.stopPropagation();this.cancelMini();return}
    if(this.cancelSelectionDrag&&e.key==='Escape'){e.preventDefault();e.stopPropagation();this.cancelSelectionDrag();return}
    if(e.isComposing||e.target!==this.area||this.editing||this.tracking||e.altKey)return;
    if(e.key==='ContextMenu'||e.shiftKey&&e.key==='F10'){
      const obj=this.target||items(this.m).find(o=>this.batch?.has(o.id));
      if(obj){
        const r=this.area.getBoundingClientRect(),box=this.visibleBoxes().get(obj.id);
        const point=box?center(box):this.curves.get(obj.id)?.label;
        if(point)objectMenu(this,{clientX:r.left+this.ox+point.x*this.z,clientY:r.top+this.oy+point.y*this.z,
          preventDefault:()=>e.preventDefault(),stopPropagation:()=>e.stopPropagation()},obj,require('obsidian').Menu)
      }
      return
    }
    if(this.busy){
      if(this.buffer && !e.ctrlKey && !e.metaKey){
        if(e.key.length===1)this.buffer.text+=e.key;
        if(e.key==='Backspace')this.buffer.text=this.buffer.text.slice(0,-1);
        if(e.key==='Escape')this.buffer=null;
      }
      e.preventDefault();e.stopPropagation();return
    }
    const k=e.key,mod=e.ctrlKey||e.metaKey;
    if(!this.playback&&!mod&&!this.binding&&!this.connect&&!this.pickSource){
      const g=this.m.frames?.find(o=>o.area&&o.id===this.activeFrame);
      let action;
      if(this.drawingFrame){
        if(!['Escape','v','h','F','f'].includes(k))return;
        action=()=>{this.cancelMode();if(k==='h')this.setMapHand(true)}
      }
      else if(k.toLowerCase()==='f'&&e.shiftKey)action=()=>this.startAreaFrame();
      else if(this.m.frames?.length&&['PageUp','PageDown'].includes(k))action=()=>this.stepFrame(k==='PageUp'?-1:1);
      else if(g&&['Delete','Backspace'].includes(k))action=()=>this.breakGroup(g);
      else if(g&&['Enter','F2'].includes(k))action=()=>this.nameArea(g);
      if(action){e.stopPropagation();e.preventDefault();if(!e.repeat)action();return}
    }
    if(mod&&!this.playback&&(k.toLowerCase()==='d'||(e.shiftKey&&k.toLowerCase()==='v'))){
      e.preventDefault();e.stopPropagation();
      if(!e.repeat&&this.clipAllowed()){
        if(k.toLowerCase()==='d')this.duplicateSelection();else this.pasteLabel()
      }
      return
    }
    if(this.placing&&!mod&&!['0','+','=','-'].includes(k)&&this.modeKey(e))return;
    if(this.labKey(e))return;
    if(!mod&&e.repeat&&['v','h','l','Escape','Enter'].includes(k)){e.preventDefault();e.stopPropagation();return}
    if(!mod&&k==='t'&&!this.connect&&!this.pickSource){e.preventDefault();e.stopPropagation();if(!e.repeat)this.showMapNotes();return}
    if(!mod&&k==='m'){e.preventDefault();e.stopPropagation();if(!e.repeat)this.toggleOverview();return}
    if(!mod&&this.modeKey(e))return;
    if(this.batchKey(e))return;
    let action;
    if(mod){
      if(k.toLowerCase()==='z')action=()=>e.shiftKey?this.restore(this.redo,this.undo):this.restore(this.undo,this.redo);
      if(k==='Enter')action=()=>this.openNote()
    }else if(k.startsWith('Arrow'))action=()=>{
      const n=this.node||this.m.nodes.find(x=>x.id===this.target?.a)||this.displayNodes()[0];
      if(n)this.select(this.node?navigate(this.m,n,k,this.displayNodes()):n);
    }
    else action={
      Tab:()=>this.create(e.shiftKey?'root':'child'),
      Enter:()=>this.connect&&this.node?this.finishLink(this.node):this.target&&!this.node?this.edit():this.create('sibling'),
      ' ':()=>this.edit(),F2:()=>this.edit(),n:()=>this.edit('memo'),l:()=>this.link(),
      p:()=>{if(this.node)this.create('parent')},s:()=>this.togglePanel(this.target?'object':'theme'),b:()=>this.edge(),f:()=>this.fold(),o:()=>this.openNote(),i:()=>this.pick(),
      '0':()=>{this.pauseMapTools();this.fit()},'+':()=>this.zoom(1.2),'-':()=>this.zoom(1/1.2),
      Backspace:()=>this.drop(),Delete:()=>this.drop(),Escape:()=>{this.binding=this.connect=null;if(this.target?.a)this.sel=this.edgeOrigin||this.target.a;else this.sel=null;this.draw()}
    }[k];
    if(!action)return;e.stopPropagation();e.preventDefault();
    if(!this.busy&&(!e.repeat||k.startsWith('Arrow')))action()
  }
  onResize(){
    if(this.playback){if(this.playback.screen?.open)this.playShot(this.playback.index);return}
    if(!this.area||!this.curves||this.resizeFrame)return;
    const win=this.area.ownerDocument.defaultView;
    const update=()=>{
      this.resizeFrame=null;
      const a=this.area,w=a.clientWidth,h=a.clientHeight;
      if(!a.isConnected||this.playback||w<1||h<1)return;
      const previous=this.viewport;
      // A toolbar moving to the shelf changes the height internally. Do not
      // start a second layout pass for the same external space.
      const size=[w,h+this.mapShelf.offsetHeight,this.contentEl.clientWidth,this.contentEl.clientHeight];
      if(previous&&size.every((n,i)=>n===previous[i]))return;
      this.viewport=size;
      this.returnFloatingTools();
      this.arrangeStrips();
      if(this.syncOverviewSize())this.renderOverview();
      const fitted=this.lastFit&&this.lastFit[0]===this.ox&&this.lastFit[1]===this.oy&&this.lastFit[2]===this.z;
      if(!this.tracking&&!this.editing&&!this.model&&w>150&&h>100&&(!this.fitted||fitted)){
        this.fit();this.fitted=true;return
      }
      if(previous&&!this.tracking&&!this.editing&&!this.model){
        const selected=this.rect.get(this.sel)||this.pinRects.get(this.sel);
        const point=selected?center(selected):this.curves.get(this.sel)?.label;
        const visible=point&&this.ox+point.x*this.z>=0&&this.ox+point.x*this.z<previous[0]&&
          this.oy+point.y*this.z>=0&&this.oy+point.y*this.z<previous[1];
        this.ox+=(w-previous[0])/2;this.oy+=(size[1]-previous[1])/2;
        if(visible){
          this.ox=clamp(this.ox,24-point.x*this.z,Math.max(24,w-24)-point.x*this.z);
          this.oy=clamp(this.oy,24-point.y*this.z,Math.max(24,h-88)-point.y*this.z)
        }
      }
      this.transform()
    };
    if(win.requestAnimationFrame)this.resizeFrame=win.requestAnimationFrame(update);
    else update()
  }
  arrangeStrips(){
    strips.arrange(this.bar,this.contentEl.clientWidth);
    strips.arrange(this.foot,this.area.clientWidth-18);
    strips.arrange(this.tools,this.area.clientWidth-18)
  }
  fit(scope){
    let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
    const include=p=>{left=Math.min(left,p.x);top=Math.min(top,p.y);right=Math.max(right,p.x);bottom=Math.max(bottom,p.y)};
    const bounds=r=>{include(r);include({x:r.x+r.w,y:r.y+r.h})};
    if(scope)bounds(scope);
    else{
      for(const c of this.m.comments||[])if(c.point&&!c.done&&!this.playback)include(c.point);
      for(const rects of [this.frameBoxes,this.rect,this.pinRects])for(const r of rects?.values()||[])bounds(r);
      for(const c of this.curves.values())for(let j=1;j<16;j++)include(c.at(j/16))
    }
    if(!Number.isFinite(left)){this.ox=0;this.oy=0;this.z=1;this.transform();return}
    const w=right-left,h=bottom-top;
    const a=this.area.clientWidth||950,b=Math.max(60,(this.area.clientHeight||600)-64);
    const padX=Math.min(104,a*.12),padY=Math.min(106,b*.15);
    this.z=clamp(Math.min((a-padX)/Math.max(w,1),(b-padY)/Math.max(h,1)),.06,1.15);
    this.ox=(a-w*this.z)/2-left*this.z;this.oy=(b-h*this.z)/2-top*this.z;
    this.lastFit=scope?null:[this.ox,this.oy,this.z];this.transform()
  }
  worldPoint(e){
    const r=this.area.getBoundingClientRect();return point((e.clientX-r.left-this.ox)/this.z,(e.clientY-r.top-this.oy)/this.z)
  }
  drag(e,t,mode){
    if(e.button!==0||this.busy||this.tracking||this.playback)return;
    if(this.editing){
      if(e.target?.closest?.('.kk-inline'))return;
      const key=t?.id;this.endInline?.(true,false,true);
      if(this.busy||this.editing)return;
      if(key){t=items(this.m).find(o=>o.id===key);if(!t)return}
    }
    this.closeMenu();
    e.preventDefault();e.stopPropagation();this.focus();
    if(this.hand)t=null;
    if(this.placing||this.pickSource||this.connect){this.toolClick(e,t);return}
    if(this.binding&&t&&(t.path||t.a)){this.bindTo(t);return}
    if(!this.hand&&!this.binding){
      if(!t)return this.selectionDrag(e,null);
      if((e.metaKey||e.ctrlKey)&&!e.shiftKey){this.toggleKey(t.id);return}
      if(this.batch?.has(t.id)&&!e.shiftKey)return this.selectionDrag(e,t)
    }
    const area=this.area,origin=this.worldPoint(e),ox=this.ox,oy=this.oy;
    const c=t?.a?this.curves.get(t.id):null;
    const grip=c&&this.mapGrips?.controls.find(g=>g.mode===mode);
    if(grip)this.mapGripDrag={mode,ratio:grip.ratio||1,start:grip.start||point(0,0)};
    const alone=!!e.shiftKey!==(this.p.data.moveChildren===false);
    const group=t?.path?(alone?new Set([t.id]):descendants(this.m,t)):new Set();
    const guide=t&&!c?this.guidePlan(t.path?group:new Set([t.id])):null;
    const starts=this.m.nodes.filter(n=>group.has(n.id)).map(n=>[n,n.x,n.y]);
    const initial=t&&structuredClone(t),initialSel=this.sel;
    const dest=c&&this.m.nodes.find(n=>n.id===t.b);
    const moving=dest?descendants(this.m,dest):new Set();
    if(moving.has(t?.a)){moving.clear();moving.add(t.b)}
    const stretch=this.m.nodes.filter(n=>moving.has(n.id)).map(n=>[n,n.x,n.y]);
    let moved=false,before;
    const a=point(e.clientX,e.clientY);
    this.tracking=true;area.setPointerCapture?.(e.pointerId);
    if(t)e.target?.closest?.('.kk-node,.kk-edge,.kk-pin,.kk-hit')?.classList.add('kk-press');
    area.onpointermove=q=>{
      const pixel=minus(point(q.clientX,q.clientY),a);
      let delta=mul(pixel,1/this.z);const p=plus(origin,delta);
      if(q.pointerId!=null&&q.pointerId!==e.pointerId)return;
      if(!moved&&Math.hypot(pixel.x,pixel.y)<3)return;
      if(!moved){area.classList.add('kk-dragging');this.tools.hidden=true;if(t){before=structuredClone(this.m);this.sel=t.id}}
      moved=true;
      if(!t){
        this.ox=ox+pixel.x;this.oy=oy+pixel.y;
        if(!this.frame){
          const win=area.ownerDocument.defaultView;
          if(win.requestAnimationFrame)this.frame=win.requestAnimationFrame(()=>{this.frame=null;this.transform()});
          else this.transform()
        }
        return
      }
      if(guide)delta=this.alignDelta(guide,delta,q.altKey);
      if(t.path){for(const [n,x,y] of starts){n.x=x+Math.round(delta.x);n.y=y+Math.round(delta.y)}}
      else if(c){
        if(['c1','c2','bend'].includes(mode))rebaseBend(t,c);
        if(mode==='length'){
          for(const [n,x,y] of stretch){n.x=x+Math.round(delta.x);n.y=y+Math.round(delta.y)}
        }else if(mode==='startPort'||mode==='endPort'){
          const box=this.rect.get(mode==='startPort'?t.a:t.b),socket=nearest(box,p);
          const length=['top','bottom'].includes(socket.side)?box.w:box.h;
          if(!q.altKey&&Math.abs(socket.t-.5)*length*this.z<7)socket.t=.5;
          t[mode]=socket
        }else if(mode==='c1'||mode==='c2')t[mode]=plus(c[mode],mul(delta,1/(this.mapGripDrag?.ratio||1)));
        else if(mode==='label'){
          let dist=Infinity;
          for(let i=7;i<=93;i++){const r=minus(c.at(i/100),p),d=r.x*r.x+r.y*r.y;if(d<dist){dist=d;t.at=i/100}}
        }else{
          const shift=mul(delta,4/3);t.c1=plus(c.c1,shift);t.c2=plus(c.c2,shift)
        }
      }else{t.x=Math.round(initial.x+delta.x);t.y=Math.round(initial.y+delta.y)}
      if(!this.frame){
        const win=this.area.ownerDocument.defaultView;
        if(win.requestAnimationFrame)this.frame=win.requestAnimationFrame(()=>{this.frame=null;this.paint()});else this.paint()
      }
    };
    area.onpointerup=area.onpointercancel=area.onlostpointercapture=q=>{
      if(q.pointerId!=null&&q.pointerId!==e.pointerId)return;
      area.onpointermove=area.onpointerup=area.onpointercancel=area.onlostpointercapture=null;
      area.classList.remove('kk-dragging');this.guideLayer.replaceChildren();this.tracking=false;this.mapGripDrag=null;
      if(this.frame){area.ownerDocument.defaultView.cancelAnimationFrame(this.frame);this.frame=null}
      if(moved&&t){
        if(q.type==='pointercancel'||q.type==='lostpointercapture'){this.p.data.maps[this.p.data.maps.indexOf(this.m)]=before;this.sel=initialSel}
        else if(JSON.stringify(before)!==JSON.stringify(this.m)){this.remember(before);this.p.save()}
      }else if(!moved&&!this.hand&&q.type==='pointerup'){
        if(t&&e.shiftKey&&q.type==='pointerup'&&!this.binding){this.toggleKey(t.id);return}
        this.connect=null;this.binding=null;this.sel=t?.id;
        if(t?.a)this.edgeOrigin=t.a;
        const now=Date.now(),twice=t&&this.lastTap?.id===t.id&&this.lastTap.mode===mode&&now-this.lastTap.time<380;
        const emptyDouble=!t&&this.lastTap?.empty&&now-this.lastTap.time<350&&Math.hypot(a.x-this.lastTap.x,a.y-this.lastTap.y)<6;
        this.lastTap={id:t?.id,time:now,mode,empty:!t,x:a.x,y:a.y};
        if(emptyDouble){this.lastTap=null;this.draw();this.create('root',1,origin);return}
        if(twice){
          this.lastTap=null;
          if(mode==='startPort'||mode==='endPort'){
            if(t[mode]){this.remember();delete t[mode];this.save()}else this.draw()
          }else this.edit();
          return
        }
      }
      this.draw()
    }
  }
  resetBend(t){
    originalBends.delete(t);
    for(const k of ['c1','c2','bendSpan','fixedBend','startPort','endPort','at'])delete t[k]
  }
  bindTo(target){
    const p=this.m.pins.find(x=>x.id===this.binding);
    if(!p)return;
    this.remember();this.binding=null;
    delete p.extraAnchors;delete p.tethers;
    if(target){p.anchor=target.id;p.x=0;p.y=target.a?54:43}
    else{Object.assign(p,pinPos(p,this.rect,this.curves));delete p.anchor}
    this.sel=p.id;this.save()
  }
  // Endpoints meet the edges of the actual rendered boxes, including multiline labels.
  drawTethers(){
    const layer=this.world.querySelector('.kk-lines');if(!layer)return;
    for(const old of layer.querySelectorAll('.kk-tether'))old.remove();
    if(!this.m.pins.length)return;
    // While restoring a view the DOM can still have the preview zoom.
    // Read local layout including inline edits and CSS centering, before scale.
    const bounds=(box,def)=>{
      if(!box)return def;
      const w=box.offsetWidth,h=box.offsetHeight;
      const left=parseFloat(box.style.left),top=parseFloat(box.style.top);
      if(!w||!h||!Number.isFinite(left)||!Number.isFinite(top))return def;
      return {x:left-(box.classList.contains('kk-node')?0:w/2),
        y:top-(box.classList.contains('kk-edge')?h/2:0),w,h}
    };
    const contact=(r,p)=>{
      const c=center(r),d=minus(p,c),q=Math.max(Math.abs(d.x)/Math.max(.5,r.w/2),Math.abs(d.y)/Math.max(.5,r.h/2));
      return q<=1?c:plus(c,mul(d,1/q))
    };
    const boxes=new Map([...this.world.querySelectorAll('[data-key]')].map(e=>[e.dataset.key,e]));
    const segments=[];
    for(const original of this.m.pins)for(const anchor of [original.anchor,...original.extraAnchors||[]]){
      const pin={id:original.id,anchor};
      if(!pin.anchor||!this.pinRects.has(pin.id))continue;
      const pt=this.curves.get(pin.anchor)?.label;
      const a=bounds(boxes.get(pin.anchor),this.rect.get(pin.anchor)||(pt&&{x:pt.x-1,y:pt.y-1,w:2,h:2}));
      const b=bounds(boxes.get(pin.id),this.pinRects.get(pin.id));if(!a||!b)continue;
      segments.push({original,anchor,pin,p:contact(a,center(b)),q:contact(b,center(a))})
    }
    for(const {original,anchor,pin,p,q} of segments){
      const hot=[pin.id,pin.anchor].includes(this.sel);
      const group=svg(layer,'g',{class:'kk-tether','pointer-events':'none'});
      if(this.bright&&!this.bright.has(pin.id)&&!hot)group.classList.add('kk-dimmed');
      const ink=hot?'var(--ka)':'#ae9161';
      const d=tethers.bend(original,anchor,p,q);
      const tag=d?'path':'line',attrs=d?{d,fill:'none'}:{x1:p.x,y1:p.y,x2:q.x,y2:q.y};
      svg(group,tag,{...attrs,stroke:ink,'stroke-width':hot?1.9:1.55,'stroke-linecap':'round'});
      const hit=svg(group,tag,{...attrs,class:'kk-connector-hit',stroke:'transparent','stroke-width':12,'vector-effect':'non-scaling-stroke'});
      hit.onpointerdown=e=>{
        if(this.connect||this.hand||this.editing)return;
        e.preventDefault();e.stopPropagation();if(e.metaKey||e.ctrlKey||e.shiftKey)this.toggleKey(pin.id);else this.select(pin)
      };
      for(const end of [p,q])svg(group,'circle',{cx:end.x,cy:end.y,r:hot?3.5:2.7,fill:ink})
    }
  }
  // A control may sit far beyond the visible Bézier. Project its grip onto the
  // guide, keeping all saved control vectors intact until the user actually drags.
  initOverview(){
    const mini=this.mini=el(this.area,'div','mini');
    const head=el(mini,'div','minihead');
    this.miniToggle=iconButton(head,'map',uiText('Minimap ein- oder ausblenden'),()=>this.toggleOverview(),'Minimap · M',true);
    this.miniToggle.setAttribute('aria-expanded','true');
    el(head,'span','minititle','Minimap');
    this.miniLocate=iconButton(head,'locate-fixed',uiText('Zur Auswahl springen'),()=>{
      const t=this.target,r=this.frameBoxes?.get(this.activeFrame)||this.groupBox||this.rect.get(t?.id)||this.pinRects.get(t?.id);
      const p=r?center(r):this.curves.get(t?.id)?.label;
      if(p){this.pauseMapTools();this.panCenter(p);this.focus()}
    },uiText('Zur Auswahl springen'),true);
    iconButton(head,'maximize',uiText('Karte einpassen'),()=>{this.pauseMapTools();this.fit();this.focus()},uiText('Alles einpassen · 0'),true);
    iconButton(head,'chevron-down',uiText('Minimap einklappen'),()=>this.toggleOverview(),uiText('Minimap einklappen · M'),true);
    const panel=this.miniPanel=el(mini,'div','minipanel');
    panel.title='Klicken zum Zentrieren · Ziehen zum Navigieren · Scrollen zum Zoomen';
    this.miniSvg=svg(panel,'svg',{width:'100%',height:'100%','aria-hidden':'true'});
    this.miniShapes=svg(this.miniSvg,'g');
    this.miniView=svg(this.miniSvg,'rect',{class:'kk-miniview',rx:2});
    mini.onpointerdown=e=>{e.stopPropagation();if(e.target.closest('button'))e.preventDefault()};
    panel.onpointerdown=e=>this.overviewDrag(e);
    mini.onwheel=e=>{
      e.stopPropagation();e.preventDefault();
      if(this.tracking||this.busy||this.editing||this.miniClosed||!this.miniTransform||!e.deltaY)return;
      const p=this.overviewPoint(e,this.miniTransform);
      this.pauseMapTools();
      const next=clamp(this.z*Math.exp(-clamp(e.deltaY*(e.deltaMode===1?16:1)*.007,-.45,.45)),.06,2.5);
      this.ox+=(this.z-next)*p.x;this.oy+=(this.z-next)*p.y;this.z=next;this.transform()
    }
  }
  toggleOverview(){
    if(this.tracking)return;
    this.miniPreference=!this.miniClosed;
    this.syncOverviewSize();
    this.renderOverview();this.positionTools();this.focus()
  }
  syncOverviewSize(){
    const before=this.miniClosed;
    this.miniClosed=this.miniPreference??(this.area.clientWidth<540||this.area.clientHeight<355);
    this.mini.classList.toggle('kk-collapsed',this.miniClosed);
    this.miniToggle.setAttribute('aria-expanded',String(!this.miniClosed));
    return before&&!this.miniClosed
  }
  panCenter(p){
    this.ox=this.area.clientWidth/2-p.x*this.z;
    this.oy=this.area.clientHeight/2-p.y*this.z;this.transform()
  }
  overviewPoint(e,t){
    const r=this.miniPanel.getBoundingClientRect();
    return point((e.clientX-r.left-t.x)/t.s,(e.clientY-r.top-t.y)/t.s)
  }
  overviewDrag(e){
    if(e.button!==0||this.tracking||this.busy||!this.miniTransform)return;
    e.preventDefault();e.stopPropagation();
    if(this.editing){this.endInline?.(true,false,true);if(this.editing||this.busy)return}
    this.focus();this.lastTap=null;
    const panel=this.miniPanel,t=this.miniTransform,first=this.overviewPoint(e,t);
    const ox=this.ox,oy=this.oy,z=this.z;
    const x=first.x*z+ox,y=first.y*z+oy;
    const inside=x>=0&&y>=0&&x<=this.area.clientWidth&&y<=this.area.clientHeight;
    let moved=false;this.miniLocked=this.tracking=true;
    panel.setPointerCapture?.(e.pointerId);
    this.pauseMapTools();if(!inside)this.panCenter(first);
    const track=q=>{
      if(q.pointerId!==e.pointerId)return;
      if(!moved&&Math.hypot(q.clientX-e.clientX,q.clientY-e.clientY)<3)return;
      moved=true;const p=this.overviewPoint(q,t);this.pauseMapTools();
      if(!inside)this.panCenter(p);
      else{this.ox=ox-(p.x-first.x)*z;this.oy=oy-(p.y-first.y)*z;this.transform()}
    };
    const end=q=>{
      if(q.pointerId!==e.pointerId)return;
      panel.onpointerup=panel.onpointermove=panel.onpointercancel=panel.onlostpointercapture=null;
      if(q.type==='pointerup'){track(q);if(!moved)this.panCenter(first)}
      else{this.ox=ox;this.oy=oy}
      if(panel.hasPointerCapture?.(e.pointerId))panel.releasePointerCapture(e.pointerId);
      this.miniLocked=this.tracking=false;this.cancelMini=null;
      this.pauseMapTools();this.transform();this.focus()
    };
    panel.onpointermove=track;panel.onpointerup=panel.onpointercancel=panel.onlostpointercapture=end;
    this.cancelMini=()=>end({type:'pointercancel',pointerId:e.pointerId})
  }
  renderOverview(){
    if(!this.mini||this.miniClosed||!this.rect)return;
    // Keep the viewport live, but do not rebuild hundreds of SVG elements
    // on every pointer event. Dropping or cancelling always repaints the scene.
    if(this.tracking&&!this.miniLocked&&this.rect.size>100)return;
    const layer=this.miniShapes;
    layer.replaceChildren();
    const keys=this.pickedKeys(),bounds={x:Infinity,y:Infinity,x2:-Infinity,y2:-Infinity};
    const include=p=>{bounds.x=Math.min(bounds.x,p.x);bounds.y=Math.min(bounds.y,p.y);bounds.x2=Math.max(bounds.x2,p.x);bounds.y2=Math.max(bounds.y2,p.y)};
    this.miniLocate.disabled=!keys.size&&!this.frameBoxes?.has(this.activeFrame);
    for(const r of this.frameBoxes?.values()||[]){
      include(r);include({x:r.x+r.w,y:r.y+r.h});
      svg(layer,'rect',{x:r.x,y:r.y,width:r.w,height:r.h,rx:14,fill:'#8297ae19',stroke:'#8297ae','stroke-width':1,'vector-effect':'non-scaling-stroke'})
    }
    for(const [key,c] of this.curves){
      for(let j=0;j<=32;j++)include(c.at(j/32));
      svg(layer,'path',{d:c.path,fill:'none',opacity:this.bright&&!this.bright.has(key) ? .25 : 1,stroke:keys.has(key)?'var(--kk-light)':'#8395ab','stroke-width':keys.has(key)?2.4:1.15,'vector-effect':'non-scaling-stroke'})
    }
    const draw=(items,rects,pin)=>{
      for(const obj of items){
        const r=rects.get(obj.id);if(!r)continue;
        include(r);include({x:r.x+r.w,y:r.y+r.h});
        const s=styleFor(this.m,obj),hot=keys.has(obj.id);
        svg(layer,'rect',{x:r.x,y:r.y,width:r.w,height:r.h,rx:Math.min(r.h/4,17),
          opacity:this.bright&&!this.bright.has(obj.id) ? .25 : 1,fill:s.bg,stroke:hot?'var(--kk-light)':pin?'#e7c576':'#9babbc',
          'stroke-width':hot?1.8:1,'vector-effect':'non-scaling-stroke'})
      }
    };
    draw(this.m.nodes,this.rect,false);draw(this.m.pins,this.pinRects,true);
    this.miniBounds=bounds;this.updateOverview()
  }
  updateOverview(){
    if(!this.miniBounds||this.miniClosed)return;
    const b=this.miniBounds,w=this.miniPanel.clientWidth,h=this.miniPanel.clientHeight;
    if(w<24||h<24)return;
    const vx=-this.ox/this.z,vy=-this.oy/this.z,vw=this.area.clientWidth/this.z,vh=this.area.clientHeight/this.z;
    if(!this.miniLocked){
      const x=Math.min(vx,b.x),y=Math.min(vy,b.y);
      const width=Math.max(1,Math.max(vx+vw,b.x2)-x),height=Math.max(1,Math.max(vy+vh,b.y2)-y);
      const s=Math.min((w-16)/width,(h-16)/height);
      this.miniTransform={s,x:(w-width*s)/2-x*s,y:(h-height*s)/2-y*s}
    }
    const t=this.miniTransform;
    this.miniShapes.setAttribute('transform','translate('+t.x+' '+t.y+') scale('+t.s+')');
    const r={x:vx*t.s+t.x,y:vy*t.s+t.y,width:Math.max(3,vw*t.s),height:Math.max(3,vh*t.s)};
    for(const [k,v] of Object.entries(r))this.miniView.setAttribute(k,v)
  }
  placeMapGrips(){
    const config=this.mapGrips;
    if(!config)return;
    const {c,controls,stretch}=config;
    const width=this.area.clientWidth,height=this.area.clientHeight-68;
    if(width<52||height<52)return;
    const screen=p=>point(this.ox+p.x*this.z,this.oy+p.y*this.z);
    const world=p=>point((p.x-this.ox)/this.z,(p.y-this.oy)/this.z);
    const locate=(b,p)=>{b.style.left=p.x+'px';b.style.top=p.y+'px'};
    const forbidden=[];
    const reserve=p=>forbidden.push({x:p.x-12,y:p.y-12,w:24,h:24});
    const free=p=>{
      const spot=floatSpot(width,height,22,22,[{x:p.x-11,y:p.y-11}],forbidden);
      const q=spot?point(spot.x+11,spot.y+11):p;reserve(q);return q
    };
    const ranges=[screen(c.p),screen(c.q)];
    for(let i=1;i<32;i++)ranges.push(screen(c.at(i/32)));
    const shown=ranges.some(p=>p.x>=-30&&p.y>=-30&&p.x<=width+30&&p.y<=height+98);
    stretch.hidden=!shown;
    if(!shown){
      for(const grip of controls){grip.b.hidden=true;grip.line.style.visibility='hidden'}
      return
    }
    const label=screen(c.label),sz=this.edgeBoxes.get(this.sel);
    if(sz)forbidden.push({x:label.x-sz.w*this.z/2,y:label.y-sz.h*this.z/2,w:sz.w*this.z,h:sz.h*this.z});
    reserve(screen(c.p));reserve(screen(c.q));
    const near=plus(screen(c.q),mul(vectors[c.end],Math.max(24,22*this.z)));
    locate(stretch,world(free(near)));
    for(const grip of controls){
      const base=screen(grip.base),control=screen(grip.control),d=minus(control,base);
      let ratio=1;
      for(const [a,step,limit] of [[base.x,d.x,width],[base.y,d.y,height]]){
        if(step>0)ratio=Math.min(ratio,(limit-20-a)/step);
        if(step<0)ratio=Math.min(ratio,(20-a)/step)
      }
      ratio=clamp(ratio,.08,1);
      const projected=plus(base,mul(d,ratio));
      let q=free(projected);
      const drag=this.mapGripDrag;
      if(drag?.mode===grip.mode){ratio=drag.ratio;q=plus(drag.start,mul(d,ratio))}
      grip.ratio=ratio;grip.start=minus(q,mul(d,ratio));
      const p=world(q);
      grip.b.hidden=false;grip.line.style.visibility='visible';
      grip.line.setAttribute('x2',p.x);grip.line.setAttribute('y2',p.y);
      locate(grip.b,p)
    }
  }
  closeMenu(){
    if(this.propertyPreview?.host===this.flyout)properties.cancel(this,true);
    this.flyout.hidden=true;
    this.tools.querySelector('[aria-expanded="true"]')?.setAttribute('aria-expanded','false')
  }
  pauseMapTools(){
    const win=this.area.ownerDocument.defaultView;
    win.clearTimeout(this.mapIdle);
    this.closeMenu();this.area.classList.add('kk-inmotion');
    this.tools.style.visibility='hidden';
    this.mapIdle=win.setTimeout(()=>{
      if(this.miniLocked)return;this.mapIdle=null;this.area.classList.remove('kk-inmotion');this.positionTools()
    },170)
  }
  returnFloatingTools(){
    for(const box of [this.tools,this.flyout])if(box.parentNode!==this.area)this.area.appendChild(box)
  }
  positionTools(){
    const f=this.tools,pop=this.flyout;if(!f||this.mapIdle)return;
    this.returnFloatingTools();
    const width=this.area.clientWidth,full=this.area.clientHeight,height=full-68;
    const ar=this.area.getBoundingClientRect();
    const grips=[...(this.mapGrips?this.world.querySelectorAll('.kk-handle:not([hidden])'):[])].map(b=>{
      const r=b.getBoundingClientRect();
      return padded({x:r.left-ar.left,y:r.top-ar.top,w:r.width,h:r.height},10)
    });
    const set=(b,pos)=>{
      b.style.visibility='visible';
      if(pos){b.style.left=pos.x+'px';b.style.top=pos.y+'px'}
      else this.mapShelf.appendChild(b)
    };
    // Keep the bottom navigation visible even when an endpoint is close to it.
    const nav=this.foot;
    nav.style.left='';nav.style.bottom='';
    if(grips.length){
      const w=nav.offsetWidth,h=nav.offsetHeight;
      const pos=floatSpot(width,full,w,h,[{x:(width-w)/2,y:full-h-15}],grips);
      if(pos){nav.style.left=(pos.x+w/2)+'px';nav.style.bottom=(full-pos.y-h)+'px';grips.push(padded(pos,6))}
    }
    const mini=this.mini;
    const mw=mini.offsetWidth,mh=mini.offsetHeight;
    const rightEdge=(width-nav.offsetWidth)/2;
    const above=rightEdge<mw+25;
    const goal={x:14,y:full-mh-(above?74:15)};
    const normalNav={x:rightEdge,y:full-nav.offsetHeight-15,w:nav.offsetWidth,h:nav.offsetHeight};
    const safe=floatSpot(width,full,mw,mh,[goal],grips.length?grips:[padded(normalNav,7)]);
    mini.style.visibility=safe?'visible':'hidden';
    if(safe){
      mini.style.left=safe.x+'px';mini.style.bottom=(full-safe.y-mh)+'px';
      grips.push(padded(safe,8))
    }
    if(f.hidden)return;
    const t=this.target;if(!t&&!this.groupBox)return;
    const c=this.curves?.get(t?.id)?.label,sz=this.edgeBoxes?.get(t?.id);
    const ew=sz?.w||40,eh=sz?.h||36;
    const selectedFrame=this.groupBox&&this.frameBoxes?.get(this.frameOfSelection()?.id);
    const r=selectedFrame||this.groupBox||this.rect?.get(t.id)||this.pinRects?.get(t.id)||(c&&{x:c.x-ew/2,y:c.y-eh/2,w:ew,h:eh});
    if(!r)return;
    const anchor={x:this.ox+r.x*this.z,y:this.oy+r.y*this.z,w:r.w*this.z,h:r.h*this.z};
    const x=anchor.x+anchor.w/2,y=anchor.y,bottom=anchor.y+anchor.h;
    if(bottom<0||y>full||anchor.x+anchor.w<0||anchor.x>width){
      f.style.visibility='hidden';pop.hidden=true;return
    }
    const w=f.offsetWidth,h=f.offsetHeight;
    const below=y<h+23,gap=this.groupBox?19:14;
    const goals=[{x:x-w/2,y:y-h-gap,bias:below?14:0},{x:x-w/2,y:bottom+gap,bias:below?0:14}];
    const avoid=[...grips,padded(anchor,7)];
    const spot=floatSpot(width,height,w,h,goals,avoid)||
      (this.groupBox?floatSpot(width,height,w,h,goals,grips):null);
    set(f,spot);
    if(pop.hidden)return;
    if(!spot){
      set(pop,null);this.mapShelf.scrollTop=f.offsetHeight;return
    }
    const px=spot.x+(this.menuX||w/2)-pop.offsetWidth/2;
    const menuGoals=[{x:px,y:spot.y+h+7},{x:px,y:spot.y-pop.offsetHeight-7,bias:10}];
    const forbidden=[...grips,padded(spot,5)];
    set(pop,floatSpot(width,height,pop.offsetWidth,pop.offsetHeight,menuGoals,[...forbidden,padded(anchor,4)])||
      floatSpot(width,height,pop.offsetWidth,pop.offsetHeight,menuGoals,forbidden))
  }
  quick(){
    this.returnFloatingTools();
    const f=this.tools,t=this.target,p=this.flyout,m=this.m;
    f.replaceChildren();p.replaceChildren();p.hidden=true;
    f.hidden=(!t&&!this.batch)||this.hand||this.pickSource||this.editing||this.busy||!!this.connect||!!this.binding;
    if(f.hidden)return;
    const sample=t||items(m).find(o=>this.batch.has(o.id));
    const s=styleFor(m,sample);s.fill=sample.a?s.border:s.bg;
    const set=(key,v)=>{
      if(!this.batch&&s[key]===v&&t.style?.[key]===v){this.closeMenu();this.focus();return}
      this.remember();
      for(const obj of this.batch?items(m).filter(o=>this.batch.has(o.id)):[t]){
        const prop=key==='fill'?(obj.a?'border':'bg'):key;
        obj.style??={};obj.style[prop]=v
      }
      this.save()
    };
    const toggle=key=>set(key,!s[key]);
    const tool=(icon,label,action,on=false)=>{
      const b=iconButton(f,icon,label,action,label,true);
      if(on)b.classList.add('kk-selected');return b
    };
    const divide=()=>el(f,'span','split');
    const menu=(icon,label,build)=>{
      const b=tool(icon,label,e=>{
        const closing=!p.hidden&&p.dataset.menu===label;this.closeMenu();
        if(closing){this.focus();return}
        p.replaceChildren();p.dataset.menu=label;p.hidden=false;
        p.setAttribute('aria-label',label);b.setAttribute('aria-expanded','true');
        const anchor=b.classList.contains('kk-away')?f.moreButton:b;
        this.menuX=anchor.offsetLeft+anchor.offsetWidth/2;
        const item=(text,action,selected=false)=>{
          const a=btn(p,uiText(text),()=>{this.closeMenu();this.focus();action()});
          actionRow(a,text);
          if(selected)a.classList.add('kk-selected');return a
        };
        build(item);this.positionTools();
        if(e.detail===0)(p.querySelector('[aria-pressed=true],.kk-selected')||p.querySelector('button'))?.focus({preventScroll:true})
      });
      b.setAttribute('aria-expanded','false');b.setAttribute('aria-controls',p.id);b.classList.add('kk-menubtn');return b
    };
    const graphicMenu=(key,label,icon)=>{
      const b=menu(icon,label,()=>choiceGroup(p,key,label,s[key],value=>set(key,value)));
      toolSample(b,key,s[key]);return b
    };
    const colors=(key,label,icon)=>{
      const b=menu(icon,label,()=>{
        el(p,'strong',null,label);
        const pal=el(p,'div','chips');
        for(const v of ['#ffffff','#dfe7ef','#536677','#193447','#101a28','#e9f4f3','#b2e3d6','#59b8ab','#167266','#0d413e','#e5efff','#b5d3ff','#548cd6','#2754a5','#53378c','#fff0b5','#ffd58a','#f6a26a','#e8603c','#b72f46']){
          const ch=btn(pal,'',()=>set(key,v),v);ch.style.backgroundColor=v;ch.setAttribute('aria-label',v);
          if(v===s[key])ch.classList.add('kk-current')
        }
        const custom=el(p,'label','custom',uiText('Eigene Farbe'));
        const col=el(custom,'input');col.type='color';col.value=s[key];col.onchange=()=>set(key,col.value)
      });
      const swatch=el(b,'span','barcolor');swatch.style.backgroundColor=s[key]
    };
    if(this.batch){
      const selected=items(m).filter(o=>this.batch.has(o.id));
      const boxes=selected.filter(o=>!o.a);
      const count=el(f,'span','batchcount',selected.length+uiText(' ausgewählt'));count.setAttribute('role','status');
      divide();
      if(selected.length===2&&selected.every(o=>o.path))tool('route',uiText('Pfad-Explorer'),()=>this.openLab('paths'));
      colors('fill',uiText('Auswahl färben'),'paint-bucket');
      colors('fg',uiText('Textfarbe'),'baseline');
      const bold=selected.every(o=>styleFor(m,o).bold);
      tool('bold',uiText('Fett'),()=>set('bold',!bold),bold);
      if(boxes.length>=2){
        divide();
        const g=this.frameOfSelection();
        if(g)tool('ungroup',uiText('Gruppe auflösen'),()=>this.breakGroup(g));
        else tool('group',uiText('Gruppieren · ⌘ G'),()=>this.makeGroup());
        menu('align-horizontal-justify-start',uiText('Ausrichten und verteilen'),item=>{
          for(const [axis,how,text] of [['x','start',uiText('Linksbündig')],['x','center',uiText('Mittig untereinander')],['x','end',uiText('Rechtsbündig')],['y','start',uiText('Oben ausrichten')],['y','center',uiText('Mittig nebeneinander')],['y','end',uiText('Unten ausrichten')],['x','space',uiText('Horizontal verteilen')],['y','space',uiText('Vertikal verteilen')]]){
            if(how!=='space'||boxes.length>2){
              const b=item(text,()=>this.arrangeBatch(axis,how));
              b.prepend(swatchIcon(b,'arrange',axis+'-'+how))
            }
          }
        })
      }
      divide();
      tool('copy-plus',uiText('Auswahl duplizieren · ⌘ D'),()=>this.duplicateSelection());
      tool('scan',uiText('Auswahl einpassen'),()=>{this.pauseMapTools();this.fit(this.groupBox);this.focus()});
      tool('trash-2',uiText('Auswahl aus Karte entfernen'),()=>this.removeBatch()).classList.add('kk-remove-edge');
      tool('x',uiText('Auswahl aufheben'),()=>this.finishSelection(new Set()));
      this.finishToolbar();return
    }
    colors(t.a?'border':'bg',t.a?uiText('Linienfarbe'):uiText('Füllfarbe'),t.a?'pen-line':'paint-bucket');
    if(t.a){
      graphicMenu('ends',uiText('Pfeilrichtung'),'arrow-left-right');
      const lineMenu=menu('minus',uiText('Linienart'),item=>{
        choiceGroup(p,'dash',uiText('Linienart'),s.dash,v=>set('dash',v));
        choiceGroup(p,'route',uiText('Verlauf'),s.route,v=>{
          this.remember();t.style??={};t.style.route=v;delete t.c1;delete t.c2;delete t.bendSpan;delete t.fixedBend;originalBends.delete(t);this.save()
        });
        if(t.c1||t.c2){
          const lock=item(t.fixedBend?'Bogen wieder anpassen':'Bogen fixieren',()=>{
            this.remember();rebaseBend(t,this.curves.get(t.id));
            if(t.fixedBend)delete t.fixedBend;else t.fixedBend=true;
            this.save()
          },!!t.fixedBend);
          lock.setAttribute('aria-pressed',String(!!t.fixedBend))
        }
        if(t.startPort||t.endPort)item('Anschlüsse automatisch setzen',()=>{
          this.remember();delete t.startPort;delete t.endPort;this.save()
        });
        item('Kurve zurücksetzen',()=>{this.remember();this.resetBend(t);this.save()})
      });
      toolSample(lineMenu,'dash',s.dash);
      const weights=[1,2,3.5,5,8];
      const widthButton=menu('circle',uiText('Linienstärke'),()=>{
        choiceGroup(p,'width',uiText('Linienstärke'),s.width,v=>set('width',v),false,weights.map(v=>[v,v+' px']));
        const r=el(p,'label','exactwidth',uiText('Eigene Stärke'));
        const i=el(r,'input'),out=el(r,'output',null,s.width+' px');
        Object.assign(i,{type:'range',min:1,max:10,step:.5,value:s.width});i.setAttribute('aria-label',uiText('Eigene Stärke'));
        i.oninput=()=>{
          out.textContent=i.value+' px';
          properties.preview(this,p,m,t,null,'width',Number(i.value))
        };
        i.onpointercancel=()=>{properties.cancel(this,true);i.value=s.width;out.textContent=i.value+' px'};
        i.onchange=()=>{properties.cancel(this);set('width',Number(i.value))}
      });
      toolSample(widthButton,'width',s.width);widthButton.title=uiText('Linienstärke · ')+s.width+' px';
      const fast=el(f,'div','fastlines');
      choiceGroup(fast,'dash',uiText('Strichmuster'),s.dash,v=>set('dash',v),true);
      choiceGroup(fast,'width',uiText('Linienstärke'),s.width,v=>set('width',v),true,weights.map(v=>[v,v+' px']));
    }
    divide();
    const font=menu('type',uiText('Schriftart'),item=>{
      for(const [v,text] of [['inherit',uiText('Standard')],['system-ui','System'],['Georgia, serif','Georgia'],['ui-monospace, monospace','Monospace']]){
        const b=item(text,()=>set('family',v),v===(s.family||'inherit'));
        b.style.fontFamily=v;b.classList.add('kk-fontsample');b.setAttribute('aria-pressed',String(v===(s.family||'inherit')))
      }
    });
    font.textContent='Aa';font.style.fontFamily=s.family||'inherit';
    const size=menu('type',uiText('Schriftgröße'),item=>{
      const r=el(p,'label','exactsize',uiText('Schriftgröße'));
      const field=el(r,'input','num');field.type='text';field.inputMode='numeric';
      field.value=s.size;field.setAttribute('aria-label',uiText('Schriftgröße')+' · px');
      const hint=el(r,'small',null,'10 – 40 px');
      field.onfocus=()=>field.select();
      field.oninput=()=>{
        const value=properties.number(field.value,10,40,1);
        field.removeAttribute('aria-invalid');
        if(value!=null)properties.preview(this,p,m,t,null,'size',value);
        else properties.cancel(this,true)
      };
      field.onkeydown=e=>{
        if(e.isComposing)return;
        if(e.key==='Enter'){
          e.preventDefault();e.stopPropagation();
          const value=properties.number(field.value,10,40,1);
          if(value==null){field.setAttribute('aria-invalid','true');hint.setAttribute('role','alert');return}
          properties.cancel(this);set('size',value)
        }
        if(['ArrowUp','ArrowDown'].includes(e.key)){
          e.preventDefault();field.value=clamp((properties.number(field.value,10,40,1)??s.size)+(e.key==='ArrowUp'?1:-1)*(e.shiftKey?10:1),10,40);field.oninput()
        }
      };
      field.onblur=()=>{if(p.isConnected&&this.propertyPreview?.host===p)properties.cancel(this,true)};
      for(const v of [10,12,14,15,16,18,20,24,28,32,36,40]){
        const b=item(v+' px',()=>set('size',v),s.size===v);
        b.setAttribute('aria-label',v+' px');b.setAttribute('aria-pressed',String(s.size===v));
        const glyph=el(b,'span','glyph','Aa');glyph.style.fontFamily=s.family||'inherit';glyph.style.fontSize=v+'px';glyph.setAttribute('aria-hidden','true')
      }
    });
    size.textContent=s.size+' ▾';size.classList.add('kk-size');
    colors('fg',uiText('Textfarbe'),'baseline');
    tool('bold',uiText('Fett'),()=>toggle('bold'),s.bold);
    tool('italic',uiText('Kursiv'),()=>toggle('italic'),s.italic);
    graphicMenu('align',uiText('Textausrichtung'),'align-'+s.align);
    tool('list',uiText('Zeilen als Liste'),()=>toggle('list'),s.list);
    divide();
    if(t.path||t.a){
      const exists=!!m.notes?.some(n=>n.anchor===t.id&&noteText(n.body).trim());
      const note=tool('notebook-pen','Notes · T',()=>this.showMapNotes(t),exists);
      note.setAttribute('aria-pressed',String(exists));note.title=exists?uiText('Note öffnen · T'):uiText('Note hinzufügen · T')
    }
    if(t.path){
      if(t.document){
        tool('file-text',uiText('Dokument öffnen'),()=>{
          const file=this.app.vault.getAbstractFileByPath(t.document);
          if(file)this.app.workspace.getLeaf('tab').openFile(file);else new Notice(uiText('Datei fehlt'))
        });
        tool('paperclip',uiText('Im Chat anhängen'),()=>{
          this.openLab('ai');
          const chat=this.chat;
          if(!chat||chat.abort)return;
          if(!chat.attachments?.some(a=>a.node===t.id)){
            try{documents.add(chat,{node:t.id,path:t.document})}catch(e){new Notice(e.message)}
          }
          this.inspector();this.side.querySelector('.kk-question')?.focus()
        });
      }
      const lit=!!this.spotlight?.dim&&this.spotlight.key===t.id;
      const focus=tool('focus',lit?uiText('Hervorhebung beenden · Esc'):uiText('Umfeld hervorheben · ⇧ Z'),()=>this.highlight(t),lit);
      focus.setAttribute('aria-pressed',String(lit));
      const link=tool('move-up-right',uiText('Verbindung hinzufügen · L'),()=>this.link());
      link.classList.add('kk-add-edge');
      link.setAttribute('aria-pressed',String(this.connect===t.id))
    }
    if(t.path||t.a)tool('sticky-note',uiText('Haftnotiz anheften · N'),()=>this.addPin(t));
    else tool(t.anchor?'pin-off':'pin',t.anchor?uiText('Lösen'):uiText('Anheften'),()=>{this.binding=t.id;if(t.anchor)this.bindTo(null);else{this.draw();this.focus()}});
    tool('message-circle',uiText('Kommentieren'),()=>this.composeComment(),!!m.comments?.some(c=>!c.done&&c.anchor===t.id));
    if(t.a)tool('trash-2',uiText('Verbindung entfernen'),()=>this.drop()).classList.add('kk-remove-edge');
    tool('sliders-horizontal',uiText('Stil · S'),()=>this.togglePanel('object'),this.panel==='object');
    menu('ellipsis',uiText('Weitere Aktionen'),item=>{
      item('Text bearbeiten',()=>this.edit());
      if(t.document)item('Dokument von Karte lösen',()=>{
        if(this.chat?.abort)return;
        if(this.chat?.attachments?.some(a=>a.node===t.id)){
          this.chat.attachments=this.chat.attachments.filter(a=>a.node!==t.id);
          this.chat.messages=[];this.chat.pending=null
        }
        this.remember();delete t.document;this.save();new Notice(uiText('Dokument bleibt im Vault.'))
      });
      item('Duplizieren · ⌘ D',()=>this.duplicateSelection());
      if(this.p.clip?.text)item('Beschriftung einfügen · ⇧ ⌘ V',()=>this.pasteLabel());
      if(t.path){
        item('Fokusmodus · Z',()=>this.focusAround(t));
        item('Referenzen & Detailkarte',()=>this.openLab('links'));
        item('Obsidian-Seite öffnen · O',()=>this.openNote(t));
        item('Kind hinzufügen',()=>this.create('child'));
        item('Geschwister hinzufügen',()=>this.create('sibling'));
        item('Elternknoten einfügen',()=>this.create('parent'));
        if(m.nodes.some(n=>n.parent===t.id))item(t.fold?'Ast ausklappen':'Ast einklappen',()=>this.fold())
      }
      item('Formatvorlagen',()=>this.openLab('presets'));
      item('Für Präsentation speichern',()=>this.openLab('tour'));
      item('Stil kopieren',()=>{this.stamp={k:kind(t),style:structuredClone(s)};this.focus()});
      if(this.stamp?.k===kind(t))item('Stil einfügen',()=>{this.remember();t.style=structuredClone(this.stamp.style);this.save()});
      item('Stil zurücksetzen',()=>{this.remember();delete t.style;this.save()});
      const note=m.notes?.find(r=>r.anchor===t.id);
      if(note)item('Note löschen',()=>this.removeMapNote(note)).classList.add('kk-destructive');
      item('Aus Karte entfernen',()=>this.drop())
    });
    this.finishToolbar()
  }
  finishToolbar(){
    strips.install(this.tools,uiText('Weitere Bearbeitungswerkzeuge'),iconButton,require('obsidian').Menu);
    strips.arrange(this.tools,this.area.clientWidth-18);
    this.positionTools()
  }
  boxHeight(box,s,fallback){
    const h=box.offsetHeight;
    // offsetHeight is integer-valued. Keep the fractional source metric
    // when it fits, but grow naturally after a longer caption is entered.
    if(s.mup&&Number.isFinite(s.minHeight)&&h<=Math.ceil(s.minHeight))return s.minHeight;
    return h||fallback
  }
  paint(){
    if(this.live&&!this.model)this.syncLive();
    const w=this.world,m=this.m,ns=this.displayNodes();
    const centerKey=this.spotlight?.dim&&!this.connect&&!this.binding&&!this.pickSource?this.spotlight.key:null;
    const path=this.briefUI?.highlight||graphPanel.active(this)?.highlight;
    const bright=this.bright=path?new Set(path):centerKey?nearKeys(m,centerKey,1):null;
    w.classList.toggle('kk-pathactive',!!path);
    if(centerKey&&bright)for(const edge of m.edges)if(edge.a===centerKey||edge.b===centerKey)bright.add(edge.id);
    if(bright)for(const pin of m.pins)if(bright.has(pin.anchor))bright.add(pin.id);
    const fade=(box,key)=>{
      if(!bright)return;
      if(path&&path.has(key))box.classList.add('kk-onpath');
      else if(path)box.classList.add('kk-dimmed');
      else if(key===centerKey)box.classList.add('kk-litcenter');
      else if(!bright.has(key)&&key!==this.sel&&!this.batch?.has(key))box.classList.add('kk-dimmed')
    };
    w.classList.toggle('kk-highlighting',!!bright);
    this.noteAnchors=new Set((m.notes||[]).filter(n=>n.anchor&&noteText(n.body).trim()).map(n=>n.anchor));
    w.replaceChildren();
    this.area.classList.toggle('kk-hand',!!this.hand);
    this.area.classList.toggle('kk-linking',!!(this.pickSource||this.connect));
    const {paper,dark,mode}=canvasColors(this);
    this.area.style.backgroundColor=mode==='obsidian'?'var(--background-primary, '+paper+')':paper;
    this.area.classList.toggle('kk-darkpaper',dark);
    this.area.classList.toggle('kk-plain',!!m.theme.plain);
    const svgLayer=svg(w,'svg',{class:'kk-lines'});
    this.rect=new Map();this.pinRects=new Map();this.edgeBoxes=new Map();this.mapGrips=null;
    const boxes=[],labels=[],pins=[],tree=ns.some(n=>n.fold)?childIndex(m):null;
    for(const n of ns){
      const box=el(w,'div','node'),s=styleFor(m,n);
      box.style.left=n.x+'px';box.style.top=n.y+'px';
      box.classList.toggle('kk-chosen',n.id===this.sel);box.classList.toggle('kk-source',n.id===this.connect);
      box.classList.toggle('kk-childnode',!!n.parent);
      box.title=n.path;box.dataset.key=n.id;fade(box,n.id);
      if(n.document){
        const badge=el(box,'small','doctype',documents.extension(n.document).slice(1).toUpperCase());
        badge.title=n.document
      }
      if(n.image){box.classList.add('kk-media');this.renderImage(box,n);box.classList.toggle('kk-onlyimage',!!n.hideCaption)}
      rich(box,title(n),s,'node');this.markNote(box,n);this.showPortal(box,n);
      if(!this.model&&!this.preview&&!this.app.vault.getAbstractFileByPath(n.path))el(box,'small','missing',uiText('Datei fehlt'));
      if(n.fold)el(box,'span','fold',String(descendants(m,n,tree).size-1)+'  ›');
      box.onpointerdown=e=>this.drag(e,n);
      box.oncontextmenu=e=>objectMenu(this,e,n,require('obsidian').Menu);
      boxes.push([n,box,s]);
      if(n.id===this.sel&&!this.pickSource&&!this.connect&&!this.binding&&!this.editing)for(const side of [-1,1]){
        const b=btn(box,'+',()=>this.create('child',side),side===-1?uiText('Kind links anlegen'):uiText('Kind rechts anlegen'));
        b.setAttribute('aria-label',b.title);b.classList.add('kk-plus',side===-1?'kk-left':'kk-right');
        b.onpointerdown=e=>e.stopPropagation()
      }
    }
    // Measure nodes together, then labels and pins together. Interleaving
    // style writes with offsetHeight here forces layout per connector.
    for(const [n,box,s] of boxes)this.rect.set(n.id,{x:n.x,y:n.y,w:s.mup?s.span:box.offsetWidth||s.span,h:this.boxHeight(box,s,H),radius:s.radius});
    this.curves=paths(m,this.rect);
    for(const t of m.edges){
      const c=this.curves.get(t.id);if(!c)continue;
      const s=styleFor(m,t),chosen=t.id===this.sel;
      const layer=svg(svgLayer,'g',{'data-edge':t.id});
      fade(layer,t.id);
      const line=(color,width,dash='none',d=c.shaft)=>svg(layer,'path',{d,fill:'none',stroke:color,'stroke-width':width,'stroke-dasharray':dash,'stroke-linecap':c.length<width*1.6?'butt':'round'});
      if(chosen||bright?.has(t.id))line('var(--kk-halo)',s.width+(chosen?9:5));
      const shaft=line(s.border,s.width,c.dashes?.pattern);shaft.classList.add('kk-shaft');
      if(c.dashes)shaft.setAttribute('pathLength',c.dashes.length);
      const hit=line('transparent',Math.max(17,s.width+8),'none',c.path);hit.setAttribute('class','kk-hit');hit.dataset.lineKey=t.id;
      hit.onpointerdown=e=>this.drag(e,t,'bend');
      hit.oncontextmenu=e=>objectMenu(this,e,t,require('obsidian').Menu);
      const tip=(end,side)=>{
        const theta=tipAngles[side];
        svg(layer,'polygon',{points:c.points,fill:s.border,'pointer-events':'none',
          transform:'translate('+end.x+' '+end.y+') rotate('+theta+')'})
      };
      if(c.headA)tip(c.p,c.start);
      if(c.headB)tip(c.q,c.end);
      let caption;
      const emphasis=on=>{
        layer.classList.toggle('kk-overline',on);caption?.classList.toggle('kk-overline',on)
      };
      hit.onpointerenter=()=>emphasis(true);hit.onpointerleave=()=>emphasis(false);
      if(t.label||chosen||this.noteAnchors.has(t.id)){
        const label=el(w,'div','edge');label.dataset.key=t.id;fade(label,t.id);label.style.left=c.label.x+'px';label.style.top=c.label.y+'px';
        label.title='Ziehen verschiebt den Text auf dem Pfeil. Doppelklick bearbeitet ihn.';
        rich(label,t.label||(chosen?uiText('Beschriften'):''),s,'edge');this.markNote(label,t);label.classList.toggle('kk-chosen',chosen);
        labels.push([t.id,label]);
        caption=label;label.onpointerenter=()=>emphasis(true);label.onpointerleave=()=>emphasis(false);
        label.onpointerdown=e=>this.drag(e,t,'label');
        label.oncontextmenu=e=>objectMenu(this,e,t,require('obsidian').Menu)
      }
      if(chosen&&!this.binding&&!this.editing){
        const stretch=el(w,'div','handle');stretch.classList.add('kk-stretch');this.mapGrips={c,stretch,controls:[]};
        const dot=plus(c.q,mul(vectors[c.end],Math.max(22,24/this.z)));
        stretch.style.left=dot.x+'px';stretch.style.top=dot.y+'px';
        stretch.title=uiText('Ziehen verändert die Länge und verschiebt den Zielast');
        stretch.onpointerdown=e=>this.drag(e,t,'length');
        for(const [key,base,control,portKey] of [['c1',c.p,c.u,'startPort'],['c2',c.q,c.v,'endPort']]){
          const guide=svg(svgLayer,'line',{x1:base.x,y1:base.y,x2:control.x,y2:control.y,stroke:'#e4863e','stroke-width':1.5,'stroke-dasharray':'4 4'});
          for(const [mode,pos] of [[key,control],[portKey,base]]){
            const handle=el(w,'div','handle');handle.style.left=pos.x+'px';handle.style.top=pos.y+'px';
            if(mode===key)this.mapGrips.controls.push({mode,base,control,b:handle,line:guide});
            handle.title=mode===key?uiText('Kurve ziehen'):uiText('Anschluss verschieben · ⌥ frei · Doppelklick für Automatik');
            handle.classList.toggle('kk-socket',mode!==key);
            handle.onpointerdown=e=>this.drag(e,t,mode)
          }
        }
      }
    }
    for(const t of m.pins){
      if(this.blockedKeys.has(t.id)||(this.spotlight&&!this.spotlight.dim&&!t.anchor))continue;
      if(t.anchor&&!this.curves.has(t.anchor)&&!this.rect.has(t.anchor))continue;
      const p=pinPos(t,this.rect,this.curves),s=styleFor(m,t),box=el(w,'div','pin');box.dataset.key=t.id;
      box.style.left=p.x+'px';box.style.top=p.y+'px';box.classList.toggle('kk-chosen',this.sel===t.id);
      fade(box,t.id);if(t.anchor)box.classList.add('kk-pinned');
      box.classList.toggle('kk-blank',!t.text);
      rich(box,t.text||uiText('Doppelklick zum Schreiben …'),t.text?s:{...s,list:false,underline:false,strike:false},'pin');box.onpointerdown=e=>this.drag(e,t);
      box.oncontextmenu=e=>objectMenu(this,e,t,require('obsidian').Menu);
      pins.push([t.id,p,s,box])
    }
    for(const [key,label] of labels)this.edgeBoxes.set(key,{w:label.offsetWidth||40,h:label.offsetHeight||24});
    for(const [key,p,s,box] of pins)this.pinRects.set(key,{x:p.x-s.span/2,y:p.y,w:s.span,h:this.boxHeight(box,s,62)});
    this.drawGroups();this.placeMapGrips();this.drawTethers();this.drawSelection();this.renderOverview();annotations.rebuild(this,{el,iconButton});if(this.connect)this.ghost();
    if(!ns.length&&!m.pins.length&&!this.frameBoxes.size&&!this.bubbles?.length){
      const x=el(w,'div','empty',uiText('Tab für deine erste Notiz · I für eine vorhandene Notiz'));
      x.style.left=(this.area.clientWidth/2-this.ox)/this.z+'px';x.style.top=(this.area.clientHeight/2-this.oy)/this.z+'px'
    }
  }
  togglePanel(mode){
    this.freeNoteKey=this.freeNoteDraft=null;this.panel=this.panel===mode?null:mode;this.draw();this.focus();
    if(this.node)this.reveal(this.node)
  }
  deferRefresh(){
    const doc=this.area.ownerDocument,focused=doc.activeElement;
    return this.schedule||this.model||this.drawingFrame||this.editing||this.busy||this.tracking||this.naming||this.playback||this.preview||
      this.noteTimer||this.binding||this.connect||this.pickSource||this.mapIdle||!this.flyout.hidden||
      doc.querySelector('.modal-container')||
      (focused!==this.live?.input&&this.contentEl.contains(focused)&&focused.closest('input,textarea,select,[contenteditable="true"]'))
  }
  refreshMap(key){
    this.stacks?.delete(key);
    if(key===this.mapId){
      // Whole-map undo would otherwise undo a change received from another device.
      this.undo=[];this.redo=[];this.lastTap=this.edgeOrigin=null;
      const live=new Set(items(this.m).map(t=>t.id)),keys=this.pickedKeys();
      const keep=new Set([...keys].filter(k=>live.has(k)));
      if(keep.size!==keys.size)this.assignKeys(keep)
    }
    this.draw()
  }
  updateStorageStatus(){
    if(!this.storageButton)return;
    const warn=!!(this.p.storageError||this.p.readWarnings.size||this.p.storage.warnings.length);
    const visible=warn||!!this.p.offline;
    const label=warn?uiText('Speicher prüfen'):uiText('Offline · lokal');
    const changed=this.storageButton.hidden===visible||this.storageButton.textContent!==label;
    if(changed)this.storageButton.textContent=label;
    this.storageButton.hidden=!visible;
    if(changed)strips.arrange(this.bar,this.contentEl.clientWidth);
    this.storageButton.title=this.p.storageError||[...this.p.storage.warnings,...this.p.readWarnings.values()].join('\n')||uiText('Kartenspeicher');
    this.storageButton.setAttribute('aria-label',warn?label+' · '+this.storageButton.title:label)
  }
  draw(){
    properties.cancel(this);
    if(this.briefUI&&(this.briefUI.map!==this.m||this.panel!=='brief'))brief.stop(this);
    if(this.model){this.paint();return}
    graphPanel.endPeek(this,false);
    if(this.panel!=='discussion')this.commentPoint=null;
    if(this.activeFrame&&!this.m.frames?.some(g=>g.id===this.activeFrame))this.activeFrame=null;
    if(this.spotlight&&!this.m.nodes.some(n=>n.id===this.spotlight.key))this.spotlight=null;
    if(this.spotlight?.dim&&this.node&&this.node.id!==this.spotlight.key)this.spotlight={...this.spotlight,key:this.node.id};
    const b=this.bar,f=this.foot,m=this.m,t=this.target;
    b.setAttribute('aria-label',uiText('Kartenaktionen'));
    f.setAttribute('aria-label',uiText('Kartennavigation'));
    this.tools.setAttribute('aria-label',uiText('Auswahl bearbeiten'));
    const doc=b.ownerDocument,prior=doc.activeElement;
    const returnFocus=prior!==this.area&&this.boardTarget(prior);
    b.replaceChildren();f.replaceChildren();
    const nav=this.p.navigation;
    let s;
    if(nav?.choose){
      s=btn(b,'',nav.choose,m.name);s.classList.add('kk-maps');
      s.setAttribute('aria-haspopup','dialog');
      el(s,'span','mapcaption',m.name);
      const arrow=el(s,'span','icon');setIcon?.(arrow,'chevron-down')
    }else{
      s=el(b,'select','maps');
      for(const a of this.p.data.maps){const opt=el(s,'option',null,a.name);opt.value=a.id;opt.selected=a===m}
      s.onchange=()=>this.switchTo(this.p.data.maps.find(x=>x.id===s.value))
    }
    s.setAttribute('aria-label',uiText('Karte wechseln')+' · '+m.name);
    if(nav?.menu&&require('obsidian').Menu){
      const more=iconButton(b,'ellipsis',uiText('Kartenoptionen'),()=>nav.menu(m,null,more),uiText('Kartenoptionen')+' · '+m.name,true);
      more.classList.add('kk-current-options');more.setAttribute('aria-haspopup','menu');
      s.oncontextmenu=more.oncontextmenu=e=>{e.preventDefault();e.stopPropagation();nav.menu(m,e,s)}
    }
    if(this.lastHeader!==m.name){this.lastHeader=m.name;this.leaf?.updateHeader?.()}
    const top=(...args)=>iconButton(b,...args);
    top('book-open',uiText('Überblick'),()=>this.overview(),uiText('Canvas-Notizen und Executive Summary')).classList.toggle('kk-active',this.panel==='brief');
    const view=top('calendar-range',uiText('Ansicht'),()=>{
      const Menu=require('obsidian').Menu;
      if(!Menu)return this.plan();
      const menu=new Menu(),r=view.getBoundingClientRect();
      const option=(icon,label,fn)=>menu.addItem(i=>i.setIcon(icon).setTitle(label).onClick(fn));
      option('layout-dashboard','Canvas',()=>this.openLab(null));
      option('list-tree','Outline',()=>this.openLab('outline'));
      for(const [icon,mode] of [['columns-3','Roadmap'],['calendar-days','Timeline'],['chart-gantt','Gantt']])
        option(icon,mode,()=>this.plan(mode));
      option('presentation',uiText('Präsentation'),()=>this.startTour());
      menu.showAtPosition({x:r.left,y:r.bottom+2})
    },uiText('Canvas · Outline · Roadmap · Timeline · Gantt · Präsentation'));
    view.setAttribute('aria-haspopup','menu');
    if(this.resumeDeck?.map===m.id&&!this.playback){
      const resume=top('play',uiText('Fortsetzen')+' · '+(this.resumeDeck.index+1),()=>this.continueTour(),uiText('Präsentation fortsetzen')+' · F5');
      resume.classList.add('kk-resume','kk-on')
    }
    this.storageButton=btn(b,uiText('Speicher prüfen'),()=>this.p.storageInfo());
    this.storageButton.classList.add('kk-storagewarning');this.updateStorageStatus();
    top('pencil',uiText('Karte umbenennen'),()=>this.nameMap(false),uiText('Karte umbenennen'),true);
    top('plus',uiText('Neue Karte'),()=>this.nameMap(true),uiText('Neue Karte erstellen'),true);
    el(b,'span','divider');
    this.undoButton=top('undo-2',uiText('Rückgängig'),()=>this.restore(this.undo,this.redo),uiText('Rückgängig · ⌘ Z'),true);this.undoButton.disabled=!this.undo.length;
    this.redoButton=top('redo-2',uiText('Wiederholen'),()=>this.restore(this.redo,this.undo),uiText('Wiederholen · ⇧ ⌘ Z'),true);this.redoButton.disabled=!this.redo.length;
    el(b,'span','divider');
    top('square-plus',uiText('Knoten'),()=>this.create('root'),uiText('Freier Knoten · ⇧ Tab'));
    top('file-plus-2',uiText('Seite einfügen'),()=>this.pick(),uiText('Vorhandene Obsidian-Seite einfügen · I'),true);
    top('paperclip',uiText('Dokument einfügen'),()=>documents.picker(b.ownerDocument,files=>{
      if(this.m===m&&!this.p.stopped&&this.area.isConnected)this.importImages(files)
    }),uiText('Dokument einfügen'),true);
    top('image-plus',uiText('Bild einfügen'),()=>this.chooseImage(),uiText('Bild einfügen · Datei oder Vault'),true);
    top('notebook-tabs','Notes',()=>this.panel==='notes'&&this.noteOverview&&!this.noteSearch?this.togglePanel('notes'):this.allMapNotes(),'Notes · T').classList.toggle('kk-active',this.panel==='notes'&&!!this.noteOverview);
    top('sticky-note',uiText('Haftnotiz'),()=>this.beginPlacement('pin'),uiText('Frei platzierbare Haftnotiz')).dataset.place='pin';
    this.commentToggle=top('messages-square',uiText('Kommentarvorschauen'),()=>this.toggleComments(),uiText('Kommentarvorschauen ein- oder ausblenden'),true);
    this.commentToggle.setAttribute('aria-pressed',String(!!this.showComments));
    this.commentToggle.classList.toggle('kk-active',!!this.showComments);
    top('workflow',uiText('Anordnen'),()=>{this.remember();layout(m,this.rect);this.save();this.fit()});
    el(b,'span','spacer');this.labBar(b);
    top('git-fork',uiText('Graph-Links'),async()=>{
      if(!this.p.pages){new Publish(this).open();return}
      this.flushMapNotes();await this.p.pending;
      if(await this.p.pages.flush(true))new Notice(uiText('Markdown-Seiten sind aktuell.'))
    },uiText('Notes, Kommentare und Graph-Links erneut abgleichen'));
    top('arrow-right-left',uiText('Import & Export'),()=>this.openLab('transfer'),uiText('MindMup, Canvas, SVG, PNG und PDF'));
    top('palette','Design',()=>this.togglePanel('theme'),uiText('Karte gestalten')).classList.toggle('kk-active',this.panel==='theme');
    this.renderMapDock();
    if(this.chat&&this.chat.id!==this.m.id){this.chat.abort?.abort();this.chat=null}
    if(this.panel!=='ai'&&this.chat?.abort)this.chat.abort.abort();
    this.inspector();
    strips.install(b,uiText('Weitere Kartenaktionen'),iconButton,require('obsidian').Menu);
    strips.install(f,uiText('Weitere Kartenwerkzeuge'),iconButton,require('obsidian').Menu);
    strips.arrange(b,this.contentEl.clientWidth);
    strips.arrange(f,this.area.clientWidth-18);
    this.syncOverviewSize();this.paint();this.transform();this.quick();this.liveSelection();
    if(returnFocus&&!prior.isConnected&&doc.activeElement===doc.body&&!doc.querySelector('.modal-container'))this.focus();
  }
  inspector(){
    const panel=this.side,old=panel.scrollTop,t=this.target,m=this.m;
    this.exitNotesScope?.();this.flushMapNotes();panel.onpointerdown=null;
    panel.classList.toggle('kk-properties',['theme','object'].includes(this.panel));
    panel.replaceChildren();panel.classList.toggle('kk-notes',this.panel==='notes'||this.panel==='brief');
    panel.classList.toggle('kk-lab',!!labSections[this.panel]);
    if(labSections[this.panel]){panel.hidden=false;this.renderLab(panel);panel.scrollTop=this.panelKey===this.panel?old:0;this.panelKey=this.panel;return}
    if(this.panel==='brief'){panel.hidden=false;brief.render(this,panel,kit());return}
    if(this.panel==='notes'){panel.hidden=false;this.mapNotesPanel(panel);return}
    if(this.panel==='object'&&!t)this.panel=null;
    panel.hidden=!this.panel;if(!this.panel)return;
    const all=this.panel==='theme',k=all?(this.category||'node'):kind(t),type=k==='root'?'node':k;
    const header=el(panel,'div','panelhead');
    el(header,'strong',null,all?uiText('Kartendesign'):({node:uiText('Knoten'),edge:uiText('Verbindung'),pin:uiText('Haftnotiz')})[k]);
    iconButton(header,'x',uiText('Schließen'),()=>this.togglePanel(this.panel),null,true);
    const section=x=>el(panel,'div','section',x);
    const row=name=>{const r=el(panel,'div','setting');el(r,'span',null,name);return r};
    const options=(host,entries,current,cb)=>{
      const s=el(host,'select','choice');
      for(const [key,name] of entries){const o=el(s,'option',null,uiText(name));o.value=key;o.selected=current===key}
      s.onchange=()=>cb(s.value);return s
    };
    const refresh=()=>{
      this.p.save();this.paint();this.quick();this.positionTools();
      this.undoButton.disabled=!this.undo.length;this.redoButton.disabled=!this.redo.length
    };
    const bind=(row,key,label,initial,write,limits={})=>properties.bind(this,{el,id},{
      row,key,label,initial,...limits,category:all?k:null,target:all?null:t,
      commit:value=>{this.remember();write(value);refresh()}
    });
    const palette=['#ffffff','#193447','#155a55','#ddf3e8','#e5efff','#fce0d4','#fff0b5','#ebe2fe','#be434a','#3777cc'];
    const color=(key,label,value,onwrite)=>{
      const r=row(label),pal=el(panel,'div','swatches');
      const mark=selected=>{for(const b of pal.children)b.setAttribute('aria-pressed',String(b.dataset.hex===selected))};
      const apply=bind(r,key,label,value,v=>{onwrite(v);mark(v)});
      for(const v of palette){
        const b=btn(pal,'',()=>apply(v),label+' '+v);
        b.style.backgroundColor=v;b.dataset.hex=v;b.setAttribute('aria-label',b.title)
      }
      mark(value)
    };
    if(all){
      const {mode,paper}=canvasColors(this);
      const keep=(key,fn)=>{fn();focusKey(panel,key)};
      const scheme=fieldKey(options(row(uiText('Darstellung')),surfaceChoices(),mode,v=>keep('surface',()=>this.changeSurface(v))),'surface');
      scheme.setAttribute('aria-label',uiText('Darstellung der Karte'));
      el(panel,'div','hint',uiText('Dieser Hintergrund gilt auch für die Präsentation. System folgt dem Gerät, Obsidian dem App-Design.'));
      const lock=btn(row(uiText('Geräteabgleich')),mode==='custom'?uiText('Farben fixiert'):uiText('Hintergrund fixieren'),()=>{
        this.remember();
        m.theme.lockPalette=true;
        m.theme.surface='custom';m.theme.paper=paper;keep('surface',()=>this.save())
      },uiText('Aktuellen Hintergrund dieser Karte auf allen Geräten beibehalten'));
      lock.disabled=mode==='custom';
      color('paper',uiText('Hintergrund'),paper,v=>{m.theme.surface='custom';m.theme.paper=v;scheme.value='custom';lock.disabled=true;lock.textContent=uiText('Farben fixiert')});
      const dots=btn(row(uiText('Punktraster')),m.theme.plain?uiText('Aus'):uiText('Ein'),()=>{
        this.remember();m.theme.plain=!m.theme.plain;refresh();
        dots.textContent=dots.title=m.theme.plain?uiText('Aus'):uiText('Ein');
        dots.setAttribute('aria-checked',String(!m.theme.plain))
      });
      dots.setAttribute('role','switch');dots.setAttribute('aria-label',uiText('Punktraster'));dots.setAttribute('aria-checked',String(!m.theme.plain));
      section(uiText('Standardwerte'));
      const category=options(panel,[['node',uiText('Knoten')],['root',uiText('Hauptthemen')],['edge',uiText('Verbindungen')],['pin',uiText('Haftnotizen')]],k,v=>keep('category',()=>{this.category=v;this.inspector()}));
      fieldKey(category,'category');category.setAttribute('aria-label',uiText('Standardwerte'));
      el(panel,'div','hint',uiText('Individuelle Einstellungen haben Vorrang.'))
    }
    const dummy=k==='edge'?{a:'a',tree:true}:k==='pin'?{}:{path:'x',parent:k==='root'?null:'p'};
    const s=styleFor(m,all?dummy:t);
    const change=(name,value)=>{
      s[name]=value;
      const entry=all?(m.theme[k]??={}):(t.style??={});entry[name]=value;
      if(all&&k==='edge'&&name==='bg')entry.fixedFill=true
    };
    const set=(name,value)=>{
      if(s[name]===value)return;
      this.remember();change(name,value);
      if(name==='route'&&!all){delete t.c1;delete t.c2;delete t.bendSpan;delete t.fixedBend;originalBends.delete(t)}
      refresh()
    };
    const range=(key,label,min,max,step=1)=>bind(row(label),key,label,s[key],v=>change(key,v),{min,max,step});
    const select=(key,label)=>{
      const r=row(label);r.classList.add('kk-visualsetting');
      const entries=samples[key];
      const control=options(r,entries,s[key],value=>{
        set(key,key==='shadow'?Number(value):value);
        for(const b of list.children)b.setAttribute('aria-pressed',String(b.dataset.value===value));
        list.title=uiText(entries.find(([v])=>String(v)===value)?.[1])||label
      });
      control.hidden=true;control.setAttribute('aria-label',label);
      const list=choiceGroup(r,key,label,s[key],value=>{control.value=String(value);control.onchange() },true);
      list.title=uiText(entries.find(([v])=>v===s[key])?.[1])||label
    };
    if(!all&&t.image){
      section(uiText('Bild'));
      btn(row(uiText('Beschriftung')),t.hideCaption?uiText('Aus'):uiText('Ein'),()=>{this.remember();t.hideCaption=!t.hideCaption;this.save()});
      btn(row('Original'),uiText('Bild öffnen'),()=>{
        const f=this.app.vault.getAbstractFileByPath(t.image);
        if(f instanceof TFile)this.app.workspace.getLeaf('tab').openFile(f);else new Notice(uiText('Bild fehlt.'))
      })
    }
    if(k==='edge'){
      section(uiText('Pfeil'));
      select('ends',uiText('Richtung'));
      select('dash',uiText('Linie'));
      select('route',uiText('Verlauf'));
      range('width',uiText('Stärke'),1,10,.5);
      if(!all)el(panel,'div','hint','Ziehe die Linie für einen Bogen, die runden Griffe für die Krümmung und die eckigen für den Anschluss. Die Raute verschiebt den Zielast und ändert die Länge. Ziehe den Text entlang der Linie.')
    }
    section(uiText('Farben'));
    for(const [key,label] of [['bg',k==='edge'?uiText('Textfläche'):uiText('Füllung')],['fg','Text'],['border',k==='edge'?uiText('Pfeil'):uiText('Rahmen')]])color(key,label,s[key],v=>change(key,v));
    section(uiText('Schrift'));
    const strip=el(panel,'div','strip');
    for(const [key,icon,name] of [['bold','bold',uiText('Fett')],['italic','italic',uiText('Kursiv')],['underline','underline',uiText('Unterstreichen')],['strike','strikethrough',uiText('Durchstreichen')],['list','list',uiText('Aufzählung')]]){
      const mark=()=>{b.classList.toggle('kk-active',!!s[key]);b.setAttribute('aria-pressed',String(!!s[key]))};
      const b=iconButton(strip,icon,name,()=>{set(key,!s[key]);mark()},name,true);mark()
    }
    select('align',uiText('Ausrichtung'));
    range('size',uiText('Schriftgröße'),10,40);
    section(uiText('Form'));
    range('span',k==='edge'?uiText('Max. Breite'):uiText('Breite'),k==='edge'?100:40,500,1);
    if(k!=='edge')range('width',uiText('Randstärke'),0,10,.5);
    range('radius',uiText('Eckradius'),0,55);range('pad',uiText('Innenabstand'),0,36);
    select('shadow',uiText('Schatten'));
    const actions=el(panel,'div','actions');
    if(!all&&t.path)btn(actions,uiText('Elternknoten einfügen'),()=>this.create('parent'),'P');
    if(!all){
      btn(actions,uiText('Stil kopieren'),()=>{this.stamp={k,style:structuredClone(s)};this.inspector();new Notice(uiText('Stil kopiert'))});
      btn(actions,uiText('Einfügen'),()=>{this.remember();t.style=structuredClone(this.stamp.style);this.save()}).disabled=this.stamp?.k!==k
    }
    btn(actions,uiText('Stil zurücksetzen'),()=>{this.remember();if(all)delete m.theme[k];else delete t.style;this.save()});
    const sig=String(this.panel)+k;
    panel.scrollTop=this.panelKey===sig?old:0;this.panelKey=sig;
  }
}
// Map documents belong to the vault. Preferences belong to the plugin.
// A stable path survives title changes. No shared index is needed to discover maps.
const MAP_DIR='Konzeptkarten', LOCAL_KEY='konzeptkarten:device-v1', FORMAT=1;
function mapPath(key){
  if(typeof key!=='string'||!/^[a-zA-Z0-9_-]{1,128}$/.test(key))throw Error('Ungültige Karten-ID.');
  return MAP_DIR+'/map-'+key+'.kmap.json'
}
function validateMap(m){
  if(!m||typeof m.name!=='string'||!Array.isArray(m.nodes)||!Array.isArray(m.edges))throw Error('Unvollständige Kartendaten.');
  mapPath(m.id);
  if(m.tags!=null&&(!Array.isArray(m.tags)||m.tags.some(t=>typeof t!=='string')))throw Error('Ungültige Tags.');
  for(const key of ['pins','frames','notes','shots','comments','reminders'])if(m[key]!=null&&!Array.isArray(m[key]))throw Error('Ungültiges Feld '+key);
  const known=new Set();
  for(const t of [...m.nodes,...m.edges,...(m.pins||[])]){
    if(!t||typeof t.id!=='string'||!t.id||known.has(t.id))throw Error('Ungültige oder doppelte Objekt-ID in '+m.name);
    known.add(t.id)
  }
  for(const n of m.nodes)if(n.document!==undefined&&!documents.validPath(n.document))throw Error('Ungültiger Dokumentpfad.');
  for(const n of m.nodes)if(typeof n.path!=='string'||!Number.isFinite(n.x)||!Number.isFinite(n.y))throw Error('Ungültiger Knoten in '+m.name);
  for(const g of m.frames||[]){
    const r=g?.area;
    if(!Array.isArray(g?.keys)||(r!=null&&(![r.x,r.y,r.w,r.h].every(Number.isFinite)||r.w<=0||r.h<=0||g.keys.length)))
      throw Error('Ungültiger Rahmen in '+m.name)
  }
  for(const e of m.edges)if(e.bendSpan&&![e.bendSpan.x,e.bendSpan.y].every(Number.isFinite))throw Error('Ungültige Kurve in '+m.name);
  for(const n of m.notes||[])if(!Array.isArray(n?.body))throw Error('Ungültige Note in '+m.name);
  for(const shot of m.shots||[])if(!Array.isArray(shot?.keys))throw Error('Ungültige Präsentationsansicht in '+m.name);
  brief.validate(m);schedule.validate(m);story.validate(m);
  if(m.nodes.some(n=>n.deckDefinition!=null&&typeof n.deckDefinition!=='string'))throw Error('Ungültige Definition.');
  require('./threads').validateThreads(m.comments||[]);
  for(const r of m.reminders||[])if(!r||typeof r.id!=='string'||typeof r.anchor!=='string'||!Number.isFinite(r.due))throw Error('Ungültige Erinnerung.');
  for(const t of m.pins||[])if(t.tethers&&(!Array.isArray(t.tethers)||t.tethers.some(k=>!k||typeof k.id!=='string'||!Number.isFinite(k.bend)||Math.abs(k.bend)>1.5)))throw Error('Ungültige Zettelkurve.');
  for(const t of m.pins||[])if(t.extraAnchors&&!Array.isArray(t.extraAnchors))throw Error('Ungültige Anker.');
  const parents=new Map(m.nodes.map(n=>[n.id,n.parent])),seen=new Set();
  for(const node of m.nodes){
    const chain=new Set();
    for(let k=node.id;k&&parents.has(k)&&!seen.has(k);k=parents.get(k)){
      if(chain.has(k))throw Error('Zyklus in der Hierarchie von '+m.name);
      chain.add(k)
    }
    for(const k of chain)seen.add(k)
  }
  for(const e of m.edges)if(typeof e.a!=='string'||typeof e.b!=='string')throw Error('Ungültige Verbindung in '+m.name)
}
function validateDocument(doc,path){
  if(doc?.format!==FORMAT||!Number.isSafeInteger(doc.revision)||doc.revision<1||!Array.isArray(doc.versions))
    throw Error('Unbekanntes Kartenformat in '+path);
  if(doc.ancestors!==undefined&&(!Array.isArray(doc.ancestors)||doc.ancestors.length>25||doc.revision===1&&doc.ancestors.length||
      doc.ancestors.some(h=>typeof h!=='string'||!/^[a-f0-9]{64}$/.test(h))))throw Error('Ungültiger Kartenverlauf.');
  validateMap(doc.map);
  if(mapPath(doc.map.id)!==path)throw Error('Karten-ID und Dateiname passen nicht zusammen.');
  for(const v of doc.versions){
    if(v?.map!==doc.map.id||v.state?.id!==doc.map.id)throw Error('Versionszuordnung fehlt in '+path);
    validateMap(v.state)
  }
}
function settingsOf(data){
  const {maps,versions,active,...rest}=data;
  return {...rest,konzeptkartenStorage:FORMAT}
}
function recordsOf(data){
  if(!Array.isArray(data.maps)||!data.maps.length)throw Error('Keine gültige Karte vorhanden.');
  const docs=new Map(),names=new Set();
  for(const map of data.maps){
    const path=mapPath(map.id).toLowerCase();
    if(names.has(path))throw Error('Doppelte Karten-ID.');
    names.add(path);docs.set(map.id,{map,versions:[]})
  }
  for(const version of data.versions||[]){
    const doc=docs.get(version.map);
    if(!doc)throw Error('Eine Version ist keiner Karte zugeordnet.');
    doc.versions.push(version)
  }
  return docs
}
function encodeDocument(payload,revision,ancestors=[]){
  const doc={format:FORMAT,revision,...(ancestors.length?{ancestors}:{}),...JSON.parse(payload)};
  validateDocument(doc,mapPath(doc.map.id));
  return JSON.stringify(doc,null,2)+'\n'
}
class MapStorage {
  constructor(plugin){
    this.plugin=plugin;this.app=plugin.app;this.vault=this.app.vault;this.io=this.vault.adapter;
    this.base=plugin.manifest?.dir||this.vault.configDir+'/plugins/konzeptkarten';
    this.config=this.base+'/data.json';
    this.seeds=new Map();this.hidden=new Map();this.keys=new Map()
    this.entries=new Map();this.warnings=[];this.recovered=new Map()
  }
  async ensure(path){
    if(!await this.io.exists(path))await this.io.mkdir(path)
  }
  async backup(raw,kind){
    const dir=this.base+'/recovery';
    await this.ensure(dir);
    const path=dir+'/'+kind+'-'+Date.now()+'-'+id()+'.json';
    if(await this.io.exists(path))throw Error('Sicherungsdatei existiert bereits.');
    await this.io.write(path,raw);
    if(await this.io.read(path)!==raw)throw Error('Sicherung konnte nicht geprüft werden.');
    return path
  }
  // The vault-local index contains only a checksum and a recovery filename.
  async offlinePayload(key,digest){
    const seed=this.app.loadLocalStorage('konzeptkarten:offline:'+key);
    if(!seed||seed.digest!==digest||typeof seed.name!=='string'||!seed.name.startsWith('offline-'+key+'-')||
        !/^[a-zA-Z0-9_-]+\.json$/.test(seed.name))return;
    const raw=await this.io.read(this.base+'/recovery/'+seed.name);
    if(await reconciliation.hash(raw)!==digest)throw Error('Offline-Sicherung weicht ab.');
    const doc=JSON.parse(raw);
    validateDocument(doc,mapPath(key));
    migrate(doc.map);
    return JSON.stringify({map:doc.map,versions:doc.versions})
  }
  async pinBaseline(key,old,parents){
    if(!old||!this.plugin.offline)return;
    const index='konzeptkarten:offline:'+key;
    let digest=this.seeds.get(key);
    if(!digest){
      const prior=this.app.loadLocalStorage(index);
      if(this.plugin.resumeOffline&&prior&&JSON.parse(old.raw).ancestors?.includes(prior.digest)&&await this.offlinePayload(key,prior.digest)){
        digest=prior.digest
      }else{
        digest=parents[0];
        const copy=await this.backup(old.raw,'offline-'+key);
        this.app.saveLocalStorage(index,{digest,name:copy.split('/').pop()})
      }
      this.seeds.set(key,digest)
    }
    if(!parents.includes(digest))parents.splice(23,1,digest)
  }
  async create(path,text){
    if(await this.io.exists(path))throw Error('Datei ist bereits vorhanden. '+path);
    await this.vault.create(path,text);
    if(await this.io.read(path)!==text)throw Error('Schreibprüfung fehlgeschlagen. '+path)
  }
  async replace(path,expected,next){
    // Compare inside Obsidian's serialized read/modify/write operation.
    if(!await this.io.exists(path))throw Error('Datei fehlt. '+path);
    await this.io.process(path,current=>{
      if(current===next)return current;
      if(current!==expected)throw Error('Extern geändert. '+path+' bleibt erhalten.');
      return next
    });
    if(await this.io.read(path)!==next)throw Error('Schreibprüfung fehlgeschlagen. '+path)
  }
  async readOne(path){
    const raw=await this.io.read(path);
    let doc=JSON.parse(raw);
    if(locker.inspect(doc,path,mapPath)){
      const session=this.keys.get(doc.id);
      if(!session||doc.kind!=='kk-lock-v1')return {raw,hidden:doc,revision:doc.revision};
      doc=JSON.parse(await locker.unlock(doc,session))
    }else if(this.keys.has(doc?.map?.id))throw Error('Unerwartete unverschlüsselte Revision.');
    validateDocument(doc,path);
    const {map,versions,revision}=doc;
    return {map,versions,revision,raw,payload:JSON.stringify({map,versions})}
  }
  async open(){
    const exists=await this.io.exists(this.config);
    const raw=exists?await this.io.read(this.config):null;
    const cfg=exists?JSON.parse(raw):{};
    if(!cfg||typeof cfg!=='object'||Array.isArray(cfg))throw Error('Ungültige Plugin-Einstellungen.');
    if('konzeptkartenStorage' in cfg&&cfg.konzeptkartenStorage!==FORMAT)throw Error('Diese Speicherversion wird nicht unterstützt.');
    const legacy='maps' in cfg;
    if(legacy&&'konzeptkartenStorage' in cfg)throw Error('Gemischte Speicherformate. Bitte Sicherung prüfen.');
    if(!legacy&&('versions' in cfg||'active' in cfg))throw Error('Unvollständige alte Kartendatei.');
    const local=this.app.loadLocalStorage(LOCAL_KEY)||{};
    const order=Array.isArray(local.order)?local.order:[];
    const expected=legacy?recordsOf(cfg):null;
    const paths=await this.io.exists(MAP_DIR)?(await this.io.list(MAP_DIR)).files.filter(p=>p.endsWith('.kmap.json')).sort():[];
    const found=new Map();
    for(const path of paths){
      try{
        const entry=await this.readOne(path);
        if(entry.hidden){
          if(legacy)throw Error('Zuerst die vorhandene Karte prüfen.');
          this.hidden.set(entry.hidden.id,entry)
        }else found.set(entry.map.id,entry)
      }catch(e){
        if(legacy)throw Error('Übernahme gestoppt. '+path+' · '+e.message);
        this.warnings.push(path+' · '+e.message)
      }
    }
    if(!legacy&&!found.size&&!this.hidden.size&&(cfg.konzeptkartenStorage||paths.length||order.length))
      throw Error('Keine lesbare Kartendatei. Synchronisation oder Sicherung prüfen. Es wurde nichts neu angelegt.');
    let start;
    if(legacy){
      // Check the whole batch before creating anything. An interrupted migration
      // can resume only if every previously staged document is identical.
      for(const [key,record] of expected){
        const payload=JSON.stringify(record),old=found.get(key);
        encodeDocument(payload,1);
        if(old&&old.payload!==payload)throw Error('Abweichender Kartenstand in '+mapPath(key)+'. Original bleibt erhalten.')
      }
      this.legacyBackup=await this.backup(raw,'vor-umstellung');
      start=cfg
    }else if(!found.size){
      start={...cfg,maps:[blank('Meine Karte')]};start.active=start.maps[0].id
    }
    if(start){
      await this.ensure(MAP_DIR);
      for(const [key,record] of recordsOf(start)){
        if(found.has(key))continue;
        const path=mapPath(key);
        await this.create(path,encodeDocument(JSON.stringify(record),1));
        found.set(key,await this.readOne(path))
      }
      for(const [key,record] of recordsOf(start)){
        const verified=await this.readOne(mapPath(key));
        if(verified.payload!==JSON.stringify(record))throw Error('Die Übernahme ist unvollständig. Original bleibt erhalten.');
        found.set(key,verified)
      }
    }
    const ids=[...new Set([...(legacy?expected.keys():order),...found.keys()])].filter(key=>found.has(key));
    for(const key of order)if(!found.has(key)&&!this.hidden.has(key)&&!legacy)this.warnings.push('Karte fehlt auf diesem Gerät. '+key);
    const settings=settingsOf(cfg);
    this.settings=JSON.stringify(settings);
    this.settingsRaw=raw;
    if(!cfg.konzeptkartenStorage){
      const next=JSON.stringify(settings,null,2)+'\n';
      if(exists)await this.replace(this.config,raw,next);
      else{
        if(await this.io.exists(this.config))throw Error('Einstellungen wurden inzwischen angelegt.');
        await this.plugin.saveData(settings)
      }
      this.settingsRaw=await this.io.read(this.config);
      if(JSON.stringify(JSON.parse(this.settingsRaw))!==this.settings)throw Error('Einstellungen konnten nicht geprüft werden.')
    }
    const {konzeptkartenStorage,...data}=settings;
    const preferred=legacy?cfg.active:local.active;
    data.active=found.has(preferred)?preferred:ids[0];
    data.maps=ids.map(key=>found.get(key).map);
    const versions=ids.flatMap(key=>found.get(key).versions);
    if(versions.length)data.versions=versions;
    for(const [key,{map,versions,revision,raw}] of found){
      migrate(map);
      this.entries.set(key,{revision,raw,payload:JSON.stringify({map,versions})})
    }
    this.rememberDevice(data.active,ids);
    return data
  }
  rememberDevice(active,order){
    const value=JSON.stringify({active,order});
    if(value===this.device)return;
    this.app.saveLocalStorage(LOCAL_KEY,{active,order});this.device=value
  }
  snapshot(data){
    const docs=recordsOf(data),payloads=new Map();
    for(const [key,record] of docs)payloads.set(key,JSON.stringify(record));
    return {active:data.active,payloads,settings:JSON.stringify(settingsOf(data))}
  }
  async write(snapshot){
    const errors=this.errors=new Map();
    for(const [key,payload] of snapshot.payloads){
      const old=this.entries.get(key);
      if(old?.payload===payload){this.recovered.delete(key);continue}
      const path=mapPath(key),revision=(old?.revision||0)+1;
      let next;
      try{
        const parents=await reconciliation.ancestry(old);
        try{if(!this.keys.has(key))await this.pinBaseline(key,old,parents)}
        catch(e){
          const warning='Offline-Sicherung prüfen · '+key+' · '+e.message;
          if(!this.warnings.includes(warning)){this.warnings.push(warning);new Notice(warning,9000)}
        }
        const plain=encodeDocument(payload,revision,parents);
        next=this.keys.has(key)?await locker.seal(plain,this.keys.get(key)):plain;
        if(old)await this.replace(path,old.raw,next);
        else await this.create(path,next);
        this.entries.set(key,{revision,raw:next,payload,history:reconciliation.history(old,parents[0],parents)});this.recovered.delete(key)
      }catch(e){
        let recovery=this.recovered.get(key);
        try{
          if(recovery?.payload!==payload){
            if(this.keys.has(key)&&!next)throw Error('Verschlüsselte Kopie nicht verfügbar.');
            const copy=await this.backup(next||payload,'lokal-'+key);
            this.recovered.set(key,recovery={payload,copy})
          }
          if(old&&this.plugin.incoming&&e.message.startsWith('Extern geändert.')){
            this.plugin.incoming.add(path);this.plugin.scheduleRead()
          }
          errors.set(key,e.message+' Lokaler Stand gesichert unter '+recovery.copy)
        }catch(failure){
          errors.set(key,e.message+' Keine Sicherung möglich. '+failure.message)
        }
      }
    }
    if(snapshot.settings!==this.settings){
      const next=JSON.stringify(JSON.parse(snapshot.settings),null,2)+'\n';
      try{
        await this.replace(this.config,this.settingsRaw,next);
        this.settingsRaw=next;this.settings=snapshot.settings
      }catch(e){errors.set(null,'Einstellungen konnten nicht gespeichert werden. '+e.message)}
    }
    this.rememberDevice(snapshot.active,[...snapshot.payloads.keys()]);
    if(errors.size)throw Error([...errors.values()].join('\n'))
  }
}

class Karten extends Plugin {
  async onload(){
    this.pending=Promise.resolve();
    this.storage=new MapStorage(this);
    try{this.data=await this.storage.open()}
    catch(e){new Notice('Konzeptkarten konnte nicht starten. '+e.message,0);throw e}
    if(this.storage.legacyBackup)new Notice('Übernahme geprüft. '+this.data.maps.length+' Karten im Ordner '+MAP_DIR+'. Original gesichert.',8000);
    if(this.storage.warnings.length)new Notice(this.storage.warnings.join('\n'),0);
    this.preferences=preferences(this,require('obsidian'));
    presenter.register(this,ItemView,{el,btn,noteText,id,title,noteTitle});
    this.registerView(TYPE,leaf=>new MapView(leaf,this));
    const {Menu,Platform}=require('obsidian');
    this.watchMaps();
    if(this.app.workspace.on)this.registerEvent(this.app.workspace.on('active-leaf-change',leaf=>{
      if(leaf?.view instanceof MapView)leaf.view.activateMap()
    }));
    this.lifecycle=lifecycle(this,{mapPath,encodeDocument,validateDocument,blank:name=>{const m=blank(name);migrate(m);return m}});
    this.navigation=registerNavigation(this,{Menu,Platform,ItemView,setIcon,FuzzySuggestModal,Notice,mapPath,Modal,id});
    discussion.init(this,Notice);
    this.app.workspace.onLayoutReady?.(()=>{
      if(this.stopped)return;
      this.pages=new PageMirror(this,{title,noteText,styleFor},msg=>new Notice('Seitenabgleich unvollständig.\n'+msg,9000));
      this.pages.schedule()
    });
    archive.queue(this,kit(),Notice)
  }
  // Only watch our canonical documents. A sync engine may emit several events
  // (including delete/create or a temporary file rename) for a single change.
  watchMaps(){
    this.incoming=new Set();this.readWarnings=new Map();this.stopped=false;
    const queue=path=>{
      if(!/^Konzeptkarten\/map-[a-zA-Z0-9_-]{1,128}\.kmap\.json$/.test(path))return;
      this.incoming.add(path);this.scheduleRead()
    };
    for(const event of ['create','modify','delete'])this.registerEvent(this.app.vault.on(event,file=>{
      queue(file.path);
      if(event==='modify'&&(file.extension==='md'||mediaPath(file.path)))archive.queue(this,kit(),Notice)
    }));
    this.registerEvent(this.app.vault.on('rename',(file,old)=>{
      queue(old);queue(file.path);
      this.renameLinks(file,old)
    }));
    const scan=async()=>{
      try{
        const {files}=await this.storage.io.list(MAP_DIR);
        for(const m of this.data.maps)queue(mapPath(m.id));
        for(const path of files)queue(path)
      }catch(e){new Notice(uiText('Kartenordner nicht lesbar. ')+e.message)}
    };
    this.scanMaps=scan;
    this.offline=this.resumeOffline=globalThis.window?.navigator?.onLine===false;
    if(globalThis.window)for(const event of ['offline','online']){
      this.registerDomEvent?.(window,event,()=>{
        if(this.stopped)return;
        this.offline=event==='offline';
        for(const v of this.views())v.updateStorageStatus();
        if(!this.offline){
          this.resumeOffline=false;this.storage.seeds.clear();
          return scan()
        }
      })
    }
  }
  onunload(){
    this.stopped=true;clearTimeout(this.pages?.timer);clearTimeout(this.archiveTimer);for(const v of this.views()){v.keepDraft();v.chat?.abort?.abort()}clearTimeout(this.readTimer);this.incoming?.clear()
  }
  views(){
    return (this.app.workspace.getLeavesOfType?.(TYPE)||[]).map(l=>l.view).filter(v=>v instanceof MapView&&v.area?.isConnected)
  }
  scheduleRead(delay=25){
    if(this.stopped||this.readTimer||this.reading||this.resolving||!this.incoming.size)return;
    this.readTimer=setTimeout(()=>{this.readTimer=null;this.readChanges()},delay)
  }
  async readChanges(){
    if(this.stopped||this.reading||this.resolving)return;
    this.reading=true;
    try{
      for(const path of [...this.incoming]){
        if(this.stopped||this.resolving||this.writing||this.views().some(v=>v.deferRefresh()))break;
        this.incoming.delete(path);
        const key=path.slice(MAP_DIR.length+5,-'.kmap.json'.length);
        const baseline=this.storage.entries.get(key);
        try{
          const entry=await this.storage.readOne(path);
          // Never apply a read that raced a newer event or a local save.
          if(this.stopped)return;
          if(this.incoming.has(path))continue;
          if(this.writing||baseline!==this.storage.entries.get(key)||this.views().some(v=>v.deferRefresh())){
            this.incoming.add(path);break
          }
          if(!await this.lifecycle.incoming(entry,key)&&!await this.mergeIncoming(key,path,baseline,entry))this.acceptMap(entry,path);
          this.readWarnings.delete(path);
          this.storage.warnings=this.storage.warnings.filter(w=>!w.startsWith(path+' · ')&&w!=='Karte fehlt auf diesem Gerät. '+key)
        }catch(e){
          if(this.stopped)return;
          if(this.incoming.has(path))continue;
          // After a sync client has replaced or removed a file, keep a durable
          // copy of the previous revision even if the user restarts immediately.
          let detail='';
          if(baseline&&baseline===this.storage.entries.get(key)){
            try{
              baseline.copy??=await this.storage.backup(baseline.raw,'vor-abweichung-'+key);
              detail=' Vorheriger Stand gesichert unter '+baseline.copy
            }catch(failure){detail=' Vorheriger Stand konnte nicht gesichert werden. '+failure.message}
          }
          if(this.stopped||this.incoming.has(path))continue;
          const warning=path+' · '+e.message+detail;
          if(this.readWarnings.get(path)!==warning)new Notice('Karte bleibt lokal geöffnet. '+warning,9000);
          this.readWarnings.set(path,warning)
        }
      }
    }finally{
      this.reading=false;
      if(!this.stopped){
        this.navigation?.refresh();
        for(const v of this.views())v.updateStorageStatus();
        this.scheduleRead(this.views().some(v=>v.deferRefresh())?300:50)
      }
    }
  }
  async mergeIncoming(key,path,old,entry){
    if(!old||old.raw===entry.raw)return false;
    if(this.storage.keys.has(key)&&entry.revision<=old.revision)throw Error('Geschützte Karte hat einen abweichenden Stand.');
    const current=()=>JSON.stringify(recordsOf(this.data).get(key));
    const local=current(),base=await reconciliation.common(old,entry,local,digest=>this.storage.offlinePayload(key,digest));
    const changed=()=>this.stopped||this.writing||this.incoming.has(path)||this.storage.entries.get(key)!==old||
      this.views().some(v=>v.deferRefresh())||current()!==local;
    if(changed()){this.incoming.add(path);throw Error('Stand erneut prüfen.')}
    if(!base)return false;
    const result=reconciliation.merge(JSON.parse(base),JSON.parse(local),entry);
    // LiveSync may already have applied the complete three-way merge without
    // changing the revision. Accept only the verified result and do not echo it.
    const payload=JSON.stringify(result);
    let accepted=entry;
    if(entry.payload!==payload||entry.revision<old.revision){
      const revision=Math.max(old.revision,entry.revision)+1;
      const parents=await reconciliation.ancestry(entry);
      const other=await reconciliation.hash(old.raw);
      if(!parents.includes(other))parents.splice(1,0,other);
      const plain=encodeDocument(payload,revision,parents);
      const raw=this.storage.keys.has(key)?await locker.seal(plain,this.storage.keys.get(key)):plain;
      if(changed()){this.incoming.add(path);throw Error('Stand erneut prüfen.')}
      // Compare and replace only the exact remote file that we inspected.
      await this.storage.replace(path,entry.raw,raw);
      if(this.stopped||this.writing||this.storage.entries.get(key)!==old||current()!==local||this.views().some(v=>v.deferRefresh())){
        this.incoming.add(path);throw Error('Stand erneut prüfen.')
      }
      const history=reconciliation.history(old,other,parents);
      history.set(parents[0],entry.payload);
      accepted={...result,revision,raw,history}
    }
    this.acceptMap(accepted,path,true);
    this.storage.recovered.delete(key);
    if(this.storage.errors?.delete(key))this.storageStatus([...this.storage.errors.values()].join('\n')||null);
    if(accepted!==entry)new Notice('Getrennte Änderungen zusammengeführt · '+result.map.name);
    return true
  }
  acceptMap(entry,path,reviewed=false){
    const {map,versions,revision,raw}=entry,key=map.id;
    const old=this.storage.entries.get(key);
    if(old?.raw===raw)return;
    const data=this.data,index=data.maps.findIndex(m=>m.id===key);
    if(index<0&&data.maps.some(m=>m.id.toLowerCase()===key.toLowerCase()))throw Error('Doppelte Karten-ID.');
    if(index>=0&&!reviewed){
      const local=JSON.stringify({map:data.maps[index],versions:(data.versions||[]).filter(v=>v.map===key)});
      if(!old||local!==old.payload||this.storage.recovered.has(key))
        throw Error('Lokale Änderungen vorhanden. Beide Stände separat prüfen.');
      if(revision<=old.revision){
        const prior=JSON.parse(old.raw);
        if(revision<old.revision||entry.payload!==JSON.stringify({map:prior.map,versions:prior.versions}))
          throw Error('Ältere oder abweichende Revision. Beide Stände separat prüfen.')
      }
    }
    migrate(map);
    const payload=JSON.stringify({map,versions});
    const next={revision,raw,payload,history:entry.history};
    if(!reviewed&&old?.payload===payload){this.storage.entries.set(key,next);return}
    const previous=data.maps[index],prevVersions=data.versions;
    if(index<0)data.maps.push(map);else data.maps[index]=map;
    const history=[...(data.versions||[]).filter(v=>v.map!==key),...versions];
    if(history.length||data.versions)data.versions=history;
    try{
      for(const v of this.views())v.refreshMap(key);
      if(index<0)this.storage.rememberDevice(data.active,data.maps.map(m=>m.id));
      this.storage.entries.set(key,next);this.pages?.schedule()
    }catch(error){
      if(index<0)data.maps.pop();else data.maps[index]=previous;
      if(prevVersions)data.versions=prevVersions;else delete data.versions;
      for(const v of this.views())v.draw();
      throw error
    }
  }
  renameLinks(file,old){
      let changed=false;
      for(const m of [...this.data.maps,...(this.data.versions||[]).map(v=>v.state)])for(const n of m.nodes)for(const field of ['path','image','document'])if(n[field]===old||n[field]?.startsWith(old+'/')){
        n[field]=file.path+n[field].slice(old.length);changed=true
      }
      if(changed){
        this.save();for(const l of this.app.workspace.getLeavesOfType(TYPE))if(l.view instanceof MapView){
          l.view.stacks?.clear();l.view.undo=[];l.view.redo=[];l.view.draw()
        }
      }
  }
  localRecord(key){
    if(this.stopped||this.writing||this.reading||this.views().some(v=>v.model||v.tracking||v.editing||
      v.naming||v.busy||v.noteTimer||v.drawingFrame||v.playback||v.preview||v.binding||v.connect))
      throw Error('Bitte die aktuelle Bearbeitung abschließen und den Vergleich erneut öffnen.');
    const record=recordsOf(this.data).get(key);
    if(!record)throw Error('Karte nicht mehr geöffnet.');
    return JSON.stringify(record)
  }
  async previewConflict(key){
    if(this.storage.keys.has(key)||this.storage.hidden.has(key))throw Error('Geschützten Stand getrennt sichern.');
    await this.pending;
    const local=this.localRecord(key),entry=await this.storage.readOne(mapPath(key));
    if(this.localRecord(key)!==local)throw Error('Die geöffnete Karte hat sich geändert. Bitte erneut vergleichen.');
    if(this.storage.entries.get(key)?.raw===entry.raw)throw Error('Die Datei entspricht wieder dem letzten Stand. Bitte erneut speichern.');
    return {key,local,entry}
  }
  async keepBoth({key,local,entry}){
    if(this.resolving)throw Error('Eine Kopie wird bereits erstellt.');
    this.resolving=true;
    const path=mapPath(key),fork=id(),target=mapPath(fork);
    const check=async()=>{
      const disk=await this.storage.readOne(path);
      if(disk.raw!==entry.raw||this.localRecord(key)!==local)
        throw Error('Eine der Fassungen hat sich geändert. Bitte erneut vergleichen.');
      return disk
    };
    let created=false;
    try{
      await check();
      const record=JSON.parse(local);
      function rekey(map){
        map.id=fork;map.name+=' · lokale Kopie';
        for(const n of map.nodes)if(n.linkedMap===key)n.linkedMap=fork
      }
      rekey(record.map);
      for(const v of record.versions){v.map=fork;v.id=id();rekey(v.state)}
      // Create and verify a separate file before retiring any local state.
      const raw=encodeDocument(JSON.stringify(record),1);
      await this.storage.create(target,raw);created=true;
      const disk=await check();
      this.acceptMap({...record,raw,revision:1},target);
      this.acceptMap(disk,path,true);
      this.storage.recovered.delete(key);this.readWarnings.delete(path);
      if(this.storage.errors?.delete(key))this.storageStatus([...this.storage.errors.values()].join('\n')||null);
      for(const v of this.views())v.updateStorageStatus();
      new Notice('Die Vault-Datei ist geöffnet. „'+record.map.name+'“ findest du in der Kartenauswahl.')
    }catch(error){
      if(created){
        this.incoming.add(target);
        throw Error(error.message+' Die lokale Kopie liegt bereits unter '+target)
      }
      throw error
    }finally{
      this.resolving=false;this.scheduleRead()
    }
  }
  storageInfo(){
    const modal=new Modal(this.app),box=modal.contentEl;
    modal.setTitle(uiText('Kartenspeicher'));
    if(this.offline)el(box,'p',null,uiText('Offline · Du arbeitest lokal. Sobald die Verbindung zurückkehrt, prüft Konzeptkarten den Kartenordner erneut. Den Upload übernimmt dein Sync-Dienst.'));
    const active=this.data.active;
    el(box,'p',null,uiText('Die Dateien liegen im Vault. Neuere Kartendateien werden nach einer Eingabe automatisch geladen. Für den Transport zwischen Geräten ist ein separater Sync-Dienst erforderlich.'));
    for(const text of [...this.storage.warnings,...this.readWarnings.values(),this.storageError].filter(Boolean))el(box,'p','storageproblem',text);
    for(const m of this.data.maps){
      const row=el(box,'div','storageitem');
      const revision=this.storage.entries.get(m.id)?.revision;
      el(row,'strong',null,m.name+(active===m.id?' · geöffnet':''));
      el(row,'small',null,revision?uiText('Stand ')+revision:uiText('Noch nicht gespeichert'));
      el(row,'code',null,mapPath(m.id));
      if(this.readWarnings.has(mapPath(m.id))||this.storage.recovered.has(m.id))btn(row,uiText('Stände vergleichen'),async()=>{
        try{
          const preview=await this.previewConflict(m.id),local=JSON.parse(preview.local),disk=preview.entry;
          modal.close();
          showComparison(this.app,local.map,disk.map,[uiText('Hier geöffnet'),uiText('Datei im Vault')],{
            detail:'Die Vault-Datei bleibt an ihrem Ort ('+disk.versions.length+' Versionen). Der geöffnete Stand wird als eigene Karte gesichert ('+local.versions.length+' Versionen). Beide verweisen auf dieselben Markdown-Seiten.',
            run:()=>this.keepBoth(preview)
          })
        }catch(e){new Notice('Vergleich nicht möglich. '+e.message)}
      })
    }
    el(box,'p',null,uiText('Sicherungsordner im Vault'));
    el(box,'code','storagepath',this.storage.base+'/recovery');
    if(this.storageError)btn(box,uiText('Speichern erneut versuchen'),async()=>{modal.close();await this.save();this.storageInfo()})
    modal.open()
  }
  storageStatus(error){
    const changed=this.storageError!==error;
    this.storageError=error;
    if(changed&&error)new Notice(uiText('Karte nicht vollständig gespeichert. ')+error,12000);
    if(changed)for(const l of this.app.workspace.getLeavesOfType?.(TYPE)||[])l.view?.updateStorageStatus?.()
  }
  save(){
    // Capture only committed UI state. Later edits can supersede a queued
    // snapshot but can never alter an in-flight write.
    try{
      const current=this.data.maps.find(m=>m.id===this.data.active);
      if(current)keepLegacyBends(current);
      this.queued=this.storage.snapshot(this.data)
    }
    catch(e){this.storageStatus(e.message);return this.pending}
    this.navigation?.refresh();
    if(this.writing)return this.pending;
    this.writing=true;
    this.pending=this.pending.then(async()=>{
      try{
        while(this.queued){
          const snapshot=this.queued;this.queued=null;
          try{await this.storage.write(snapshot);this.pages?.schedule();this.storageStatus(null);archive.queue(this,kit(),Notice)}
          catch(e){this.storageStatus(e.message)}
        }
      }finally{this.writing=false}
    });
    return this.pending
  }
  show(){
    return this.openingEditor??=this.openEditor().finally(()=>{this.openingEditor=null})
  }
  async openMapTab(key){
    const w=this.app.workspace;
    if(!this.data.maps.some(m=>m.id===key))return;
    // Reuse an existing editor to avoid competing histories of the same map.
    let leaf=w.getLeavesOfType(TYPE).find(l=>l.view?.mapId===key);
    if(!leaf){
      leaf=w.getLeaf('tab');
      await leaf.setViewState({type:TYPE,state:{mapId:key},active:true});
      if(leaf.view instanceof MapView&&leaf.view.mapId!==key)await leaf.view.setState({mapId:key})
    }
    await w.revealLeaf(leaf);
    if(leaf.view instanceof MapView){leaf.view.activateMap();leaf.view.focus()}
  }
  async openEditor(){
    const w=this.app.workspace,leaves=w.getLeavesOfType(TYPE);
    let l=leaves.find(l=>l.view?.mapId===this.data.active)||leaves[0];
    if(!l){l=w.getLeaf('tab');await l.setViewState({type:TYPE,active:true})}
    await w.revealLeaf(l);
    if(!(l.view instanceof MapView))return;
    const v=l.view;
    if(v.clipAllowed()&&!v.live&&!v.side?.contains(v.contentEl.ownerDocument.activeElement))v.focus();
    return v
  }
}
module.exports=Karten;
