'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const {JSDOM}=require('jsdom'),mock=require('./mock.js');
const {convert}=require('../src/mindmup');
const dom=new JSDOM('<main></main>');
global.window=dom.window;global.document=window.document;
Object.defineProperties(window.HTMLElement.prototype,{clientWidth:{get(){return 1180}},clientHeight:{get(){return 610}}});
(async()=>{
 const source={formatVersion:3,layout:{style:'BUBBLES'},ideas:{
  1:{id:1,title:'3P',attr:{kind:'root',position:[-21.25,4],style:{padding:'XL'}}},
  2:{id:2,title:'Memo',attr:{kind:'sticky',position:[10.25,-2],style:{width:172,height:150}}}
 },links:[{ideaIdFrom:1,ideaIdTo:2}]};
 let seq=0;
 const {map}=convert(JSON.stringify(source),'sample.mup',()=>String(++seq),{measurements:new Map([['1',{width:21.5889,height:16.8}]])});
 const [n]=map.nodes,[pin]=map.pins;
 assert.equal(n.style.span,71.5889);assert.equal(n.style.minHeight,66.8);
 assert.equal(n.x+n.style.span/2+pin.x-pin.style.span/2,10.25);
 assert.equal(n.y+n.style.minHeight+pin.y,-2);
 Object.assign(source.ideas[1].attr.style,{width:140.5,height:64.8});
 const sized=convert(JSON.stringify(source),'sample.mup',()=>String(++seq)).map.nodes[0];
 assert.equal(sized.style.span,142.5);assert.equal(sized.style.minHeight,66.8);
 console.log('PASS fractional MindMup dimensions and anchored sticky coordinates');
 const main=fs.readFileSync('../main.js','utf8'),data=JSON.parse(fs.readFileSync('demo.json','utf8'));
 await mock({main,data});
 const v=window.v,key=v.m.nodes[0].id;
 v.sel=key;v.draw();v.z=1.27;v.ox=-103;v.oy=207;v.transform();
 const camera=()=>[v.ox,v.oy,v.z],before=camera(),x=v.node.x;
 v.remember();v.node.x+=88;v.sel=null;v.draw();
 const press=(target,options={})=>{
  const e=new window.KeyboardEvent('keydown',{key:'z',metaKey:true,cancelable:true,bubbles:true,...options});
  target.dispatchEvent(e);return e.defaultPrevented
 };
 const input=v.bar.appendChild(document.createElement('input'));
 assert(!press(input));assert.equal(v.undo.length,1);
 assert(press(v.bar.querySelector('button')));assert.equal(v.sel,key);
 assert.equal(v.node.x,x);assert.deepEqual(camera(),before);
 assert(press(v.area,{shiftKey:true}));assert.equal(v.m.nodes[0].x,x+88);
 assert.deepEqual(camera(),before);assert(!v.sel);
 v.area.querySelector('.kk-node').dispatchEvent(new window.MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
 assert(window.menu.items.some(i=>i.setIconValue==='pencil'));
 console.log('PASS toolbar undo, redo, selection, zoom, native input and node menu');
 const leaves=[{view:v}];let active;
 Object.assign(v.app.workspace,{
  getLeavesOfType:()=>leaves,revealLeaf:async leaf=>{active=leaf},
  getLeaf:()=>({app:v.app,async setViewState({state}){
    this.view=v.p.factory(this);this.view.leaf=this;
    this.view.contentEl=document.body.appendChild(document.createElement('main'));
    leaves.push(this);await this.view.onOpen();await this.view.setState(state)
  }})
 });
 const [one,two]=v.p.data.maps;
 await v.p.openMapTab(two.id);assert.equal(active.view.m.id,two.id);assert.equal(v.m.id,one.id);
 await v.p.openMapTab(one.id);assert.equal(active.view,v);assert.equal(leaves.length,2);
 assert.equal(v.undo.length,1);assert(!leaves[1].view.stacks?.has(one.id));
 console.log('PASS separate tabs, isolated undo history and reuse of open maps');
 for(const leaf of leaves)await leaf.view.onClose();v.p.onunload();window.close()
})().catch(err=>{console.error(err);process.exit(1)});
