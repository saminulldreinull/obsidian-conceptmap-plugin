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
class Modal{constructor(app){this.app=app;this.contentEl=document.createElement('div')}setTitle(){}open(){document.body.prepend(this.contentEl);this.onOpen()}close(){this.contentEl.remove();this.onClose()}}
class Plugin{constructor(){this.app=app}async loadData(){return data}async saveData(d){window.saved=d}registerView(k,f){this.factory=f}registerEvent(){}addRibbonIcon(){}addCommand(){}}
const lib={TFile,ItemView,Modal,Plugin,FuzzySuggestModal:Modal,Notice:class{constructor(m){window.notice=m}}};
const app={vault:{on(){},read:async f=>f.body,process:async(f,fn)=>f.body=fn(f.body),getAbstractFileByPath:p=>files.get(p),createFolder:async p=>files.set(p,{}),create:async(p,b)=>{if(files.has(p))throw Error('existing file');let f=new TFile(p,b);files.set(p,f);return f}},fileManager:{generateMarkdownLink:f=>'[['+f.path.split('/').pop().slice(0,-3)+']]'},workspace:{getLeaf:()=>({openFile:f=>window.last=f})}};
for(const n of data.maps[0].nodes)files.set(n.path,new TFile(n.path,'# '+n.path));
require('./vault.js').install(app,data,window);
window.files=files;
let module={};new Function('module','require',main)(module,()=>lib);
return (async()=>{const p=new module.exports();await p.onload();window.v=p.factory({app});await window.v.onOpen()})();

};
await mock({main,data}); const v=window.v,files=window.files;
const m=v.m,initial=JSON.stringify(m),before=JSON.stringify([...files]);
const node=id=>v.world.querySelector('.kk-node[data-key="'+id+'"]');
const press=async(key,shiftKey=false)=>{
  document.activeElement.dispatchEvent(new window.KeyboardEvent('keydown',{bubbles:true,cancelable:true,key,shiftKey}));await wait()
};
const style=v.area.style;
for(let i=1;i<=360;i++){
  v.z=i/100;v.ox=-214.5;v.oy=91;v.transform();
  if(i<=12){assert.equal(style.backgroundImage,'none');continue}
  assert.notEqual(style.backgroundImage,'none');
  const step=parseFloat(style.backgroundSize);
  assert(step>=17.9999&&step<=36.0001);
  assert(Math.abs(parseFloat(style.getPropertyValue('--kk-grid-pos'))+step/2-v.ox)<1e-6);
  const a=+style.getPropertyValue('--kk-fine') + +style.getPropertyValue('--kk-coarse');
  assert(a>0&&a<=1.00001);
  if(i>=48)assert(Math.abs(a-1)<1e-6)
}
v.z=.75;v.transform();assert.equal(style.getPropertyValue('--kk-fine'),'0');
v.z=1;v.transform();m.theme.plain=true;v.transform();assert.equal(style.backgroundImage,'none');
delete m.theme.plain;v.transform();assert.equal(JSON.stringify(m),initial);
console.log('PASS grid: 360 zoom levels, world alignment, fade thresholds and no-grid setting');
const root=m.nodes[0];
const paintedColours=()=>({
 boxes:Array.from(v.world.querySelectorAll('.kk-node,.kk-edge,.kk-pin'),b=>[b.style.backgroundColor,b.style.color,b.style.borderColor]),
 lines:Array.from(v.world.querySelectorAll('g[data-edge] path,g[data-edge] polygon'),b=>[b.getAttribute('stroke'),b.getAttribute('fill')]),
 miniature:Array.from(v.miniShapes.querySelectorAll('rect'),b=>b.getAttribute('fill'))
});
for(const scheme of ['theme-light','theme-dark']){
 document.body.className=scheme;await wait();
 const expected=paintedColours();
 assert.equal(node(root.id).style.backgroundColor,'rgb(22, 86, 83)');
 assert(expected.lines.length>m.edges.length&&expected.boxes.length>m.nodes.length);
 for(const accent of ['#d23e30','#ffee88','#eb0077']){
  document.body.style.setProperty('--interactive-accent',accent);await wait();
  assert.deepEqual(paintedColours(),expected);
  assert.equal(JSON.stringify(m),initial)
 }
}
document.body.className='';await wait();
const former=root.style;
root.style={...former,bg:'#887ff8',fg:'#101a28',border:'#a2abbc'};v.paint();
const fixed=paintedColours();
document.body.style.setProperty('--interactive-accent','#552277');await wait();
assert.deepEqual(paintedColours(),fixed);
assert.equal(node(root.id).style.backgroundColor,'rgb(136, 127, 248)');
assert.equal(node(root.id).style.borderColor,'rgb(162, 171, 188)');
assert.equal(node(root.id).style.color,'rgb(16, 26, 40)');
if(former===undefined)delete root.style;else root.style=former;
v.paint();assert.equal(JSON.stringify(m),initial);
console.log('PASS accent: preset and manual colours, edges, labels, pins and minimap stable across accents on light and dark paper');
const chosen=m.nodes[1];v.select(chosen);const prior=v.captureView();
const toggle=()=>v.tools.querySelector('[aria-label^="Umfeld hervorheben"]').click();
toggle();assert(v.spotlight.dim);assert.equal(v.rect.size,m.nodes.length);
assert.equal(v.z,prior.z);assert.equal(v.ox,prior.ox);assert.equal(v.oy,prior.oy);
assert(node(chosen.id).classList.contains('kk-litcenter'));
const lines=v.world.querySelectorAll('g[data-edge]');
assert.equal(lines.length,m.edges.length);
for(const e of m.edges){
 const associated=e.a===chosen.id||e.b===chosen.id;
 assert.equal(v.world.querySelector('g[data-edge="'+e.id+'"]').classList.contains('kk-dimmed'),!associated);
 if(associated)assert(!node(e.a).classList.contains('kk-dimmed')&&!node(e.b).classList.contains('kk-dimmed'))
}
assert(v.world.querySelectorAll('.kk-node.kk-dimmed').length>0);
await press('Escape');assert.deepEqual(v.captureView(),prior);
await press('Z',true);assert(v.spotlight.dim);await press('z');assert(!v.spotlight.dim);assert(v.rect.size<m.nodes.length);
await press('Escape');assert.deepEqual(v.captureView(),prior);assert.equal(JSON.stringify(m),initial);
console.log('PASS context: incoming/outgoing, click, Shift+Z, Z isolation, Escape, camera and undo');
v.allMapNotes();const side=v.side;
const button=k=>side.querySelector('[data-kind="'+k+'"]');
const count=k=>+button(k).querySelector('.kk-filtercount').textContent;
const input=()=>side.querySelector('input[type=search]');
const search=q=>{const el=input();el.focus();el.value=q;el.oninput()};
assert.equal(count('edges'),m.edges.length);assert.equal(count('notes'),m.notes.length);
button('notes').click();button('pins').click();
assert(side.querySelector('.kk-withoutnotes').open);
search('Budgetfreigabe Entscheidungsmacht');assert.equal(count('edges'),1);
await press('Enter');assert.equal(v.target.id,m.edges[3].id);assert.equal(document.activeElement.className,'kk-noteeditor kk-noteempty');
assert.equal(JSON.stringify(m),initial);
const ed=document.activeElement;ed.textContent='Hinweis zur Freigabe';ed.dispatchEvent(new window.Event('input'));v.focus();await v.p.pending;
assert.equal(count('edges'),7);assert.equal(count('notes'),3);assert.equal(m.notes.length,4);
v.allMapNotes();assert.equal(side.querySelectorAll('.kk-relationnotes .kk-notecard').length,1);
search('Hinweis');assert.equal(count('edges'),1);assert.equal(count('notes'),0);
button('edges').click();assert(!side.querySelector('.kk-notesempty').hidden);
v.showMapNotes(m.edges[3]);assert.equal(button('edges').getAttribute('aria-pressed'),'true');
assert.equal(button('notes').getAttribute('aria-pressed'),'false');
assert.equal(side.querySelector('.kk-currentnote .kk-noteeditor').textContent,'Hinweis zur Freigabe');
side.querySelector('.kk-currentnote .kk-erasenote').click();assert.equal(m.notes.length,3);assert.equal(m.edges.length,7);
assert.equal(JSON.stringify([...files]),before);assert.deepEqual(errors,[]);
console.log('PASS relations: filters, search by both endpoints, create from unannotated, edit and delete without touching arrows or Markdown');
const fire=(o,type,x,y,extra={})=>{
 const e=new window.MouseEvent(type,{bubbles:true,cancelable:true,button:0,clientX:x,clientY:y,...extra});
 Object.defineProperty(e,'target',{value:o});o['on'+type](e)
};
const drag=(o,x,y,u,w,extra={})=>{
  fire(o,'pointerdown',x,y,extra);fire(v.area,'pointermove',u,w,extra);fire(v.area,'pointerup',u,w,extra)
};
const click=(p,label)=>{const b=p.querySelector('[aria-label="'+label+'"]');assert(b,label);b.click()};
const identity=()=>{v.z=1;v.ox=v.oy=0;v.transform()};
const sample={id:'frame14',name:'Flächen',theme:{},nodes:[
 {id:'a',path:'x.md',x:60,y:70},{id:'b',path:'y.md',x:910,y:70}],
 edges:[{id:'ab',a:'a',b:'b',label:'wirkt'}],pins:[
 {id:'p',text:'Frei',x:150,y:160},{id:'z',text:'Am Pfeil',anchor:'ab',x:0,y:40}]};
v.p.data.maps.push(sample);v.switchTo(sample);v.openLab('groups');
click(v.side,'Frame aufziehen');identity();assert(v.drawingFrame);assert(v.area.classList.contains('kk-drawingframe'));
drag(v.area,400,300,25,30);assert.equal(sample.frames.length,1);
const region=sample.frames[0];assert.deepEqual(region.area,{x:25,y:30,w:375,h:270});
const nameInput=()=>v.area.querySelector('.kk-areatitle');
assert.equal(document.activeElement,nameInput());nameInput().value='Einordnung';await press('Enter');
assert.equal(region.name,'Einordnung');assert.equal(v.world.querySelectorAll('.kk-framegrip').length,4);
const cap=()=>v.world.querySelector('.kk-freeframe .kk-framecaption');
drag(cap(),110,40,130,60);assert.deepEqual([region.area.x,sample.nodes[0].x,sample.nodes[1].x,sample.pins[0].x,sample.pins[1].x],[45,80,910,170,0]);
drag(cap(),130,60,140,70,{altKey:true});assert.equal(region.area.x,55);assert.equal(sample.nodes[0].x,80);
const corner=()=>v.world.querySelector('[data-corner="se"]');
drag(corner(),0,0,66,33);assert.deepEqual(region.area,{x:55,y:60,w:441,h:303});
const beforeCancel=JSON.stringify(v.m);fire(corner(),'pointerdown',0,0);fire(v.area,'pointermove',50,50);
await press('Escape');assert.equal(JSON.stringify(v.m),beforeCancel);assert(!v.tracking);
await press('F',true);fire(v.area,'pointerdown',20,30);fire(v.area,'pointermove',510,500);
await press('Escape');assert.equal(JSON.stringify(v.m),beforeCancel);
await press('F',true);identity();drag(v.area,625,550,625,550);await press('Enter');
assert.equal(v.m.frames.length,2);const second=v.m.frames[1];
assert.equal(second.area.w,520);v.cleanGroups();assert.equal(v.m.frames.length,2);
assert.equal(v.slideList('map',{}).length,2);
const camera=()=>[v.ox,v.oy,v.z];
await press('PageUp');assert.equal(v.activeFrame,region.id);
const c1view=camera();await press('PageDown');assert.equal(v.activeFrame,second.id);assert.notDeepEqual(camera(),c1view);
await press('PageDown');assert.equal(v.activeFrame,region.id);
const savedContents=JSON.stringify([v.m.nodes,v.m.edges,v.m.pins]);
await v.exportMap();const exported=JSON.parse(window.last.body);
assert.equal(exported.nodes[0].type,'group');assert.equal(exported.nodes[0].label,'Einordnung');
await press('Delete');assert.equal(v.m.frames.length,1);
assert.equal(JSON.stringify([v.m.nodes,v.m.edges,v.m.pins]),savedContents);
v.restore(v.undo,v.redo);assert.equal(v.m.frames.length,2);assert.equal(v.frameOfSelection(),undefined);
v.openLab('groups');click(v.side,'Nächster Frame · Bild ↓');assert(v.activeFrame);
console.log('PASS free frames: draw/click, naming, content drag, Alt, resize, cancel, navigation, empty frames, map tour, export, delete and undo');
v.openLab(null);identity();v.p.data.guides=false;
const edge=v.m.edges[0],source=v.m.nodes[0],dest=v.m.nodes[1];dest.y=source.y;v.select(edge);
const arc=()=>v.curves.get('ab'),xy=n=>Math.hypot(n.x,n.y);
const targetNode=()=>v.world.querySelector('[data-key="b"]');
const farX=dest.x;drag(v.world.querySelector('.kk-hit'),50,0,50,680);
assert(edge.bendSpan);assert.equal(arc().c1.y,680*4/3);
const manual=arc().path,shape=JSON.stringify(edge),midY=arc().p.y;
const nearX=source.x+v.rect.get('a').w+38;
drag(targetNode(),farX,0,nearX,0);
assert.equal(dest.x,nearX);assert(xy(arc().c1)<22);assert(Math.abs(arc().label.y-midY)<18);
assert.equal(v.pinRects.get('z').y,arc().label.y+40);
drag(targetNode(),nearX,0,farX,0);assert.equal(arc().path,manual);assert.equal(JSON.stringify(edge),shape);
v.select(edge);
const lineOption=label=>{click(v.tools,'Linienart');click(v.flyout,label)};
lineOption('Bogen fixieren');assert(edge.fixedBend);drag(targetNode(),farX,0,nearX,0);
assert.equal(arc().c1.y,680*4/3);
v.select(edge);lineOption('Bogen wieder anpassen');assert(!edge.fixedBend);
const lockedY=arc().c1.y;assert.equal(lockedY,680*4/3);
lineOption('Kurve zurücksetzen');assert(!edge.c1&&!edge.bendSpan);
dest.x=farX;v.paint();drag(v.world.querySelector('.kk-hit'),0,0,0,60);
dest.x=source.x;dest.y=source.y+400;v.paint();assert.equal(arc().start,'bottom');
assert.equal(xy(arc().c1),0);assert.equal(arc().manual,false);
dest.y=source.y+75;dest.x=source.x+145;v.paint();assert.equal(arc().start,'bottom');
dest.x=farX;dest.y=source.y;v.paint();const oldShape=arc().path;
v.z=.12;v.transform();v.paint();assert.equal(arc().path,oldShape);
for(let x=0;x<200;x++){
 dest.x=source.x+212+x;v.paint();
 const c=arc();assert(!c.path.includes('NaN'));assert(c.p.x<=c.u.x&&c.u.x<=c.v.x&&c.v.x<=c.q.x)
}
console.log('PASS adaptive edges: long bend, shrink, restore, tether, freeze, reset, rotate, short gaps, zoom, 200 positions');
const legacy=structuredClone(sample);legacy.id='legacy14';legacy.edges[0].c1={x:2,y:-310};legacy.edges[0].c2={x:-3,y:-360};
const legacyModel=JSON.stringify(legacy);v.p.data.maps.push(legacy);v.switchTo(legacy);identity();
assert.equal(JSON.stringify(legacy),legacyModel);const basis=arc().path;
drag(targetNode(),0,0,-580,0);const adapted=arc().path;
assert.notEqual(basis,adapted);assert(legacy.edges[0].bendSpan);
const reboot=structuredClone(legacy);v.p.data.maps[v.p.data.maps.indexOf(legacy)]=reboot;
v.draw();assert.equal(arc().path,adapted);assert.deepEqual(errors,[]);
console.log('PASS old curves: read-only opening, first move and serialization roundtrip');
await v.onClose();dom.window.close();
})().catch(err=>{console.error(err);process.exitCode=1})
