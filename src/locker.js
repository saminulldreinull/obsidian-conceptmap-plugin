'use strict';
// Only the board document and its revisions are protected. The display name,
// linked pages and media remain ordinary Obsidian data.
const enc=new TextEncoder();
const encode=data=>{
 const bytes=new Uint8Array(data),chunks=[];
 for(let i=0;i<bytes.length;i+=16384)chunks.push(String.fromCharCode(...bytes.subarray(i,i+16384)));
 return btoa(chunks.join(''))
};
const decode=str=>Uint8Array.from(atob(str),ch=>ch.charCodeAt(0));
function random(n){return crypto.getRandomValues(new Uint8Array(n))}
async function derive(password,salt=encode(random(16))){
 if(typeof password!=='string'||password.length<12||password.length>512||decode(salt).length!==16)throw Error('Mindestens 12 Zeichen verwenden.');
 const base=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveKey']);
 const key=await crypto.subtle.deriveKey({name:'PBKDF2',iterations:600000,hash:'SHA-256',salt:decode(salt)},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
 return {key,salt}
}
const algorithm=({id,name,revision,salt,iv,ancestors})=>({
 name:'AES-GCM',iv:decode(iv),additionalData:enc.encode(JSON.stringify(['kk-lock-v1',id,name,revision,salt,ancestors]))
});
async function seal(raw,session){
 const {map,revision,ancestors}=JSON.parse(raw);
 const out={kind:'kk-lock-v1',id:map.id,name:map.name,revision,ancestors,salt:session.salt,iv:encode(random(12))};
 out.data=encode(await crypto.subtle.encrypt(algorithm(out),session.key,enc.encode(raw)));
 return JSON.stringify(out)
}
async function unlock(out,session){
 try{
  const bytes=await crypto.subtle.decrypt(algorithm(out),session.key,decode(out.data));
  const raw=new TextDecoder().decode(bytes),doc=JSON.parse(raw);
  if(doc.map.id!==out.id||doc.map.name!==out.name||doc.revision!==out.revision)throw Error();
  return raw
 }catch{throw Error('Passwort falsch oder Datei beschädigt.')}
}
function inspect(doc,path,mapPath){
 if(!['kk-trash-v1','kk-lock-v1'].includes(doc?.kind))return false;
 if(mapPath(doc.id)!==path||typeof doc.name!=='string'||!Number.isSafeInteger(doc.revision)||doc.revision<2||
    !Array.isArray(doc.ancestors)||!doc.ancestors.length||doc.ancestors.length>25||doc.ancestors.some(h=>!/^[0-9a-f]{64}$/.test(h))||
    typeof doc.data!=='string'||!doc.data||doc.kind==='kk-lock-v1'&&(!doc.salt||!doc.iv||decode(doc.salt).length!==16||decode(doc.iv).length!==12))
  throw Error('Ungültiger Kartencontainer.');
 return true
}
module.exports={derive,seal,unlock,inspect};
