'use strict';
const assert=require('node:assert/strict');
const {PageMirror,updatePage}=require('../src/pages');
(async()=>{
  const example='Übung 🌲\n\n> [!info]- Konzeptkarte · Zwei';
  const digest=await require('../src/merge').hash(example);
  const old='Eigener Text\n\n%% konzeptkarten:key:'+digest+' %%\n'+example+'\n%% /konzeptkarten:key %%\n';
  const upgraded=await updatePage(old,'Extern.md','key',{text:example});
  assert(upgraded.startsWith('Eigener Text\n\n'+example+'\n> %% konzeptkarten:key:'));
  assert(!upgraded.includes('/konzeptkarten:key'));
  const win=upgraded.replaceAll('\n','\r\n');
  assert.equal(await updatePage(win,'Extern.md','key',{text:example}),win);
  assert.equal(await updatePage(win,'Extern.md','key',null),'Eigener Text\r\n\r\n');
  await assert.rejects(updatePage(upgraded.replace('🌲','😃'),'Extern.md','key',null),/manuell/);
  await assert.rejects(updatePage(old.replace('Übung','Zusatz'),'Extern.md','key',null),/manuell/);
  await assert.rejects(updatePage(upgraded+upgraded,'Extern.md','key',null),/manuell/);
  console.log('PASS page upgrade: folded checksum, emoji, CRLF conversion, damaged or duplicated markers');
  const files=new Map(),storage={entries:new Map()},warnings=[];
  const one='Konzeptnotizen/Eins.md',two='Eigene/Zwei.md';
  const user='---\r\nfarbe: blau\r\n---\r\n# Zwei\r\nEigener Absatz\r\n';
  files.set(one,{path:one,extension:'md',body:'# Eins\n\nMein Text\n\n- umfasst → [[Zwei]]\n'});
  files.set(two,{path:two,extension:'md',body:user});
  let writes=0,intervene=false;
  const vault={getAbstractFileByPath:p=>files.get(p),read:async f=>f.body,async process(f,change){
    if(intervene){intervene=false;f.body+='\nGleichzeitig bearbeitet'}
    f.body=change(f.body);writes++
  }};
  const fileManager={generateMarkdownLink:f=>'[['+f.path.split('/').pop().slice(0,-3)+']]'};
  const mirror=new PageMirror({storage,app:{vault,fileManager}},
    {title:n=>n.path,noteText:a=>a.join(''),styleFor:(_,e)=>({ends:e.ends})},s=>warnings.push(s));
  const map={id:'a',name:'A',nodes:[{path:one,id:'1'},{path:two,id:'2'}],
    notes:[{anchor:'1',body:['Mein Gedanke\n[[Falsch]] %% <img>']},{anchor:'e',body:['Kantendetail']}],
    comments:[{anchor:'1',author:'Ava',text:'Antwort',at:10,replies:[{author:'Tom',at:11,text:'Nachfrage [[Sicher]]'}]},{point:{x:1,y:2},text:'Geheim'}],
    pins:[{anchor:'1',text:'Zettel'}],edges:[{a:'1',b:'2',id:'e',label:'umfasst'}]};
  const second={...map,id:'b',name:'B',notes:[{anchor:'2',body:['Andere Karte']}],comments:[],edges:[]};
  const save=m=>storage.entries.set(m.id,{payload:JSON.stringify({map:m})});
  const read=p=>files.get(p).body;
  save(map);save(second);assert(await mirror.flush());
  assert(!read(one).includes('# Eins'));assert(read(one).includes('Mein Text'));
  assert(read(two).startsWith(user));assert(read(two).includes('Andere Karte'));
  assert.equal(read(one).split('[[Zwei]]').length,2);
  assert(!read(one).includes('[[Falsch]]')&&!read(one).includes('<img>'));
  assert(read(one).indexOf('Mein Gedanke')<read(one).indexOf('> [!info]- Konzeptkarte'));
  for(const s of ['Antwort','Ava','Tom','Nachfrage','Zettel','Kantendetail','umfasst → [[Zwei]]'])assert(read(one).includes(s),s);
  assert(!read(one).includes('[[Sicher]]'));assert(!read(one).includes('Geheim'));assert(read(two).includes('umfasst ← '));
  const count=writes;await mirror.flush(true);assert.equal(writes,count);assert.deepEqual(warnings,[]);
  map.nodes[0].x=74;save(map);await mirror.flush();assert.equal(writes,count);
  map.edges[0].ends='start';map.notes=[];map.comments=[];save(map);await mirror.flush();
  assert(!read(one).includes('Mein Gedanke')&&!read(one).includes('Antwort'));
  assert(read(two).includes('[[Eins]]'));assert(!read(one).includes('[[Zwei]]'));
  assert(!/(^|[^\r])\n/.test(read(two)));
  map.nodes.pop();map.edges=[];save(map);await mirror.flush();
  assert(read(two).startsWith(user)&&read(two).includes('Andere Karte')&&!read(two).includes('konzeptkarten:a:'));
  map.notes=[{anchor:'1',body:['Neue Note']}];save(map);intervene=true;
  assert.equal(await mirror.flush(),false);assert(read(one).endsWith('Gleichzeitig bearbeitet'));
  assert(await mirror.flush());assert(read(one).includes('Neue Note'));
  files.get(one).body=read(one).replace('Neue Note','Manueller Eintrag');
  map.notes=[];save(map);const before=read(one);
  assert.equal(await mirror.flush(),false);assert.equal(read(one),before);assert.equal(warnings.length,2);
  console.log('PASS page mirror: two maps, CRLF, legacy title, directed links, comments, removal, no-op, concurrent and manual edits')
})().catch(err=>{console.error(err);process.exitCode=1})
