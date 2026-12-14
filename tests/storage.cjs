'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const {disk,connect,config,localKey}=require('./vault.js');
const main=fs.readFileSync('../main.js','utf8');
const demo=()=>JSON.parse(fs.readFileSync('demo.json','utf8'));
const path=id=>'Konzeptkarten/map-'+id+'.kmap.json';
const loads=(s,id)=>JSON.parse(s.files.get(path(id)));
function create(s,device=new Map()){
  const app={vault:{on(){}},workspace:{getLeavesOfType:()=>[]}};
  connect(app,s,device);
  const notices=[];
  class Plugin{
    constructor(){this.app=app;this.manifest={dir:config.slice(0,-10)}}
    async saveData(d){await s.adapter.write(config,JSON.stringify(d))}
    registerView(){} registerEvent(){} addCommand(){} addRibbonIcon(){}
  }
  class Dummy{}
  const mock={Plugin,ItemView:Dummy,FuzzySuggestModal:Dummy,Modal:Dummy,Notice:class{constructor(m){notices.push(m)}}};
  const mod={};new Function('module','require',main)(mod,()=>mock);
  const plugin=new mod.exports();plugin.notices=notices;
  return plugin
}
const load=async (s,d)=>{const p=create(s,d);await p.onload();return p};
async function run(){
  const old=demo();old.active='praxis';old.guides=false;old.presets=[{name:'Indigo'}];
  old.maps[0].nodes[0].image='Bilder/Test.png';
  old.maps[0].nodes[0].linkedMap='praxis';
  old.versions=old.maps.map((m,i)=>({id:'s'+i,map:m.id,time:i,state:structuredClone(m)}));
  const s=disk(old),device=new Map(),initial=s.files.get(config);
  const p=await load(s,device);
  assert.deepEqual(p.data,old);
  assert.equal(s.files.get(p.storage.legacyBackup),initial);
  assert.deepEqual(JSON.parse(s.files.get(config)),{guides:false,presets:old.presets,konzeptkartenStorage:1});
  assert.equal(device.get(localKey).active,'praxis');
  for(const [i,m] of old.maps.entries()){
    const doc=loads(s,m.id);assert.equal(doc.revision,1);assert.deepEqual(doc.map,m);assert.deepEqual(doc.versions,[old.versions[i]])
  }
  s.writes.length=0;const same=await load(s,device);
  assert.deepEqual(same.data,old);await same.save();assert.deepEqual(s.writes,[]);
  console.log('PASS 0.11: exact migration, verified original, metadata, complete map contents and restart without writes');
  p.data.active='politik';await p.save();assert.deepEqual(s.writes,[]);
  assert.equal(device.get(localKey).active,'politik');
  p.data.maps[0].name='B/A? · 2026';await p.save();
  assert.deepEqual(s.writes,[path('politik')]);assert.equal(loads(s,'politik').revision,2);
  s.writes.length=0;p.data.versions[1].label='neu';await p.save();
  assert.deepEqual(s.writes,[path('praxis')]);assert.equal(loads(s,'praxis').versions[0].label,'neu');
  s.writes.length=0;p.data.guides=true;await p.save();
  assert.deepEqual(s.writes,[config]);assert.equal(loads(s,'politik').revision,2);
  console.log('PASS 0.11: map switching stays local, renaming keeps path, isolated history and settings writes');
  const device2=new Map();const q=await load(s,device2);
  q.data.active='praxis';await q.save();assert.equal(device.get(localKey).active,'politik');
  p.data.maps[0].name='Edit A';q.data.maps[1].name='Edit B';
  await p.save();await q.save();
  assert.equal(loads(s,'politik').map.name,'Edit A');assert.equal(loads(s,'praxis').map.name,'Edit B');
  q.data.maps[0].name='Conflicting edit';await q.save();
  assert.match(q.storageError,/Extern geändert/);
  const copy=q.storage.recovered.get('politik').copy;
  assert.equal(JSON.parse(s.files.get(copy)).map.name,'Conflicting edit');
  assert.equal(loads(s,'politik').map.name,'Edit A');
  const written=s.writes.length;await q.save();assert.equal(s.writes.length,written);
  q.data.maps[1].name='Saved independently';await q.save();
  assert.equal(loads(s,'praxis').map.name,'Saved independently');
  console.log('PASS 0.11: two independent clients, stale writer blocked, preserved recovery copy and unaffected second map');
  const race=disk(old),io=race.adapter,write=io.write;
  io.write=async (k,v)=>{if(k===path('praxis'))throw Error('interrupted');await write(k,v)};
  await assert.rejects(load(race),/interrupted/);assert.equal(race.files.get(config),initial);
  assert(race.files.has(path('politik')));io.write=write;
  const resumed=await load(race);assert.deepEqual(resumed.data,old);
  assert.equal(race.writes.filter(k=>k===path('politik')).length,1);
  const interrupted=disk(old);interrupted.adapter.process=async()=>{throw Error('commit failed')};
  await assert.rejects(load(interrupted),/commit failed/);assert.equal(interrupted.files.get(config),initial);
  const failBackup=disk(old);failBackup.adapter.write=async()=>{throw Error('no space')};
  await assert.rejects(load(failBackup),/no space/);assert.equal(failBackup.files.get(config),initial);
  assert(!failBackup.files.has(path('politik')));
  console.log('PASS 0.11: interrupted migration, safe resume, failed final commit and unavailable backup path');
  const collision=disk(old);collision.folders.add('Konzeptkarten');
  collision.files.set(path('praxis'),s.files.get(path('praxis')));
  await assert.rejects(load(collision),/Abweichender/);assert.deepEqual(collision.writes,[]);
  for(const id of ['../test','a/b','PRAXIS']){
    const bad=demo();bad.maps[0].id=id;const corrupt=disk(bad);
    await assert.rejects(load(corrupt));assert.deepEqual(corrupt.writes,[])
  }
  const orphan=disk({...old,versions:[{map:'missing'}]});
  await assert.rejects(load(orphan));assert.deepEqual(orphan.writes,[]);
  const newer=disk({konzeptkartenStorage:99});await assert.rejects(load(newer));assert.deepEqual(newer.writes,[]);
  const damaged=disk(old);await load(damaged);
  damaged.files.set(path('praxis'),'{broken');damaged.writes.length=0;
  const partial=await load(damaged);assert.equal(partial.storage.warnings.length,1);assert.equal(partial.data.maps.length,1);
  await partial.save();assert.deepEqual(damaged.writes,[]);assert.equal(damaged.files.get(path('praxis')),'{broken');
  damaged.files.delete(path('politik'));await assert.rejects(load(damaged),/Keine lesbare/);
  assert.deepEqual(damaged.writes,[]);
  console.log('PASS 0.11: malformed/duplicate IDs, orphan revisions, schema guards, divergent files, unreadable maps left intact');
  const fresh=disk(),a=await load(fresh);
  assert.equal(a.data.maps.length,1);assert(fresh.files.has(path(a.data.active)));
  for(let n=0;n<40;n++){a.data.maps[0].name=String(n);a.save()}
  await a.pending;assert.equal(loads(fresh,a.data.active).map.name,'39');
  const file=path(a.data.active);fresh.files.delete(file);a.data.maps[0].name='After deletion';await a.save();
  assert(a.storageError);assert(!fresh.files.has(file));assert.equal(a.storage.recovered.size,1);
  const rejoin=disk();rejoin.folders.add('Konzeptkarten');
  rejoin.files.set(path('praxis'),s.files.get(path('praxis')));
  const joined=await load(rejoin);assert.equal(joined.data.maps.length,1);assert.equal(joined.data.active,'praxis');
  assert.equal(joined.data.maps[0].name,'Saved independently');
  console.log('PASS 0.11: fresh install, rapid saves, deleted-file protection, joining a vault from map files alone')
}
run().catch(e=>{console.error(e);process.exitCode=1});
