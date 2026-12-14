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
const click=(el,s)=>{let b=el.querySelector(s);assert.ok(b,s);b.click();return b};
const menu=n=>{click(v.tools,'[aria-label="'+n+'"]');assert.equal(v.flyout.hidden,false);assert.equal(v.flyout.dataset.menu,n)};
const testChoices=async(name,k,options)=>{
 for(const val of options){
 menu(name);let group=v.flyout.querySelector('[data-kind="'+k+'"]');assert.ok(group);
 assert.equal(group.querySelectorAll('svg').length,options.length);assert.equal(group.querySelectorAll('[aria-pressed=true]').length,1);
 click(group,'[data-value="'+val+'"]');assert.equal(v.target.style[k],val);assert.ok(v.flyout.hidden);
 assert.equal(document.activeElement,v.area);
 }
};
v.select(v.m.edges[0]);await testChoices('Pfeilrichtung','ends',['start','end','none','both']);
await testChoices('Linienart','dash',['dot','dash','solid']);
await testChoices('Linienart','route',['straight','curve']);
await testChoices('Linienstärke','width',[1,2,3.5,5,8]);
menu('Linienstärke');let exact=v.flyout.querySelector('input');exact.value='6.5';exact.oninput();exact.onchange();assert.equal(v.target.style.width,6.5);
click(v.tools,'.kk-fastlines [data-value="dash"]');assert.equal(v.target.style.dash,'dash');
click(v.tools,'.kk-fastlines [data-value="2"]');assert.equal(v.target.style.width,2);
v.togglePanel('object');for(const [k,val] of [['shadow',2],['route','straight'],['ends','start'],['align','right'],['dash','dot']]){
 click(v.side,'[data-kind="'+k+'"] [data-value="'+val+'"]');assert.equal(v.target.style[k],val);
}
v.openLab('presets');v.savePreset('Roter Faden');assert.ok(v.side.querySelector('.kk-stylethumb svg path'));
v.select(v.m.nodes[0]);v.savePreset('Beispiel');assert.equal(v.side.querySelectorAll('.kk-stylethumb').length,2);
v.openLab(null);await testChoices('Textausrichtung','align',['left','right','center']);
menu('Textausrichtung');await key('ArrowRight');assert.equal(document.activeElement.dataset.value,'right');await key('Escape');assert.ok(v.flyout.hidden);
menu('Weitere Aktionen');assert.ok(v.flyout.querySelectorAll('.kk-actionrow .kk-icon').length>=10);
assert.ok(v.flyout.querySelectorAll('kbd').length>=6);await key('Escape');
menu('Schriftart');assert.equal(v.flyout.querySelectorAll('.kk-fontsample').length,4);await key('Escape');
menu('Schriftgröße');assert.equal(v.flyout.querySelectorAll('.kk-glyph').length,12);await key('Escape');
v.select(v.m.pins[0]);await testChoices('Textausrichtung','align',['center','right','left']);
assert.deepEqual(errors,[]);console.log('PASS visual controls across edges, text, sticky notes, inspector, presets, action menus, tab focus and keyboard');
})().catch(err=>{console.error(err);process.exitCode=1})
