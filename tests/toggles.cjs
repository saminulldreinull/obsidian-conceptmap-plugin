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
const first=v.m,other=v.p.data.maps[1];
const button=k=>v.side.querySelector('button[data-kind="'+k+'"]');
const click=k=>button(k).click();
const state=(n,p)=>{for(const [k,b] of [['notes',n],['pins',p]])assert.equal(button(k).getAttribute('aria-pressed'),String(b))};
const counts=(n,p)=>{for(const [k,b] of [['notecard',n],['stickcard',p]])assert.equal(v.side.querySelectorAll('.kk-'+k+':not([hidden])').length,b,k)};
v.allMapNotes();const before=JSON.stringify([v.p.data,v.undo,v.redo,[...files],v.sel]);
state(true,true);counts(3,3);assert.equal(button('edges').getAttribute('aria-pressed'),'true');click('edges');
click('notes');state(false,true);counts(0,3);
click('pins');state(false,false);counts(0,0);assert.match(v.side.querySelector('.kk-notesempty').textContent,/eingeklappt/);
click('notes');counts(3,0);
const input=v.side.querySelector('input[type=search]');input.focus();await type('Meeting');
assert.ok(+button('notes').querySelector('.kk-filtercount').textContent>0);
click('notes');click('pins');counts(0,0);assert.equal(input.value,'Meeting');
input.focus();await key('Enter');assert.equal(v.noteOverview,true);
assert.equal(JSON.stringify([v.p.data,v.undo,v.redo,[...files],v.sel]),before);
await type('Wer kann');counts(0,1);await key('Enter');assert.equal(v.sel,first.pins[0].id);
v.allMapNotes();state(false,true);v.togglePanel('notes');v.allMapNotes();state(false,true);
v.switchTo(other);v.allMapNotes();state(true,true);click('pins');state(true,false);
v.switchTo(first);v.allMapNotes();state(false,true);
click('pins');v.showMapNotes(null,true);state(true,false);assert.equal(document.activeElement.className,'kk-freetitle');
assert.equal(button('notes').querySelector('.kk-filtercount').textContent,'3');
await type('Titel Test');assert.equal(button('notes').querySelector('.kk-filtercount').textContent,'4');
click('notes');click('notes');assert.equal(v.side.querySelector('.kk-freetitle').value,'Titel Test');
v.allMapNotes();click('notes');v.showMapNotes(first.nodes[0]);state(true,false);
assert.ok(document.activeElement.matches('.kk-noteeditor'));
v.allMapNotes();click('notes');const free=first.notes.find(n=>!n.anchor);
v.goToMap(first,null,{note:free.id});state(true,false);assert.ok(document.activeElement.matches('.kk-noteeditor'));
v.switchTo(other);v.allMapNotes();state(true,false);counts(0,0);
assert.deepEqual(errors,[]);console.log('PASS 0.9.2: all four states, unchanged model/undo/files, hidden search, Enter, maps, note creation, drafts, editor focus and global navigation')
})().catch(err=>{console.error(err);process.exitCode=1})
