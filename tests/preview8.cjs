const fs=require('node:fs'),assert=require('node:assert/strict');
const dir='../';
const main=fs.readFileSync(dir+'main.js','utf8'),data=JSON.parse(fs.readFileSync(process.argv[2]||'demo.json','utf8'));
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
const src=JSON.stringify(v.p.data);let frame,seq=0;
window.requestAnimationFrame=fn=>{frame=fn;return ++seq};window.cancelAnimationFrame=()=>frame=null;
const check=()=>{assert.equal(JSON.stringify(v.p.data),src);assert.deepEqual(errors,[])};
for(const tab of ['lab','findAll','links','groups','presets','versions','tour']){v.openLab(tab);assert.ok(v.side.querySelector('.kk-labhead'))}
v.select(v.m.nodes[0]);v.focusAround();assert.ok(v.spotlight);v.leaveFocus();
let actual=v.captureView();v.startTour();
const forward=()=>{let start=window.performance.now();let coords=[];for(let i=0;i<38&&frame;i++){const fn=frame;frame=null;fn(start+i*16.66666);coords.push([v.z,v.ox,v.oy])}
assert.ok(coords.length>=30);assert.ok(coords.flat().every(Number.isFinite));assert.equal(frame,null);return coords};
forward();const a=JSON.stringify(v.captureView());await key('ArrowRight');const coords=forward();assert.ok(new Set(coords.map(x=>JSON.stringify(x))).size>25);
assert.notEqual(JSON.stringify(v.captureView()),a);v.playShot(0);assert.ok(frame);v.stopTour();assert.equal(frame,null);assert.deepEqual(v.captureView(),actual);check();
console.log('PASS8 '+(process.argv[2]?'test vault snapshot':'clean demo')+' with all panels, animation steps, cancellation, focus, selection and source integrity.');
if(!process.argv[2]){
  const n=v.m.nodes[5];v.select(n);
  assert.ok(v.world.querySelector('.kk-portal'));assert.equal(v.frameBoxes.size,1);
  v.world.querySelector('.kk-portal').click();assert.equal(v.m.id,'praxis');v.goBackMap();assert.equal(v.sel,n.id);check();
  v.p.data.maps.forEach(m=>{for(const r of m.shots||[])assert.ok(r.keys.every(k=>[...m.nodes,...m.edges,...m.pins,...m.frames].some(a=>a.id===k)))});
  console.log('PASS8 demo map link, return, frame and presentation references');
}
})().catch(err=>{console.error(err);process.exitCode=1})
