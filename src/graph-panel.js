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
function render(v,ui){
 const {el,btn,body,icon,title,styleFor}=ui,m=v.m,s=state(v);
 if(s.panel!==v.panel){s.panel=v.panel;s.highlight=null;s.reveal=null;s.index=0}
 const g=graph.index(m,title,styleFor);
 const tabs=el(body,'nav','graphnav');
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
 function show(ids,{highlight=false,frame=false,select=false,fit=false}={}){
  if(v.m!==m||v.editing||v.busy||v.tracking||v.playback||!body.isConnected)return;
  s.reveal=expand(ids);
  s.highlight=highlight?new Set(s.reveal):null;
  if(select){v.sel=frame?null:ids[0];if(frame)v.activeFrame=ids[0]}
  v.paint();v.transform();v.quick();
  const box=v.shotBox([...s.reveal]);
  if(box){
   if(fit||box.w*v.z>v.area.clientWidth-65||box.h*v.z>v.area.clientHeight-85||v.z<.42)v.fit(box);
   else v.reveal(box)
  }
  if(select)for(const r of body.querySelectorAll('[data-object]'))r.classList.toggle('kk-current',r.dataset.object===ids[0])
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
 let dragging,hover;
 const clear=()=>{clearTimeout(hover);dragging=null;list.querySelector('.kk-dropinto')?.classList.remove('kk-dropinto')};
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
  const cancel=()=>{form.remove();row.draggable=prop==='alias'};
  const save=()=>{
   if(!form.isConnected||v.m!==m||v.busy||v.tracking||v.model||v.preview||v.playback)return;
   const value=text.value.trim();
   if(value===old)return cancel();
   if(!value&&(prop==='name'||prop==='text')){text.focus();return}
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
  const i=siblings.indexOf(n);
  for(const [delta,symbol,label] of [[-1,'arrow-up','Nach oben'],[1,'arrow-down','Nach unten']]){
   const b=icon(menu,symbol,t(label),()=>{
    if(!menu.isConnected||v.m!==m||v.preview||v.model)return;
    const ordered=siblings.slice();ordered.splice(i,1);ordered.splice(i+delta,0,n);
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
  const focus=()=>show([o.id],{select:true,frame});
  const b=btn(row,'',e=>{
   if(node&&(e.shiftKey||e.metaKey||e.ctrlKey)){clear();v.toggleKey(o.id);return}
   focus()
  },label);
  b.classList.add('kk-objectname');
  if(detail)el(b,'small',null,detail);
  el(b,'span',null,label);
  if(node&&g.adj.get(o.id)?.length)el(row,'small','edgecount',g.adj.get(o.id).length);
  row.onpointerenter=e=>{
   clearTimeout(hover);
   if(!dragging&&!e.buttons&&!e.shiftKey&&!e.metaKey&&!e.ctrlKey&&e.pointerType!=='touch')
    hover=setTimeout(()=>{if(row.isConnected&&!dragging&&!list.querySelector('.kk-outlineedit'))focus()},110)
  };
  row.onpointerleave=()=>clearTimeout(hover);
  b.onfocus=()=>{if(b.matches(':focus-visible'))focus()};
  if(!editable)return;
  const editor=()=>{if(!row.querySelector('.kk-outlineedit'))edit(row,o,prop,label)};
  icon(row,'pencil',t('Bearbeiten'),editor);b.ondblclick=editor;
  if(!node)return;
  icon(row,'corner-down-right',t('Thema verschieben'),()=>{
   if(!row.querySelector('.kk-outlineedit'))actions(row,o,children.get(g.nodes.has(o.parent)?o.parent:null))
  });
  row.draggable=true;
  row.ondragstart=e=>{
   clearTimeout(hover);dragging=o;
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
  status.textContent=total?total+' '+t('Objekte'):t('Keine Treffer')
 }
 for(const [key,label] of [['tree','Baum'],['links','Alle Pfeile'],['cross','Querverweise']]){
  const b=btn(filters,t(label),()=>{s.tab=key;draw()});b.dataset.tab=key;tabs.push(b)
 }
 input.oninput=()=>{s.query=input.value;draw()};
 input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing)list.querySelector('.kk-objectname')?.click()});
 draw()
}
function explorer(v,{body,el,btn,s,g,show,help,icon}){
 const picked=[...v.pickedKeys()].filter(key=>g.nodes.has(key));
 if(!g.nodes.has(s.from))s.from=picked[0]||'';
 if(!g.nodes.has(s.to))s.to=picked[1]||'';
 if(picked.length===2&&s.seed!==JSON.stringify(picked)){[s.from,s.to]=picked;s.seed=JSON.stringify(picked)}
 const sorted=[...g.names].sort((a,b)=>a[1].localeCompare(b[1]));
 function choice(key,label){
  const field=el(body,'select','labfield');field.setAttribute('aria-label',t(label));
  el(field,'option',null,t(label)).value='';
  for(const [id,name] of sorted)el(field,'option',null,name).value=id;
  field.value=s[key];field.onchange=()=>{s[key]=field.value;s.index=0;search(true)};return field
 }
 const from=choice('from','Startkonzept');
 const swap=icon(body,'arrow-down-up',t('Start und Ziel tauschen'),()=>{
  [s.from,s.to]=[s.to,s.from];from.value=s.from;to.value=s.to;s.index=0;search(true)
 });
 swap.classList.add('kk-swap');
 const to=choice('to','Zielkonzept');
 const check=el(body,'label','directioncheck'),direction=el(check,'input');
 direction.type='checkbox';direction.checked=!!s.directed;
 el(check,'span',null,t('Pfeilrichtung beachten'));
 direction.onchange=()=>{s.directed=direction.checked;s.index=0;search(true)};
 const use=btn(body,t('Auswahl übernehmen'),()=>{
  [s.from,s.to]=picked;from.value=s.from;to.value=s.to;s.index=0;search(true)
 });
 use.disabled=picked.length!==2;
 btn(body,t('Zurücksetzen'),()=>{
  s.from=s.to=from.value=to.value='';s.index=0;search(true);
  if(s.before){const {ox,oy,z}=s.before;Object.assign(v,{ox,oy,z});v.transform()}
 });
 const out=el(body,'div','pathresult');
 function search(repaint){
  out.replaceChildren();
  const {results,truncated}=graph.routes(g,s.from,s.to,s.directed);
  if(!results.length){
   s.reveal=s.highlight=null;
   if(repaint){v.paint();v.transform();v.quick()}
   el(out,'p','labhelp',t(truncated?'Suchgrenze erreicht.':!s.from||!s.to?'Zwei Konzepte auswählen.':
    s.from===s.to?'Zwei verschiedene Konzepte wählen.':s.directed?'Kein Weg in dieser Richtung.':'Keine Verbindung gefunden.'));
   return
  }
  s.index=Math.min(s.index||0,results.length-1);
  const tabs=el(out,'div','graphfilters');
  function choose(i){s.index=i;search(true)}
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
  el(out,'p','labhelp',t('Pfad')+' '+(s.index+1)+' / '+results.length+' · '+route.edges.length+' '+t('Verbindungen'));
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
function lint(v,{m,body,btn,el,g,s,show,field,normQuery}){
 const search=field(t('Hinweise filtern'),s.lintQuery);
 const status=el(body,'p','labhelp');status.setAttribute('role','status');
 const list=el(body,'div','lintlist');
 const defined=new Set();
 let issues=graph.lint(g);
 function render(){
  const query=normQuery(search.value);
  list.replaceChildren();
  for(const [rule,label] of graph.rules){
   const rows=issues.filter(x=>x.rule===rule&&normQuery([t(label),x.label,x.detail].join(' ')).includes(query));
   const section=el(list,'details','lintrule');section.open=!!query||s.openRules?.has(rule)||false;
   section.ontoggle=()=>{
    if(!section.isConnected||query)return;
    const set=s.openRules??=new Set();if(section.open)set.add(rule);else set.delete(rule)
   };
   const head=el(section,'summary',null,t(label));el(head,'small',null,rows.length);
   for(const issue of rows){
    const row=btn(section,'',()=>{
     const keys=issue.ids;
     show(keys,{highlight:true,select:true,fit:true});
     for(const r of list.querySelectorAll('.kk-current'))r.classList.remove('kk-current');
     row.classList.add('kk-current')
    },issue.label);
    el(row,'span',null,issue.label);el(row,'small',null,issue.detail)
   }
  }
 }
 search.oninput=()=>{s.lintQuery=search.value;render()};
 const candidates=issues.filter(i=>i.rule==='terms').map(i=>g.nodes.get(i.ids[0]));
 status.textContent=t('Definitionen werden geprüft …');
 render();
 async function scan(){
  while(candidates.length&&body.isConnected){
   const n=candidates.pop();
   if(await definition(v,n))defined.add(n.id)
  }
 }
 Promise.all(Array.from({length:Math.min(4,candidates.length)},scan)).then(()=>{
  if(!body.isConnected||v.m!==m)return;
  issues=graph.lint(g,defined);render();
  status.textContent=issues.length+' '+t('Hinweise')+' · '+t('Prüfvorschläge, keine automatischen Änderungen.')
 });
 btn(body,t('Erneut prüfen'),()=>{s.highlight=s.reveal=null;v.draw()});
 el(body,'p','labhelp',t('Geprüft werden unter anderem Gegenbegriffe, Verneinungen, Kürzel, sieben oder mehr Anschlüsse und mindestens drei parallele Pfeile.'))
}
module.exports={sections,active,render,state};
