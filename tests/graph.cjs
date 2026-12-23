'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const {JSDOM}=require('jsdom'),mock=require('./mock.js');
const {index,routes,lint,move}=require('../src/graph');
const dom=new JSDOM('<main></main>');
global.window=dom.window;global.document=window.document;
Object.defineProperties(window.HTMLElement.prototype,{clientWidth:{get(){return 1280}},clientHeight:{get(){return 760}}});
const main=fs.readFileSync('../main.js','utf8'),data=JSON.parse(fs.readFileSync('original.json','utf8'));
const model={nodes:['A','B','C','D','E','API','a '].map((name,i)=>({name,id:String(i),path:i+'.md'})),
 edges:[['0','1','erhöht','end'],['0','1','senkt','end'],['1','0','','start'],['1','2','fördert','both'],['2','3','trägt','none'],['0','4','ist','start'],['4','3','ist','end'],['2','0','führt','end']]
 .map(([a,b,label,ends],i)=>({id:'e'+i,a,b,label,ends}))};
const {combine}=require('../src/analysis');
const sample={nodes:[{id:'a',path:''},{id:'b',path:'',deckDefinition:'Term'}],edges:[],stories:[{stops:[{key:'b'}]}]};
assert(!lint(index(sample,n=>n.id)).some(i=>i.rule==='duplicates'));
const merged=combine(sample,'a','b',()=>{});
assert.equal(merged.nodes[0].deckDefinition,'Term');
assert.equal(merged.stories[0].stops[0].key,'a');
sample.nodes[0].deckDefinition='Different';
assert.throws(()=>combine(sample,'a','b',()=>{}),/Definition/);
const g=index(model,n=>n.name,(_,e)=>e);
assert.deepEqual(routes(g,'0','3').results[0].nodes,['0','4','3']);
assert.deepEqual(routes(g,'0','3',true).results.map(x=>x.edges),[['e0','e3','e4'],['e1','e3','e4'],['e2','e3','e4']]);
assert.equal(routes(g,'3','0',true).results[0].edges[0],'e4');
assert(!routes(g,'0','5').results.length);assert(!routes(g,'0','0').results.length);
for(const p of routes(g,'0','3').results)assert.equal(p.nodes.length,new Set(p.nodes).size);
assert.deepEqual([...new Set(lint(g).map(x=>x.rule))].sort(),['complex','conflicts','duplicates','isolated','labels','terms']);
assert(!lint(g,new Set(['5'])).some(x=>x.rule==='terms'));
console.log('PASS path alternatives, cycles, parallel edges, reverse and undirected traversal, six lint rules');
(async()=>{
 await mock({main,data});
 const v=window.v,m=v.m,[root,a,b,c,child]=m.nodes;
 const q=selector=>v.side.querySelector(selector);
 const row=o=>q('[data-object="'+o.id+'"]');
 const input=(node,value)=>{node.value=value;node.dispatchEvent(new window.Event('input'))};
 const click=(parent,label)=>{const b=[...parent.querySelectorAll('button')].find(x=>x.title===label);assert(b,label);b.click()};
 m.pins.push({id:'pin',text:'Marker',x:200,y:200});
 m.frames=[{id:'frame',keys:[a.id],name:'Group'}];a.fold=true;
 v.draw();v.openLab('outline');
 const initial=JSON.stringify(m);
 row(m.frames[0]).querySelector('.kk-objectname').click();
 assert(v.world.querySelector('.kk-mapframe.kk-currentframe'));
 assert(row(a)&&row(child)&&row(m.pins.at(-1))&&row(m.frames[0]));
 row(child).onpointerenter({pointerType:'mouse'});
 await new Promise(resolve=>setTimeout(resolve,140));
 assert.equal(v.sel,child.id);assert(v.rect.has(child.id));assert.equal(JSON.stringify(m),initial);
 assert(v.world.querySelector('[data-key="'+child.id+'"].kk-chosen'));
 const query=q('input[type=search]');
 input(query,'umfasst');assert(row(m.edges[0]));input(query,'');
 click(row(a),'Bearbeiten');input(q('.kk-outlineedit textarea'),'Renamed');
 click(q('.kk-outlineedit'),'Speichern');assert.equal(a.alias,'Renamed');assert.equal(a.path,data.maps[0].nodes[1].path);
 click(v.side,'Alle Pfeile');const e=m.edges.find(e=>e.b===child.id&&e.tree);
 click(row(e),'Bearbeiten');input(q('.kk-outlineedit textarea'),'belongs to');
 click(q('.kk-outlineedit'),'Speichern');assert.equal(e.label,'belongs to');
 click(v.side,'Baum');
 const drop=(item,target)=>{
  row(item).ondragstart({});target.ondrop({preventDefault(){},stopPropagation(){}})
 };
 drop(child,row(b));
 assert.equal(child.parent,b.id);assert.equal(e.a,b.id);assert.equal(e.label,'belongs to');
 const before=JSON.stringify(m);drop(b,row(child));assert.equal(JSON.stringify(m),before);
 assert.match(q('.kk-graphstatus').textContent,/Vorfahr/);
 drop(child,q('.kk-rootdrop'));assert(!child.parent);assert(!e.tree);
 v.restore(v.undo,v.redo);
 assert.equal(v.m.nodes.find(n=>n.id===child.id).parent,b.id);
 click(row(a),'Thema verschieben');click(q('.kk-outlineedit'),'Nach unten');
 assert.equal(v.m.nodes.find(n=>n.id===a.id).outlineOrder,1);
 console.log('PASS outline hover and transient reveal, search, rename, edge editing, reparent, root, cycle guard, undo, sibling order');
 const saved=JSON.stringify(v.m);
 v.assignKeys(new Set([a.id,b.id]));v.openLab('paths');await Promise.resolve();
 assert(q('.kk-pathnode'));assert(v.world.querySelector('.kk-onpath'));assert(v.world.querySelector('.kk-dimmed'));
 click(v.side,'Start und Ziel tauschen');assert.equal(q('.kk-pathnode').textContent,'Agendamacht');
 click(v.side,'Zurücksetzen');assert(!v.world.querySelector('.kk-onpath'));
 v.openLab('lint');await new Promise(r=>setTimeout(r,10));
 assert.equal(v.side.querySelectorAll('.kk-lintrule').length,6);
 v.openLab(null);assert(!v.world.querySelector('.kk-dimmed'));
 assert.equal(JSON.stringify(v.m),saved);
 console.log('PASS selected pair, fit, swap, reset, linter panel, cleanup and no map mutation');
 await v.onClose();v.p.onunload();window.close()
})().catch(err=>{console.error(err.stack?.slice(0,800));process.exit(1)});

// Compare the bounded search with exhaustive enumeration on small multigraphs.
function comparePaths(){
 let seed=18;
 const random=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);
 for(let trial=0;trial<600;trial++){
  const nodes=Array.from({length:6},(_,i)=>({id:String(i)})),edges=[];
  for(let i=0;i<13;i++){
   const a=String(Math.floor(6*random())),b=String(Math.floor(6*random()));
   if(a!==b)edges.push({id:'e'+i,a,b,ends:['start','end','none','both'][Math.floor(random()*4)]})
  }
  const graph=index({nodes,edges},n=>n.id,(_,e)=>e);
  for(const directed of [true,false]){
   const all=[];
   function visit(start,seen,path){
    if(start==='5'){all.push(path);return}
    for(const e of edges){
     const next=e.a===start&&(!directed||e.ends!=='start')?e.b:e.b===start&&(!directed||e.ends!=='end')?e.a:null;
     if(next&&!seen.includes(next))visit(next,[...seen,next],[...path,e.id])
    }
   }
   visit('0',['0'],[]);
   const {results}=routes(graph,'0','5',directed);
   assert.deepEqual(results.map(r=>r.edges.length),all.map(a=>a.length).sort((a,b)=>a-b).slice(0,5));
   assert.equal(new Set(results.map(r=>r.edges.join())).size,results.length);
   assert(results.every(r=>all.some(a=>a.join()===r.edges.join())))
  }
 }
 console.log('PASS 1200 comparisons against exhaustive directed and undirected paths')
}
comparePaths();
