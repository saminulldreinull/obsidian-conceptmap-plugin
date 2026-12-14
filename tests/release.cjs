const fs=require('node:fs'),assert=require('node:assert/strict');
const dir='../';
const main=fs.readFileSync(dir+'main.js','utf8'),data=JSON.parse(fs.readFileSync('demo.json','utf8'));
(async()=>{

const {JSDOM}=require('jsdom');
const dom=new JSDOM('<main></main>');
global.window=dom.window;global.document=window.document;
const errors=[];window.addEventListener('error',e=>errors.push(e.message));
Object.defineProperties(window.HTMLElement.prototype,{clientWidth:{configurable:true,get(){return 1180}},clientHeight:{configurable:true,get(){return 610}}});
const wait=()=>new Promise(resolve=>setImmediate(resolve));
const mock=async({main,data})=>{
const files=new Map();
class TFile{constructor(path,body){this.path=path;this.body=body;this.extension=path.split('.').pop()}}
class ItemView{registerDomEvent(t,k,f,c){t.addEventListener(k,f,c)} constructor(leaf){this.navigation=true;this.contentEl=document.querySelector('main');this.app=leaf.app}}
class Modal{constructor(app){this.app=app;this.contentEl=document.createElement('div')}setTitle(){}open(){document.body.prepend(this.contentEl);this.onOpen()}close(){this.contentEl.remove();this.onClose()}}
class Plugin{constructor(){this.app=app}async loadData(){return data}async saveData(d){window.saved=d}registerView(k,f){this.factory=f}registerEvent(){}addRibbonIcon(){}addCommand(){}}
const lib={TFile,ItemView,Modal,Plugin,FuzzySuggestModal:Modal,Notice:class{constructor(m){window.notice=m}}};
const app={vault:{on(k,fn){if(k==='rename')window.rename=fn},read:async f=>f.body,process:async(f,fn)=>f.body=fn(f.body),getAbstractFileByPath:p=>files.get(p),createFolder:async p=>files.set(p,{}),create:async(p,b)=>{if(files.has(p))throw Error('existing file');let f=new TFile(p,b);files.set(p,f);return f}},fileManager:{generateMarkdownLink:f=>'[['+f.path.split('/').pop().slice(0,-3)+']]'},workspace:{getLeavesOfType:()=>[{view:window.v}],getLeaf:()=>({openFile:f=>window.last=f})}};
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
const vault=v.app.vault;
const model=()=>JSON.stringify(v.p.data);
const same=model();
document.body.classList.add('theme-dark');await wait();
assert(v.area.classList.contains('kk-darkpaper'));assert.equal(model(),same);
document.body.classList.replace('theme-dark','theme-light');await wait();
assert(!v.area.classList.contains('kk-darkpaper'));
v.togglePanel('theme');
const scheme=()=>v.side.querySelector('[aria-label="Darstellung der Karte"]');
assert.equal(scheme().value,'obsidian');
const hex=v.side.querySelector('[aria-label="Hintergrund Hex"]');
hex.value='#212435';hex.onchange();assert.equal(scheme().value,'custom');
assert.equal(v.area.style.backgroundColor,'rgb(33, 36, 53)');
document.body.classList.replace('theme-light','theme-dark');await wait();
assert.equal(v.area.style.backgroundColor,'rgb(33, 36, 53)');
window.matchMedia=()=>({matches:false});
scheme().value='system';scheme().onchange();assert.equal(v.area.style.backgroundColor,'rgb(255, 255, 255)');
window.matchMedia=()=>({matches:true});v.paint();assert.equal(v.area.style.backgroundColor,'rgb(30, 30, 30)');
scheme().value='custom';scheme().onchange();assert.equal(v.area.style.backgroundColor,'rgb(33, 36, 53)');
v.togglePanel('theme');
vault.createBinary=vault.create;vault.getResourcePath=file=>'app://mock/'+file.path;
v.app.fileManager.generateMarkdownLink=f=>'[['+f.path+']]';
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIW2P4//8/AwAI/AL+KDv50AAAAABJRU5ErkJggg==','base64');
const photo={name:'Mein Bild.png',type:'image/png',arrayBuffer:async()=>Uint8Array.from(png).buffer};
const n0=v.m.nodes.length;
await v.importImages([{name:'bad.png',arrayBuffer:async()=>new ArrayBuffer(16)}]);
assert.equal(v.m.nodes.length,n0);
await v.importImages([photo],{x:0,y:100});
assert(v.node.image.endsWith('.png'));assert.equal(v.node.alias,'Mein Bild');
const node=v.node,file=files.get(node.image);
assert.equal(files.get(node.path).body,'# Mein Bild\n\n![['+node.image+']]\n');
assert.deepEqual(Buffer.from(file.body),png);
assert(v.world.querySelector('img[alt="Mein Bild"]'));
await v.p.pending;assert.equal(JSON.parse(JSON.stringify(window.saved)).maps[0].nodes.at(-1).image,node.image);
await key('Control+z');assert.equal(v.m.nodes.length,n0);assert(files.has(node.image)&&files.has(node.path));
v.restore(v.redo,v.undo);
assert.equal(v.m.nodes.length,n0+1);assert(v.world.querySelector('.kk-media img'));
const old=file.path;files.delete(old);file.path='Foto.png';files.set(file.path,file);window.rename(file,old);
assert.equal(v.m.nodes.at(-1).image,'Foto.png');
await v.importImages([file,photo]);assert.equal(v.m.nodes.length,n0+3);assert.equal(v.batch.size,2);
assert.equal(v.m.nodes.at(-2).image,file.path);
const paste=new window.Event('paste',{cancelable:true,bubbles:true});paste.clipboardData={files:[photo]};
v.area.dispatchEvent(paste);await wait();assert(paste.defaultPrevented);assert.equal(v.m.nodes.length,n0+4);
const drop=new window.Event('drop',{cancelable:true,bubbles:true});Object.assign(drop,{dataTransfer:{files:[photo]},clientX:253,clientY:190});
v.area.dispatchEvent(drop);await wait();assert(drop.defaultPrevented);assert.equal(v.m.nodes.length,n0+5);
const initial=model();
v.startTour(0,'cinema');
const screen=()=>v.playback.screen,paper=()=>v.playback.paper;
assert(paper().querySelector('.kk-agenda button'));
paper().querySelector('.kk-agenda button').click();assert.equal(v.playback.index,1);
await key('b');assert(screen().classList.contains('kk-quiet'));await key('b');
await key('End');assert(paper().querySelector('.kk-slideimage img'));
screen().querySelector('[aria-label="Vortrag abschließen"]').click();assert(!v.playback);assert.equal(model(),initial);
v.m.edges.push({id:'extra',a:v.m.nodes[0].id,b:v.m.nodes.at(-1).id,label:'zeigt'});
v.m.notes.push({anchor:'extra',id:'secret',body:['Antworttext']});
const original=model();
v.startTour(0,'recall');const deck=v.playback;
assert.equal(deck.slides.length,v.m.edges.length*2);
deck.opts.notes=true;v.playShot(deck.slides.length-2);assert.equal(screen().dataset.layout,'full');
assert(!paper().textContent.includes('Antworttext'));assert(!paper().textContent.includes('Mein Bild'));
assert(!paper().querySelector('img'));assert.match(paper().textContent,/zeigt/);
paper().querySelector('.kk-reveal').click();
assert.match(paper().textContent,/Mein Bild/);assert.match(paper().textContent,/Antworttext/);assert(paper().querySelector('img'));
await key('ArrowLeft');assert(!paper().textContent.includes('Antworttext'));await key('ArrowRight');assert(paper().textContent.includes('Antworttext'));
v.stopTour();assert.equal(model(),original);
for(const [width,height] of [[1440,900],[960,620],[430,800],[750,400]]){
 Object.defineProperties(window.HTMLElement.prototype,{clientWidth:{configurable:true,get(){return width}},clientHeight:{configurable:true,get(){return height}}});
 for(const mode of ['cinema','chapters','map','recall']){
  v.startTour(0,mode);
  for(const layout of ['split','pip','full']){
   v.playback.opts.layout=layout;
   for(let i=0;i<v.playback.slides.length;i++){
    v.playShot(i);assert.equal(screen().dataset.layout,width<=720||mode==='recall'?'full':layout);
    assert(paper().querySelector('h1'));assert.equal(v.playback.index,i)
   }
  }
  v.stopTour()
 }
}
// Reload the saved serialized model while keeping the mock vault's files.
await v.p.pending;

const loaded=new v.p.constructor();

await loaded.onload();
const leaf={app:v.app};
const reopened=loaded.factory(leaf);
leaf.app.vault.getResourcePath=f=>'app://mock/'+f.path;
await reopened.onOpen();
assert(reopened.m.nodes.some(n=>n.image==='Foto.png'));
assert.equal(reopened.world.querySelectorAll('.kk-media img').length,5);
await reopened.onClose();
assert.deepEqual(errors,[]);console.log('PASS 0.10: themes, images, drag/drop, paste, rename, undo, agenda, answer privacy, 4 viewport sizes × 4 modes × 3 layouts')
})().catch(err=>{console.error(err);process.exitCode=1})
