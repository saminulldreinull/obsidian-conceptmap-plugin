'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const {disk,connect}=require('./vault.js');
const source=fs.readFileSync('../main.js','utf8');
const demo=JSON.parse(fs.readFileSync('demo.json','utf8'));
const path=id=>'Konzeptkarten/map-'+id+'.kmap.json';
const file=path('politik');
const wait=n=>new Promise(r=>setTimeout(r,n));
async function device(store){
  const events={},views=[],commands={},app={vault:{on(k,fn){events[k]=fn},getAbstractFileByPath(){}},workspace:{getLeavesOfType:()=>views}};
  connect(app,store,store.local??=new Map());
  class Plugin{
    constructor(){this.app=app}
    registerDomEvent(target,k,f){events[k]=f}
    registerEvent(){} addCommand(c){commands[c.id]=c.callback} addRibbonIcon(){}
    registerView(k,f){this.factory=f}
  }
  class ItemView{
    constructor(){this.contentEl=document.querySelector('main');this.app=app}
    registerDomEvent(t,k,f,c){t.addEventListener(k,f,c)}
  }
  class Dummy{}
  const mod={};new Function('module','require',source)(mod,()=>({Plugin,ItemView,FuzzySuggestModal:Dummy,Modal:Dummy,Notice:Dummy,TFile:Dummy}));
  const client=new mod.exports();await client.onload();
  client.events=events;client.commands=commands;client.viewsForTest=views;
  return client
}
async function disconnected(){
  const flush=async client=>{
    clearTimeout(client.readTimer);client.readTimer=null;await client.readChanges()
  };
  const A=disk(demo),B=disk(demo);
  let a=await device(A);
  const b=await device(B);
  assert.equal(A.files.get(file),B.files.get(file));
  a.events.offline();b.events.offline();
  for(let i=1;i<=35;i++){
    a.data.maps[0].nodes[0].x=i;
    await a.save();
    if(i===27){
      a.onunload();
      Object.defineProperty(window.navigator,'onLine',{configurable:true,value:false});
      a=await device(A);assert(a.offline);
      delete window.navigator.onLine
    }
  }
  for(let i=1;i<=3;i++){
    b.data.maps[0].nodes[1].y=-i;
    await b.save()
  }
  assert.equal([...A.files.keys()].filter(p=>p.includes('/recovery/offline-')).length,1);
  assert.equal(JSON.parse(A.files.get(file)).ancestors.length,24);
  assert.notEqual(b.data.maps[0].nodes[0].x,35);
  a.onunload();a=await device(A);
  // A missed file event is recovered by the online scan alone.
  A.files.set(file,B.files.get(file));await a.events.online();await flush(a);
  assert.equal(a.readWarnings.size,0,[...a.readWarnings.values()].join());
  assert.equal(a.data.maps[0].nodes[0].x,35);assert.equal(a.data.maps[0].nodes[1].y,-3);
  assert.equal(JSON.parse(A.files.get(file)).revision,37);
  B.files.set(file,A.files.get(file));B.writes.length=0;
  await b.events.online();await flush(b);
  assert.equal(JSON.stringify(a.data.maps[0]),JSON.stringify(b.data.maps[0]));assert.deepEqual(B.writes,[]);
  console.log('PASS offline: 35 vs 3 edits, restart offline and online, bounded history, rescan, independent edits and no echo');
  a.events.offline();b.events.offline();
  a.data.maps[0].nodes[0].x=74;b.data.maps[0].nodes[0].x=86;
  await a.save();await b.save();
  const prior=A.files.get(file),remote=B.files.get(file);
  A.files.set(file,remote);await a.events.online();await flush(a);
  assert(a.readWarnings.has(file));assert.equal(A.files.get(a.storage.entries.get('politik').copy),prior);
  await a.keepBoth(await a.previewConflict('politik'));
  assert.equal(A.files.get(file),remote);
  assert(a.data.maps.some(m=>m.nodes[0]?.x===74));assert(a.data.maps.some(m=>m.nodes[0]?.x===86));
  a.onunload();b.onunload();
  console.log('PASS offline: same node edited twice, recovery and keep both');
  const C=disk(demo),c=await device(C);
  const unknown=JSON.parse(C.files.get(file));
  unknown.revision+=80;unknown.map.name='Unknown';unknown.ancestors=['f'.repeat(64)];
  C.files.set(file,JSON.stringify(unknown));await c.events.online();await flush(c);
  assert(c.readWarnings.has(file));assert.notEqual(c.data.maps[0].name,unknown.map.name);
  c.onunload();
  console.log('PASS unrelated high revision cannot supersede local work');
}
async function run(){
  const dom=new JSDOM('<main></main>');
  global.window=dom.window;global.document=window.document;
  Object.defineProperties(window.HTMLElement.prototype,{clientWidth:{get(){return 1180}},clientHeight:{get(){return 610}}});
  await disconnected();
  // Real watcher path after two editors have saved independently from one baseline.
  const shared=disk(demo),writer=await device(shared),reader=await device(shared);
  const original=writer.data.maps[0];
  Object.assign(original.nodes[1],{x:-25.5,y:800.75,style:{size:18,italic:true,pad:17,span:271,align:'right',bg:'#123456',fg:'#ffffff'}});
  Object.assign(original.edges[0],{at:.22,startPort:{side:'right',t:.36},style:{border:'#789abc',dash:'dash',ends:'both'}});
  Object.assign(original.pins[0],{x:53.5,y:29,style:{bg:'#ffff11',radius:8}});
  original.frames=[{id:'free',name:'Übersicht',area:{x:-70,y:-50,w:940,h:618},keys:[]}];
  original.comments=[{id:'t',at:20,text:'Prüfen',author:'A',anchor:original.nodes[0].id,replies:[{id:'r',at:21,author:'B',text:'Fertig'}]}];
  original.theme={surface:'custom',paper:'#fafcff',plain:true};
  await writer.save();reader.events.modify({path:file});await reader.readChanges();
  assert.deepEqual(reader.data.maps[0],original);assert.equal(reader.readWarnings.size,0);
  writer.onunload();reader.onunload();
  console.log('PASS two clients: exact coordinates, colours, typography, frame, sticky, connector port, label and discussion');
  const source=disk(demo),left=await device(source),deviceB=await device(source);
  const base=source.files.get(file);
  left.data.maps[0].nodes[0].x+=49;
  const x=left.data.maps[0].nodes[0].x;await left.save();
  const remote=source.files.get(file);
  source.files.set(file,base);
  deviceB.data.maps[0].nodes[1].y+=33;
  const y=deviceB.data.maps[0].nodes[1].y;await deviceB.save();
  source.files.set(file,remote);deviceB.events.modify({path:file});await deviceB.readChanges();
  const accepted=JSON.parse(source.files.get(file));
  assert.equal(accepted.map.nodes[0].x,x);assert.equal(accepted.map.nodes[1].y,y);
  assert(!deviceB.readWarnings.size);left.events.modify({path:file});await left.readChanges();
  assert.equal(left.data.maps[0].nodes[1].y,y);assert(!left.readWarnings.size);
  left.onunload();deviceB.onunload();
  console.log('PASS watcher reconciliation: two independent sibling revisions, preserved positions, convergence');
  // A file synchroniser can merge two JSON branches and keep both revision
  // numbers at N. Both open editors have already observed their own branch.
  const pair=disk(demo),one=await device(pair),two=await device(pair);
  const digest=raw=>require('node:crypto').createHash('sha256').update(raw).digest('hex');
  const before=pair.files.get(file);
  const branch=(raw,mutate)=>{
    const doc=JSON.parse(raw);
    doc.revision++;doc.ancestors=[digest(raw),...(doc.ancestors||[])];
    mutate(doc.map);
    return JSON.stringify(doc,null,2)+'\n'
  };
  const incoming=async(client,raw)=>{
    pair.files.set(file,raw);client.events.modify({path:file});
    clearTimeout(client.readTimer);client.readTimer=null;await client.readChanges()
  };
  const firstBranch=branch(before,m=>m.nodes[0].y=31);
  const secondBranch=branch(before,m=>m.nodes[2].y=-37);
  await incoming(one,firstBranch);await incoming(two,secondBranch);
  const combined=JSON.parse(firstBranch);
  combined.map.nodes[2].y=-37;
  const compact=JSON.stringify(combined);
  pair.writes.length=0;
  await incoming(one,compact);await incoming(two,compact);
  for(const client of [one,two]){
    assert.equal(client.readWarnings.size,0);
    const map=client.data.maps.find(m=>m.id==='politik');
    assert.equal(map.nodes[0].y,31);assert.equal(map.nodes[2].y,-37);
    await client.save()
  }
  assert.equal(pair.files.get(file),compact);assert.deepEqual(pair.writes,[]);
  const conflict=JSON.parse(compact);conflict.map.nodes[0].y=99;
  await incoming(one,JSON.stringify(conflict));
  assert(one.readWarnings.has(file));assert.equal(one.storage.entries.get('politik').raw,compact);
  assert.equal(pair.files.get(one.storage.entries.get('politik').copy),compact);
  const unrelated=JSON.parse(compact);unrelated.ancestors=[];unrelated.map.nodes[1].x+=50;
  await incoming(two,JSON.stringify(unrelated));
  assert(two.readWarnings.has(file));assert.equal(two.storage.entries.get('politik').raw,compact);
  one.onunload();two.onunload();
  console.log('PASS LiveSync: concurrent file events and compacted JSON, no echo, conflicting and unrelated edits guarded');
  const s=disk(demo),a=await device(s),b=await device(s);
  const emit=(key='modify',p=file)=>b.events[key]({path:p});
  const flush=async()=>{clearTimeout(b.readTimer);b.readTimer=null;await b.readChanges()};
  const v=b.factory({app:b.app});b.viewsForTest.push({view:v});await v.onOpen();
  v.select(v.m.nodes[0]);const key=v.sel;v.ox=10;v.oy=27;v.z=.7;
  v.undo=[{}];v.redo=[{}];v.stacks=new Map([['politik',{}],['praxis',{}]]);
  const first=a.data.maps[0];
  first.name='Remote';first.nodes[0].alias='Aus dem zweiten Fenster';
  a.data.versions=[{id:'one',map:first.id,state:structuredClone(first)}];await a.save();
  s.writes.length=0;
  let draws=0;const draw=v.draw.bind(v);v.draw=()=>{draws++;draw()};
  emit();emit();emit('create');await wait(200);
  assert.equal(v.m.name,'Remote');assert.equal(b.data.versions[0].id,'one');
  assert.match(v.world.textContent,/Aus dem zweiten Fenster/);
  assert.equal(draws,1);assert.deepEqual([v.ox,v.oy,v.z,v.sel],[10,27,.7,key]);
  assert(!v.undo.length&&!v.redo.length&&!v.stacks.has('politik')&&v.stacks.has('praxis'));
  emit();await flush();await b.save();assert.equal(draws,1);assert.deepEqual(s.writes,[]);
  console.log('PASS incoming: two clients, visible update, coalescing, history, viewport, selection, stale undo reset, no echo');
  v.edit();const inline=v.area.querySelector('.kk-inline');
  inline.value='Mein Entwurf';inline.oninput();first.name='During edit';await a.save();emit();await flush();
  assert.equal(v.m.name,'Remote');assert.equal(inline.value,'Mein Entwurf');assert(inline.isConnected);
  v.endInline(false);await flush();assert.equal(v.m.name,'During edit');
  for(const field of ['tracking','naming','playback','busy','noteTimer','binding']){
    const before=v.m;v[field]=true;
    first.name=field;await a.save();emit();await flush();assert.equal(v.m,before);
    v[field]=false;await flush();assert.equal(v.m.name,field)
  }
  const raw=s.files.get(file),doc=JSON.parse(raw);
  const cycle=structuredClone(doc);cycle.revision++;cycle.map.nodes[0].parent=cycle.map.nodes[0].id;
  for(const bad of ['{',JSON.stringify(cycle),JSON.stringify({...doc,revision:1}),JSON.stringify({...doc,map:{...doc.map,name:'fork'}})]){
    s.files.set(file,bad);emit();await flush();assert(b.readWarnings.has(file));assert.equal(v.m.name,'binding');assert(!v.storageButton.hidden)
  }
  const copy=b.storage.entries.get('politik').copy;
  assert.equal(s.files.get(copy),raw);assert.equal(s.writes.filter(p=>p===copy).length,1);
  s.files.delete(file);emit('delete');await flush();assert.equal(v.m.name,'binding');assert(!s.files.has(file));
  s.files.set(file,raw);b.events.rename({path:file},'temp');await flush();assert.equal(b.readWarnings.size,0);
  const additional={format:1,revision:1,map:{id:'extra',name:'Extra',nodes:[],edges:[]},versions:[]};
  s.files.set(path('extra'),JSON.stringify(additional));emit('create',path('extra'));await flush();
  assert.equal(b.data.maps.length,3);assert.equal(v.m.name,'binding');assert.match(v.bar.textContent,/Extra/);
  s.writes.length=0;await b.save();assert.deepEqual(s.writes,[]);
  console.log('PASS incoming: editor, drag, playback, note timer, missing/corrupt, equal and older revisions, atomic rename, discovery');
  const read=b.storage.readOne.bind(b.storage);let release;
  b.storage.readOne=async p=>{const entry=await read(p);await new Promise(r=>release=r);return entry};
  first.name='Transient';await a.save();emit();const inFlight=flush();await wait(1);
  first.name='Newest';await a.save();emit();release();await inFlight;
  assert.equal(v.m.name,'binding');b.storage.readOne=read;await flush();assert.equal(v.m.name,'Newest');
  first.name='Manual';await a.save();await b.commands['refresh-maps']();await flush();assert.equal(v.m.name,'Manual');
  // Two independent plugin instances connected by the vault file events.
  const aview=a.factory({app:a.app});
  aview.contentEl=document.body.appendChild(document.createElement('main'));
  a.viewsForTest.push({view:aview});await aview.onOpen();
  const syncToA=async()=>{a.events.modify({path:file});clearTimeout(a.readTimer);a.readTimer=null;await a.readChanges()};
  aview.openModel(true);v.openModel(true);const right=v.live.input;
  right.focus();right.setSelectionRange(2,2);
  assert(!v.deferRefresh());const text=aview.live.input;
  text.value=text.value.replace('karte = Manual','karte = Text vom anderen Gerät');
  text.oninput();await aview.applyModel();await a.pending;emit();await flush();
  assert(right.value.includes('karte = Text vom anderen Gerät'),right.value.slice(0,100));
  assert.equal(document.activeElement,right);assert.equal(right.selectionStart,2);
  v.remember();v.m.nodes[0].x+=72;v.m.nodes[0].alias='Position von B';v.save();await b.pending;await syncToA();
  assert(text.value.includes('Position von B'));assert(text.value.includes('"x":'+v.m.nodes[0].x));
  right.value=right.value.replace('Position von B','Entwurf B');right.oninput();v.live.refresh();
  aview.remember();aview.m.nodes[0].alias='Fernänderung A';aview.save();await a.pending;
  emit();await flush();assert(right.value.includes('Entwurf B'));assert(b.incoming.size);
  await v.applyModel();assert(v.live.dirty);assert(v.live.pane.querySelector('.kk-modelstatus').textContent.includes('geändert'));
  assert(JSON.parse(s.files.get(file)).map.nodes[0].alias==='Fernänderung A');
  v.leaveModel();v.leaveModel();await flush();assert(right.value.includes('Fernänderung A'));
  v.leaveModel();aview.leaveModel();await aview.onClose();a.viewsForTest.length=0;
  console.log('PASS two live editors: text A to B while focused, visual B to A, preserve draft and remote revision during conflict');

  v.m.name='Local';a.data.maps[0].name='Concurrent';await a.save();emit();await flush();
  assert.equal(v.m.name,'Local');assert(b.readWarnings.has(file));await b.save();
  assert.equal(JSON.parse(s.files.get(file)).map.name,'Concurrent');
  assert.equal(JSON.parse(s.files.get(b.storage.recovered.get('politik').copy)).map.name,'Local');
  const stale=await b.previewConflict('politik');
  a.data.maps[0].name='Changed again';await a.save();
  await assert.rejects(b.keepBoth(stale),/erneut vergleichen/);
  const diskBefore=s.files.get(file);
  const newer=await b.previewConflict('politik');
  v.m.name='Local revision';await assert.rejects(b.keepBoth(newer),/erneut vergleichen/);
  v.checkpoint('Eigene Version',v.m,true,true);
  const created=b.storage.create.bind(b.storage);
  b.storage.create=async()=>{throw Error('Disk full')};
  await assert.rejects(b.keepBoth(await b.previewConflict('politik')),/Disk full/);
  assert.equal(v.m.name,'Local revision');b.storage.create=created;
  await b.keepBoth(await b.previewConflict('politik'));
  assert.equal(v.m.name,'Changed again');assert.equal(v.undo.length,0);
  assert(!b.storage.recovered.has('politik'));assert(!b.readWarnings.has(file));assert(!b.storageError);
  const forkedMap=b.data.maps.find(m=>m.name==='Local revision · lokale Kopie');assert(forkedMap);
  const version=b.data.versions.find(s=>s.map===forkedMap.id&&s.label==='Eigene Version');assert.equal(version.state.id,forkedMap.id);
  await b.save();assert.equal(s.files.get(file),diskBefore);
  const reopened=await device(s);
  assert(reopened.data.maps.some(m=>m.id===forkedMap.id&&m.name===forkedMap.name));reopened.onunload();
  console.log('PASS conflict: stale on disk, stale in editor, full disk, preserve both with history, unchanged original and restart');
  emit();b.onunload();a.onunload();assert.equal(b.incoming.size,0);
  await v.onClose();dom.window.close();
  console.log('PASS incoming: event during read, manual scan, divergent local edit, recovery and unload')
}
run().catch(e=>{console.error(e);process.exit(1)});
