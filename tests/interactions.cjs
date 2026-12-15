'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const {JSDOM}=require('jsdom'),mock=require('./mock.js');
const {merge}=require('../src/merge'),{validateThreads}=require('../src/threads');
const main=fs.readFileSync('../main.js','utf8'),data=JSON.parse(fs.readFileSync('demo.json','utf8'));
global.window=new JSDOM('<main></main>').window;global.document=window.document;
const errors=[];window.addEventListener('error',e=>errors.push(e.message));
const press=(target,key,extra={})=>{
 target.focus();
 const e=new window.KeyboardEvent('keydown',{key,bubbles:true,cancelable:true,...extra});
 target.dispatchEvent(e);return e.defaultPrevented
};
const meta={metaKey:true};
(async()=>{
 let os={},reads=0;
 const clipboard={write:data=>os=data,readHTML(){reads++;return os.html}};
 await mock({main,data,clipboard});
 const v=window.v,original=JSON.stringify(v.m),count=v.m.nodes.length;
 const control=()=>v.tools.querySelector('button:not(:disabled)');
 v.select(v.m.nodes[0]);control().focus();v.draw();assert.equal(document.activeElement,v.area);
 const palette=()=>[...v.world.querySelectorAll('.kk-node,.kk-edge,.kk-pin')].map(e=>e.getAttribute('style'));
 document.body.className='theme-light';v.paint();const light=palette();
 document.body.className='theme-dark';v.paint();assert.deepEqual(palette(),light);
 assert(press(control(),'c',meta));
 assert(os.html.includes('data-kk-copy'));assert(!os.html.includes('.md'));
 assert(press(v.foot.querySelector('button'),'v',meta));
 assert.equal(v.m.nodes.length,count+1);
 assert(press(control(),'Backspace'));assert.equal(v.m.nodes.length,count);
 v.restore(v.undo,v.redo);v.restore(v.undo,v.redo);
 assert.equal(JSON.stringify(v.m),original);
 v.select(v.m.nodes[1]);assert(press(v.bar.querySelector('button'),'x',meta));
 assert.equal(v.m.nodes.length,count-1);
 assert(press(v.area,'v',meta));assert.equal(v.m.nodes.length,count);
 os.html='foreign';assert(!press(v.area,'v',meta));assert.equal(v.m.nodes.length,count);
 const before=reads;
 for(const tag of ['textarea','input','div']){
  const t=v.area.appendChild(document.createElement(tag));
  if(tag==='div')t.setAttribute('contenteditable','true');
  for(const key of ['Backspace','Delete','c','x','v'])assert(!press(t,key,key.length===1?meta:{}));
  t.remove()
 }
 assert.equal(before,reads);assert.equal(v.m.nodes.length,count);
 v.select(v.m.pins[0]);assert(!press(v.area,'Backspace',{isComposing:true}));
 const pins=v.m.pins.length;assert(press(v.area,'Backspace'));assert.equal(v.m.pins.length,pins-1);
 assert(press(v.area,'Backspace',{repeat:true}));assert.equal(v.m.nodes.length,count);
 v.finishSelection(new Set(v.m.nodes.slice(0,2).map(n=>n.id)));
 assert(press(v.area,'Delete'));assert.equal(v.m.nodes.length,count-2);
 v.restore(v.undo,v.redo);
 console.log('PASS Mac shortcuts across toolbar, canvas, desktop token, foreign paste, text focus, IME, repeat and multi-delete');
 v.select(v.m.nodes[0]);v.composeComment();
 const find=s=>v.side.querySelector(s),send=(el,text)=>{
  el.value=text;el.oninput();assert(press(el,'Enter',meta))
 };
 const author=find('.kk-composer input');author.value='Sam';author.oninput();
 send(find('.kk-composer textarea'),'Diskussion');
 const root=v.m.comments[0],reply=()=>find('.kk-threadfocus textarea');
 assert(reply());reply().value='Entwurf';reply().oninput();
 press(reply(),'Escape');assert(!reply());find('.kk-answer').click();assert.equal(reply().value,'Entwurf');
 send(reply(),'Antwort 1');send(reply(),'Antwort 2');
 assert.equal(v.m.comments.length,1);assert.equal(root.replies.length,2);
 assert.equal(v.side.querySelectorAll('.kk-reply').length,2);
 assert(v.annotations.textContent.includes('Antwort 2'));
 const click=name=>find('.kk-threadfocus [aria-label="'+name+'"]').click();
 click('Antwort löschen');assert.equal(root.replies.length,1);
 v.restore(v.undo,v.redo);v.openThread(v.m.comments[0]);
 assert.equal(v.m.comments[0].replies.length,2);
 click('Kommentar erledigen');assert(v.m.comments[0].done);assert(!reply());
 v.openThread(v.m.comments[0]);click('Wieder öffnen');assert(!v.m.comments[0].done);
 await v.p.pending;
 assert.equal(window.saved.maps.find(m=>m.id===v.m.id).comments[0].replies.length,2);
 assert.deepEqual(errors,[]);
 console.log('PASS thread drafts, reply dispatch, badge preview, undo, resolve, reopen and persistence');
 const base={map:v.m,versions:[]},l=structuredClone(base),r=structuredClone(base);
 const left=l.map.comments[0],right=r.map.comments[0];
 left.replies.push({id:'aa',at:10,author:'L',text:'Links'});
 right.replies.push({id:'bb',at:10,author:'R',text:'Rechts'});
 const both=merge(base,l,r).map.comments;
 assert.deepEqual(both,merge(base,r,l).map.comments);assert.equal(both[0].replies.length,4);
 validateThreads(both);assert.throws(()=>validateThreads([...both,...both]));
 left.replies[0].text='A';right.replies[0].text='B';assert.throws(()=>merge(base,l,r));
 l.map.comments=[];assert.throws(()=>merge(base,l,r));
 console.log('PASS concurrent replies converge, same reply conflict, duplicate IDs and root deletion protected');
 await v.onClose();v.p.onunload();window.close()
})().catch(err=>{console.error(err);process.exitCode=1;window.close()});
