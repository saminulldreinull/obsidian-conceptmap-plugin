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
const get=async fn=>{global.last=window.last;return fn()};
const key=async k=>{document.activeElement.dispatchEvent(new window.KeyboardEvent('keydown',{bubbles:true,cancelable:true,ctrlKey:k.includes('Control+'),key:k.split('+').at(-1)}));await wait()};
const type=async t=>{assert.equal(['INPUT','TEXTAREA'].includes(document.activeElement.tagName),true);document.activeElement.value=t;document.activeElement.dispatchEvent(new window.Event('input'))};
const count=()=>get(()=>v.m.nodes.length);
const page={locator:q=>({count:()=>document.querySelectorAll(q).length,click:async()=>{document.querySelector(q).click();await wait()},selectOption:async val=>{const s=document.querySelector(q);s.value=val;s.onchange();await wait()}}),getByText:s=>({click:async()=>{[...document.querySelectorAll('button')].find(x=>x.textContent===s||x.getAttribute('aria-label')===s).click();await wait()},waitFor:()=>assert.ok(document.body.textContent.includes(s))})};
const src=JSON.stringify([...files]),len=v.m.notes.length,edges=JSON.stringify(v.m.edges),nodes=JSON.stringify(v.m.nodes);
assert.ok(len>1);
const notes=()=>v.side.querySelectorAll('.kk-notecard'),click=(base,label)=>{const a=base.querySelector('[aria-label="'+label+'"]');assert.ok(a,label);a.click()};
v.select(v.m.nodes[0]);click(v.bar,'Notes');assert.equal(notes().length,len);
assert.equal(v.side.querySelectorAll('.kk-notetop .kk-erasenote').length,len);
const k=v.sel,removed=v.m.notes[1].id;
click(notes()[1],'Aktionen für Note');assert.ok(!notes()[1].querySelector('.kk-noteextras').hidden);
click(notes()[1].querySelector('.kk-noteextras'),'Note löschen');assert.equal(v.sel,k);assert.equal(v.m.notes.length,len-1);assert.ok(!v.m.notes.find(o=>o.id===removed));
await key('Control+z');assert.equal(v.m.notes.length,len);
const anchor=v.m.notes.find(n=>n.anchor).anchor;v.select([...v.m.nodes,...v.m.edges].find(x=>x.id===anchor));v.showMapNotes();
assert.equal(notes().length,len);click(v.side,'Alle Notes dieser Karte');assert.equal(notes().length,len);
click(v.tools,'Weitere Aktionen');click(v.flyout,'Note löschen');assert.equal(v.m.notes.length,len-1);
assert.equal(JSON.stringify(v.m.edges),edges);assert.equal(JSON.stringify(v.m.nodes),nodes);assert.equal(JSON.stringify([...files]),src);
const pins=v.m.pins.length;const sticky=v.side.querySelector(".kk-stickcard");click(sticky,"Aktionen für Haftnotiz");assert.ok(!sticky.querySelector(".kk-noteextras").hidden);[...sticky.querySelectorAll("button")].find(b=>b.textContent==="Haftnotiz löschen").click();assert.equal(v.m.pins.length,pins-1);await key("Control+z");assert.equal(v.m.pins.length,pins);
assert.deepEqual(errors,[]);console.log('PASS9 all notes, preview menu, object menu, deletion and undo without modifying nodes, edges or files')
})().catch(err=>{console.error(err);process.exitCode=1})
