'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const {JSDOM}=require('jsdom'),mock=require('./mock.js');
const {definition}=require('../src/lesson');
const dom=new JSDOM('<main></main>');
global.window=dom.window;global.document=window.document;
Object.defineProperties(window.HTMLElement.prototype,{clientWidth:{get(){return 1280}},clientHeight:{get(){return 760}}});
const main=fs.readFileSync('../main.js','utf8'),data=JSON.parse(fs.readFileSync('original.json','utf8'));
(async()=>{
 let factory;
 await mock({main,data,setup(lib){
  const original=lib.Plugin.prototype.registerView;
  lib.Plugin.prototype.registerView=function(k,f){
   if(k==='konzeptkarten-presenter')factory=f;
   original.call(this,k,f)
  }
 }});
 const v=window.v,m=v.m,[root,a,b,c,child]=m.nodes;
 const q=s=>document.querySelector(s),field=label=>q('.kk-storyeditor [aria-label="'+label+'"]');
 const type=(input,value)=>{input.value=value;input.dispatchEvent(new window.Event('input'))};
 const click=label=>{const b=[...document.querySelectorAll('button')].find(x=>x.title===label||x.textContent===label);assert(b,label);b.click()};
 v.openLab('tour');click('Neuer Vortragsweg');q('.kk-savestory').click();
 assert.match(q('.kk-storyfooter small').textContent,/Namen/);
 type(field('Name des Vortrags'),'Probe');q('.kk-savestory').click();
 assert.match(q('.kk-storyfooter small').textContent,/Thema/);
 const add=idx=>document.querySelectorAll('.kk-addstop')[idx].click();
 add(0);add(1);add(2);click('↑');assert.equal(document.activeElement.title,'Nach oben');
 click('Entfernen');assert.equal(q('.kk-storylist').children.length,2);
 q('.kk-storyfooter button').click();assert.equal(q('.kk-storylist').children.length,3);
 q('.kk-storyfooter button').click();assert.equal(q('.kk-storylist').lastElementChild.getAttribute('aria-current'),'step');
 q('.kk-storyfooter button[title="Abbrechen"]').click();assert(!m.stories?.length);
 console.log('PASS story editor validation, reorder focus, undo remove and move, untouched map on cancel');

 const file=window.files.get(b.path);
 for(const raw of ['\uFEFF---\nDefinition: hidden','  ~~~\nDefinition: hidden\n  ~~~','````\n```\nDefinition: hidden\n````','<!--\nDefinition: hidden\n-->','%%\nDefinition: hidden\n%%']){
  file.body=raw;assert.equal(await definition(v,b),'')
 }
 file.body='---\nDefinition: hidden\n---\nDefinition: public %%internal%%\nprivate';
 assert.equal(await definition(v,b),'public');
 console.log('PASS definition privacy for incomplete metadata, nested fences, hidden text and explicit public lines');

 m.edges=m.edges.filter(e=>e.tree);
 v.draw();v.startTour(0,'chapters');
 const i=v.playback.slides.findIndex(s=>s.key===b.id);v.playShot(i);v.lesson('review');
 assert(q('.kk-reviewpath').textContent.includes('Agendamacht'));
 assert(!q('.kk-reviewpath').textContent.includes('Budgetfreigabe'));
 v.deckEscape();assert.equal(v.playback.index,i);v.stopTour();
 m.edges.push(...[b,c].map((node,i)=>({id:'extra'+i,a:a.id,b:node.id,label:'link'+i,style:{ends:'end'}})));
 v.draw();v.startTour(1,'cinema');
 const deck=v.playback;
 v.deckDrawer('comment');q('.kk-post').click();
 assert.match(q('.kk-deckcomposer .kk-deckhelp').textContent,/Anzeigenamen/);
 const select=q('.kk-decktarget');select.value='extra0';select.onchange();
 type(q('.kk-commenttext'),'draft');v.deckEscape();v.deckDrawer('comment');
 assert.equal(q('.kk-decktarget').value,'extra0');assert.equal(q('.kk-commenttext').value,'draft');
 v.deckEscape();
 console.log('PASS branch-local recap, explicit comment errors, preserved comment target and draft');

 const doc=new JSDOM('<main></main>').window.document,speaker=factory({app:v.app});
 speaker.contentEl=doc.querySelector('main');speaker.registerInterval=id=>doc.defaultView.clearInterval(id);
 speaker.attach(v,deck);
 const reg=s=>doc.querySelector(s);
 const key=(k,target=speaker.contentEl)=>target.dispatchEvent(new doc.defaultView.KeyboardEvent('keydown',{key:k,bubbles:true,cancelable:true}));
 assert.equal(reg('textarea').value,'');
 assert(reg('.kk-livecue').textContent.includes('link0'));
 key(']');assert(reg('.kk-livecue').textContent.includes('link1'));
 key('[');assert.equal(deck.activeEdge.id,'extra0');
 key('e');assert.equal(deck.interlude.stage,0);assert.equal(reg('.kk-decktarget').value,'extra0');
 const notes=reg('.kk-speakertext');notes.scrollTop=20;
 key(' ');assert.equal(notes.scrollTop,20);assert.equal(deck.interlude.stage,1);
 key('ArrowRight',reg('textarea'));assert.equal(deck.interlude.stage,1);
 key('Escape');assert(!deck.interlude);assert.equal(deck.index,1);
 key('r');assert(deck.detail);key('Escape');assert(!deck.detail);
 key('m');assert.equal(deck.interlude.kind,'review');key('Escape');
 key('d');assert.equal(deck.interlude.kind,'definition');key('Escape');
 assert.equal(deck.index,1);
 await speaker.onClose();v.stopTour();doc.defaultView.close();await v.onClose();v.p.onunload();window.close();
 console.log('PASS presenter relation preview, shortcuts, step feedback, note scroll and draft separation')
})().catch(err=>{console.error(err.stack?.slice(0,800));process.exit(1)});
