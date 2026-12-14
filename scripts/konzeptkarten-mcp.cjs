#!/usr/bin/env node
'use strict';
// Local stdio server. Only the operator can select the file at process start.
// No directory discovery, remote listener, write operations or chat credentials.
const fs=require('node:fs'),path=require('node:path');
const {context}=require('../src/actions');
const file=process.argv[2],notes=process.argv[3]==='--notes';
const supported=['2025-11-25','2025-06-18','2025-03-26','2024-11-05'];
if(!file||!path.isAbsolute(file)||!/^map-[\w-]{1,128}\.kmap\.json$/.test(path.basename(file))||
  process.argv.length>(notes?4:3))throw Error('Aufruf mit absolutem Pfad zu map-ID.kmap.json und optional --notes');
const allowed=fs.realpathSync(file);
function read(){
  const stat=fs.lstatSync(file);
  if(!stat.isFile()||stat.size>16*1024*1024||fs.realpathSync(file)!==allowed)throw Error();
  const data=JSON.parse(fs.readFileSync(file,'utf8')),m=data.map;
  if(data.format!==1||'map-'+m.id+'.kmap.json'!==path.basename(file)||!Number.isSafeInteger(data.revision))throw Error();
  const names=new Map([m.nodes,m.edges,m.frames,m.pins,m.notes].flatMap(list=>(list||[]).map(o=>[o.id,o.id])));
  return {revision:data.revision,...context({...m,pins:m.pins||[]},{names},[],notes)}
}
const schema=properties=>({type:'object',properties,additionalProperties:false});
const tools=[
  {name:'get_map',description:'Read the selected concept map, without revision history, file paths or page contents.',inputSchema:schema({})},
  {name:'find_nodes',description:'Find nodes and incident edges by a literal substring.',inputSchema:{...schema({query:{type:'string',minLength:1,maxLength:160}}),required:['query']}}
].map(t=>({...t,annotations:{readOnlyHint:true,destructiveHint:false,openWorldHint:false}}));
function call({name,arguments:a={}}){
  if(!a||Array.isArray(a)||typeof a!=='object')throw Error();
  if(name==='get_map'&&!Object.keys(a).length)return read();
  if(name!=='find_nodes'||typeof a.query!=='string'||!a.query.trim()||a.query.length>160||Object.keys(a).length!==1)throw Error();
  const m=read(),nodes=m.nodes.filter(n=>n.title.toLowerCase().includes(a.query.toLowerCase()));
  const ids=new Set(nodes.map(n=>n.id));
  return {revision:m.revision,nodes,edges:m.edges.filter(e=>ids.has(e.from)||ids.has(e.to))}
}
let init=false;
const send=msg=>process.stdout.write(JSON.stringify({jsonrpc:'2.0',...msg})+'\n');
function receive(line){
  let r;
  try{r=JSON.parse(line)}catch{return send({id:null,error:{code:-32700,message:'Parse error'}})}
  const id=r?.id;
  if(!r||r.jsonrpc!=='2.0'||typeof r.method!=='string')return send({id:null,error:{code:-32600,message:'Invalid request'}});
  if(id==null)return;
  const ok=result=>send({id,result});
  if(r.method==='ping')return ok({});
  if(r.method==='initialize'){
    init=true;const version=r.params?.protocolVersion;
    return ok({protocolVersion:supported.includes(version)?version:supported[0],capabilities:{tools:{}},
      serverInfo:{name:'konzeptkarten',version:require('../manifest.json').version}})
  }
  if(!init)return send({id,error:{code:-32600,message:'Initialize first'}});
  if(r.method==='tools/list')return ok({tools});
  if(r.method==='tools/call'){
    try{
      const text=JSON.stringify(call(r.params));if(text.length>1000000)throw Error();
      return ok({content:[{type:'text',text}]})
    }catch{return ok({isError:true,content:[{type:'text',text:'Ungültige Anfrage oder Karte nicht lesbar.'}]})}
  }
  send({id,error:{code:-32601,message:'Method not found'}})
}
let buffer='';
process.stdin.setEncoding('utf8');
process.stdin.on('data',chunk=>{
  buffer+=chunk;
  let end;
  while((end=buffer.indexOf('\n'))>=0){
    if(end>65536)process.exit(1);
    receive(buffer.slice(0,end));buffer=buffer.slice(end+1)
  }
  if(buffer.length>65536)process.exit(1)
});
