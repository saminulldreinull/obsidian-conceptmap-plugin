'use strict';
const {uiText:t}=require('./locale');
const accept='.pdf,.docx,.md,.txt,.csv,.tsv,.json';
const types=accept.split(',');
const maxBytes=20_000_000;
const extension=name=>name.slice(name.lastIndexOf('.')).toLowerCase();
const supported=name=>typeof name==='string'&&types.includes(extension(name));
const validPath=path=>supported(path)&&!/[\\:\x00-\x1f]/.test(path)&&path.split('/').every(part=>part&&!part.startsWith('.'));
function check(name,size){
 if(!supported(name)||!Number.isFinite(size)||size>maxBytes||!size)throw Error(t('Dokument prüfen · PDF, DOCX oder Text bis 20 MB'))
}
async function pdf(bytes){
 const {getDocument}=await require('obsidian').loadPdfJs();
 const task=getDocument({data:new Uint8Array(bytes.slice(0)),isEvalSupported:false,disableFontFace:true,useSystemFonts:false});
 task.onPassword=()=>task.destroy();
 try{
  const doc=await task.promise,parts=[];
  let length=0;
  for(let i=1;i<=Math.min(doc.numPages,200);i++){
   const page=await doc.getPage(i);
   const text=(await page.getTextContent()).items.map(x=>x.str||'').join(' ').trim();
   page.cleanup();
   if(text)parts.push('[p. '+i+'] '+text);
   length+=text.length;if(length>160000)break
  }
  return parts.join('\n')
 }finally{await task.destroy()}
}
// Read only the main OOXML body. Do not follow relationships, macros or embeds.
async function word(bytes){
 const a=new DataView(bytes),u16=n=>a.getUint16(n,true),u32=n=>a.getUint32(n,true);
 const utf8=new TextDecoder('utf-8',{fatal:true});
 const invalid=()=>{throw Error(t('DOCX nicht lesbar.'))};
 let end=bytes.byteLength-22;
 while(end>=Math.max(0,bytes.byteLength-65557)&&u32(end)!==0x06054b50)end--;
 if(end<0||u32(end)!==0x06054b50||u16(end+10)>4096)invalid();
 let offset=u32(end+16);
 for(let i=0;i<u16(end+10);i++){
  if(u32(offset)!==0x02014b50)invalid();
  const length=u16(offset+28);
  if(utf8.decode(bytes.slice(offset+46,offset+46+length))==='word/document.xml'){
   const at=u32(offset+42),method=u16(offset+10),size=u32(offset+20);
   if(u32(at)!==0x04034b50||u16(offset+8)&1||![0,8].includes(method)||u32(offset+24)>8000000)invalid();
   const start=at+30+u16(at+26)+u16(at+28);
   if(start+size>end)invalid();
   let stream=new Blob([bytes.slice(start,start+size)]).stream();
   if(method)stream=stream.pipeThrough(new DecompressionStream('deflate-raw'));
   const reader=stream.getReader(),out=new Uint8Array(u32(offset+24));let pos=0;
   for(;;){
    const {value,done}=await reader.read();if(done)break;
    if(pos+value.length>out.length){await reader.cancel();invalid()}
    out.set(value,pos);pos+=value.length
   }
   const xml=utf8.decode(out);
   if(pos!==out.length||/<!DOCTYPE|<!ENTITY/i.test(xml))invalid();
   const doc=new DOMParser().parseFromString(xml,'application/xml');
   if(doc.querySelector('parsererror'))invalid();
   return [...doc.getElementsByTagNameNS('*','p')].map(p=>[...p.getElementsByTagNameNS('*','t')].map(e=>e.textContent).join('')).join('\n')
  }
  offset+=46+length+u16(offset+30)+u16(offset+32)
 }
 invalid()
}
async function extract(name,bytes){
 check(name,bytes.byteLength);
 const ext=extension(name);
 const text=(ext==='.pdf'?await pdf(bytes):ext==='.docx'?await word(bytes):
  new TextDecoder('utf-8',{fatal:true}).decode(bytes)).trim();
 if(!text||text.includes('\0'))throw Error(t('Kein lesbarer Text. Bei Scans ist OCR erforderlich.'));
 return text
}
function files(v,s){
 return v.m.nodes.filter(n=>validPath(n.document)&&(!s.only||v.pickedKeys().has(n.id)))
}
function add(s,item){
 const list=s.attachments??=[];
 if(list.some(x=>x.file===item.file&&x.node===item.node))return;
 if(list.length>=6)throw Error(t('Höchstens sechs Dokumente pro Nachricht.'));
 if(item.file)check(item.file.name,item.file.size);
 list.push({...item,token:crypto.randomUUID()});
 reset(s)
}
function reset(s){s.messages=[];s.pending=null;s.info=''}
async function context(v,s,question){
 const result=[],vault=v.app.vault;
 const limit=Math.floor(28000/s.attachments.length);
 for(const item of s.attachments){
  if(s.abort?.signal.aborted)throw Error(t('Abgebrochen.'));
  let name,bytes;
  if(item.file){name=item.file.name;bytes=await item.file.arrayBuffer()}
  else{
   const n=files(v,s).find(n=>n.id===item.node&&n.document===item.path);
   const f=n&&vault.getAbstractFileByPath(n.document);
   if(!f||f.path!==item.path)throw Error(t('Dokument fehlt oder liegt außerhalb der Auswahl.'));
   name=f.name;check(name,f.stat.size);bytes=await vault.readBinary(f)
  }
  const text=await extract(name,bytes);
  if(text.length<=limit)result.push({name,text});
  else{
   const terms=[...new Set(question.toLowerCase().match(/[\p{L}\p{N}]{4,}/gu)||[])].slice(0,24);
   const chunks=[];
   for(let i=0;i<Math.min(text.length,500000);i+=1200){
    const part=text.slice(i,i+1200),low=part.toLowerCase();
    chunks.push({offset:i,text:part,score:terms.filter(t=>low.includes(t)).length})
   }
   const excerpts=chunks.sort((a,b)=>b.score-a.score).slice(0,Math.floor(limit/1200)).sort((a,b)=>a.offset-b.offset);
   result.push({name,partial:true,excerpts:excerpts.map(({offset,text})=>({offset,text}))})
  }
 }
 return result
}
function picker(doc,onchange){
 const input=doc.createElement('input');input.type='file';input.multiple=true;input.accept=accept;
 input.onchange=()=>onchange([...input.files]);input.click()
}
function mount(v,s,compose,bar,{el,iconButton},refresh){
 const busy=!!s.abort;
 const attach=list=>{
  if(s.abort||v.chat!==s)return;
  if(!list.length)return;
  // Validate a whole drop first. Keep the prior context and history on failure.
  const next={attachments:[...s.attachments||[]]};
  try{
   for(const file of list)add(next,{file});
   if(next.attachments.length!==s.attachments?.length){s.attachments=next.attachments;reset(s)}
  }catch(e){s.info=t('Keine Anhänge ergänzt.')+' '+e.message}
  refresh()
 };
 iconButton(bar,'paperclip',t('Dokumente anhängen'),()=>picker(bar.ownerDocument,attach),null,true).disabled=busy;
 compose.ondragover=e=>{e.preventDefault();e.stopPropagation()};
 compose.ondrop=e=>{e.preventDefault();e.stopPropagation();attach([...e.dataTransfer.files])};
 const box=el(compose,'div','attachments');compose.prepend(box);
 for(const item of s.attachments||[]){
  const row=el(box,'div','attachment');
  el(row,'span',null,item.file?.name||item.path.split('/').pop()).title=item.file?.name||item.path;
  iconButton(row,'x',t('Anhang entfernen'),()=>{
   s.attachments=s.attachments.filter(x=>x!==item);reset(s);refresh()
  },null,true).disabled=busy
 }
 const available=files(v,s).filter(n=>!s.attachments?.some(x=>x.node===n.id));
 if(available.length){
  const select=el(box,'select','choice');select.disabled=busy;
  select.setAttribute('aria-label',t('Dokument von der Karte'));
  el(select,'option',null,t('Dokument von der Karte')).value='';
  for(const n of available)el(select,'option',null,n.alias||n.document.split('/').pop()).value=n.id;
  select.onchange=()=>{
   const n=available.find(x=>x.id===select.value);if(!n)return;
   try{add(s,{node:n.id,path:n.document})}catch(e){s.info=e.message}
   refresh()
  }
 }
 if(s.attachments?.length)el(box,'small','chathelp',t('Beim Senden erhält die KI den Text, bei langen Dateien Auszüge.'));
 if(!box.childElementCount)box.remove()
}
module.exports={supported,validPath,extension,check,extract,context,add,picker,mount};
