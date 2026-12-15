'use strict';
const assert=require('node:assert/strict');
const register=require('../src/navigation');
const calls=[],commands=new Map(),events={},notices=[];
class Menu{
 items=[];
 addItem(build){
  const row={setIcon(){return this},setTitle(title){this.title=title;return this},onClick(callback){this.run=callback}};
  build(row);this.items.push(row)
 }
 addSeparator(){}
 showAtMouseEvent(){Menu.last=this}
}
const old={id:'a',name:'A',nodes:[{id:'one',path:'Macht.md'}]},other={id:'b',name:'B',nodes:[]};
const view={m:other,clipAllowed:()=>true,goToMap:(...args)=>calls.push(args),openLab:key=>calls.push(key),switchTo:m=>calls.push(m)};
const plugin={data:{maps:[old,other]},show:async()=>view,
 addCommand({id,callback}){assert(!commands.has(id));commands.set(id,callback)},
 addRibbonIcon(icon,title,run){
  assert.equal(title,'Konzeptkarten öffnen');assert.equal(icon,'workflow');events.open=run;
  return {addEventListener:(type,fn)=>events[type]=fn}
 },
 registerEvent(){},app:{workspace:{on:(type,fn)=>events[type]=fn}}
};
(async()=>{
 register(plugin,{Menu,Notice:class{constructor(m){notices.push(m)}},mapPath:k=>k+'.kmap.json'});
 assert.equal(commands.size,10);assert.equal(events.open,commands.get('open'));
 await commands.get('chat')();assert.equal(calls.pop(),'ai');
 events.contextmenu({preventDefault(){},stopPropagation(){}});
 const first={...old,name:'A2'};plugin.data.maps[0]=first;
 await Menu.last.items.find(t=>t.title==='A').run();assert.equal(calls.pop(),first);
 const menu=new Menu();events['file-menu'](menu,{path:'Macht.md',extension:'md'});
 await menu.items[0].run();assert.deepEqual(calls.pop(),[first,'one']);
 const direct=new Menu();events['file-menu'](direct,{path:'a.kmap.json',extension:'json'});
 await direct.items[0].run();assert.equal(calls.pop(),first);
 first.nodes=[];await menu.items[0].run();assert.equal(calls.length,0);assert.equal(notices.length,1);
 view.clipAllowed=()=>false;await commands.get('search')();assert.equal(calls.length,0);assert.equal(notices.length,2);
 console.log('PASS ribbon, palette, context menu, linked note, canonical map, refreshed targets and draft protection')
})().catch(err=>{console.error(err);process.exitCode=1});
