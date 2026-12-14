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
const dataBefore=JSON.stringify(v.p.data),origin=v.captureView();
const current=()=>v.playback,screen=()=>current().screen,go=s=>{let b=screen().querySelector('[aria-label="'+s+'"]');assert.ok(b,s);b.click()};
v.startTour();assert.equal(current().mode,'cinema');
assert.equal(current().slides.length,10);
assert.ok(screen().querySelector('h1'));await key('ArrowRight');
assert.equal(current().index,1);assert.equal(screen().querySelectorAll('.kk-branchlist button').length,1);assert.match(screen().querySelector('.kk-concept').textContent,/umfasst/);
go('Geteilte Ansicht');assert.equal(screen().dataset.layout,'split');go('Bild im Bild');assert.equal(screen().dataset.layout,'pip');
go('Präsentation einstellen');assert.ok(!current().aside.hidden);go('Kapitel');assert.equal(current().slides.length,7);
assert.equal(screen().querySelectorAll('.kk-branchlist button').length,3);
const choose=t=>{let b=[...current().aside.querySelectorAll('button')].find(o=>o.textContent===t);assert.ok(b,t);b.click()};
choose('Geschwister zuerst');assert.equal(current().slides[2].name,'Agendamacht');
choose('Hell');assert.equal(screen().dataset.theme,'light');choose('Notes einblenden');
go('Schließen');go('Gliederung');await type('Budget');assert.equal(screen().querySelectorAll('.kk-outlinelist button').length,1);
await key('Enter');assert.equal(current().slides[current().index].name,'Budgetfreigabe');
go('Präsentation einstellen');go('Kartentour');assert.equal(current().mode,'map');await key('Escape');assert.ok(current());assert.equal(current().drawer,null);
await key('Escape');assert.ok(!current());assert.deepEqual(v.captureView(),origin);assert.equal(JSON.stringify(v.p.data),dataBefore);assert.ok(v.stage.contains(v.area));assert.ok(v.area.contains(v.tourbar));assert.deepEqual(errors,[]);
v.m.nodes[0].fold=true;v.draw();assert.equal(v.autoSlides('cinema',{folded:false}).length,1);assert.equal(v.autoSlides('cinema',{folded:true}).length,10);
console.log('PASS9 automatic slide order, modes, layout, outline, themes, notes, folds, dialog cleanup, data unchanged');
})().catch(err=>{console.error(err);process.exitCode=1})
