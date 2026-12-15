'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const mock=require('./mock.js');
const main=fs.readFileSync('../main.js','utf8'),data=JSON.parse(fs.readFileSync('demo.json','utf8'));
global.window=new JSDOM('<main></main>').window;
global.document=window.document;
(async()=>{
 await mock({main,data});
 const v=window.v;
 const nodes=Array.from({length:180},(_,i)=>({id:(i+1).toString(16).padStart(16,'0'),path:'P'+i+'.md',x:i%15*350,y:Math.floor(i/15)*160}));
 const edges=nodes.slice(1).map((n,i)=>({id:(i+500).toString(16).padStart(16,'0'),a:nodes[i].id,b:n.id,label:'Beziehung '+i,tree:true}));
 Object.assign(v.m,{nodes,edges,pins:[],notes:[],frames:[],shots:[]});
 // Count measurements following DOM mutations, not milliseconds or browser reflows.
 const observer=new window.MutationObserver(()=>{});
 observer.observe(v.world,{subtree:true,attributes:true,childList:true,characterData:true});
 let batches=0;
 for(const key of ['offsetWidth','offsetHeight']){
  Object.defineProperty(window.HTMLElement.prototype,key,{get(){
   if(observer.takeRecords().length)batches++;
   return 0
  },configurable:true})
 }
 v.paint();
 observer.disconnect();
 assert.equal(v.rect.size,nodes.length);
 assert.equal(v.edgeBoxes.size,edges.length);
 assert(batches>0&&batches<=3,'Measurements after DOM changes: '+batches);
 console.log('PASS render: '+batches+' measurement batches for 180 nodes and 179 labelled edges');
 await v.onClose();v.p.onunload();window.close()
})().catch(err=>{console.error(err);process.exitCode=1;window.close()});
