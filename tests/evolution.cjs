'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const {prepare,install}=require('../src/mindmup');
const {combine,analyze}=require('../src/analysis');
const {select}=require('../src/scope');
const {pagesPDF,art}=require('../src/output');
const {calendar,postpone}=require('../src/discussion');
const {usage,identical}=require('../src/media');
const {capture,recover}=require('../src/archive');
const {obstacles,hits}=require('../src/routing');
const {disk}=require('./vault');
const {authorized,invitationKey}=require('../src/guest');
const chat=require('../src/chat');
const api={};
class Stub{}
new Function('require','module','api',fs.readFileSync('../main.js','utf8')+'\nObject.assign(api,{styleFor,title,validateMap,modelSource,compileModel,paths,curve,encodeNote,noteText,rasterType,tipAngles,surfaceFor,mediaPath,id,el,btn,iconButton})')(()=>({Modal:Stub,ItemView:Stub,Plugin:Stub,FuzzySuggestModal:Stub}),{},api);
const {id,validateMap,styleFor,title,paths}=api;
const win=new JSDOM('<main/>').window,doc=win.document;
const n=(id,x,y,alias=id)=>({id,x,y,path:id+'.md',alias});
const edge=(id,a,b,label='')=>({id,a,b,label});
async function run(){
 const input=JSON.stringify({formatVersion:3,ideas:{
  1:{id:1,title:'Alpha',attr:{position:[0,0],style:{height:120,padding:'XL'},icon:{url:'internal://a'},note:{text:'Hello',html:'<strong>Hello</strong><script>REMOVED_SCRIPT_TOKEN</script><img src="file:REMOVED_FILE_TOKEN">'}}},
  2:{id:2,title:'Beta',attr:{position:[660,0]}}},resources:{a:'data:image/png;base64,iVBORw0KGgo='},
  links:[{ideaIdFrom:1,ideaIdTo:2,attr:{style:{controlPointSource:'custom',controlPoint:{x:330,y:200},arrowDirection:'updown'}}}]});
 const plan=await prepare(input,'a.mup',id,{...api,doc,links:true});
 const second=await prepare(input,'b.mup',id);
 assert.equal(plan.map.mupHash,second.map.mupHash);
 assert.equal(plan.map.notes[0].body[0].tag,'strong');
 assert.doesNotMatch(JSON.stringify(plan.map),/REMOVED_SCRIPT_TOKEN|REMOVED_FILE_TOKEN/);assert(plan.map.edges[0].c1.y>40);
 assert.equal(plan.map.nodes[0].style.minHeight,120);assert.equal(plan.assets.length,1);
 assert(plan.pages.every(p=>p.text.includes('[[')));validateMap(plan.map);
 const fake={app:{vault:{}},data:{maps:[plan.map]}};
 await assert.rejects(install(second,fake),/existiert/);
 console.log('PASS import: duplicate content, graph links, safe rich notes, local raster resources, dimensions and manual curves');
 const m={id:'base',name:'A',nodes:[n('a',0,0),n('b',900,0),n('c',450,0,'a')],theme:{},edges:[edge('ab','a','b','same'),edge('cb','c','b','same')],pins:[{id:'p',text:'pin',anchor:'c',x:10,y:15,extraAnchors:['a']}],
  notes:[{id:'note',anchor:'c',body:['p']}],comments:[{id:'comment',anchor:'c',author:'A',text:'Text',at:10}],
  frames:[{id:'fr',name:'Frame',keys:['c','b']}],shots:[{id:'shot',keys:['c','a'],name:'One'}]};
 const tree=await prepare(JSON.stringify({formatVersion:3,ideas:{1:{id:1,title:'Root',ideas:{1:{id:2,title:'Child'}}}}}),'tree.mup',id);
 assert.equal(tree.map.edges.length,1);assert(tree.map.edges[0].tree);
 const before=JSON.stringify(m);
 assert.equal(analyze(m,title,styleFor).duplicates.length,1);
 const merged=combine(m,'a','c',validateMap);
 assert.equal(analyze(merged,title,styleFor).parallel.length,1);
 assert.equal(JSON.stringify(m),before);
 for(const t of [...merged.pins,...merged.comments,...merged.notes])assert.equal(t.anchor,'a');
 assert.deepEqual(merged.pins[0].extraAnchors,[]);assert.deepEqual(merged.shots[0].keys,['a']);
 assert.deepEqual(merged.frames[0].keys,['a','b']);assert.equal(merged.edges[1].a,'a');
 assert.throws(()=>combine(m,'a','b',validateMap),/direkt/);
 console.log('PASS consolidation: originals intact, no lost anchors, explicit refusal of self loops, repeated arrows found');
 const rect=new Map(m.nodes.map(t=>[t.id,{x:t.x,y:t.y,w:212,h:68}]));
 const c=paths(m,rect).get('ab'),block=obstacles(rect)(400,-50,690,120);
 assert(!hits(c,block).length);assert(c.label.y<0||c.label.y>68);
 assert(Math.abs(c.p.y-c.at(.00001).y)<1e-8);assert(Math.abs(c.q.y-c.at(.99999).y)<1e-8);
 const manual={...m.edges[0],c1:{x:4,y:3},c2:{x:-2,y:7}};
 assert.equal(paths({...m,edges:[manual]},rect).get('ab').shaft,api.curve(m,manual,rect).shaft);
 assert.equal(JSON.stringify(m),before);
 console.log('PASS routing: avoids intervening card, preserves author geometry, square tips and read-only state');
 const v={m,rect,pinRects:new Map(),frameBoxes:new Map(),edgeBoxes:new Map(),curves:paths(m,rect),area:doc.querySelector('main'),app:{},pickedKeys:()=>new Set(['a','b'])};
 assert.deepEqual(select(v,'selection').m.edges.map(e=>e.id),['ab']);
 const create=doc.createElement.bind(doc);
 doc.createElement=(tag,...args)=>tag==='canvas'?{getContext:()=>({measureText:s=>({width:s.length*7})})}:create(tag,...args);
 const svg=await art(select(v,'selection'),api);
 assert.equal(new win.DOMParser().parseFromString(svg.source,'image/svg+xml').querySelectorAll('rect').length,4);
 v.activeFrame='fr';v.pickedKeys=()=>new Set();assert.deepEqual(select(v,'selection').m.nodes.map(n=>n.id),['b','c']);
 const bytes=Buffer.from(await pagesPDF([1,2,3].map(i=>({jpeg:Uint8Array.of(255,216,i,255,217),w:10,h:20}))).arrayBuffer()).toString('latin1');
 assert(bytes.includes('/Count 3 /Kids [3 0 R 6 0 R 9 0 R]'));
 const offsets=[...bytes.matchAll(/^(\d{10}) 00000 n/gm)];assert.equal(offsets.length,11);
 offsets.forEach(([_,pos],i)=>assert(bytes.slice(+pos).startsWith((i+1)+' 0 obj')));
 console.log('PASS selected content only, frame scope, PDF pages and byte offsets');
 const rows=usage({app:{vault:{getFiles:()=>['a.png','b.png','c.png'].map(path=>({path,stat:{size:2}}))},metadataCache:{resolvedLinks:{'x.md':{'a.png':1}}}},p:{data:{maps:[m],versions:[]}}},api.mediaPath);
 assert.equal(rows[0].refs,1);
 const same=await identical(rows,{readBinary:async f=>new Uint8Array([0,f.path==='b.png'?1:0])},()=>true);
 assert.equal(same.groups[0].length,2);
 const store=disk(),io=store.adapter,cache=new Map();
 for(const node of m.nodes)store.files.set(node.path,new TextEncoder().encode(node.alias).buffer);
 io.readBinary=io.read;io.writeBinary=io.write;
 const p={storage:{base:'example',io,ensure:io.mkdir},app:{vault:{getAbstractFileByPath:path=>store.files.has(path)?{path,stat:{size:1}}:null,readBinary:f=>io.read(f.path),createBinary:async(path,bytes)=>{assert(!await io.exists(path));await io.write(path,bytes)}}},data:{maps:[m]},save:async()=>{}};
 await capture(p,m,api);store.files.delete('a.md');store.files.set('b.md','changed');
 const copy=await recover(p,'base.json',api);assert.notEqual(m.id,copy.id);
 assert.equal(new TextDecoder().decode(store.files.get('a.md')),'a');assert.equal(store.files.get('b.md'),'changed');
 await assert.rejects(recover(p,'../map.json',api));
 const rec=JSON.parse(store.files.get('example/archiv/base.json'));
 store.files.set('example/archiv/'+rec.files[0].digest+'.bin',new Uint8Array(2));store.files.delete('a.md');
 await assert.rejects(recover(p,'base.json',api),/Beschädigte/);assert(!store.files.has('a.md'));
 console.log('PASS media digest grouping, restore missing only, reject traversal and damaged archive');
 const r={id:'first',due:Date.now()},r2={id:'second',due:r.due},r3={id:'third',due:r.due,done:true};
 postpone({remember(){},save(){}},r,10);
 assert((r.due-Date.now())>590000);assert.equal(r.sequence,1);
 const batch=calendar([r,r2,r3]);assert.equal(batch.match(/BEGIN:VEVENT/g).length,2);assert(!batch.includes('third'));
 {
  const app={loadLocalStorage:k=>cache.get(k)};
  cache.set(invitationKey(m.id),[{digest:'known',ids:['a'],until:100}]);
  const reply={map:m.id,comments:[{id:crypto.randomUUID(),author:'guest',anchor:'a',text:'Hi',at:50}]};
  assert.equal(authorized(app,m,'known',reply,80).length,1);
  assert.throws(()=>authorized(app,m,'known',reply,101));reply.comments[0].anchor='b';
  assert.throws(()=>authorized(app,m,'known',reply,80));
  cache.clear();assert.throws(()=>authorized(app,m,'known',reply,80))
 }
 console.log('PASS calendar batch, snooze, guest scope, expiry and revocation');
 const area=v.area;area.onpointercancel=()=>{v.cancelled=true};
 Object.assign(v,{z:1,ox:0,oy:0,pauseMapTools(){},transform(){}});
 require('../src/touch').install(v);
 function touch(type,pointerId,clientX,clientY){
   const event=new win.Event('pointer'+type,{bubbles:true,cancelable:true});
   Object.assign(event,{pointerType:'touch',pointerId,clientX,clientY});area.dispatchEvent(event)
 }
 touch('down',1,20,20);touch('down',2,100,20);touch('move',2,180,20);assert(v.cancelled);assert.equal(v.z,2);
 assert.equal((100-v.ox)/v.z,60);touch('up',2,180,20);touch('up',1,20,20);
 assert.equal(JSON.stringify(m),before);
 console.log('PASS two-finger gesture, drag cancellation and zoom origin');
 v.m={...m,frames:[],shots:[],notes:[],pins:[],comments:[]};v.p={data:{maps:[v.m]}};
 v.side=create('aside');v.panel='ai';v.inspector=()=>{};v.app.vault={getAbstractFileByPath:()=>null};v.pickedKeys=()=>new Set(['a']);
 const state=chat.chatState(v);state.mode='review';state.question='Farbe';
 await chat.ask(v,state,api,{codex:async()=>JSON.stringify({answer:'Ok',changes:[{op:'color',id:'n1',value:'#334455'}]})});
 assert(state.pending,state.info);let shown=false;
 chat.renderChat(v,v.side,{...api,showComparison:(app,left,right)=>{shown=true;assert.equal(right.nodes[0].style.bg,'#334455');assert(!left.nodes[0].style)}});
 v.side.querySelector('button[title="Auf der Karte vergleichen"]').click();assert(shown);
 assert.equal(JSON.stringify(m),before);
 console.log('PASS AI visual review uses a separate draft and leaves the original intact');
 const presenter=require('../src/presenter');
 let factory,detached=false;
 class ItemView{
   constructor(leaf){this.leaf=leaf;this.contentEl=doc.createElement('main')}
   registerInterval(id){win.clearInterval(id)}
 }
 presenter.register({registerView:(type,fn)=>factory=fn},ItemView,api);
 const leaf={detach(){detached=true}};
 const speaker=factory(leaf),show={index:0,started:Date.now(),slides:[{name:'One',keys:['c']},{name:'Two',keys:[]}]};
 const host={m,playback:show,playShot(i){show.index=i;speaker.update()}};
 speaker.attach(host,show);
 assert.equal(speaker.contentEl.querySelector('.kk-speakertext').textContent,'p');
 assert.equal(speaker.contentEl.querySelector('h3').textContent,'Two');
 speaker.contentEl.querySelector('button[title="Weiter →"]').click();
 assert.equal(show.index,1);assert(!detached);await speaker.onClose();assert(!show.speaker);
 console.log('PASS presenter controls, next step and speaker notes isolated in a separate view');
 const tether=require('../src/tethers'),pin={id:'sticky',anchor:'a',extraAnchors:['b'],x:12,y:14,tethers:[{id:'b',bend:.3}]};
 const pos=(p,r)=>({x:p.x+(r.get(p.anchor)?.x||0),y:p.y});
 tether.repair({...m,nodes:[m.nodes[1]],pins:[pin]},rect,v.curves,pos);
 assert.equal(pin.anchor,'b');assert.deepEqual(pos(pin,rect),{x:12,y:14});
 assert(tether.bend(pin,'b',{x:0,y:0},{x:120,y:0}).includes('Q 60 36'));
 console.log('PASS multi-anchor sticky position after primary removal and curved tether');
 win.close()
}
run().catch(e=>{console.error(e);process.exit(1)});
