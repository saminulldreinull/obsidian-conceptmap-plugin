'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const {JSDOM}=require('jsdom'),mock=require('./mock.js');
const dom=new JSDOM('<main></main><aside></aside><article></article>');
global.window=dom.window;global.document=window.document;
Object.defineProperties(window.HTMLElement.prototype,{clientWidth:{get(){return 1280}},clientHeight:{get(){return 760}}});
const errors=[];window.addEventListener('error',e=>errors.push(e.message));
const q=x=>document.querySelector(x),field=k=>q('[data-kk-field="'+k+'"]');
const choose=(e,x)=>{e.focus();e.value=x;e.dispatchEvent(new window.Event('change',{bubbles:true}))};
let tab,browser,lib;
function setup(api,app){
 lib=api;
 api.PluginSettingTab=class{containerEl=q('aside')};
 api.Plugin.prototype.addSettingTab=t=>tab=t;
 api.getLanguage=()=>'en';
 api.Setting=class{
  constructor(root){this.root=root}
  setName(){return this}setDesc(){return this}
  addDropdown(cb){this.selectEl=this.root.appendChild(document.createElement('select'));cb(this);return this}
  addOption(k,v){const o=new window.Option(v,k);this.selectEl.add(o);return this}
  setValue(k){if(this.selectEl)this.selectEl.value=k;return this}
  onChange(fn){if(this.selectEl)this.selectEl.onchange=()=>fn(this.selectEl.value);return this}
  addToggle(cb){this.toggleEl=this.root.appendChild(document.createElement('button'));cb(this);return this}
 };
 app.workspace.getLeftLeaf=()=>null;
 api.Plugin.prototype.registerView=function(t,make){if(t==='konzeptkarten-browser')browser=make;else this.factory=make};
}
(async()=>{
 await mock({main:fs.readFileSync('../main.js','utf8'),data:JSON.parse(fs.readFileSync('demo.json','utf8')),setup});
 const v=window.v;
 tab.display();assert(q('.kk-preferences'));assert.equal(q('h3').textContent,'Interface');
 v.overview();assert(q('.kk-brief').textContent.includes('Generate with AI'));v.openLab(null);
 v.plan();assert(q('.kk-planboard').textContent.includes('No phase'));v.schedule.close();
 choose(field('language'),'de');assert.equal(document.activeElement,field('language'));assert.equal(q('h3').textContent,'Oberfläche');
 assert.equal(document.querySelectorAll('.kk-pref-heading').length,2);
 const side=browser({app:v.app});side.contentEl=q('article');await side.onOpen();
 assert(q('.kk-browser-counts'));assert(q('.kk-browser-short[aria-hidden=true]'));
 side.filter.value='zzzzz';side.filter.oninput();assert(q('.kk-browser-reset'));q('.kk-browser-reset').click();
 assert.equal(document.activeElement,side.filter);assert(q('.kk-browser-row'));
 assert(!new lib.Modal(v.app).contentEl.classList.contains('kk-surface'));
 v.p.navigation.choose();assert(q('.kk-switcher.kk-surface'));q('.kk-switcher').remove();
 console.log('PASS native setting focus, isolated modals, compact stats, filter reset and language');
 v.togglePanel('theme');choose(field('category'),'edge');assert.equal(document.activeElement,field('category'));
 choose(field('surface'),'dark');assert.equal(document.activeElement,field('surface'));
 const toggle=q('.kk-setting [role=switch]');toggle.focus();const before=toggle.getAttribute('aria-checked');
 toggle.click();assert.equal(document.activeElement,toggle);assert.notEqual(toggle.getAttribute('aria-checked'),before);
 v.openLab('ai');q('.kk-chatopts [aria-expanded]').click();
 choose(field('scope'),'selection');assert.equal(document.activeElement,field('scope'));
 const option=field('comments');option.focus();option.click();assert.equal(document.activeElement,field('comments'));
 v.overview();[...document.querySelectorAll('.kk-brief button')].find(x=>x.textContent==='Mit KI erstellen …').click();
 field('scope:notes').focus();field('scope:notes').click();assert.equal(document.activeElement,field('scope:notes'));
 v.openLab(null);v.startTour();v.deckDrawer('settings');field('color').focus();field('color').click();
 assert.equal(document.activeElement,field('color'));assert(!errors.length,errors.join(', '));
 console.log('PASS display, grid, chat scope, summary scope and presentation controls keep keyboard focus');
})().catch(err=>{console.error(err.message,err.stack?.split('\n').slice(1,3),errors);process.exitCode=1});
