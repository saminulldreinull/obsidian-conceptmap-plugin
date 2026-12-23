'use strict';
const {uiText:t}=require('./locale');
const graph=require('./graph');
const {definition}=require('./lesson');
const sections={outline:['list-tree','Canvas-Gliederung'],paths:['route','Pfad-Explorer'],lint:['list-checks','Canvas-Linter']};
function state(v){
 if(v.graphState?.map!==v.m)v.graphState={map:v.m,collapsed:new Set(),query:'',tab:'tree'};
 return v.graphState
}
function active(v){
 const s=v.graphState;
 if(!v.playback&&s?.map===v.m&&sections[v.panel]&&s.panel===v.panel)return s
}
// The hovered row may reveal a folded node, but it never becomes the target
// of Delete, a modifier click or an edit on a different row.
function endPeek(v,paint=true){
 const s=v.graphState;
 if(!s)return;
 clearTimeout(s.timer);clearTimeout(s.exit);
 const peek=s.peek;
 if(!peek)return;
 s.peek=null;
 if(s.map!==v.m||v.playback||v.sel!==peek.id||v.activeFrame!==peek.frame)return;
 Object.assign(v,peek.base);s.reveal=peek.reveal;
 if(!paint)return;
 v.paint();v.transform();v.quick();
 mark(v,v.side)
}
function mark(v,root){
 const picked=v.pickedKeys();
 for(const row of root.querySelectorAll('[data-object]')){
  const on=picked.has(row.dataset.object)||v.activeFrame===row.dataset.object;
  row.classList.toggle('kk-current',on);
  row.querySelector('.kk-objectname')?.setAttribute('aria-pressed',String(on))
 }
}
function leave(v,next){
 endPeek(v,false);
 const s=active(v);
 if(!s||v.panel===next)return;
 if(v.panel==='paths'&&s.before&&s.highlight){
  const {ox,oy,z}=s.before;
  Object.assign(v,{ox,oy,z})
 }
 if(!sections[next]&&s.origin){
  const orig=s.origin;s.origin=null;
  if(!s.committed&&v.pickedKeys().size===orig.keys.length&&orig.keys.every(k=>v.pickedKeys().has(k))){
   v.spotlight=orig.focus;v.hand=orig.hand;
   if(orig.focus)Object.assign(v,{ox:orig.ox,oy:orig.oy,z:orig.z})
  }
 }
}
function render(v,ui){
 const {el,btn,body,icon,title,styleFor}=ui,m=v.m,s=state(v);
 if(s.panel!==v.panel){s.panel=v.panel;s.highlight=null;s.reveal=null;s.index=0}
 const g=graph.index(m,title,styleFor);
 const tabsLabel=t('Karte erkunden');
 const tabs=el(body,'nav','graphnav');tabs.setAttribute('aria-label',tabsLabel);
 for(const [key,[symbol,label]] of Object.entries(sections)){
  const b=icon(tabs,symbol,t(label),()=>v.openLab(key));
  b.setAttribute('aria-pressed',String(key===v.panel));
  el(b,'small',null,t(({outline:'Baum',paths:'Pfade',lint:'Prüfen'})[key]))
 }
 function expand(ids){
  const keys=new Set(ids);
  for(const id of ids){
   const edge=g.edges.get(id)?.e;
   if(edge){keys.add(edge.a);keys.add(edge.b)}
   const pin=m.pins.find(p=>p.id===id);
   if(pin?.anchor){
    keys.add(pin.anchor);const anchor=g.edges.get(pin.anchor)?.e;
    if(anchor){keys.add(anchor.a);keys.add(anchor.b)}
   }
  }
  return keys
 }
 function show(ids,{highlight=false,frame=false,select=false,fit=false,peek=false}={}){
  if(v.m!==m||v.editing||v.busy||v.tracking||v.playback||!body.isConnected)return;
  if(peek){
   if(s.peek?.key===ids[0])return;
   const {ox,oy,z,lastFit,singleKey,batch,activeFrame}=v;
   const base=s.peek?.base||{ox,oy,z,lastFit,singleKey,batch,activeFrame};
   s.peek={base,reveal:s.peek?s.peek.reveal:s.reveal,key:ids[0],id:frame?null:ids[0],frame:frame?ids[0]:null};
   v.singleKey=s.peek.id;v.batch=null;v.activeFrame=s.peek.frame
  }else if(select){
   clearTimeout(s.timer);clearTimeout(s.exit);s.peek=null;s.committed=true
  }
  s.reveal=expand(ids);
  s.highlight=highlight?new Set(s.reveal):null;
  if(select&&!peek){v.sel=frame?null:ids[0];if(frame)v.activeFrame=ids[0]}
  v.paint();
  if(peek){v.returnFloatingTools();v.tools.hidden=true}
  else v.quick();
  const box=v.shotBox([...s.reveal]);
  if(box){
   if(fit||box.w*v.z>v.area.clientWidth-65||box.h*v.z>v.area.clientHeight-85||v.z<.42)v.fit(box);
   else v.reveal(box)
  }else v.transform();
  if(select)mark(v,body)
 }
 const api={...ui,show,g,s,m};
 if(v.panel==='outline')outline(v,api);
 if(v.panel==='paths')explorer(v,api);
 if(v.panel==='lint')lint(v,api)
}
function outline(v,ui){
 const {el,btn,body,icon,field,normQuery,title,show,s,g,m}=ui;
 const head=el(body,'div','graphsearch');
 const input=field(t('Objekte und Verbindungen suchen'),s.query,head);input.type='search';
 const filters=el(head,'div','graphfilters');
 const list=el(body,'div','graphlist');
 const children=graph.children(m);
 const editable=!v.preview&&!v.model;
 const status=el(head,'small','graphstatus');status.setAttribute('role','status');
 const tabs=[];
 let dragging;
 const restore=()=>endPeek(v);
 list.onpointerleave=restore;
 list.addEventListener('wheel',restore,{passive:true});
 body.addEventListener('focusin',e=>{if(!e.target.closest('.kk-objectname'))restore()});
 const clear=()=>{restore();dragging=null;list.querySelector('.kk-dropinto')?.classList.remove('kk-dropinto')};
 function drop(row,parent){
  row.ondragover=e=>{
   if(!dragging||dragging===parent)return;
   e.preventDefault();e.stopPropagation();if(e.dataTransfer)e.dataTransfer.dropEffect='move';
   row.classList.add('kk-dropinto')
  };
  row.ondragleave=e=>{if(!row.contains(e.relatedTarget))row.classList.remove('kk-dropinto')};
  row.ondrop=e=>{
   if(!dragging)return;
   e.preventDefault();e.stopPropagation();
   const n=dragging;clear();
   const error=graph.move(v,n,parent,ui);
   if(error)status.textContent=error
  }
 }
 function edit(row,o,prop,label){
  clear();
  const old=prop==='alias'?title(o):o[prop]||'';
  const form=el(row,'div','outlineedit');
  const text=el(form,'textarea');text.setAttribute('aria-label',label);text.value=old;
  const source=row.querySelector('.kk-objectname');
  const cancel=()=>{s.drafts?.delete(o.id);form.remove();row.draggable=prop==='alias';source?.focus({preventScroll:true})};
  const drafts=s.drafts??=new Map();
  if(drafts.has(o.id))text.value=drafts.get(o.id);
  text.oninput=()=>{if(text.value===old)drafts.delete(o.id);else drafts.set(o.id,text.value)};
  text.placeholder=prop==='label'?t('Beziehung beschriften'):label;
  const save=()=>{
   if(!form.isConnected||v.m!==m||v.busy||v.tracking||v.model||v.preview||v.playback)return;
   const value=text.value.trim();
   if(value===old)return cancel();
   if(!value&&(prop==='name'||prop==='text')){
    status.textContent=t('Bitte einen Text eingeben.');text.setAttribute('aria-invalid','true');text.focus();return
   }
   drafts.delete(o.id);s.feedback=t('Änderung übernommen · Rückgängig mit ⌘ Z');
   v.remember();
   if(!value&&prop==='alias')delete o.alias;else o[prop]=value;
   v.save()
  };
  text.onkeydown=e=>{
   e.stopPropagation();if(e.isComposing)return;
   if(e.key==='Escape'){e.preventDefault();cancel()}
   else if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();save()}
  };
  row.draggable=false;
  icon(form,'check',t('Speichern'),save);icon(form,'x',t('Abbrechen'),cancel);
  text.focus();text.select()
 }
 function actions(row,n,siblings){
  const menu=el(row,'div','outlineedit');
  const select=el(menu,'select','labfield');select.setAttribute('aria-label',t('Übergeordnetes Thema'));
  el(select,'option',null,t('Oberste Ebene')).value='';
  for(const x of m.nodes)if(x.id!==n.id)el(select,'option',null,title(x)).value=x.id;
  select.value=n.parent||'';
  icon(menu,'check',t('Thema verschieben'),()=>{
   const error=graph.move(v,n,g.nodes.get(select.value),ui);
   if(error)status.textContent=error;else menu.remove()
  });
  menu.onkeydown=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();menu.remove();row.querySelector('.kk-objectname')?.focus()}};
  const i=siblings.indexOf(n);
  for(const [delta,symbol,label] of [[-1,'arrow-up','Nach oben'],[1,'arrow-down','Nach unten']]){
   const b=icon(menu,symbol,t(label),()=>{
    if(!menu.isConnected||v.m!==m||v.preview||v.model)return;
    const ordered=siblings.slice();ordered.splice(i,1);ordered.splice(i+delta,0,n);
    s.feedback=t('Reihenfolge geändert')+' · '+t('Rückgängig mit ⌘ Z');
    v.remember();ordered.forEach((item,j)=>item.outlineOrder=j);v.save()
   });
   b.disabled=!siblings[i+delta]
  }
  icon(menu,'x',t('Abbrechen'),()=>menu.remove())
 }
 function add(o,prop,label,detail,depth=0){
  const row=el(list,'div','objectrow');
  const node=prop==='alias',frame=prop==='name';
  row.dataset.object=o.id;row.style.setProperty('--level',Math.min(depth,6));
  row.classList.toggle('kk-current',(frame?v.activeFrame:v.sel)===o.id);
  if(node&&children.has(o.id)){
   const folded=s.collapsed.has(o.id);
   const button=icon(row,folded?'chevron-right':'chevron-down',t(folded?'Aufklappen':'Einklappen'),()=>{
    if(folded)s.collapsed.delete(o.id);else s.collapsed.add(o.id);draw()
   });
   button.setAttribute('aria-expanded',String(!folded))
  }else el(row,'span','objectmark',node?'·':frame?'▢':prop==='label'?'⤷':'✎');
  const focus=(peek=false)=>show([o.id],{select:true,frame,peek});
  const b=btn(row,'',e=>{
   if(node&&(e.shiftKey||e.metaKey||e.ctrlKey)){clear();v.toggleKey(o.id);return}
   focus()
  },label);
  b.classList.add('kk-objectname');
  if(detail)el(b,'small',null,detail);
  el(b,'span',null,label);
  if(node&&g.adj.get(o.id)?.length)el(row,'small','edgecount',g.adj.get(o.id).length);
  row.onpointerenter=e=>{
   clearTimeout(s.timer);clearTimeout(s.exit);
   if(dragging||e.buttons||e.shiftKey||e.metaKey||e.ctrlKey||e.pointerType==='touch'){restore();return}
   s.timer=setTimeout(()=>{
    if(row.isConnected&&!dragging&&!list.querySelector('.kk-outlineedit')&&!v.tracking)focus(true)
   },110)
  };
  row.onpointerleave=()=>{clearTimeout(s.timer);s.exit=setTimeout(restore,130)};
  b.onfocus=()=>{if(b.matches(':focus-visible'))focus(true)};
  b.onblur=restore;
  if(!editable)return;
  const editor=()=>{if(!row.querySelector('.kk-outlineedit'))edit(row,o,prop,label)};
  if(s.drafts?.has(o.id))el(row,'small','draftmark',t('Entwurf'));
  icon(row,'pencil',t('Bearbeiten'),editor);b.ondblclick=editor;
  if(!node)return;
  icon(row,'corner-down-right',t('Thema verschieben'),()=>{
   if(!row.querySelector('.kk-outlineedit'))actions(row,o,children.get(g.nodes.has(o.parent)?o.parent:null))
  });
  row.draggable=true;
  row.ondragstart=e=>{
   restore();dragging=o;
   e.dataTransfer?.setData('application/x-konzeptkarten-node',o.id);
   if(e.dataTransfer)e.dataTransfer.effectAllowed='move'
  };
  row.ondragend=clear;drop(row,o)
 }
 function draw(){
  clear();list.replaceChildren();const q=normQuery(s.query);
  for(const b of tabs)b.setAttribute('aria-pressed',String(b.dataset.tab===s.tab));
  const match=label=>!q||normQuery(label).includes(q);
  if(s.tab==='tree'){
   if(editable)drop(el(list,'div','rootdrop',t('Zum Lösen hierher ziehen')),null);
   const todo=(children.get(null)||[]).map(n=>[n,0]).reverse(),seen=new Set();
   while(todo.length){
    const [n,d]=todo.pop();if(seen.has(n.id))continue;seen.add(n.id);
    const relation=g.adj.get(n.id).find(x=>x.e.tree&&x.e.b===n.id)?.e;
    const detail=relation?.label?graph.arrow(g.edges.get(relation.id).ends)+' '+relation.label:'';
    if(match(title(n)+' '+detail))add(n,'alias',title(n),detail,q?0:d);
    if(q||!s.collapsed.has(n.id))for(const child of [...children.get(n.id)||[]].reverse())todo.push([child,d+1])
   }
   for(const [arr,prop,type] of [[m.frames||[],'name','Frames'],[m.pins,'text','Haftnotizen']]){
    const found=arr.filter(x=>match(x[prop]));
    if(found.length)el(list,'div','labsub',t(type));
    for(const o of found)add(o,prop,o[prop]||t(type))
   }
  }
  if(q||s.tab!=='tree'){
   if(s.tab==='tree')el(list,'div','labsub',t('Verbindungen'));
   for(const {e,ends} of g.edges.values()){
    if(s.tab==='cross'&&e.tree)continue;
    const pair=g.names.get(e.a)+'  '+graph.arrow(ends)+'  '+g.names.get(e.b);
    const label=e.label||t('Ohne Beschriftung');
    if(match(pair+' '+label))add(e,'label',label,pair)
   }
  }
  const total=list.querySelectorAll('[data-object]').length;
  status.textContent=s.feedback||(total?total+' '+t('Objekte'):t('Keine Treffer'));
  s.feedback='';mark(v,list)
 }
 for(const [key,label] of [['tree','Baum'],['links','Alle Pfeile'],['cross','Querverweise']]){
  const b=btn(filters,t(label),()=>{s.tab=key;draw();v.side.scrollTop=0});b.dataset.tab=key;tabs.push(b)
 }
 input.oninput=()=>{s.query=input.value;draw();v.side.scrollTop=0};
 input.addEventListener('keydown',e=>{
  if(e.isComposing)return;
  if(e.key==='Enter')list.querySelector('.kk-objectname')?.click();
  if(e.key==='ArrowDown'){e.preventDefault();list.querySelector('.kk-objectname')?.focus()}
 });
 list.onkeydown=e=>{
  if(!e.target.matches('.kk-objectname')||e.isComposing)return;
  if(e.key==='F2'){e.preventDefault();e.target.ondblclick?.();return}
  if(!['ArrowDown','ArrowUp'].includes(e.key))return;
  e.preventDefault();const rows=[...list.querySelectorAll('.kk-objectname')],i=rows.indexOf(e.target);
  (e.key==='ArrowDown'?rows[i+1]:rows[i-1]||input)?.focus()
 };
 draw()
}
function explorer(v,ui){
 const {body,el,btn,s,g,show,help,icon,normQuery}=ui;
 const picked=[...v.pickedKeys()].filter(key=>g.nodes.has(key));
 if(!g.nodes.has(s.from))s.from='';
 if(!g.nodes.has(s.to))s.to='';
 if(s.seed===null){
  if(picked.length===1){s.from=picked[0];s.to=''}
  if(picked.length===2)[s.from,s.to]=picked;
  s.seed=JSON.stringify(picked)
 }
 const counts=new Map();
 for(const name of g.names.values())counts.set(name,1+(counts.get(name)||0));
 const entries=[...g.names].map(([key,name],i)=>{
  const n=g.nodes.get(key);
  const detail=counts.get(name)>1?[g.names.get(n.parent),n.path,'#'+(i+1)].filter(Boolean).join(' · '):'';
  return {key,name,detail,text:normQuery(name+' '+detail)}
 }).sort((a,b)=>a.name.localeCompare(b.name));
 const field=(key,label)=>require('./concept-choice').choice(body,label,entries,s[key],value=>{
  s[key]=value;s.index=0;search(true)
 },ui);
 const from=field('from','Startkonzept');
 const swap=icon(body,'arrow-down-up',t('Start und Ziel tauschen'),()=>{
  [s.from,s.to]=[s.to,s.from];from(s.from);to(s.to);s.index=0;search(true)
 });
 swap.classList.add('kk-swap');
 const to=field('to','Zielkonzept');
 const check=el(body,'label','directioncheck'),direction=el(check,'input');
 direction.type='checkbox';direction.checked=!!s.directed;
 el(check,'span',null,t('Pfeilrichtung beachten'));
 direction.onchange=()=>{s.directed=direction.checked;s.index=0;search(true)};
 const actions=el(body,'div','pathactions');
 const use=btn(actions,t('Auswahl übernehmen'),()=>{
  [s.from,s.to]=picked;from(s.from);to(s.to);s.index=0;search(true)
 });
 use.hidden=picked.length!==2;
 const reset=btn(actions,t('Zurücksetzen'),()=>{
  s.from=s.to='';from('');to('');s.index=0;search(true);
  if(s.before){const {ox,oy,z}=s.before;Object.assign(v,{ox,oy,z});v.transform()}
 });
 const out=el(body,'div','pathresult');
 let cache,signature;
 function search(repaint){
  out.replaceChildren();
  const next=JSON.stringify([s.from,s.to,s.directed]);
  if(signature!==next){cache=graph.routes(g,s.from,s.to,s.directed);signature=next}
  const {results,truncated}=cache;
  reset.disabled=!s.from&&!s.to;swap.disabled=!s.from&&!s.to;
  use.hidden=picked.length!==2||s.from===picked[0]&&s.to===picked[1];
  if(!results.length){
   if(s.highlight&&s.before){const {ox,oy,z}=s.before;Object.assign(v,{ox,oy,z})}
   s.reveal=s.highlight=null;
   if(repaint){v.paint();v.transform();v.quick()}
   const empty=el(out,'p','labhelp',t(truncated?'Suchgrenze erreicht.':!s.from||!s.to?'Zwei Konzepte auswählen.':
    s.from===s.to?'Zwei verschiedene Konzepte wählen.':s.directed?'Kein Weg in dieser Richtung.':'Keine Verbindung gefunden.'));
   empty.setAttribute('role','status');
   if(s.from&&s.to&&s.from!==s.to&&s.directed&&!truncated&&graph.routes(g,s.from,s.to,false,1).results.length){
    btn(out,t('Auch Gegenrichtung prüfen'),()=>{direction.checked=false;direction.onchange()})
   }
   return
  }
  s.index=Math.min(s.index||0,results.length-1);
  const tabs=el(out,'div','graphfilters');
  function choose(i){
   if(i===s.index)return;
   s.index=i;search(true);
   out.querySelector('[aria-pressed=true]')?.focus({preventScroll:true})
  }
  for(const [i,path] of results.entries()){
   const b=btn(tabs,String(i+1),()=>choose(i),t('Pfad')+' '+(i+1));
   b.setAttribute('aria-pressed',String(i===s.index))
  }
  const route=results[s.index],keys=[...route.nodes,...route.edges];
  s.highlight=s.reveal=new Set(keys);
  if(repaint)show(keys,{highlight:true,fit:true});
  else if(s.fit){
   s.fit=false;
   queueMicrotask(()=>{if(out.isConnected&&active(v)===s)show(keys,{highlight:true,fit:true})})
  }
  el(out,'p','labhelp',t('Pfad')+' '+(s.index+1)+' / '+results.length+' · '+route.edges.length+' '+t(route.edges.length===1?'Verbindung':'Verbindungen')).setAttribute('role','status');
  for(const [i,k] of route.nodes.entries()){
   const node=btn(out,g.names.get(k),()=>{const r=v.rect.get(k);if(r)v.fit(r)});
   node.classList.add('kk-pathnode');
   if(i===route.edges.length)break;
   const {e,ends}=g.edges.get(route.edges[i]);
   const arrow=graph.arrow(ends,e.a!==k);
   const b=btn(out,({ '→':'↓','←':'↑','↔':'↕','—':'│' })[arrow]+'   '+(e.label||t(e.tree?'Unterthema':'Ohne Beschriftung')),()=>{
    const r=v.shotBox([e.a,e.id,e.b]);if(r)v.fit(r)
   });
   b.classList.add('kk-pathverb')
  }
  btn(out,t('Gesamten Pfad zeigen'),()=>show(keys,{highlight:true,fit:true}));
  el(out,'p','labhelp',t(truncated?'Suchgrenze erreicht.':'Bis zu fünf kurze Wege ohne Schleifen.'))
 }
 search(false);
 help(t('Linien ohne Spitze gelten in beiden Richtungen.'))
}
function lint(v,{m,body,btn,el,g,s,show,field,normQuery,icon}){
 const top=el(body,'div','linttop');
 const search=field(t('Hinweise filtern'),s.lintQuery,top);search.type='search';
 const refresh=icon(top,'refresh-cw',t('Erneut prüfen'),()=>{s.highlight=s.reveal=null;v.draw()});
 const options=el(body,'label','directioncheck'),tree=el(options,'input');
 tree.type='checkbox';tree.checked=s.parentLabels!==false;
 el(options,'span',null,t('Fehlende Elternbeschriftungen einbeziehen'));
 const status=el(body,'p','labhelp');status.setAttribute('role','status');
 const list=el(body,'div','lintlist');
 const defined=new Set(),drafts=s.lintDrafts??=new Map();
 let issues=graph.lint(g),scanning=true;
 options.hidden=!issues.some(i=>i.rule==='labels'&&g.edges.get(i.ids[0])?.e.tree);
 function repair(parent,issue,row){
  const id=issue.ids[0],isLabel=issue.rule==='labels';
  const object=isLabel?g.edges.get(id)?.e:g.nodes.get(id),prop=isLabel?'label':'deckDefinition';
  const label=t(isLabel?'Beziehung beschriften':'Definition für den Vortrag');
  const action=icon(parent,'pencil',label,()=>{
   if(!parent.isConnected||parent.querySelector('textarea'))return;
   row.click();
   const form=el(parent,'div','outlineedit'),input=el(form,'textarea');
   input.placeholder=label;input.setAttribute('aria-label',label);
   input.value=drafts.get(id)||'';input.oninput=()=>drafts.set(id,input.value);
   const cancel=()=>{drafts.delete(id);form.remove();action.focus()};
   const save=()=>{
    if(!input.isConnected||v.m!==m||v.busy||v.preview||v.model||v.tracking||v.editing||v.playback)return;
    const value=input.value.trim();
    if(!value){input.focus();status.textContent=t('Bitte einen Text eingeben.');return}
    if(object[prop]?.trim()){status.textContent=t('Karte wurde geändert.');return}
    v.remember();object[prop]=value;drafts.delete(id);
    s.highlight=s.reveal=null;s.lintFeedback=t('Änderung übernommen · Rückgängig mit ⌘ Z');
    v.save()
   };
   input.onkeydown=e=>{
    e.stopPropagation();if(e.isComposing)return;
    if(e.key==='Escape'){e.preventDefault();cancel()}
    else if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();save()}
   };
   icon(form,'check',t('Speichern'),save);icon(form,'x',t('Abbrechen'),cancel);
   input.focus()
  })
 }
 function render(termsOnly=false){
  const query=normQuery(search.value);
  const hits=issues.filter(x=>tree.checked||x.rule!=='labels'||!g.edges.get(x.ids[0])?.e.tree);
  let count=0;
  if(!termsOnly)list.replaceChildren();
  else list.querySelector('[data-rule="terms"]')?.remove();
  for(const [rule,label] of graph.rules){
   const rows=hits.filter(x=>x.rule===rule&&normQuery([t(label),x.label,x.detail].join(' ')).includes(query));
   count+=rows.length;
   if(termsOnly&&rule!=='terms'||query&&!rows.length)continue;
   const section=el(list,'details','lintrule');section.dataset.rule=rule;
   section.open=!!query||s.openRules?.has(rule)||false;
   section.ontoggle=()=>{
    if(!section.isConnected||query)return;
    const set=s.openRules??=new Set();if(section.open)set.add(rule);else set.delete(rule)
   };
   const head=el(section,'summary',null,t(label));el(head,'small',null,rule==='terms'&&scanning?'…':rows.length);
   if(rule==='terms'&&scanning)continue;
   if(!rows.length)el(section,'p','labhelp',t('Keine Hinweise in dieser Gruppe.'));
   for(const issue of rows){
    const parent=el(section,'div','lintitem');
    const row=btn(parent,'',()=>{
     show(issue.ids,{highlight:true,select:true,fit:true});
     for(const r of list.querySelectorAll('.kk-current'))r.classList.remove('kk-current');
     row.classList.add('kk-current')
    },issue.label);
    el(row,'span',null,issue.label);el(row,'small',null,issue.detail);
    if(!v.preview&&!v.model&&['labels','terms'].includes(rule))repair(parent,issue,row)
   }
  }
  refresh.disabled=scanning;
  status.textContent=scanning?t('Definitionen werden geprüft …'):
   (s.lintFeedback?s.lintFeedback+' · ':'')+(query?count+' / ':'')+hits.length+' '+t('Hinweise');
  if(!scanning)s.lintFeedback='';
  if(!count&&!scanning)el(list,'p','labhelp',t(query?'Keine Treffer':'Keine Hinweise in dieser Gruppe.'))
 }
 tree.onchange=()=>{s.parentLabels=tree.checked;render()};
 search.oninput=()=>{s.lintQuery=search.value;render()};
 const candidates=issues.filter(i=>i.rule==='terms').map(i=>g.nodes.get(i.ids[0]));
 render();
 async function scan(){
  while(candidates.length&&body.isConnected){
   const n=candidates.pop();
   if(await definition(v,n))defined.add(n.id)
  }
 }
 Promise.all(Array.from({length:Math.min(4,candidates.length)},scan)).then(()=>{
  if(!body.isConnected||v.m!==m)return;
  scanning=false;issues=graph.lint(g,defined);render(true)
 });
 const details=el(body,'details','lintinfo');
 el(details,'summary',null,t('Wie wird geprüft?'));
 el(details,'p','labhelp',t('Prüfvorschläge, keine automatischen Änderungen.'));
 el(details,'p','labhelp',t('Geprüft werden unter anderem Gegenbegriffe, Verneinungen, Kürzel, sieben oder mehr Anschlüsse und mindestens drei parallele Pfeile.'))
}
module.exports={sections,active,render,state,leave,endPeek};
