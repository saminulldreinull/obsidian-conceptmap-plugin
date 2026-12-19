'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const mock=require('./mock.js');
const main=fs.readFileSync('../main.js','utf8'),data=JSON.parse(fs.readFileSync('demo.json','utf8'));
const dom=new JSDOM('<main></main><aside id="files">Explorer</aside>');
global.window=dom.window;global.document=window.document;
Object.defineProperties(window.HTMLElement.prototype,{clientWidth:{get(){return 1180}},clientHeight:{get(){return 610}}});
const commands=new Map(),tabs=new Map(),leaves=new Map(),settings=[];
let tab,ribbon,press,opened=0,app,panes=0;
const editor='konzeptkarten-editor',browser='konzeptkarten-browser';
class Setting{
 constructor(){settings.push(this)}
 setName(name){this.label=name;return this}
 setDesc(){return this}
 addOption(){return this}
 addDropdown(f){f(this);return this}
 addToggle(f){f(this);return this}
 setValue(x){this.value=x;return this}
 onChange(fn){this.change=fn;return this}
}
function setup(lib,mockApp){
 app=mockApp;
 lib.getLanguage=()=>'en-US';
 lib.PluginSettingTab=class{containerEl=document.createElement('div')};
 lib.Setting=Setting;
 Object.assign(lib.Plugin.prototype,{
  registerView(type,make){tabs.set(type,make);if(type===editor)this.factory=make},
  addSettingTab(t){tab=t},
  addCommand(c){commands.set(c.id,c);return c},
  addRibbonIcon(icon,title,callback){
   press=callback;
   ribbon=document.body.appendChild(document.createElement('button'));
   return ribbon
  }
 });
 const leaf=()=>({
  app,
  async setViewState({type}){
   await Promise.resolve();
   this.view=tabs.get(type)(this);
   if(type===browser)this.view.contentEl=document.body.appendChild(document.createElement('aside'));
   leaves.set(type,this);
   await this.view.onOpen()
  },
  detach(){leaves.delete(this.view.getViewType());this.view.contentEl.remove()}
 });
 Object.assign(app.workspace,{
  getLeavesOfType:t=>leaves.has(t)?[leaves.get(t)]:[],
  getLeftLeaf(split){assert.equal(split,false);panes++;return leaf()},
  getLeaf(where){assert.equal(where,'tab');opened++;return leaf()},
  async revealLeaf(l){assert(l.view)}
 })
}
(async()=>{
 data.maps[0].name='Suche';
 data.maps[1].name='Überblick <i>Test</i>';
 await mock({main,data,setup});
 const first=window.v;
 await first.onClose();
 const plugin=first.p;
 const before=JSON.stringify(plugin.data.maps);
 await Promise.all([press(),press(),press()]);
 assert.equal(opened,1);assert.equal(panes,1);
 const v=leaves.get(editor).view,side=leaves.get(browser).view;
 const root=side.contentEl;
 assert.equal(document.getElementById('files').textContent,'Explorer');
 assert.equal(root.querySelectorAll('.kk-browser-row').length,2);
 assert.equal(root.querySelector('[aria-current]').title,'Suche');
 assert(!root.querySelector('i'));
 assert.equal(ribbon.getAttribute('aria-label'),'Open concept maps');
 assert.equal(commands.get('new-map').name,'New concept map');
 assert.equal(v.bar.querySelector('.kk-mapcaption').textContent,'Suche');
 console.log('PASS dedicated left tab, concurrent open, explorer preserved, literal map names and host locale');
 side.filter.value='uber';side.filter.oninput();
 assert.equal(root.querySelectorAll('.kk-browser-row').length,1);
 const star=root.querySelector('.kk-browser-star');star.focus();star.click();
 assert.equal(root.querySelector('.kk-browser-star').getAttribute('aria-pressed'),'true');
 assert.equal(document.activeElement,root.querySelector('.kk-browser-star'));
 assert(root.textContent.includes('Favorites'));
 const local=app.loadLocalStorage('konzeptkarten:interface-v1');
 assert.deepEqual(local.favorites,[data.maps[1].id]);
 assert.equal(JSON.stringify(plugin.data.maps),before);
 v.naming=true;await root.querySelector('.kk-browser-map').onclick();v.naming=false;
 assert.equal(v.m.name,'Suche');
 side.filter.dispatchEvent(new window.KeyboardEvent('keydown',{key:'ArrowDown'}));
 assert(document.activeElement.matches('.kk-browser-map'));
 await document.activeElement.onclick();await plugin.pending;
 assert.equal(v.m.name,data.maps[1].name);
 assert.equal(root.querySelector('[aria-current]').title,data.maps[1].name);
 side.filter.value='';side.filter.oninput();
 const original=root.querySelector('.kk-browser-row');
 await plugin.save();assert.equal(root.querySelector('.kk-browser-row'),original);
 console.log('PASS local favorites, accented search, keyboard navigation, draft protection, active map and no rebuild on ordinary save');
 tab.display();assert.equal(settings.length,3);assert.equal(settings[0].value,'auto');
 settings[1].change(false);assert(ribbon.classList.contains('kk-ribbon-disabled'));
 settings[2].change(false);assert(!leaves.has(browser));
 await press();assert(!leaves.has(browser));
 await commands.get('browser').callback();assert(leaves.has(browser));
 settings[1].change(true);assert(!ribbon.classList.contains('kk-ribbon-disabled'));
 settings[0].change('de');
 assert.equal(v.bar.getAttribute('aria-label'),'Kartenaktionen');
 assert.equal(commands.get('new-map').name,'Neue Konzeptkarte');
 assert.equal(leaves.get(browser).view.filter.placeholder,'Karten filtern …');
 assert.equal(settings.at(-3).label,'Sprache');
 settings.at(-3).change('en');
 assert.equal(v.bar.getAttribute('aria-label'),'Map actions');
 assert.equal(JSON.stringify(plugin.data.maps),before);
 console.log('PASS native settings, ribbon and sidebar independently disabled, manual reopen, English and German without content changes');
 v.select(v.m.nodes[0]);
 const link=v.tools.querySelector('.kk-add-edge');
 assert.equal(link.getAttribute('aria-label'),'Add connection · L');
 assert.equal(link.getAttribute('aria-pressed'),'false');assert(!link.matches('.kk-selected,.kk-active'));
 assert(!fs.readFileSync('../styles.css','utf8').includes('.kk-add-edge{'));
 link.click();assert(v.foot.querySelector('[data-icon="move-up-right"].kk-on'));
 v.cancelMode();assert(!v.foot.querySelector('[data-icon="move-up-right"].kk-on'));
 for(const [section,label] of [['theme','Map design'],['lab','Tools'],['shortcuts','Keyboard shortcuts'],['findAll','All maps'],['discussion','Comments'],['ai','Map chat'],['transfer','Import & export'],['tour','Presentation']]){
  v.panel=section;v.inspector();assert(v.side.textContent.includes(label),section)
 }
 console.log('PASS neutral add connection control, active mode and translated tools');
 v.bar.querySelector('.kk-maps').click();
 const chooser=document.querySelector('.kk-switcher');
 assert.equal(chooser.querySelectorAll('.kk-browser-row').length,2);
 assert.equal(document.activeElement,chooser.querySelector('input'));
 chooser.querySelector('.kk-browser-more').click();
 assert(!document.querySelector('.kk-switcher'));
 const fromChooser=window.menu.items.map(i=>i.setTitleValue);
 for(const action of ['Open in new tab','Share','Export','Rename map','Edit tags'])assert(fromChooser.includes(action),action);
 const current=leaves.get(browser).view;
 const row=current.list.querySelector('.kk-browser-row');
 const labels=()=>window.menu.items.map(i=>i.setTitleValue);
 row.querySelector('.kk-browser-more').click();
 const expect=labels();assert.deepEqual(fromChooser,expect);assert(expect.includes('Duplicate')&&expect.includes('Lock map')&&expect.includes('Move to trash'));
 window.menu=null;row.dispatchEvent(new window.MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
 assert.deepEqual(labels(),expect);
 window.menu=null;const button=row.querySelector('.kk-browser-map');
 await button.onclick();await plugin.pending;
 assert(button.isConnected);
 button.dispatchEvent(new window.MouseEvent('dblclick',{bubbles:true}));
 assert.deepEqual(labels(),expect);
 window.menu=null;button.dispatchEvent(new window.KeyboardEvent('keydown',{key:'F10',shiftKey:true,bubbles:true}));
 assert.deepEqual(labels(),expect);
 await window.menu.items.find(i=>i.setTitleValue==='Duplicate').onClickValue();
 await plugin.pending;
 assert.equal(plugin.data.maps.length,3);assert.notEqual(v.m.id,row.dataset.mapId);
 assert.equal(v.m.nodes[0].path,plugin.data.maps.find(a=>a.id===row.dataset.mapId).nodes[0].path);
 assert.equal(current.list.querySelectorAll('.kk-browser-row').length,3);
 assert(!current.list.querySelector('[data-related]'));
 console.log('PASS sidebar ellipsis, context menu, double-click, keyboard, stable focus, duplicate and vault isolation');
 await v.onClose();plugin.onunload();window.close()
})().catch(err=>{console.error(err);process.exit(1)});
