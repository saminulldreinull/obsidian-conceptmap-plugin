const fs=require('node:fs'),assert=require('node:assert/strict');
const dir='../';
const main=fs.readFileSync(dir+'main.js','utf8'),data=JSON.parse(fs.readFileSync('demo.json','utf8'));
(async()=>{

const {JSDOM}=require('jsdom');
const dom=new JSDOM('<main></main>');
global.window=dom.window;global.document=window.document;
const errors=[];window.addEventListener('error',e=>errors.push(e.message));
Object.defineProperties(window.HTMLElement.prototype,{clientWidth:{get(){return 1180}},clientHeight:{get(){return 610}}});
const wait=()=>new Promise(resolve=>setImmediate(resolve));
const mock=async({main,data})=>{
const files=new Map();
class TFile{constructor(path,body){this.path=path;this.body=body;this.extension=path.split('.').pop()}}
class ItemView{registerDomEvent(t,k,f,c){t.addEventListener(k,f,c)} constructor(leaf){this.navigation=true;this.contentEl=document.querySelector('main');this.app=leaf.app}}
class Modal{constructor(app){this.app=app;this.contentEl=document.createElement('div')}setTitle(){}open(){document.body.prepend(this.contentEl);this.onOpen?.()}close(){this.contentEl.remove();this.onClose?.()}}
class Plugin{constructor(){this.app=app}async loadData(){return data}async saveData(d){window.saved=d}registerView(k,f){this.factory=f}registerEvent(){}addRibbonIcon(){}addCommand(){}}
const lib={TFile,ItemView,Modal,Plugin,FuzzySuggestModal:Modal,Notice:class{constructor(m){window.notice=m}}};
const app={vault:{on(){},read:async f=>f.body,process:async(f,fn)=>f.body=fn(f.body),getAbstractFileByPath:p=>files.get(p),createFolder:async p=>files.set(p,{}),create:async(p,b)=>{if(files.has(p))throw Error('existing file');let f=new TFile(p,b);files.set(p,f);return f}},fileManager:{generateMarkdownLink:f=>'[['+f.path.split('/').pop().slice(0,-3)+']]'},workspace:{getLeaf:()=>({openFile:f=>window.last=f})}};
for(const n of data.maps[0].nodes)files.set(n.path,new TFile(n.path,'# '+n.path));
require('./vault.js').install(app,data,window);
window.files=files;
let module={};new Function('module','require',main)(module,k=>k==='node:crypto'?require(k):lib);
return (async()=>{const p=new module.exports();await p.onload();window.v=p.factory({app});await window.v.onOpen()})();

};
await mock({main,data}); const v=window.v,files=window.files;
const lib={};
new Function('module','require','api',main+'\nObject.assign(api,{curve,modelSource,compileModel,connector})')({},()=>({Plugin:class{},ItemView:class{},Modal:class{},FuzzySuggestModal:class{}}),lib);
const {curve,modelSource,compileModel}=lib;
const model=()=>JSON.stringify(v.p.data);
const unchanged=model();
for(const map of v.p.data.maps){
 const src=modelSource(map),result=compileModel(src,src.text,v.app.vault);
 assert.deepEqual(result.map,map);assert.deepEqual(result.create,[]);assert.deepEqual(result.removed,[])
}
assert.equal(unchanged,model());
console.log('PASS model: both original maps round-trip with notes, styles, paths, frames, shots, ports, pins and IDs intact');
const press=async(key,extra={})=>{
 document.activeElement.dispatchEvent(new window.KeyboardEvent('keydown',{bubbles:true,cancelable:true,key,...extra}));await wait()
};
v.focus();await press('?',{shiftKey:true});assert.equal(v.panel,'shortcuts');
const filter=document.activeElement;assert.equal(filter.type,'search');assert(v.side.querySelectorAll('kbd').length>=40);
filter.value='Pfeil';filter.oninput();assert(v.side.querySelector('kbd'));await press('Escape');assert.equal(v.panel,null);
console.log('PASS shortcut guide: question mark, search, Escape');
const fresh={id:'entwurf',name:'Entwurf',theme:{},nodes:[],edges:[],pins:[]};
v.p.data.maps.push(fresh);v.switchTo(fresh);await v.p.pending;
const first=model(),start=JSON.stringify([...files]);
v.openModel();assert(v.model);assert.equal(document.activeElement,v.model.input);
const update=text=>{v.model.input.value=text;v.model.refresh()};
const text='karte = Thema\na = Ausgangspunkt | {"bg":"#4488ff","x":42,"y":50}\nb = Zweiter Knoten\nc = Dritter Knoten\nbaum: a => b : enthält\nlinie: b <-> c : wirkt | {"dash":"dot","c1":{"x":2,"y":92}}\npin p @linie = „Hallo“\nnote t @linie = Vermerk\nframe f = Bereich | {"x":20,"y":50,"w":720,"h":400}\ngruppe g = Test | {"keys":["a","b"]}\nsicht seite = Bild | {"keys":["f"]}';
v.model.input.value=text;v.model.input.oninput();await new Promise(r=>setTimeout(r,190));
const status=()=>v.model.pane.querySelector('.kk-modelstatus').textContent;
assert(v.model.valid,status());assert.equal(v.world.querySelectorAll('.kk-node').length,3);assert.equal(v.curves.size,2);
assert.equal(v.m.nodes[1].parent,v.m.nodes[0].id);
assert.equal(v.m.pins[0].anchor,v.m.edges[1].id);
assert.equal(v.m.notes[0].anchor,v.m.edges[1].id);
assert.equal(v.m.shots[0].keys[0],v.m.frames[0].id);
assert.equal(v.m.nodes[0].style.bg,'#4488ff');
assert.equal(v.m.edges[1].style.ends,'both');
// A stale preview transform must have no effect on restored pin endpoints.
const pinBox=v.world.querySelector('.kk-pin'),labelBox=v.world.querySelector('[data-key="'+v.m.pins[0].anchor+'"]');
const beforeZoom=v.z;
for(const box of [pinBox,labelBox]){
 Object.defineProperties(box,{offsetWidth:{value:100},offsetHeight:{value:40}});
 box.getBoundingClientRect=()=>({left:75,top:25,width:50,height:20})
}
Object.assign(pinBox.style,{left:'380px',top:'80px'});
Object.assign(labelBox.style,{left:'120px',top:'100px'});
for(const z of [.06,.72,1.15,3]){
 v.z=z;v.drawTethers();
 const line=v.world.querySelector('.kk-tether line');
 assert.deepEqual(['x1','y1','x2','y2'].map(k=>Number(line.getAttribute(k))),[170,100,330,100])
}
v.z=beforeZoom;v.paint();
console.log('PASS tethers: pin and label boundaries stay attached across four zoom levels with stale screen measurements');
const detailButton=Array.from(v.model.pane.querySelectorAll('button')).find(b=>b.textContent==='Zeilendetails');
const selectLine=part=>{const cursor=v.model.input.value.indexOf(part);assert(cursor>=0);v.model.input.setSelectionRange(cursor,cursor)};
selectLine('a = Ausgangspunkt');detailButton.click();assert(v.model.valid,status());
assert(v.model.input.value.includes('"x":42'));assert(v.model.input.value.includes('"bg":"#4488ff"'));
selectLine('linie: b');detailButton.click();assert(v.model.valid,status());assert(v.model.input.value.includes('"at":0.5'));
update(text);
const plan=structuredClone(v.m);
for(const bad of ['a = Duplikat','a -> fehlt','d = ../Leck','d = Unvollständig | {','d = Titel | {"__proto__":{}}','d = Seite | {"path":"../Beispiel.md"}','b => a','c => b','d = Ausgangspunkt','d = Vorhanden | {"image":"../fake.png"}','pin z @fehlt = Frage','d = Titel | {"x":"4"}','d = Titel | {"size":7000}','a -> a','a = ""']){
 update(text+'\n'+bad);assert(!v.model.valid,bad);assert(v.model.apply.disabled);assert(status().includes('Zeile'));assert.deepEqual(v.m,plan)
}
assert.equal(model(),first);assert.equal(JSON.stringify([...files]),start);
await press('Escape');assert(v.model);await press('Escape');assert(!v.model);
assert.equal(model(),first);assert.equal(JSON.stringify([...files]),start);
console.log('PASS draft: delayed live preview, 15 invalid edits rejected, last good state retained, cancel without vault writes');
v.openModel();update(text);await v.applyModel();assert(!v.model);
await v.p.pending;assert(!v.p.storageError,v.p.storageError);assert.equal(v.m.nodes.length,3);
const added=v.m.nodes[0];assert(files.has(added.path));assert.equal(v.undo.length,1);
const saved=structuredClone(v.m);v.restore(v.undo,v.redo);assert.equal(v.m.nodes.length,0);assert(files.has(added.path));v.restore(v.redo,v.undo);assert.deepEqual(v.m,saved);
await v.p.pending;v.openModel();assert(v.model.valid,status());assert.deepEqual(v.m,saved);
const copy=v.model.text;
update(copy.replace('a = Ausgangspunkt','a = Ersatz'));await v.applyModel();assert(!v.model);
assert.equal(v.m.nodes[0].alias,'Ersatz');assert.equal(v.m.nodes[0].path,added.path);assert.equal(v.m.nodes[0].id,added.id);
assert.equal(files.get(added.path).body,'');
v.openModel();update('anderer = Neuer Inhalt');await v.applyModel();assert(v.model);assert.equal(v.model.confirm,'remove');
assert(!files.has('Konzeptnotizen/Neuer Inhalt.md'));v.leaveModel(true);
console.log('PASS model apply: new Markdown pages, undo, redo, rename without changing files, confirmation before removals');
await v.p.pending;v.openModel();update(v.model.text+'\nneu = Abbruch');
const path='Konzeptkarten/map-entwurf.kmap.json',adapter=v.app.vault.adapter,prior=await adapter.read(path);
await adapter.write(path,prior+' ');await v.applyModel();assert(v.model);assert(status().includes('geändert'),status());
assert(!files.has('Konzeptnotizen/Abbruch.md'));await adapter.write(path,prior);v.leaveModel(true);
const originalCreate=v.app.vault.create;v.app.vault.create=async()=>{throw Error('Testfehler')};
v.openModel();update(v.model.text+'\nneu = Abbruch');const snapshot=model();await v.applyModel();
assert.equal(snapshot,model());assert(status().includes('Testfehler'));v.leaveModel(true);v.app.vault.create=originalCreate;
console.log('PASS model conflicts: changed file and failed create do not replace map');
const testMap={id:'spitzen',name:'Winkel',theme:{},nodes:[{id:'a',path:'a.md',x:0,y:0},{id:'b',path:'b.md',x:330,y:400}],pins:[],edges:[{id:'edge',a:'a',b:'b',c1:{x:15,y:160},c2:{x:-5,y:180},style:{ends:'both',dash:'dot'}}]};
v.p.data.maps.push(testMap);v.switchTo(testMap);const arrow=testMap.edges[0];
const normal={left:[-1,0,0],right:[1,0,180],top:[0,-1,90],bottom:[0,1,-90]};
let trials=0;
for(const a of Object.keys(normal))for(const b of Object.keys(normal))for(const route of ['curve','straight']){
 arrow.startPort={side:a,t:.09};arrow.endPort={side:b,t:.91};arrow.style.route=route;
 v.paint();const arcs=v.world.querySelectorAll('g[data-edge] polygon');
 assert.equal(arcs.length,2);
 for(const [j,key] of [a,b].entries())assert(arcs[j].getAttribute('transform').includes('rotate('+normal[key][2]+')'));
 for(let i=0;i<30;i++){
  const rect=new Map([['a',{x:0,y:0,w:212,h:68,radius:28}],['b',{x:300+i*5,y:50-i*15,w:188,h:125,radius:20}]]);
  const c=curve(testMap,arrow,rect,i%3);
  assert(!c.path.includes('NaN'));assert.deepEqual(c.at(0),c.p);assert.deepEqual(c.at(1),c.q);
  for(const [key,p,q] of [[a,c.p,c.at(.00001)],[b,c.q,c.at(.99999)]]){
    const [dx,dy]=normal[key],x=q.x-p.x,y=q.y-p.y;
    assert(Math.abs(dx*y-dy*x)<1e-6);assert(dx*x+dy*y>0);
  }
  trials++
 }
}
console.log('PASS orthogonal: '+trials+' positions and sides, normal approach, 32 double tips, rounded edges and straight routes');
// Narrow diagonal from the reported screenshot. The head's entire base,
 // including dashed strokes and double heads, needs a straight neck.
const boxes=new Map([['a',{x:0,y:253,w:515,h:164,radius:40}],['b',{x:574,y:0,w:609,h:164,radius:40}]]);
for(const ends of ['start','both','end','none']){
 const e={id:'s',a:'a',b:'b',style:{ends,width:5,dash:'dash'}};
 for(const manual of [false,true]){
  if(manual){e.startPort={side:'right',t:.51};e.endPort={side:'left',t:.48}}
  const c=curve(testMap,e,boxes);
  assert(c.neck>=6);
  const numbers=c.shaft.match(/-?[\d.]+(?:e[+-]?\d+)?/gi).map(Number);
  for(const [side,anchor,coord,flag] of [[c.start,c.p,numbers.slice(0,2),c.headA],[c.end,c.q,numbers.slice(-2),c.headB]]){
   const [dx,dy]=normal[side],d=flag?c.length+c.neck:0;
   assert(Math.abs(coord[0]-anchor.x-dx*d)<.001);assert(Math.abs(coord[1]-anchor.y-dy*d)<.001)
  }
  if(manual){assert.equal(c.end,'left');assert.equal(c.q.y,164*.48)}
 }
}
console.log('PASS narrow diagonal: stroke terminates at the neck for automatic and custom sockets in all directions');
// A shallow S across a narrow vertical gap must spend real length turning
// into the tip, with complete dashes across both elbows.
for(const dash of ['dash','dot','solid'])for(const ends of ['start','both','end','none']){
 for(const distance of [2,8,15,24,36,55,90,160]){
  const rect=new Map([['a',{x:0,y:68+distance,w:212,h:68,radius:16}],['b',{x:212,y:0,w:248,h:68,radius:16}]]);
  const c=curve(testMap,{id:'s',a:'a',b:'b',style:{ends,width:2,dash}},rect);
  assert.equal(c.end,'bottom');
  assert(!/NaN|Infinity/.test(c.shaft));
  assert.deepEqual(c.at(0),c.p);assert.deepEqual(c.at(1),c.q);
  if(dash==='solid')assert(!c.dashes);
  else{
   const [ink,gap]=c.dashes.pattern.split(' ').map(Number);
   assert(Number.isInteger((c.dashes.length-ink)/(ink+gap)));
  }
  let prev=c.p;
  for(let i=1;i<=200;i++){
   const now=c.at(i/200);assert(now.x>=prev.x-1e-6&&now.y<=prev.y+1e-6);prev=now
  }
  if(distance===24){
   assert.equal((c.shaft.match(/ C /g)||[]).length,2);
   const nums=c.shaft.match(/-?[\d.]+(?:e[+-]?\d+)?/gi).map(Number);
   assert.equal(nums.at(-4),c.q.x);
   assert(nums.at(-3)-nums.at(-1)>1.9);
  }
 }
}
console.log('PASS shallow curves: 96 width, gap, head and stroke combinations, complete terminal dashes');
const sample={id:'clip16',name:'Beispiel',theme:{},nodes:[
 {id:'x',x:10,y:15,path:'X.md',alias:'Eins',style:{bg:'#abcdef'}},
 {id:'y',x:400,y:15,path:'Y.md',parent:'x'}],
 edges:[{id:'e',a:'x',b:'y',tree:true,label:'Beispiel',at:.4,startPort:{side:'right',t:.3}}],
 pins:[{id:'p',text:'Merken',x:12,y:18,anchor:'e'}],
 notes:[{id:'n',anchor:'e',body:[{tag:'b',kids:['vertraulich']}]}],
 frames:[{id:'f',name:'Bereich',area:{x:-5,y:0,w:660,h:130},keys:[]},{id:'g',name:'Paar',keys:['x','y']}]};
v.p.data.maps.push(sample);v.switchTo(sample);await v.p.pending;
const clipboard=new Map(),event=k=>{
 const ev=new window.Event(k,{bubbles:true,cancelable:true});
 Object.defineProperty(ev,'clipboardData',{value:{setData:(k,v)=>clipboard.set(k,v),getData:k=>clipboard.get(k)||''}});
 v.area.dispatchEvent(ev);return ev
};
const initialMap=JSON.stringify(v.m),originalCamera=[v.z,v.ox,v.oy];
v.openModel(true);assert(v.live.pane.querySelector('.kk-linenumbers').textContent.startsWith('1\n2'));
v.leaveModel();assert.deepEqual([v.z,v.ox,v.oy],originalCamera);
v.select(v.m.nodes[0]);document.execCommand=()=>false;
await press('x',{metaKey:true});assert.equal(JSON.stringify(v.m),initialMap);
document.execCommand=cmd=>cmd==='copy'&&event('copy').defaultPrevented;
await press('x',{metaKey:true});
assert.equal(v.m.nodes.length,1);assert.equal(v.m.edges.length,0);
assert(!JSON.stringify([...clipboard]).includes('vertraulich'));
assert(event('paste').defaultPrevented);
assert.equal(v.m.nodes[0].id,'x');assert.equal(v.m.edges[0].id,'e');assert.equal(v.m.nodes[1].parent,'x');
assert.equal(v.m.pins[0].anchor,'e');assert.equal(v.m.notes[0].anchor,'e');assert.equal(v.m.frames.length,2);
v.restore(v.undo,v.redo);assert.equal(v.m.nodes.length,1);
v.restore(v.undo,v.redo);assert.equal(JSON.stringify(v.m),initialMap);
v.m.nodes[0].fold=true;v.draw();v.select(v.m.nodes[0]);
assert(event('cut').defaultPrevented);assert.equal(v.m.nodes.length,0);
assert.equal(clipboard.get('text/plain'),'Eins');assert(!JSON.stringify([...clipboard]).includes('Merken'));
assert(event('paste').defaultPrevented);assert.equal(v.m.nodes[1].parent,'x');
assert.equal(v.m.pins[0].anchor,'e');assert.equal(v.m.notes[0].anchor,'e');
v.restore(v.undo,v.redo);v.restore(v.undo,v.redo);delete v.m.nodes[0].fold;v.draw();
assert.equal(JSON.stringify(v.m),initialMap);
console.log('PASS folded branch: move hidden children with their notes and connections without exporting captions');
v.visitFrame(v.m.frames[0]);assert(event('cut').defaultPrevented);
assert.equal(v.p.data.versions[0].label,'Vor Ausschneiden');
assert(v.p.data.versions[0].state.frames.length);
for(const k of ['nodes','edges','pins','notes','frames'])assert.equal(v.m[k].length,0);
v.pasteClip(v.p.clip,false,{x:200,y:220});
assert.equal(v.m.frames[0].area.x,200);assert.equal(v.m.nodes[0].x,215);assert.equal(v.m.pins[0].x,12);
v.restore(v.undo,v.redo);v.restore(v.undo,v.redo);
v.select(v.m.edges[0]);assert(event('cut').defaultPrevented);
assert.equal(v.m.notes.length,0);assert.equal(v.m.pins.length,0);assert.equal(v.m.nodes.length,2);
assert(event('paste').defaultPrevented);assert.equal(JSON.stringify(v.m),initialMap);
v.finishSelection(new Set(['x','y']));await press('x',{ctrlKey:true});
assert.equal(v.m.nodes.length,0);v.restore(v.undo,v.redo);
assert.equal(JSON.stringify(v.m),initialMap);
console.log('PASS cut: failed clipboard, keyboard and native cut, mixed selection, move with boundary relations and undo');
const fileCount=files.size;
v.finishSelection(new Set(['x','y']));assert(event('copy').defaultPrevented);
assert(!JSON.stringify([...clipboard]).includes('vertraulich'));
assert(event('paste').defaultPrevented);
const pasted=v.m.nodes.slice(2);assert.equal(pasted.length,2);
assert.equal(pasted[0].path,'X.md');assert.equal(pasted[1].parent,pasted[0].id);
assert.equal(v.m.edges[1].a,pasted[0].id);assert.equal(v.m.edges[1].b,pasted[1].id);
assert.equal(v.m.pins[1].anchor,v.m.edges[1].id);assert.equal(v.m.notes[1].anchor,v.m.edges[1].id);
assert.equal(v.m.pins[1].x,12);assert.equal(v.m.edges[1].at,.4);assert.deepEqual(v.m.frames[2].keys,pasted.map(o=>o.id));
assert.notEqual(v.m.notes[0].body,v.m.notes[1].body);
assert.equal(files.size,fileCount);assert(v.batch);
let src=modelSource(v.m);assert.deepEqual(compileModel(src,src.text,v.app.vault).map,v.m);
v.restore(v.undo,v.redo);assert.equal(v.m.nodes.length,2);v.restore(v.redo,v.undo);assert.equal(v.m.nodes.length,4);
v.select(v.m.edges[0]);event('copy');v.select(v.m.nodes[0]);await press('v',{metaKey:true,shiftKey:true});assert.equal(v.m.nodes[0].alias,'Beispiel');
v.finishSelection(new Set([pasted[1].id,pasted[0].id]));event('paste');
assert.equal(v.m.edges.at(-1).a,pasted[1].id);assert.equal(v.m.edges.at(-1).b,pasted[0].id);assert(!v.m.edges.at(-1).tree);
v.select(v.m.pins[0]);await press('d',{metaKey:true});assert.equal(v.target.anchor,'e');assert.notEqual(v.target.x,12);
v.visitFrame(v.m.frames[0]);const frameCount=v.m.frames.length;
await press('d',{ctrlKey:true});assert(v.activeFrame);assert(v.m.frames.length>frameCount);assert.notEqual(v.activeFrame,'f');
v.select(v.m.nodes[0]);event('copy');
const second={id:'paste16',name:'Ziel',theme:{},nodes:[],pins:[],edges:[]};
v.p.data.maps.push(second);v.switchTo(second);event('paste');assert.equal(v.m.nodes[0].path,'X.md');
clipboard.clear();assert(!event('paste').defaultPrevented);
console.log('PASS clipboard: token, privacy, independent IDs, Markdown reuse, group, note and pin anchors, redirection, labels, frame, cross-map, undo');
await v.p.pending;v.focus();await press('E',{shiftKey:true});assert(v.live&&!v.model);const live=v.live;
assert(!v.world.inert);assert.equal(document.activeElement,live.input);
const change=val=>{live.input.value=val;live.input.oninput()};
change(live.text.replace('Beispiel','Live-Titel'));await new Promise(r=>setTimeout(r,790));
assert(!live.dirty,live.pane.querySelector('.kk-modelstatus').textContent);assert.equal(v.m.nodes[0].alias,'Live-Titel');
assert.equal(document.activeElement,live.input);assert(!v.world.inert);
const fire=(elem,type,x,y)=>elem['on'+type]({target:elem,type,pointerId:1,button:0,clientX:x,clientY:y,preventDefault(){},stopPropagation(){}});
const beforeX=v.m.nodes[0].x;fire(v.world.querySelector('.kk-node'),'pointerdown',10,10);
fire(v.area,'pointermove',140,44);fire(v.area,'pointerup',140,44);
assert.notEqual(v.m.nodes[0].x,beforeX);assert(live.input.value.includes('"x":'+v.m.nodes[0].x));
v.edit();const txt=v.area.querySelector('.kk-inline');txt.value='Maus';txt.oninput();v.endInline(true);
assert(live.input.value.includes(' = Maus'));
const valid=live.input.value;
change(valid+'\nkaputt -> fehlt');live.refresh();assert(!live.valid);assert(live.dirty);
v.leaveModel();v.leaveModel();assert(!live.dirty);assert.equal(live.input.value,valid);
change(valid+'\nneu = Testseite');live.refresh();await v.applyModel();assert(files.has('Konzeptnotizen/Testseite.md'));
assert.equal(v.m.nodes.length,2);assert(v.live&&!v.model);
change(valid);live.refresh();assert(live.result.removed.length===1);await v.applyModel();assert.equal(live.confirm,'remove');
assert.equal(v.p.data.maps.find(m=>m.id==='paste16').nodes.length,2);
v.leaveModel();v.leaveModel();assert.equal(v.m.nodes.length,2);
live.mode.click();assert(v.model&&!v.live);v.model.mode.click();assert(!v.model&&v.live);v.leaveModel();
console.log('PASS live: keyboard open, automatic save, caret, real drag, inline rename, invalid input, explicit removal, preview switch');

const interrupted=()=>{
  v.openModel(true);
  const x=v.live,invalid=x.text+'\nkaputt -> fehlt';
  x.input.value=invalid;x.input.oninput();x.refresh();
  x.pane.querySelector('.kk-modelstatus button').click();
  assert.equal(x.input.value.slice(x.input.selectionStart,x.input.selectionEnd),'kaputt -> fehlt');
  window.dispatchEvent(new window.Event('pagehide'));
  window.dispatchEvent(new window.Event('pagehide'));
  v.leaveModel(true,true);return invalid
};
const draftBtn=caption=>[...document.querySelectorAll('.kk-draftitem button')].find(b=>b.textContent===caption);
const originalMap=JSON.stringify(v.m),invalidDraft=interrupted();
v.openModel(true);assert.equal(document.querySelectorAll('.kk-draftitem').length,1);
draftBtn('Als Vorschau öffnen').click();assert(v.model&&!v.live);
assert.equal(v.model.input.value,invalidDraft);assert(!v.model.valid);
assert.equal(JSON.stringify(v.model.base),originalMap);
v.model.input.value=v.model.text.replace(' = Maus',' = Wieder da');v.model.input.oninput();
await v.applyModel();assert.equal(v.m.nodes[0].alias,'Wieder da');
v.openModel(true);assert(!draftBtn('Verwerfen'));v.leaveModel();
interrupted();v.m.name+=' neu';v.save();await v.p.pending;
v.openModel(true);assert(!draftBtn('Als Vorschau öffnen'));assert(draftBtn('Text auswählen'));
draftBtn('Verwerfen').click();draftBtn('Wirklich verwerfen?').click();
assert(!draftBtn('Verwerfen'));v.leaveModel();
console.log('PASS draft recovery: line selection, interruption, deduplication, protected preview, save, stale text only and discard');
const previous=structuredClone(v.m);
previous.nodes[0].x-=50;previous.nodes[0].alias='Vorher';
previous.edges=[{id:'p',a:previous.nodes[0].id,b:previous.nodes[1].id,label:'Zusammenhang'}];
previous.pins=[{id:'sticky',anchor:'p',text:'Merken',x:0,y:42}];
v.checkpoint('Vergleich',previous);v.openLab('versions');
const present=JSON.stringify(v.p.data);
document.querySelector('[aria-label="Mit aktueller Karte vergleichen"]').click();
const dialog=document.querySelector('.kk-compare');
assert.equal(dialog.querySelectorAll('svg').length,2);assert(dialog.querySelector('polygon'));
assert(dialog.textContent.includes('Vorher')&&dialog.textContent.includes('Position')&&dialog.textContent.includes('Merken'));
assert(!/NaN|undefined/.test(dialog.innerHTML));
dialog.querySelector('.kk-comparediff').focus();assert(dialog.querySelector('.kk-traced'));
assert.equal(JSON.stringify(v.p.data),present);dialog.remove();v.openLab(null);
console.log('PASS compare: paired diagrams, object labels, position, connection, anchored sticky, keyboard highlight and no writes');
const noteTarget=v.m.nodes[0];v.select(noteTarget);v.showMapNotes(noteTarget);
const noteTool=()=>v.tools.querySelector('[aria-label="Notes · T"]');
assert(!noteTool()?.classList.contains('kk-selected'));
const editable=v.side.querySelector('.kk-currentnote .kk-noteeditor');
editable.textContent='Meine Note';editable.oninput();
const keyEvent=new window.KeyboardEvent('keydown',{bubbles:true,cancelable:true,metaKey:true,key:'Enter'});
editable.dispatchEvent(keyEvent);await v.p.pending;
assert(keyEvent.defaultPrevented);assert.equal(v.panel,'notes');assert(v.noteOverview);assert.equal(document.activeElement,v.area);
assert(v.m.notes.some(n=>n.anchor===noteTarget.id&&n.body.includes('Meine Note')));
assert(noteTool().classList.contains('kk-selected'));v.select(v.m.nodes[1]);assert(!noteTool().classList.contains('kk-selected'));
console.log('PASS Note: Mod+Enter flushes to disk, closes the editor, returns focus and highlights only attached Notes');
v.openLab('discussion');const author=v.side.querySelector('.kk-labfield'),comment=v.side.querySelector('.kk-commenttext');
author.value='Max';comment.value='Noch prüfen';comment.oninput();
comment.dispatchEvent(new window.KeyboardEvent('keydown',{bubbles:true,cancelable:true,ctrlKey:true,key:'Enter'}));
assert.equal(v.m.comments[0].text,'Noch prüfen');assert.equal(v.m.comments[0].anchor,v.m.nodes[1].id);
assert(!v.side.querySelector('.kk-commenttext').value);
v.openLab('check');v.openLab('transfer');assert(v.side.textContent.includes('MindMup'));
v.openLab(null);v.z=.2;v.transform();assert(v.world.classList.contains('kk-distant'));
v.z=1;v.transform();assert(!v.world.classList.contains('kk-far'));
const [parent,child]=v.m.nodes;child.parent=parent.id;const x=child.x;
const moveParent=shift=>{
 const box=v.world.querySelector('.kk-node');
 box.onpointerdown({target:box,type:'pointerdown',pointerId:1,button:0,shiftKey:shift,clientX:0,clientY:0,preventDefault(){},stopPropagation(){}});
 fire(v.area,'pointermove',140,44);fire(v.area,'pointerup',140,44)
};
moveParent(true);assert.equal(child.x,x);v.p.data.moveChildren=false;moveParent(false);assert.equal(child.x,x);
moveParent(true);assert.notEqual(child.x,x);
console.log('PASS UI: comments, shortcuts, export and preflight panels, semantic zoom, modifier-only movement and inverted preference');
{
// Real event propagation through child elements and toolbar controls.
v.cancelMode();v.z=1;v.ox=0;v.oy=0;v.draw();
const [from,to]=v.m.nodes,down=el=>el.dispatchEvent(new window.MouseEvent('pointerdown',{button:0,bubbles:true,cancelable:true}));
const button=(root,name)=>root.querySelector('[aria-label="'+name+'"]');
const sendKey=(t,key,opts={})=>t.dispatchEvent(new window.KeyboardEvent('keydown',{bubbles:true,cancelable:true,key,...opts}));
const nodeEl=n=>v.world.querySelector('.kk-node[data-key="'+n.id+'"]');
button(v.foot,'Verbindung hinzufügen').click();assert(v.pickSource);down(nodeEl(from));assert.equal(v.connect,from.id);
const cancelButton=v.hint.querySelector('button');cancelButton.focus();sendKey(cancelButton,'Escape');
assert(!v.connect&&!v.sel&&!v.pickSource&&!v.world.querySelector('.kk-ghost'));
v.select(from);button(v.tools,'Verbindung hinzufügen · L').click();
const prevEdges=v.m.edges.length;down(nodeEl(to).querySelector('.kk-text'));
assert.equal(v.m.edges.length,prevEdges+1);assert(v.editing);
sendKey(document.activeElement,'Escape');assert.equal(v.m.edges.length,prevEdges+1);assert(!v.connect);
assert.equal(v.m.edges.at(-1).b,to.id);
v.select(to);button(v.tools,'Kommentieren').click();
const editor=()=>v.side.querySelector('.kk-commenttext');
editor().value='unfertig';editor().oninput();v.select(from);assert.equal(editor().value,'');
v.select(to);assert.equal(editor().value,'unfertig');
editor().value='Sonderwort';editor().oninput();sendKey(editor(),'Enter',{metaKey:true});
const savedComment=v.m.comments[0];assert.equal(savedComment.anchor,to.id);
v.bubbles.find(b=>b.list.includes(savedComment)).group.querySelector('.kk-badge').click();
assert.equal(v.side.querySelector('.kk-threadfocus').dataset.thread,savedComment.id);
v.commentToggle.click();assert(v.annotations.classList.contains('kk-expanded'));
button(v.foot,'Kommentar platzieren').click();assert.equal(v.placing,'comment');
const coord=v.worldPoint({clientX:0,clientY:0});down(v.area);
assert.deepEqual(v.commentPoint,coord);assert.equal(v.panel,'discussion');
editor().value='Freier Hinweis';editor().oninput();sendKey(editor(),'Enter',{ctrlKey:true});
const freeComment=v.m.comments[0];assert.deepEqual(freeComment.point,coord);assert(!freeComment.anchor);
v.openLab('findAll');const query=v.side.querySelector('input');query.value='Sonderwort';query.oninput();
v.side.querySelector('.kk-segments button').click();assert(v.localSearch);
const filter=label=>[...v.side.querySelectorAll('.kk-filters button')].find(b=>b.textContent.startsWith(label)).click();
filter('Frames');assert.equal(v.side.querySelectorAll('.kk-labrow').length,0);
filter('Kommentare');assert.equal(v.side.querySelectorAll('.kk-labrow').length,1);
sendKey(query,'Enter');assert.equal(v.panel,'discussion');assert.equal(v.threadId,savedComment.id);
// Save a real editor note then immediately open its Markdown file.
const {PageMirror}=require('../src/pages');
const pageAPI={};new Function('module','require','api',main+'\nObject.assign(api,{title,noteText,styleFor})')({},()=>({Plugin:class{},ItemView:class{},Modal:class{},FuzzySuggestModal:class{}}),pageAPI);
v.p.pages=new PageMirror(v.p,pageAPI,()=>{});
v.showMapNotes(to);
const inputNote=v.side.querySelector('.kk-currentnote .kk-noteeditor');
inputNote.textContent='Jetzt öffnen';inputNote.oninput();await v.openNote(to);
assert.equal(window.last.path,to.path);assert(window.last.body.includes('Jetzt öffnen'));assert(window.last.body.includes('Sonderwort'));
assert(window.last.body.includes('> [!info]-'));assert(!window.last.body.includes('Freier Hinweis'));
console.log('PASS page integration: opening a page flushes pending edits and only its anchored comments');
const annotationsTest=require("../src/annotations");v.playback={};annotationsTest.rebuild(v,{});assert.equal(v.annotations.childElementCount,0);v.playback=null;
console.log('PASS actual pointer capture, Esc from toolbar, durable target click, drafts, badges, free comments and scoped search');
}
assert.deepEqual(errors,[]);await v.onClose();dom.window.close();
})().catch(err=>{console.error(err);process.exitCode=1})
