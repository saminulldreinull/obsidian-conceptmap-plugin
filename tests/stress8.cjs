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
const root=v.m.nodes[0];
for(let i=0;i<80;i++){
 const m={id:'map'+i,name:'Kapitel '+i,nodes:[],edges:[],pins:[],notes:[],theme:{}};
 for(let j=0;j<90;j++){
  const id=i+'-'+j;
  m.nodes.push({id,path:'Demo/Eintrag '+id+'.md',x:(j%10)*405,y:Math.floor(j/10)*224});
  if(j)m.edges.push({id:'arrow'+id,a:i+'-'+(j-1),b:id,label:'führt zu'});
  if(j%10===0)m.notes.push({id:'note'+id,anchor:id,body:['Analyse '+id+' Prüfbegriff']})
 }
 v.p.data.maps.push(m)
}
const tick=performance.now();
await key('/');await type('Prüfbegriff 79-80');
const dt=performance.now()-tick;
assert.equal(v.side.querySelectorAll('.kk-labrow').length,1);
await key('Enter');assert.equal(v.m.id,'map79');assert.equal(v.sel,'79-80');assert.equal(v.panel,'notes');v.focus();
v.goBackMap();assert.equal(v.m.id,'politik');
v.openLab('findAll');await type('führt');assert.equal(v.side.querySelectorAll('.kk-labrow').length,60);
v.side.querySelector('.kk-labresults .kk-btn:last-child').click();assert.equal(v.side.querySelectorAll('.kk-labrow').length,120);
await v.p.pending;assert.deepEqual(errors,[]);console.log('PASS8 '+v.p.data.maps.length+' maps, 7200 generated nodes, 7120 edges, 720 notes, exact note, return, pagination. First query in mock: '+Math.round(dt)+' ms');
})().catch(err=>{console.error(err);process.exitCode=1})
