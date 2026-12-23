'use strict';
const {uiText:t}=require('./locale');
const arrows={start:'←',end:'→',both:'↔',none:'—'};
function arrow(ends,flip=false){
 if(flip&&['start','end'].includes(ends))ends=ends==='start'?'end':'start';
 return arrows[ends]||'—'
}
function index(m,title,styleFor){
 const nodes=new Map(m.nodes.map(n=>[n.id,n]));
 const names=new Map(m.nodes.map(n=>[n.id,title(n)]));
 const edges=new Map(),adj=new Map(m.nodes.map(n=>[n.id,[]]));
 for(const e of m.edges){
  if(!nodes.has(e.a)||!nodes.has(e.b))continue;
  const ends=styleFor(m,e).ends;
  edges.set(e.id,{e,ends});
  adj.get(e.a).push({next:e.b,e,allowed:ends!=='start'});
  adj.get(e.b).push({next:e.a,e,allowed:ends!=='end'})
 }
 return {nodes,names,edges,adj}
}
// Yen's loopless paths with unweighted breadth-first spur searches. Preserve
// parallel edges and stop at a work budget on unusually large or dense graphs.
function routes(g,from,to,directed=false,limit=5){
 const results=[],pool=new Map();
 let work=0,truncated=false;
 if(from===to||!g.nodes.has(from)||!g.nodes.has(to))return {results,truncated};
 function bfs(start,banned,omit){
  const q=[start],seen=new Map([[start,null]]);
  for(let i=0;i<q.length;i++){
   const k=q[i];
   for(const {next,e,allowed} of g.adj.get(k)){
    if(++work>500000){truncated=true;return}
    if(directed&&!allowed||seen.has(next)||banned.has(next)||omit.has(e.id))continue;
    seen.set(next,{k,id:e.id});
    if(next===to){
     const nodes=[to],edges=[];
     for(let step=seen.get(to);step;step=seen.get(step.k)){nodes.push(step.k);edges.push(step.id)}
     return {nodes:nodes.reverse(),edges:edges.reverse()}
    }
    q.push(next)
   }
  }
 }
 const first=bfs(from,new Set(),new Set());
 if(first)results.push(first);
 while(results.length&&results.length<limit&&!truncated){
  const last=results.at(-1),blocked=new Set();
  let same=results.slice();
  for(let i=0;i<last.edges.length&&!truncated;i++){
   const spur=bfs(last.nodes[i],blocked,new Set(same.map(r=>r.edges[i])));
   if(spur){
    const edges=last.edges.slice(0,i).concat(spur.edges);
    pool.set(JSON.stringify(edges),{nodes:last.nodes.slice(0,i).concat(spur.nodes),edges})
   }
   blocked.add(last.nodes[i]);same=same.filter(r=>r.edges[i]===last.edges[i]);
   if(pool.size>500||i>=500)truncated=true
  }
  if(!pool.size||truncated)break;
  let best;
  for(const candidate of pool.values())if(!best||candidate.edges.length<best.edges.length)best=candidate;
  pool.delete(JSON.stringify(best.edges));results.push(best)
 }
 return {results,truncated}
}
const rules=[
 ['isolated','Isolierte Konzepte'],['labels','Fehlende Beschriftungen'],['duplicates','Mögliche Duplikate'],
 ['conflicts','Mögliche Widersprüche'],['complex','Dichte Verbindungen'],['terms','Undefinierte Fachbegriffe']
];
function normalize(s){
 return s.toLowerCase().normalize('NFKD').replace(/\p{M}/gu,'').replace(/ß/g,'ss').replace(/[^\p{L}\p{N}]+/gu,' ').trim()
}
const opposites=[['erhöht','senkt'],['fördert','hemmt'],['ermöglicht','verhindert'],['enthält','schließt aus'],
 ['increases','decreases'],['enables','prevents'],['supports','opposes'],['requires','excludes']].map(pair=>pair.map(normalize));
function lint(g,defined=new Set()){
 const issues=[],titles=new Map(),pairs=new Map(),threads=new Set();
 const emit=(rule,label,ids,detail)=>issues.push({rule,label,ids,detail});
 for(const [key,n] of g.nodes){
  const name=g.names.get(key),list=g.adj.get(key);
  if(!list.length)emit('isolated',name,[key],t('Kein Pfeil berührt dieses Thema.'));
  if(list.length>=7)emit('complex',name,[key,...list.map(x=>x.e.id)],list.length+' '+t('Verbindungen an einem Knoten'));
  const norm=normalize(name).replaceAll(' ','');
  for(const token of [norm&&'name:'+norm,n.path?.trim()&&'path:'+n.path]){
   if(!token)continue;
   if(titles.has(token)){
    const prev=titles.get(token),pair=JSON.stringify([prev,key]);
    if(!threads.has(pair))emit('duplicates',name,[prev,key],g.names.get(prev)+' · '+t(token.startsWith('path:')?'Gleiche Seite':'Ähnlicher Titel'));
    threads.add(pair)
   }else titles.set(token,key)
  }
  if(!defined.has(key)&&!n.deckDefinition?.trim()&&/(?:^|[^\p{L}\d])(?:[A-ZÄÖÜ]{2,}[0-9]*|[A-Za-z]+[A-Z][a-z]+|[A-Z]+\d+[A-Za-z0-9]*)(?![\p{L}\d])/u.test(name))
    emit('terms',name,[key],t('Kürzel oder Fachbegriff ohne öffentliche Definition.'))
 }
 for(const {e,ends} of g.edges.values()){
  const a=ends==='start'?e.b:e.a,b=ends==='start'?e.a:e.b;
  const name=g.names.get(e.a)+' '+arrow(ends)+' '+g.names.get(e.b);
  if(!e.label?.trim())emit('labels',name,[e.id,e.a,e.b],t(e.tree?'Elternbeziehung ohne Text':'Querverbindung ohne Beschriftung'));
  const pair=JSON.stringify([a,b].sort());
  if(!pairs.has(pair))pairs.set(pair,[]);
  pairs.get(pair).push({e,a,b,ends,name,label:normalize(e.label||'')})
 }
 for(const links of pairs.values()){
  const {a,b,name}=links[0];
  if(links.length>=3)emit('complex',name,[a,b,...links.map(x=>x.e.id)],links.length+' '+t('Pfeile zwischen zwei Themen'));
  const seen=new Map(),conflicts=new Set();
  for(const {e,a:source,ends,label} of links){
   if(!label)continue;
   const polarity=/(^| )(nicht|not|never|kein|keine|no)( |$)/.test(label);
   const phrase=label.replace(/(^| )(nicht|not|never|kein|keine|no)(?= |$)/g,' ').replace(/ +/g,' ').trim();
   const anti=opposites.find(x=>x.includes(phrase));
   const token=JSON.stringify([['both','none'].includes(ends)?ends:source,anti?.[0]||phrase]);
   const sign=polarity!==!!(anti&&phrase===anti[1]);
   const prior=seen.get(token);
   if(prior&&prior.sign!==sign&&!conflicts.has(token)){
    emit('conflicts',name,[prior.e.id,e.id,a,b],prior.e.label+'  /  '+e.label);conflicts.add(token)
   }else if(!prior)seen.set(token,{sign,e})
  }
 }
 return issues
}
function children(m){
 const by=new Map(),nodes=new Set(m.nodes.map(n=>n.id));
 for(const n of m.nodes){
  const parent=nodes.has(n.parent)?n.parent:null;
  if(!by.has(parent))by.set(parent,[]);
  by.get(parent).push(n)
 }
 for(const group of by.values())group.sort((a,b)=>(a.outlineOrder??Infinity)-(b.outlineOrder??Infinity)||a.y-b.y||a.x-b.x);
 return by
}
function move(v,n,parent,ui){
 const m=v.m,by=new Map(m.nodes.map(n=>[n.id,n]));
 if(!n||by.get(n.id)!==n||parent&&by.get(parent.id)!==parent||v.preview||v.model||v.busy||v.editing||v.tracking||v.playback)return;
 if((n.parent||null)===(parent?.id||null))return;
 const visited=new Set([n.id]);
 for(let p=parent;p;p=by.get(p.parent)){
  if(visited.has(p.id))return t('Ein Thema kann nicht sein eigener Vorfahr sein.');
  visited.add(p.id)
 }
 const old=m.edges.filter(e=>e.tree&&e.b===n.id);
 if(old.length>1)return t('Mehrere Elternpfeile zuerst prüfen.');
 v.remember();
 delete n.outlineOrder;
 if(!parent){
  delete n.parent;
  // Detaching never deletes captions, comments or notes anchored to the edge.
  if(old[0])old[0].tree=false
 }else{
  n.parent=parent.id;parent.fold=false;
  if(old[0]){old[0].a=parent.id;v.resetBend(old[0])}
  else m.edges.push({id:ui.id(),a:parent.id,b:n.id,label:'',tree:true})
 }
 if(v.graphState){
  v.graphState.collapsed.delete(parent?.id);
  v.graphState.feedback=t('Verknüpfung geändert')+' · '+t('Rückgängig mit ⌘ Z')
 }
 v.sel=n.id;v.save()
}
module.exports={index,arrow,routes,rules,lint,children,move};
