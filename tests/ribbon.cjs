'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const {JSDOM}=require('jsdom'),mock=require('./mock.js');
const dom=new JSDOM('<main></main>');
global.window=dom.window;global.document=window.document;
const errors=[];window.addEventListener('error',e=>errors.push(e.message));
let width=1440;
const shown=b=>!b.hidden&&!b.classList.contains('kk-away');
Object.defineProperties(window.HTMLElement.prototype,{
 clientWidth:{get(){return width}},clientHeight:{get(){return 800}},
 offsetWidth:{get(){
  if(!shown(this)||this.matches('.kk-spacer'))return 0;
  if(this.matches('.kk-maps'))return Math.min(115,Math.ceil(width*.28));
  if(this.matches('.kk-bar button'))return 42+7*this.textContent.length;
  return this.matches('button')?33:0
 }}
});
(async()=>{
 await mock({main:fs.readFileSync('../main.js','utf8'),data:JSON.parse(fs.readFileSync('demo.json','utf8'))});
 const v=window.v,original=JSON.stringify(v.m),byIcon=id=>v.bar.querySelector('[data-icon="'+id+'"]');
 const direct=()=>[...v.bar.querySelectorAll('button[data-icon]')].filter(shown);
 for(width=245;width<=1600;width+=5){
  v.onResize();
  assert(shown(byIcon('sparkles')),'chat hidden at '+width);
  assert([...v.bar.children].reduce((n,b)=>n+b.offsetWidth,0)<=width);
  for(const b of direct())assert(b.querySelector('.kk-caption')?.textContent);
  assert.equal(v.foot.querySelector('button').dataset.icon,'mouse-pointer-2');
  v.bar.moreButton.click();
  const hidden=[...v.bar.querySelectorAll('button.kk-away:not(.kk-more)')];
  assert.deepEqual(window.menu.items.map(i=>i.setTitleValue),hidden.map(b=>b.getAttribute('aria-label')||b.title||b.textContent))
 }
 assert.deepEqual(direct().map(b=>b.dataset.icon),['book-open','list-tree','search','square-plus','notebook-tabs',
  'palette','calendar-range','layout-grid','sparkles','presentation','ellipsis']);
 byIcon('sparkles').click();assert.equal(v.panel,'ai');
 assert(document.activeElement.matches('.kk-question'));
 assert.equal(byIcon('sparkles').getAttribute('aria-pressed'),'true');
 assert.equal(byIcon('layout-grid').getAttribute('aria-pressed'),'false');
 byIcon('sparkles').click();assert.equal(v.panel,null);
 v.searchKind='Karte';v.localSearch=false;v.findText='';
 byIcon('search').click();
 const map=v.side.querySelector('.kk-labresults .kk-found');
 assert(map);assert.match(map.getAttribute('aria-label'),/\d+ (Knoten|Nodes?) · \d+ (Verbindung(en)?|Connections?)/);
 byIcon('search').click();assert.equal(JSON.stringify(v.m),original);
 v.select(v.m.nodes[1]);v.togglePanel('object');
 const palette=v.side.querySelector('.kk-swatches');
 const colors=[...palette.querySelectorAll('[data-hex]')].map(b=>b.dataset.hex);
 assert.equal(new Set(colors).size,27);
 v.tools.querySelector('[data-icon=paint-bucket]').click();
 const keys=[...v.flyout.querySelectorAll('.kk-chips [data-hex]')];
 assert.deepEqual(keys.map(b=>b.dataset.hex),colors);
 const before=JSON.stringify(v.m);
 keys[0].focus();keys[0].dispatchEvent(new window.KeyboardEvent('keydown',{key:'ArrowDown',bubbles:true,cancelable:true}));
 assert.equal(document.activeElement,keys[9]);
 assert.equal(keys.filter(k=>k.tabIndex===0).length,1);
 assert.equal(JSON.stringify(v.m),before);
 assert.deepEqual(errors,[]);
 console.log('PASS ribbon, overflow, direct chat focus, map results and shared keyboard palette');
 await v.onClose();v.p.onunload();window.close()
})().catch(err=>{console.error(err);process.exitCode=1;window.close()});
