'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const {overflow}=require('../src/strips');
const mock=require('./mock.js');
const main=fs.readFileSync('../main.js','utf8'),data=JSON.parse(fs.readFileSync('demo.json','utf8'));
const dom=new JSDOM('<main></main>');
global.window=dom.window;global.document=window.document;
const errors=[];window.addEventListener('error',e=>errors.push(e.message));
let width=1300,height=740,side=0,coarse=false;
const canvas=()=>width-side;
const visible=b=>!b.closest('.kk-away,[hidden]');
const measure=b=>{
 if(!visible(b))return 0;
 if(b.matches('select'))return Math.min(165,width*.34);
 if(b.matches('.kk-storagewarning'))return 95;
 if(b.matches('.kk-zoom'))return 54;
 if(b.matches('button'))return coarse?42:34;
 if(b.matches('.kk-fastlines'))return 200;
 if(b.matches('.kk-batchcount'))return 90;
 if(b.matches('.kk-spacer'))return 0;
 return 10
};
const used=strip=>[...strip.children].reduce((n,b)=>n+measure(b),0);
Object.defineProperties(window.HTMLElement.prototype,{
 clientWidth:{get(){return this.matches('main')?width:canvas()}},
 clientHeight:{get(){return height}},
 offsetWidth:{get(){return this.matches('[role=toolbar]')?used(this):measure(this)}},
 offsetHeight:{get(){return this.matches('[role=toolbar]')?44:0}}
});
window.HTMLElement.prototype.getClientRects=function(){return visible(this)?[{}]:[]};
(async()=>{
 for(let w=100;w<=1650;w+=3){
  const actions=Array.from({length:19},(_,i)=>({order:i,width:30+i%7,priority:i,element:i}));
  const hidden=overflow(actions,w,38);
  assert(actions.filter(x=>!hidden.has(x.element)).reduce((n,x)=>n+x.width,hidden.size?38:0)<=w);
  assert(!hidden.has(18))
 }
 await mock({main,data});
 const v=window.v;
 const resize=(w,h,panel=0)=>{width=w;height=h;side=panel;v.onResize()};
 v.onResize();
 const initial=JSON.stringify(v.m),wide=v.z;
 let checks=0;
 for(const touch of [false,true]){
  coarse=touch;
  for(const [w,h,panel] of [[1440,840,0],[1150,600,355],[941,480,340],[768,544,355],[721,600,326],[720,315,0],[540,420,0],[430,800,0],[390,289,0],[320,460,0],[280,245,0],[1440,860,0]]){
   resize(w,h,panel);
   for(const obj of [v.m.nodes[0],v.m.edges[0],v.m.pins[0]]){
    assert(obj);v.sel=obj.id;v.draw();
    for(const strip of [v.bar,v.foot,v.tools]){
     assert(used(strip)<=(strip===v.bar?w:w-panel),'overflow at '+w+' '+strip.className);
     const away=[...strip.querySelectorAll(':scope>button.kk-away:not(.kk-more)')];
     assert.equal(visible(strip.moreButton),away.length>0);
     if(away.length){
      strip.moreButton.click();
      assert.deepEqual(window.menu.items.map(i=>i.setTitleValue),away.map(b=>b.getAttribute('aria-label')||b.title||b.textContent))
     }
     checks++
    }
    assert(visible(v.foot.querySelector('[data-icon="mouse-pointer-2"]')));
    assert(visible(v.foot.querySelector('[data-icon="hand"]')));
    assert.equal(v.miniClosed,w-panel<540||h<355)
   }
  }
 }
 assert.equal(JSON.stringify(v.m),initial);
 console.log('PASS responsive:',checks,'toolbar width and menu checks across pointer sizes, open panels, nodes, edges and pins');
 coarse=false;v.sel=null;v.draw();v.fit();resize(320,480);assert(v.z<wide);
 const x=v.ox,y=v.oy;v.ox+=37;v.oy-=29;v.transform();const z=v.z;
 resize(820,680);assert.deepEqual([v.ox,v.oy,v.z],[x+37+250,y-29+100,z]);
 v.select(v.m.nodes[0]);resize(245,350);
 const first=v.foot.querySelector('button');first.focus();
 first.dispatchEvent(new window.KeyboardEvent('keydown',{key:'End',bubbles:true,cancelable:true}));
 assert.equal(document.activeElement,v.foot.moreButton);
 v.tools.moreButton.click();
 const font=window.menu.items.find(i=>i.setTitleValue==='Schriftart');assert(font);font.onClickValue();
 assert(!v.flyout.hidden);assert.equal(v.flyout.dataset.menu,'Schriftart');
 v.closeMenu();resize(1500,830);assert(!v.miniClosed);
 assert(!v.foot.querySelector('button.kk-away:not(.kk-more)'));
 assert.deepEqual(errors,[]);
 console.log('PASS viewport follows fit, preserves manually moved centre, overflow submenu, keyboard and wide restore');
 await v.onClose();v.p.onunload();window.close()
})().catch(err=>{console.error(err);process.exitCode=1;window.close()});
