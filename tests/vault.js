'use strict';
// Mock only the vault file API. Markdown/media use the editor suite's original
// file map. Plugin data and the new map storage occupy their own namespace.
const config='.obsidian/plugins/konzeptkarten/data.json';
const localKey='konzeptkarten:device-v1';
function disk(data){
  const files=new Map(),folders=new Set(),writes=[];
  if(data)files.set(config,JSON.stringify(data,null,2));
  const adapter={
    async exists(p){return files.has(p)||folders.has(p)},
    async list(p){return {files:[...files.keys()].filter(k=>k.slice(0,k.lastIndexOf('/'))===p),folders:[]}},
    async read(p){if(!files.has(p))throw Error('Missing '+p);return files.get(p)},
    async mkdir(p){folders.add(p)},
    async write(p,value){files.set(p,value);writes.push(p)},
    async process(p,fn){const after=fn(await adapter.read(p));await adapter.write(p,after);return after}
  };
  return {files,folders,writes,adapter}
}
function connect(app,store,local=new Map()){
  const {vault}=app;
  const create=vault.create;
  app.loadLocalStorage=k=>structuredClone(local.get(k));
  app.saveLocalStorage=(k,v)=>local.set(k,structuredClone(v));
  vault.adapter=store.adapter;vault.configDir='.obsidian';
  vault.create=async(p,text)=>{
    if(!p.startsWith('Konzeptkarten/'))return create(p,text);
    if(await store.adapter.exists(p))throw Error('Exists '+p);
    await store.adapter.write(p,text);return {path:p}
  };
  return local
}
function snapshot(store,local){
  const {konzeptkartenStorage,...settings}=JSON.parse(store.files.get(config));
  const {active,order}=local.get(localKey);
  const docs=order.map(k=>JSON.parse(store.files.get('Konzeptkarten/map-'+k+'.kmap.json')));
  const result={...settings,active,maps:docs.map(d=>d.map)},versions=docs.flatMap(d=>d.versions);
  if(versions.length)result.versions=versions;
  return result
}
function install(app,data,win){
  const store=disk(data),local=connect(app,store);
  // Reconstruct from the disk every time an editor test simulates a restart.
  Object.defineProperty(win,'saved',{configurable:true,get:()=>snapshot(store,local)})
}
module.exports={disk,connect,snapshot,install,config,localKey};
