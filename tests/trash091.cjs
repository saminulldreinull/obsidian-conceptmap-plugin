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
const unrelated=()=>JSON.stringify([v.m.nodes,v.m.edges,v.m.pins,...files]),original=unrelated();
const paper=()=>v.side.querySelector('.kk-currentnote .kk-erasenote');
const label=()=>paper()?.getAttribute('aria-label');
const total=()=>v.m.notes?.length||0;
const input=t=>{const edit=v.side.querySelector('.kk-noteeditor');edit.textContent=t;edit.dispatchEvent(new window.Event('input',{bubbles:true}))};
for(const kind of ['free','node','edge']){
 const open=()=>kind==='free'?v.showMapNotes(null,true):v.showMapNotes(v.m[kind+'s'][0]);
 open();assert.equal(label(),'Entwurf verwerfen');paper().click();assert.equal(total(),0);assert.ok(!paper());
 open();const edit=v.side.querySelector('.kk-noteeditor');edit.focus();input('Notiz '+kind);assert.equal(document.activeElement,edit);assert.equal(label(),'Note löschen');assert.equal(total(),1);
 assert.equal(v.side.querySelector('.kk-notesmenu .kk-note-delete').hidden,false);
 paper().click();assert.equal(total(),0);assert.equal(unrelated(),original);
 await key('Control+z');assert.equal(total(),1);assert.equal(v.m.notes[0].body[0],'Notiz '+kind);
 v.allMapNotes();v.side.querySelector('.kk-erasenote').click();assert.equal(total(),0);assert.equal(unrelated(),original);
}
v.showMapNotes(null,true);await type('Titel allein');assert.equal(total(),1);assert.equal(label(),'Note löschen');
v.side.querySelector('[aria-label="Notes-Einstellungen"]').click();v.side.querySelector('.kk-notesmenu .kk-note-delete').click();
await v.p.pending;assert.equal(total(),0);assert.equal(unrelated(),original);assert.deepEqual(errors,[]);
console.log('PASS 0.9.1: typed draft, blank draft, free title, node, edge, delete via title/header/overview, undo and non-note data');
})().catch(err=>{console.error(err);process.exitCode=1})
