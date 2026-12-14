const fs=require('node:fs'),assert=require('node:assert/strict');
const dir='../';
const main=fs.readFileSync(dir+'main.js','utf8'),data=JSON.parse(fs.readFileSync('original.json','utf8'));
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
class FuzzySuggestModal extends Modal {
  setPlaceholder(label){this.contentEl.setAttribute('aria-label',label)}
  onOpen(){}
  onClose(){}
}
const lib={TFile,ItemView,Modal,Plugin,FuzzySuggestModal,Notice:class{constructor(m){window.notice=m}}};
const app={vault:{on(){},read:async f=>f.body,process:async(f,fn)=>f.body=fn(f.body),getAbstractFileByPath:p=>files.get(p),createFolder:async p=>files.set(p,{}),create:async(p,b)=>{if(files.has(p))throw Error('existing file');let f=new TFile(p,b);files.set(p,f);return f}},fileManager:{generateMarkdownLink:f=>'[['+f.path.split('/').pop().slice(0,-3)+']]'},workspace:{getLeaf:()=>({openFile:f=>window.last=f})}};
for(const n of data.maps[0].nodes)files.set(n.path,new TFile(n.path,'# '+n.path));
require('./vault.js').install(app,data,window);
window.files=files;
let module={};new Function('module','require',main)(module,()=>lib);
return (async()=>{const p=new module.exports();await p.onload();window.v=p.factory({app});await window.v.onOpen()})();

};
await mock({main,data}); const v=window.v,files=window.files;
const get=async fn=>{global.last=window.last;return fn()};
const key=async k=>{document.activeElement.dispatchEvent(new window.KeyboardEvent('keydown',{bubbles:true,cancelable:true,ctrlKey:k.includes('Control+'),key:k.split('+').at(-1)}));await wait()};
const type=async t=>{assert.equal(['INPUT','TEXTAREA'].includes(document.activeElement.tagName),true);document.activeElement.value=t;document.activeElement.dispatchEvent(new window.Event('input'))};
const count=()=>get(()=>v.m.nodes.length);
const page={locator:q=>({count:()=>document.querySelectorAll(q).length,click:async()=>{document.querySelector(q).click();await wait()},selectOption:async val=>{const s=document.querySelector(q);s.value=val;s.onchange();await wait()}}),getByText:s=>({click:async()=>{[...document.querySelectorAll('button')].find(x=>x.textContent===s||x.getAttribute('aria-label')===s).click();await wait()},waitFor:()=>assert.ok(document.body.textContent.includes(s))})};
assert.equal(await count(),7);
{
  const openCount=()=>document.querySelectorAll('[aria-label="Kartenbefehl suchen …"]').length;
  v.focus();
  await key('Control+k');
  v.palette(); // The host scope and the capturing listener can both handle the shortcut.
  assert.equal(openCount(),1);
  v.commandPicker.close();
  assert.equal(openCount(),0);
  await key('Control+k');
  assert.equal(openCount(),1);
  v.commandPicker.close();
  assert.equal(openCount(),0);
  console.log('PASS command picker handles duplicate invocations and reopens after dismissal');
}
assert.equal(v.tools.hidden,true);
assert.equal(v.world.querySelectorAll('.kk-tether').length,3);
await key('ArrowRight');assert.equal(v.tools.hidden,false);
await key('ArrowLeft');assert.equal(await get(()=>v.node.path),'Konzeptnotizen/Macht.md');
await key('ArrowRight');assert.equal(await get(()=>v.node.path),'Konzeptnotizen/Agendamacht.md');
await key('Tab');await type('Planung');await key('Tab');await type('Interviews');await key('Enter');
assert.equal(await count(),9);assert.equal(await get(()=>v.node.path),'Konzeptnotizen/Interviews.md');
await key('Enter');await type('Befragung');await key('Enter');assert.equal(await count(),10);
assert.equal(await get(()=>v.m.nodes.at(-1).parent===v.m.nodes.at(-2).parent),true);
await key('ArrowRight');assert.equal(await get(()=>v.node.path),'Konzeptnotizen/Befragung.md');
await key('n');await type('Testmemo');await key('Control+Enter');assert.equal(v.target.text,'Testmemo');v.select(v.m.nodes.at(-1));
await key('l');await key('ArrowUp');await key('Enter');await type('ergänzt');await key('Enter');assert.equal(await get(()=>v.target.label),'ergänzt');
await key('n');await type('Kantenkommentar');await key('Control+Enter');assert.equal(v.target.text,'Kantenkommentar');v.select(v.m.edges.at(-1));
await key('Backspace');assert.equal(await get(()=>v.m.edges.length),10);
await key('Control+z');assert.equal(await get(()=>v.m.edges.length),11);
await get(()=>v.select(v.m.nodes[0]));await key('f');assert.equal(await page.locator('.kk-node').count(),1);await key('f');
await get(()=>v.exportMap());let snapshot=JSON.parse(await get(()=>last.body));
assert.equal(snapshot.nodes.filter(n=>n.type==='file').length,10);const noteIds=new Set(snapshot.nodes.filter(n=>n.type==='text').map(n=>n.id));
assert.equal(snapshot.edges.filter(e=>!noteIds.has(e.toNode)).length,11);
assert.equal(snapshot.edges.filter(e=>noteIds.has(e.toNode)&&e.toEnd==='none'&&e.fromEnd==='none').length,3);
await page.getByText('Graph-Links',{exact:true}).click();
await page.locator('.mod-cta').click();assert.ok(await get(()=>files.get('Konzeptnotizen/Planung.md').body.includes('[[Befragung]]')));
await page.getByText('Graph-Links',{exact:true}).click();await page.getByText('Keine neuen Verknüpfungen.').waitFor();
await page.locator('.kk-maps').selectOption('praxis');assert.equal(await count(),3);
await key('ArrowRight');await key('o');assert.equal(await get(()=>last.path),'Konzeptnotizen/Macht.md');
await key('Tab');await key('Escape');assert.equal(await count(),3);
await key('b');assert.ok(v.target.a);await key('Escape');assert.ok(v.node.path);assert.deepEqual(errors,[]);console.log('PASS: navigation, create, chain Tab, siblings, memo, link, edge memo, undo, fold, canvas, link preview, deduplication, switching maps, opening file, cancellation');

const fire=(o,type,extra={})=>o['on'+type](new window.MouseEvent(type,{bubbles:true,cancelable:true,button:0,...extra}));
const drag=(o,x,y,u,w)=>{
  fire(o,'pointerdown',{clientX:x,clientY:y});fire(v.area,'pointermove',{clientX:u,clientY:w});fire(v.area,'pointerup',{clientX:u,clientY:w})
};
const round=x=>Math.round(x*100)/100;
const button=(selector,where=v.contentEl)=>{const a=where.querySelector(selector);assert.ok(a,selector);a.click()};
const props=(selector)=>[...v.side.querySelectorAll(selector)];
const left=()=>document.querySelector('.kk-left'),right=()=>document.querySelector('.kk-right');
const confirm=async str=>{await type(str);await key('Enter')};
v.switchTo(v.p.data.maps[0]);v.select(v.m.nodes[0]);v.z=1;v.ox=v.oy=0;
assert.equal(v.m.pins.length,5);
v.p.data.guides=false;const root=v.m.nodes[0];
assert.ok(left()&&right());
left().click();await confirm('Linkes Kind');const child=v.node;
assert.ok(child.x<root.x);assert.equal(child.parent,root.id);
await key('p');await confirm('Überbegriff');assert.equal(child.parent,v.node.id);assert.equal(v.node.parent,root.id);
assert.equal(v.m.edges.filter(e=>e.b===child.id&&e.tree).length,1);
v.select(root);right().click();await confirm('Rechtes Kind');assert.ok(v.node.x>root.x);
v.select(root);await key('s');assert.equal(v.panel,'object');
const change=(sel,value)=>{sel.value=value;sel.dispatchEvent(new window.Event('change'))};
change(props('select')[0],'left');assert.equal(root.style.align,'left');
change(props('input[type=color]')[0],'#bb7744');assert.equal(root.style.bg,'#bb7744');
button('button[aria-label="Aufzählung"]');assert.equal(root.style.list,true);
for(const [field,num] of [['Eckradius',26],['Schriftgröße',24],['Innenabstand',18],['Randstärke',4]]){
  const r=v.side.querySelector('input[aria-label="'+field+'"]');r.value=num;r.dispatchEvent(new window.Event('input'));r.dispatchEvent(new window.Event('change'))
}
assert.deepEqual([root.style.radius,root.style.size,root.style.pad,root.style.width],[26,24,18,4]);
assert.equal(v.area.querySelector('.kk-chosen .kk-rowtext').textContent,'•  Macht');
button('button[aria-label="Kursiv"]');button('button[aria-label="Unterstreichen"]');assert.ok(root.style.italic&&root.style.underline);
v.select(v.m.nodes[2]);await key(' ');await type('Liste A\nListe B');document.activeElement.select();v.toggleList(document.activeElement);await key('Control+Enter');assert.ok(v.node.alias.includes('- Liste A'));
v.select(root);const first=v.m.pins.find(p=>p.anchor===root.id);
const pos=p=>v.pinRects.get(p.id);
const init=pos(first);v.z=1;v.ox=v.oy=0;
drag(v.area.querySelector('.kk-node.kk-chosen'),25,25,140,130);
assert.equal(pos(first).x-init.x,115);assert.equal(pos(first).y-init.y,105);
const before=pos(first);drag(v.area.querySelector('.kk-pin'),10,10,57,38);assert.equal(pos(first).x-before.x,47);assert.equal(pos(first).y-before.y,28);
const line=v.m.edges.find(e=>e.label==='prägt'&&v.m.pins.some(p=>p.anchor===e.id));
const pin=v.m.pins.find(p=>p.anchor===line.id);assert.ok(line&&pin);
v.select(line);
for(const dir of ['start','both','none','end']){
  change(props('select')[0],dir);
  assert.equal(line.style.ends,dir);
  await get(()=>v.exportMap());const raw=JSON.parse(window.last.body).edges.find(t=>t.id===line.id);
  assert.equal(raw.fromEnd,['start','both'].includes(dir)?'arrow':'none');assert.equal(raw.toEnd,['end','both'].includes(dir)?'arrow':'none');
}
change(props('select')[1],'dash');assert.equal(line.style.dash,'dash');
change(props('select')[2],'straight');assert.equal(line.style.route,'straight');
const oldPin=pos(pin);const elem=[...v.area.querySelectorAll('.kk-hit')][v.m.edges.indexOf(line)];
drag(elem,20,20,70,100);assert.equal(round(pos(pin).x-oldPin.x),50);assert.equal(round(pos(pin).y-oldPin.y),80);
const oldC1={...line.c1};drag(v.area.querySelector('.kk-handle:not(.kk-stretch):not(.kk-socket)'),220,30,225,21);
assert.equal(line.c1.x-oldC1.x,5);assert.equal(line.c1.y-oldC1.y,-9);
const dest=v.m.nodes.find(n=>n.id===line.b),xDest=dest.x;
drag(v.area.querySelector('.kk-stretch'),200,10,330,66);assert.equal(dest.x-xDest,130);
const aRect=v.rect.get(line.a);drag(v.area.querySelector('.kk-socket'),0,0,aRect.x+aRect.w/2,aRect.y-80);assert.equal(line.startPort.side,'top');
const c=v.curves.get(line.id),pt=c.at(.73);
drag(v.area.querySelector('.kk-edge.kk-chosen'),c.label.x,c.label.y,pt.x,pt.y);
assert.ok(Math.abs(line.at-.73)<.02);
assert.equal(round(pos(pin).x+90),round(v.curves.get(line.id).label.x));
const endpos={...pos(pin)};v.select(line);v.drop();assert.equal(pin.anchor,undefined);assert.equal(pos(pin).x,endpos.x);
await key('Control+z');assert.equal(v.m.pins.find(o=>o.id===pin.id).anchor,line.id);
v.addPin(null);await type('Frei');await key('Control+Enter');const free=v.target;assert.ok(!free.anchor);
button('button[aria-label="Anheften"]',v.tools);fire(document.querySelector('.kk-node'),'pointerdown');assert.equal(free.anchor,root.id);
button('button[aria-label="Lösen"]',v.tools);assert.ok(!free.anchor);
v.togglePanel('theme');change(props('input[type=color]')[0],'#e1e2e3');assert.equal(v.m.theme.paper,'#e1e2e3');
await v.p.pending;assert.deepEqual(window.saved,JSON.parse(JSON.stringify(v.p.data)));
const tool4=(name)=>button('[aria-label="'+name+'"]',v.foot);
const node4=()=>v.world.querySelector('.kk-node');
const arrow4=()=>v.world.querySelector('.kk-ghost path')?.getAttribute('d');
const serialized4=JSON.stringify(v.m), ox4=v.ox,oy4=v.oy;
tool4('Auswählen');assert.equal(v.hand,true);
drag(node4(),10,10,75,35);assert.equal(v.ox,ox4+65);assert.equal(v.oy,oy4+25);
await key('Delete');await key('ArrowDown');assert.equal(v.oy,oy4-55);assert.equal(JSON.stringify(v.m),serialized4);
tool4('Auswählen');assert.equal(v.hand,false);
await key('h');assert.equal(v.hand,true);await key('v');assert.equal(v.hand,false);
const count7=v.m.pins.length,undo7=v.undo.length;
const putPin=()=>v.area.onpointerdown({target:v.area,button:0,clientX:451,clientY:270,preventDefault(){},stopPropagation(){}});
tool4('Freie Haftnotiz');assert.equal(v.placing,'pin');assert(!v.editing);await key('Escape');assert(!v.placing);
tool4('Freie Haftnotiz');putPin();assert.equal(document.activeElement.placeholder,'Notiz schreiben …');await key('Enter');
assert.equal(v.m.pins.length,count7);assert.equal(v.undo.length,undo7);
v.select(v.m.nodes[0]);await key('n');await type('  ');document.activeElement.blur();
assert.equal(v.m.pins.length,count7);assert.equal(v.undo.length,undo7);
tool4('Freie Haftnotiz');putPin();await confirm('Test');assert.equal(v.target.text,'Test');
await key(' ');await confirm('');assert.equal(v.target.text,'');assert.ok(!JSON.stringify(v.m).includes('Doppelklick zum Schreiben'));
const number4=v.m.edges.length;
v.select(v.m.nodes[0]);button('.kk-add-edge',v.tools);assert.ok(v.world.querySelector('.kk-source'));
const d4=arrow4();assert.ok(d4&&!d4.includes('NaN'));
v.pointAt({target:v.area,clientX:987,clientY:545});assert.notEqual(arrow4(),d4);
v.area.onpointerdown({target:v.area,button:0,clientX:864,clientY:764,preventDefault(){},stopPropagation(){}});
assert.ok(v.connect);const parked4=arrow4();v.pointAt({target:v.area,clientX:150,clientY:65});assert.notEqual(arrow4(),parked4);
v.pointAt({target:v.area,clientX:123,clientY:600});assert.notEqual(arrow4(),parked4);
await key('Escape');assert.equal(v.m.edges.length,number4);assert.ok(!arrow4());assert.ok(!v.connect);
await key('Escape');tool4('Verbindung hinzufügen');assert.ok(v.pickSource);fire(node4(),'pointerdown');
assert.ok(v.connect);fire(node4(),'pointerdown');assert.ok(v.connect);assert.ok(!v.editing);
const target4=v.world.querySelectorAll('.kk-node')[1];
v.pointAt({target:target4,clientX:123,clientY:100});assert.ok(target4.classList.contains('kk-destination'));
fire(target4,'pointerdown');assert.equal(v.p.data.maps[0].edges.length,number4+1);await key('Enter');assert.equal(v.m.edges.length,number4+1);
const newEdge4=v.target;assert.equal(newEdge4.label,'');const n4=v.m.nodes.length;
await key('n');await confirm('Anhang');const tag4=v.target;assert.equal(tag4.anchor,newEdge4.id);
v.select(newEdge4);button('.kk-remove-edge',v.tools);assert.equal(v.m.edges.length,number4);assert.equal(v.m.nodes.length,n4);assert.ok(!tag4.anchor);
await key('Control+z');assert.equal(v.m.pins.find(x=>x.id===tag4.id).anchor,newEdge4.id);
assert.equal(v.m.edges.length,number4+1);assert.equal(v.m.nodes.length,n4);
v.select(v.m.nodes[0]);await key('l');tool4('Auswählen');assert.ok(!v.connect&&!v.hand);
console.log('PASS: hand drag on node, H/V, empty pin, edit/clear, preview, move across blank space, cancel, source/target, unlabeled edge, delete, undo with attached pin');

{
const m={id:'sel',name:'Auswahl',theme:{},nodes:[
{id:'a',path:'a.md',x:0,y:0},{id:'b',parent:'a',path:'b.md',x:400,y:0},
{id:'c',parent:'b',path:'c.md',x:800,y:0},{id:'d',path:'d.md',x:850,y:160}],
edges:[{id:'ab',tree:true,a:'a',b:'b',label:'besitzt'},{id:'bc',a:'b',b:'c',label:'',tree:true}],
pins:[{id:'p',text:'Hi',anchor:'a',x:0,y:40},{id:'q',text:'Test',anchor:'bc',x:0,y:190},{id:'r',x:310,y:310,text:'Frei'}]};
v.p.data.maps.push(m);v.switchTo(m);v.z=.5;v.ox=100;v.oy=50;v.transform();
const box=k=>v.world.querySelector('[data-key="'+k+'"]');
const send=(kind,x,y,options={})=>v.area['onpointer'+kind]({target:v.area,button:0,clientX:x,clientY:y,type:'pointer'+kind,preventDefault(){},stopPropagation(){},...options});
const mark=(x,y,X,Y,opts)=>{send('down',x,y,opts);send('move',X,Y);assert.ok(v.area.querySelector('.kk-marquee'));send('up',X,Y);assert.ok(!v.area.querySelector('.kk-marquee'))};
const shift=k=>{fire(box(k),'pointerdown',{shiftKey:true});fire(v.area,'pointerup',{shiftKey:true})};
const cmd=k=>fire(box(k),'pointerdown',{metaKey:true});
const picked=()=>[...v.pickedKeys()].sort().join(',');
const base=JSON.stringify(m);
mark(420,98,90,35);assert.equal(picked(),'a,ab,b');assert.ok(v.world.querySelector('.kk-groupbox'));
assert.equal(v.world.querySelectorAll('.kk-hit.kk-multi').length,1);assert.equal(v.ox,100);assert.equal(v.oy,50);
assert.equal(v.tools.hidden,false);assert.equal(v.tools.querySelector('.kk-batchcount').textContent,'3 ausgewählt');
shift('b');assert.equal(picked(),'a,ab');cmd('ab');assert.equal(picked(),'a');cmd('b');assert.equal(picked(),'a,b');
mark(115,100,200,145,{shiftKey:true});assert.equal(picked(),'a,b,p');
send('down',5,5);send('move',1000,1000);await key('Escape');assert.equal(picked(),'a,b,p');assert.ok(!v.tracking);
fire(box('a'),'pointerdown',{clientX:110,clientY:55});send('move',120,65);send('cancel',120,65);
assert.equal(JSON.stringify(v.m),base);assert.equal(v.undo.length,0);
drag(box('b'),310,55,330,75);assert.equal(v.m.nodes[0].x,40);assert.equal(v.m.nodes[1].y,40);assert.equal(v.m.nodes[2].x,800);assert.equal(v.m.pins[0].y,40);assert.equal(v.pinRects.get('p').y,148);
assert.equal(v.undo.length,1);await key('Control+z');assert.equal(JSON.stringify(v.m),base);assert.equal(picked(),'a,b,p');
const command5=async(k,opts)=>{v.area.dispatchEvent(new window.KeyboardEvent('keydown',{key:k,bubbles:true,cancelable:true,...opts}));await wait()};
await command5('z',{metaKey:true,shiftKey:true});assert.equal(v.m.nodes[0].x,40);assert.equal(picked(),'a,b,p');
await key('Control+z');await command5('ArrowDown',{shiftKey:true});assert.equal(v.m.nodes[1].y,10);assert.equal(v.m.pins[0].y,40);
await key('Control+z');
const md=files.size;
button('[aria-label="Auswahl aus Karte entfernen"]',v.tools);assert.equal(v.m.nodes.length,2);assert.equal(v.m.nodes[0].parent,undefined);
assert.equal(v.m.edges.length,0);assert.equal(v.m.pins.length,2);assert.ok(!v.m.pins[0].anchor);assert.equal(v.m.pins[0].y,224);assert.equal(files.size,md);
await key('Control+z');assert.equal(JSON.stringify(v.m),base);assert.equal(picked(),'a,b,p');
await command5('a',{metaKey:true});assert.equal(v.batch.size,9);
button('[aria-label="Auswahl färben"]',v.tools);button('[aria-label="#e8603c"]',v.flyout);
assert.equal(v.m.edges[0].style.border,'#e8603c');assert.equal(v.m.nodes[2].style.bg,'#e8603c');assert.equal(v.m.pins[0].style.bg,'#e8603c');
await key('Control+z');
button('[aria-label="Auswahl einpassen"]',v.tools);assert.ok(Number.isFinite(v.z));await key('Delete');assert.equal(v.m.nodes.length+v.m.edges.length+v.m.pins.length,0);
await key('Control+z');assert.equal(JSON.stringify(v.m),base);assert.equal(v.batch.size,9);await key('Escape');assert.equal(picked(),'');
cmd('a');cmd('d');cmd('c');button('[aria-label="Ausrichten und verteilen"]',v.tools);
[...v.flyout.querySelectorAll('button')].find(x=>x.textContent==='Oben ausrichten').click();
assert.equal(v.m.nodes[3].y,0);await key('Control+z');assert.equal(JSON.stringify(v.m),base);
v.arrangeBatch('x','space');assert.equal(v.m.nodes[2].x,425);await key('Control+z');
v.finishSelection(new Set(['q','bc']));const y=v.pinRects.get('q').y;await key('ArrowDown');assert.equal(round(v.pinRects.get('q').y),y+1);
await key('Control+z');await key('Backspace');assert.equal(v.m.edges.length,1);assert.equal(v.m.pins.length,2);
await key('Control+z');await key('h');assert.equal(picked(),'');await key('v');
v.select(v.m.nodes[1]);await key('f');await key('Control+a');assert.equal(picked(),'a,ab,b,d,p,r');
await key('ArrowRight');assert.equal(v.m.nodes[2].x,801);
await key('Control+z');await key('Escape');v.select(v.m.nodes[0]);await key(' ');await key('Control+a');assert.ok(!v.batch);await key('Escape');
v.switchTo(v.p.data.maps[0]);assert.ok(!v.batch);assert.deepEqual(errors,[]);
console.log('PASS: reverse marquee at 50%, Shift/Meta, additive selection, cancel, mixed drag, delete and undo/redo, attachments, select-all, color, fit, align, distribute, nudge, folds, text focus, map switch');
}

{
const spot=new Function(main.match(/const clamp=.*;/)[0]+main.slice(main.indexOf('function floatSpot('),main.indexOf('function padded('))+';return floatSpot')();
let seed=887125;
const random=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);
let hits=0,shelf=0;
for(let i=0;i<5000;i++){
 const w=260+random()*1300,h=105+random()*870,fw=Math.min(w-16,537),fh=w<560?88:44;
 const g=Array.from({length:5},()=>({x:random()*w-18,y:random()*h-18,w:36,h:36}));
 const a=spot(w,h,fw,fh,[{x:w/2-fw/2,y:h/2-70},{x:w/2-fw/2,y:h/2+30,bias:14}],g);
 if(!a){shelf++;continue}
 hits++;assert.ok(a.x>=8&&a.y>=8&&a.x+a.w<=w-7.99&&a.y+a.h<=h-7.99);
 for(const r of g)assert.ok(a.x>=r.x+r.w-1e-6||a.x+a.w<=r.x+1e-6||a.y>=r.y+r.h-1e-6||a.y+a.h<=r.y+1e-6)
}
assert.ok(hits>3500&&shelf>0);
const e=v.m.edges.find(t=>v.curves.has(t.id));v.select(e);v.z=1;
const pt=v.curves.get(e.id).label;v.ox=555-pt.x;v.oy=300-pt.y;
const stub=(box,w,h)=>Object.defineProperties(box,{offsetWidth:{value:w,configurable:true},offsetHeight:{value:h,configurable:true}});
stub(v.tools,535,44);stub(v.flyout,190,195);
const grips=[...v.world.querySelectorAll('.kk-handle')];assert.equal(grips.length,5);
const coords=[[500,240],[230,100],[725,100],[700,347],[800,468]];
grips.forEach((g,i)=>g.getBoundingClientRect=()=>({left:coords[i][0],top:coords[i][1],width:16,height:16}));
const check=box=>{if(box.parentNode===v.mapShelf)return;let x=parseFloat(box.style.left),y=parseFloat(box.style.top);
 for(const [a,b] of coords)assert.ok(x+box.offsetWidth<=a-10||x>=a+26||y+box.offsetHeight<=b-10||y>=b+26)};
if(v.mapIdle)await new Promise(r=>setTimeout(r,200));v.positionTools();check(v.tools);assert.ok(v.tools.parentNode===v.area);
button('[aria-label="Pfeilrichtung"]',v.tools);check(v.flyout);
const wheel5=(ctrlKey=false)=>v.area.dispatchEvent(new window.WheelEvent('wheel',{deltaY:5,deltaX:3,clientX:480,clientY:240,bubbles:true,ctrlKey,cancelable:true}));
const sleep5=n=>new Promise(r=>setTimeout(r,n));
wheel5();assert.ok(v.flyout.hidden);assert.equal(v.tools.style.visibility,'hidden');await sleep5(100);wheel5(true);
await sleep5(90);assert.equal(v.tools.style.visibility,'hidden');await sleep5(130);
assert.equal(v.tools.style.visibility,'visible');assert.equal(v.sel,e.id);check(v.tools);
stub(v.tools,1150,400);v.positionTools();assert.ok(v.tools.parentNode===v.mapShelf);
for(const el of [v.tools,v.flyout]){delete el.offsetWidth;delete el.offsetHeight}
v.select(v.m.nodes[0]);assert.ok(v.tools.parentNode===v.area);
console.log('PASS: '+hits+' floating positions, '+shelf+' shelf fallbacks, 5 grip obstacles, submenu, scroll reset, delayed restore, zoom');
}

{
const m5={id:'testgrips',name:'Bogen',theme:{},nodes:[{id:'a',path:'x.md',x:200,y:90},{id:'b',path:'y.md',x:840,y:140}],edges:[
{id:'extreme',a:'a',b:'b',label:'Verbindung',c1:{x:-970.6,y:1842.1},c2:{x:186.5,y:942.3}}],pins:[]};
v.p.data.maps.push(m5);v.switchTo(m5);v.select(m5.edges[0]);
const before=JSON.stringify(m5);
for(const z of [.2,.47,.86,1,1.7]){
 v.z=z;v.ox=v.oy=0;v.transform();
 for(const g of v.mapGrips.controls){
  const x=parseFloat(g.b.style.left)*z,y=parseFloat(g.b.style.top)*z;
  assert.ok(x>=18.9&&x<=1161.1&&y>=18.9&&y<=523.1);
  assert.equal(parseFloat(g.line.getAttribute('x2')),parseFloat(g.b.style.left))
 }
 assert.ok(v.mapGrips.controls[0].ratio<1||z===.2);
}
assert.equal(JSON.stringify(m5),before);
v.z=1;v.transform();const g5=v.mapGrips.controls[0];const x5=m5.edges[0].c1.x;drag(g5.b,40,120,52,120);
assert.equal(round(m5.edges[0].c1.x-x5),round(12/g5.ratio));await key('Control+z');assert.equal(JSON.stringify(v.m),before);
v.switchTo(v.p.data.maps[0]);console.log('PASS: off-screen control projection at 5 zoom levels, projected drag and undo, no geometry change on zoom');
}

{
v.select(v.m.nodes[0]);v.fit();const untouched=JSON.stringify(v.m),history=v.undo.length;
const mini=v.miniPanel;Object.defineProperties(mini,{clientWidth:{value:196},clientHeight:{value:110}});
v.renderOverview();assert.equal(v.miniShapes.childNodes.length,v.visibleBoxes().size);
assert.ok(v.miniShapes.querySelector('rect[stroke="var(--kk-light)"]'));
assert.equal(v.miniShapes.querySelector('[fill="var(--ka)"]'),null);
const dot=v.miniTransform;
const wp=v.overviewPoint({clientX:80,clientY:45},dot);
fire(mini,'pointerdown',{clientX:80,clientY:45});fire(mini,'pointerup',{clientX:80,clientY:45});
assert.equal(round(v.ox+wp.x*v.z),590);assert.equal(round(v.oy+wp.y*v.z),305);
const x=v.ox,y=v.oy,cur=v.miniTransform;
fire(mini,'pointerdown',{clientX:cur.x+(590-x)*cur.s/v.z,clientY:cur.y+(305-y)*cur.s/v.z});
fire(mini,'pointermove',{clientX:120,clientY:60});assert.notEqual(v.ox,x);await key('Escape');
assert.equal(v.ox,x);assert.equal(v.oy,y);assert.ok(!v.tracking);
const z=v.z;
mini.dispatchEvent(new window.WheelEvent('wheel',{deltaY:-15,clientX:110,clientY:56,bubbles:true,cancelable:true}));
assert.ok(v.z>z);v.miniLocate.click();
const r=v.rect.get(v.sel);assert.equal(round(v.ox+(r.x+r.w/2)*v.z),590);
await key('m');assert.equal(v.miniToggle.getAttribute('aria-expanded'),'false');v.miniToggle.click();assert.equal(v.miniClosed,false);
assert.equal(JSON.stringify(v.m),untouched);assert.equal(v.undo.length,history);assert.deepEqual(errors,[]);
console.log('PASS: minimap content, highlight, click, drag, cancel, wheel zoom, jump to selection, collapse, history isolation');
}

const rootNow=v.m.nodes[0];v.select(rootNow);
const tap=where=>{if(where===v.area)v.area.onpointerdown({target:where,button:0,clientX:160,clientY:120,preventDefault(){},stopPropagation(){}});else fire(where,'pointerdown',{clientX:160,clientY:120});fire(v.area,'pointerup',{clientX:160,clientY:120})};
const targetBox=()=>v.world.querySelector('.kk-node');
v.lastTap=null;tap(targetBox());tap(targetBox());
assert.equal(v.tools.hidden,true);assert.ok(document.activeElement.matches('.kk-node > textarea'));assert.equal(v.area.querySelectorAll('.kk-ask').length,0);
await type('Titel ohne Popup');await key('Escape');assert.notEqual(rootNow.alias,'Titel ohne Popup');assert.equal(v.tools.hidden,false);
await key(' ');await type('Titel ohne Popup');tap(v.area);
assert.equal(rootNow.alias,'Titel ohne Popup');assert.equal(v.tools.hidden,true);assert.equal(v.target,undefined);
v.select(rootNow);await key('Tab');assert.ok(document.activeElement.matches('.kk-node > textarea'));
await type('Entwurf X');await key('Escape');assert.ok(!files.has('Konzeptnotizen/Entwurf X.md'));
button('[aria-label="Haftnotiz anheften · N"]',v.tools);
assert.ok(document.activeElement.matches('.kk-pin > textarea'));await type('Direkt am Knoten');await key('Enter');
assert.equal(v.target.anchor,rootNow.id);
assert.equal(v.world.querySelectorAll('.kk-tether').length,v.m.pins.filter(x=>x.anchor).length);
v.select(rootNow);
button('[aria-label="Fett"]',v.tools);assert.equal(rootNow.style.bold,false);
button('[aria-label="Füllfarbe"]',v.tools);button('[aria-label="#e8603c"]',v.flyout);assert.equal(rootNow.style.bg,'#e8603c');
button('[aria-label="Karte umbenennen"]',v.bar);await type('Karte Test');await key('Enter');
assert.equal(v.m.name,'Karte Test');
await v.exportMap();assert.equal(window.last.path,'Karte Test.canvas');
await v.exportMap();assert.equal(window.last.path,'Karte Test (2).canvas');
button('[aria-label="Neue Karte"]',v.bar);await type('Leere Karte');await key('Enter');
assert.equal(v.m.name,'Leere Karte');assert.equal(v.tools.hidden,true);
assert.deepEqual(errors,[]);
console.log('PASS: double tap, inline node, blur/escape, draft discarded, linked sticky, toolbar, colors, renaming, named export, new map')

v.switchTo(v.p.data.maps[0]);
{
const m7=v.m,r=m7.nodes[0],source=files.get(r.path),content=source.body,filesBefore=files.size;
const edit7=()=>v.side.querySelector('.kk-noteeditor');
const enter7=html=>{const el=edit7();el.innerHTML=html;el.dispatchEvent(new window.Event('input',{bubbles:true}))};
const click7=label=>button('[aria-label="'+label+'"]',v.side);
v.select(r);button('[aria-label="Notes · T"]',v.tools);assert.equal(v.panel,'notes');assert.ok(edit7());assert.ok(!m7.notes);
enter7('<h1>Aufgaben</h1><p>Eine <b>Idee</b> zum Thema</p><ol><li>Eintrag</li></ol><a href="javascript:alert(1)">Kein Skript</a>');
assert.equal(m7.notes.length,1);assert.equal(m7.notes[0].anchor,r.id);
assert.ok(v.world.querySelector('.kk-hasnote'));assert.ok(!JSON.stringify(m7.notes).includes('javascript:'));
await key('Escape');await v.p.pending;assert.equal(source.body,content);assert.equal(files.size,filesBefore);
v.select(m7.edges[0]);await key('t');enter7('<i>zweite Notiz</i>');v.focus();assert.equal(m7.notes.length,2);
assert.equal(m7.notes[0].anchor,m7.edges[0].id);
v.select(r);assert.equal(edit7().querySelector('b').textContent,'Idee');
click7('Aktionen für Note');[...v.side.querySelectorAll('button')].find(x=>x.textContent==='Obsidian-Seite öffnen').click();assert.equal(window.last.path,r.path);
click7('Freie Note erstellen');assert.ok(document.activeElement.matches('.kk-freetitle'));assert.equal(m7.notes.length,2);
await type('Ohne Seitenbezug');await key('Enter');enter7('Freier Text');v.focus();assert.equal(m7.notes.length,3);assert.ok(!m7.notes[0].anchor);
const input7=v.side.querySelector('input[type=search]');input7.focus();await type('aufgaben');assert.equal(v.side.querySelectorAll('.kk-notecard:not([hidden])').length,1);await key('Enter');assert.equal(v.sel,r.id);
assert.equal(files.size,filesBefore);assert.equal(source.body,content);
await v.exportMapNotes();assert.equal(files.size,filesBefore+1);const exported=[...files.values()].at(-1).body;
assert.ok(exported.includes('**Idee**')&&exported.includes('1. Eintrag')&&exported.includes('Freier Text'));assert.ok(!exported.includes('javascript:'));
v.select(m7.nodes[2]);button('[aria-label="Notes öffnen"]',v.world);assert.ok(edit7());
click7('Aktionen für Note');[...v.side.querySelectorAll('button')].find(x=>x.getAttribute('aria-label')==='Note löschen').click();
assert.equal(m7.notes.length,2);await key('Control+z');assert.equal(v.m.notes.length,3);
v.select(v.m.nodes[0]);v.drop();assert.equal(v.m.notes.length,3);assert.equal(source.body,content);await key('Control+z');
v.select(v.m.nodes[0]);assert.ok(edit7().querySelector('h1'));
v.switchTo(v.p.data.maps[1]);assert.equal(v.side.querySelectorAll('.kk-notecard').length,0);
v.switchTo(v.p.data.maps[0]);assert.equal(v.side.querySelectorAll('.kk-notecard').length,3);click7('Notes schließen');assert.ok(v.side.hidden);
console.log('PASS: independent notes for nodes, edges and map, format roundtrip, URL safety, focus, search, jump, export, delete, undo, map isolation, unchanged Markdown');
}

/*NEW8*/
{
const m={id:'suite',name:'Labor Süd',nodes:[
{id:'a',path:v.p.data.maps[0].nodes[0].path,x:0,y:0,style:{bg:'#cb7213',align:'left'}},
{id:'b',path:'Spektrum.md',x:400,y:0,parent:'a'},
{id:'c',path:'Diagnose.md',x:800,y:0,parent:'b'},
{id:'d',path:'Prüfung.md',x:1250,y:180}],
edges:[{id:'ab',tree:true,a:'a',b:'b',label:'definiert',style:{ends:'both',border:'#a23263',dash:'dash'}},{id:'bc',a:'b',b:'c',tree:true,label:'vertieft'}],
pins:[{id:'p',text:'Merksatz',anchor:'bc',x:0,y:124}],
notes:[{id:'note',anchor:'bc',body:[{tag:'strong',kids:['Fließbandtest']}]}]};
const data=v.p.data;delete data.guides;data.maps.push(m);v.switchTo(m);
const before=JSON.stringify([...files]);const select=k=>v.select(v.m.nodes.concat(v.m.edges,v.m.pins).find(o=>o.id===k));
const click=(s,where=v.side)=>button('[aria-label="'+s+'"]',where);
const box=k=>v.world.querySelector('[data-key="'+k+'"]');
const input=async(s,t)=>{const a=v.side.querySelector('input[aria-label="'+s+'"]');a.focus();await type(t);await key('Enter')};
v.z=1;v.ox=v.oy=0;v.transform();
fire(box('d'),'pointerdown',{clientX:0,clientY:0});fire(v.area,'pointermove',{clientX:-448,clientY:-177});
assert.equal(v.guideLayer.children.length,2);fire(v.area,'pointerup',{clientX:-448,clientY:-177});
assert.equal(m.nodes[3].x,800);assert.equal(m.nodes[3].y,0);assert.equal(v.guideLayer.children.length,0);
fire(box('d'),'pointerdown',{clientX:0,clientY:0});fire(v.area,'pointermove',{clientX:3,clientY:4,altKey:true});fire(v.area,'pointerup',{clientX:3,clientY:4,altKey:true});
assert.equal(m.nodes[3].x,803);assert.equal(m.nodes[3].y,4);
m.nodes[3].x=1250;m.nodes[3].y=185;v.draw();
click('Werkzeuge',v.bar);click('Smart Guides');assert.equal(data.guides,false);click('Smart Guides');assert.equal(data.guides,true);
assert.equal(data.versions.filter(x=>x.map===m.id).length,1);
console.log('PASS8 snap in two dimensions, Option override, settings, automatic checkpoint');
v.finishSelection(new Set(['a','b','ab']));await key('Control+g');assert.equal(m.frames.length,1);assert.equal(m.frames[0].keys.length,2);
assert.ok(v.frameOfSelection());v.openLab('groups');click('Frame umbenennen');await input('Neuer Name','Kennzahlen');
assert.equal(m.frames[0].name,'Kennzahlen');
drag(v.world.querySelector('.kk-framecaption'),15,15,55,55);assert.equal(m.nodes[0].x,40);assert.equal(m.nodes[1].x,440);assert.equal(m.nodes[2].x,800);
click('Frame einklappen',v.world);assert.ok(!box('a')&&box('d'));assert.equal(v.curves.size,0);
click('Frame aufklappen',v.world);assert.ok(box('a'));assert.equal(v.curves.size,2);
select('a');const old=v.captureView();await key('z');assert.equal(v.rect.size,2);assert.equal(v.pinRects.size,0);
v.bar.querySelector('[title="Nachbarschaft wechseln"]').click();assert.equal(v.rect.size,3);assert.equal(v.pinRects.size,1);
await key('Escape');assert.equal(v.rect.size,4);assert.deepEqual(v.captureView(),old);
console.log('PASS8 frame title, group drag, fold, edges, 1/2-hop focus and camera restore');
v.openLab('presets');await input('Vorlage benennen','Orange');select('ab');await input('Vorlage benennen','Richtung');
v.finishSelection(new Set(['b','d','bc']));click('Orange');assert.equal(m.nodes[1].style.bg,'#cb7213');assert.equal(m.nodes[3].style.align,'left');
click('Richtung');assert.equal(m.edges[1].style.ends,'both');assert.equal(m.edges[1].style.dash,'dash');
select('a');v.openLab('links');assert.match(v.side.textContent,/Dieselbe Seite/);
const ref=v.side.querySelector('select');change(ref,data.maps[0].id);assert.equal(m.nodes[0].linkedMap,data.maps[0].id);
const initial=v.captureView(),undoOld=v.undo.length;click('Detailkarte öffnen',v.world);assert.equal(v.m.id,data.maps[0].id);
click('Zurück zu Labor Süd',v.bar);assert.deepEqual(v.captureView(),initial);assert.equal(v.undo.length,undoOld);
v.openLab('links');click('Verweis lösen');assert.equal(m.nodes[0].linkedMap,undefined);
click('Neue Detailkarte');assert.equal(v.node.path,m.nodes[0].path);assert.notEqual(m.id,v.m.id);
v.openLab('links');assert.match(v.side.textContent,/Labor Süd/);
console.log('PASS8 bulk style library, same file reference, map link create/remove, back and history');
await key('/');assert.equal(v.panel,'findAll');
for(const [q,cat] of [['Spektrum','Knoten'],['definiert','Verbindung'],['merksatz','Haftnotiz'],['kennzahlen','Frame'],['fliessbandtest','Note']]){
  await type(q);assert.ok(v.side.querySelector('.kk-labresults').textContent.includes(cat),q)
}
await key('Enter');assert.equal(v.m.id,'suite');assert.equal(v.sel,'bc');assert.equal(v.panel,'notes');assert.match(v.side.textContent,/Fließbandtest/);
v.focus();click('Frame einklappen',v.world);await key('/');await type('sud definiert');await key('Enter');assert.equal(v.sel,'ab');assert.ok(v.curves.has('ab'));assert.ok(!m.frames[0].closed);
console.log('PASS8 global search, umlaut, note body and edge reveal in closed frame');
v.openLab('tour');click('Auswahl speichern');select('d');click('Auswahl speichern');click('Ausschnitt speichern');assert.equal(m.shots.length,3);click('Nach unten');assert.equal(m.shots[0].keys[0],'d');
const view=v.captureView();click('Präsentation starten');assert.equal(v.playback.index,0);const x0=v.ox;await key('ArrowRight');assert.equal(v.playback.index,1);assert.notEqual(x0,v.ox);await key('End');assert.equal(v.playback.index,2);await key('Escape');assert.ok(!v.playback);assert.deepEqual(v.captureView(),view);
console.log('PASS8 camera stops, reordering, next, end and exit restores previous view');
v.openLab('versions');await input('Stand benennen','Konzept A');const version=data.versions[0];assert.equal(version.label,'Konzept A');
v.pickGroup(m.frames[0]);v.removeBatch();assert.equal(m.frames.length,0);assert.equal(m.nodes.length,2);
v.openLab('versions');const byText=t=>[...v.side.querySelectorAll('button')].find(o=>o.textContent===t).click();
byText('Wiederherstellen');byText('Bestätigen');assert.equal(v.m.nodes.length,4);assert.equal(v.m.frames.length,1);
assert.equal(data.versions[0].label,'Vor Wiederherstellung');assert.equal(data.versions[0].state.nodes.length,2);
await key('Control+z');assert.equal(v.m.nodes.length,2);v.loadCheckpoint(version,true);assert.notEqual(v.m.id,m.id);assert.equal(v.m.nodes.length,4);assert.equal(v.m.shots.length,3);
v.openLab('groups');click('Gruppe auflösen');assert.equal(v.m.frames.length,0);assert.equal(v.m.nodes.length,4);
for(let i=0;i<15;i++)v.checkpoint('auto',m,true,true);
assert.equal(data.versions.filter(r=>r.map===m.id&&r.auto).length,12);assert.ok(data.versions.includes(version));assert.equal(JSON.stringify([...files]),before);
console.log('PASS8 snapshot restore, undo, copy, pruning, manual retained, dissolve frame, no file writes');
}
v.switchTo(v.p.data.maps[0]);await v.p.pending;const data2=structuredClone(window.saved);
const loaded=JSON.stringify(data2);
await mock({main,data:data2});
assert.equal(loaded,JSON.stringify(window.v.p.data));
assert.ok(window.v.curves.get(line.id));assert.deepEqual(errors,[]);
console.log('PASS: left/right, parent, style/controls, lists, shift, pin coordinates, labels, curves, length, ports, arrow export, detach, reattach, persistence')

})().catch(err=>{console.error(err);process.exitCode=1})