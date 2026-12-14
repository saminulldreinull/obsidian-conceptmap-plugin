'use strict';
const {hash}=require('./merge');
const {download}=require('./output');
// Also embedded in the offline reader. One random capability per invitation.
// Distinct authenticated purposes prevent reusing a review as a reply.
async function crypt(key,purpose,input,decrypt=false){
  const read=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
  const encode=bytes=>{
    let s='';for(let i=0;i<bytes.length;i+=16384)s+=String.fromCharCode(...bytes.subarray(i,i+16384));
    return btoa(s)
  };
  if(read(key).length!==32)throw Error('Ungültiger Schlüssel.');
  const aes=await crypto.subtle.importKey('raw',read(key),'AES-GCM',false,['encrypt','decrypt']);
  const encoder=new TextEncoder(),buffer=decrypt?read(input):null;
  const iv=decrypt?buffer.slice(0,12):crypto.getRandomValues(new Uint8Array(12));
  const alg={name:'AES-GCM',iv,additionalData:encoder.encode('Konzeptlabor/v1/'+purpose)};
  if(decrypt)return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt(alg,aes,buffer.slice(12))));
  const secret=await crypto.subtle.encrypt(alg,aes,encoder.encode(JSON.stringify(input)));
  const out=new Uint8Array(secret.byteLength+12);out.set(iv);out.set(new Uint8Array(secret),12);return encode(out)
}
function reviewer(payload){
  const get=id=>document.getElementById(id);
  const el=(p,t,value)=>{const a=document.createElement(t);a.textContent=value;p.append(a);return a};
  get('unlock').onclick=async()=>{
    try{
      const key=get('code').value.trim(),data=await crypt(key,'map',payload,true);
      get('code').value='';get('intro').hidden=true;get('page').hidden=false;
      get('name').textContent=data.title;
      const scene=get('graph'),index=new Map(data.nodes.map(n=>[n.id,n]));
      const xs=data.nodes.map(n=>n.x),ys=data.nodes.map(n=>n.y),x=Math.min(...xs),y=Math.min(...ys);
      scene.setAttribute('viewBox',[x-20,y-20,Math.max(...xs)-x+248,Math.max(...ys)-y+104].join(' '));
      const overview=scene.getAttribute('viewBox');
      get('fit').onclick=()=>scene.setAttribute('viewBox',overview);
      function focus(node){
        const a=node.title!=null?node:index.get(node.a),b=node.title!=null?node:index.get(node.b);
        scene.setAttribute('viewBox',[Math.min(a.x,b.x)-60,Math.min(a.y,b.y)-70,Math.abs(a.x-b.x)+328,Math.abs(a.y-b.y)+204].join(' '));
        get('target').value=node.id;get('text').focus()
      }
      const shape=(type,attrs)=>{
        const n=document.createElementNS('http://www.w3.org/2000/svg',type);
        for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);
        scene.append(n);return n
      };
      for(const e of data.edges){
        const a=index.get(e.a),b=index.get(e.b);
        const line=shape('line',{x1:a.x+104,y1:a.y+32,x2:b.x+104,y2:b.y+32,stroke:'#888','stroke-width':4});
        const label=shape('text',{x:(a.x+b.x)/2+104,y:(a.y+b.y)/2+26,fill:'currentColor','text-anchor':'middle'});
        label.textContent=e.arrow+' '+(e.label||'').slice(0,20);
        label.onclick=line.onclick=()=>focus(e)
      }
      for(const n of data.nodes){
        const rect=shape('rect',{x:n.x,y:n.y,width:208,height:64,rx:10,fill:'#454063'});
        const label=shape('text',{x:n.x+104,y:n.y+38,'text-anchor':'middle',fill:'white','pointer-events':'none'});
        label.textContent=n.title.length>20?n.title.slice(0,19)+'…':n.title;
        rect.onclick=()=>focus(n)
      }
      const comments=[],select=get('target'),names=new Map(data.nodes.map(n=>[n.id,n.title]));
      for(const node of [...data.nodes,...data.edges]){
        const title=node.title||[names.get(node.a),node.arrow,node.label,names.get(node.b)].join(' ');
        el(select,'option',title).value=node.id;
        const row=el(get('list'),'button',title);
        row.onclick=()=>focus(node)
      }
      get('filter').oninput=e=>{
        for(const row of get('list').children)row.hidden=!row.textContent.toLowerCase().includes(e.target.value.toLowerCase())
      };
      get('add').onclick=()=>{
        const author=get('author').value.trim(),text=get('text').value.trim();
        if(!author||!text||comments.length>=100){get('status').textContent='Name und Text eingeben. Maximal 100 Kommentare.';return}
        comments.push({id:crypto.randomUUID(),author,text,at:Date.now(),anchor:select.value});
        el(get('added'),'p',author+' · '+select.selectedOptions[0].textContent+' — '+text);
        get('text').value='';get('status').textContent='Bitte vor dem Schließen die Antwortdatei speichern.';
        get('reply').disabled=false
      };
      get('reply').onclick=async()=>{
        const result=await crypt(key,'comments',{map:data.map,comments});
        const a=el(document.body,'a','');a.href=URL.createObjectURL(new Blob([result],{type:'application/octet-stream'}));
        a.download='Kommentare.kkreply';a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
      }
    }catch{get('error').textContent='Öffnen fehlgeschlagen. Prüfe Schlüssel, Datei und Browserunterstützung.'}
  }
}
function page(payload){
  if(!/^[a-zA-Z0-9+/]+=*$/.test(payload))throw Error('Ungültiges Paket.');
  return '<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; form-action \'none\'; base-uri \'none\'"><title>Kartenfeedback</title>'+
    '<style>body{color-scheme:light dark;font:16px/1.5 system-ui;background:Canvas;color:CanvasText;max-width:740px;margin:6vh auto;padding:16px}input,textarea,select,button{box-sizing:border-box;font:inherit;width:100%;margin:4px 0;border:1px solid #8887;border-radius:8px;padding:10px}button{cursor:pointer}#list{max-height:34vh;overflow:auto}#list button{text-align:left}button:hover{border-color:#9771ef}p{overflow-wrap:anywhere;white-space:pre-wrap}</style>'+
    '<div id="intro"><h1>Kartenfeedback</h1><p>Diese Datei öffnet sich lokal. Du kannst Kommentare als Antwortdatei speichern.</p><input type="password" id="code" placeholder="Freigabeschlüssel" autocomplete="off"><button id="unlock">Öffnen</button><p id="error" role="status"></p></div>'+
    '<main id="page" hidden><h1 id="name"></h1><svg id="graph" width="100%" height="290" aria-hidden="true"></svg><button id="fit">Übersicht</button><input type="search" id="filter" placeholder="Knoten und Verbindungen filtern"><section id="list"></section><h2>Feedback</h2><select id="target"></select><input id="author" maxlength="80" placeholder="Dein Name"><textarea maxlength="4000" id="text" placeholder="Dein Kommentar"></textarea><button id="add">Kommentar hinzufügen</button><p id="status" role="status"></p><div id="added"></div><button id="reply" disabled>Verschlüsselte Antwort speichern</button><p>Sende die Antwortdatei an die Person zurück, von der du diese Karte erhalten hast.</p></main>'+
    '<script>'+crypt.toString()+'\n('+reviewer.toString()+')("'+payload+'")</script></html>'
}
function project(v,all,{title,styleFor}){
  const ids=v.pickedKeys(),m=v.m;
  const nodes=m.nodes.filter(n=>all||ids.has(n.id)).map(n=>({id:n.id,title:title(n),x:n.x,y:n.y}));
  if(!nodes.length)throw Error('Bitte Knoten auswählen oder die ganze Karte freigeben.');
  const allowed=new Set(nodes.map(n=>n.id));
  const edges=m.edges.filter(e=>allowed.has(e.a)&&allowed.has(e.b)).map(e=>({id:e.id,a:e.a,b:e.b,label:e.label,
    arrow:({start:'←',end:'→',both:'↔',none:'—'})[styleFor(m,e).ends]}));
  return {map:m.id,title:all?m.name:'Kartenauswahl',nodes,edges}
}
function verify(m,data){
  if(data.map!==m.id||!Array.isArray(data.comments)||data.comments.length>100)throw Error('Falsche Karte oder ungültige Antwort.');
  const anchors=new Set([...m.nodes,...m.edges].map(t=>t.id)),seen=new Set((m.comments||[]).map(t=>t.id)),list=[];
  for(const {id,anchor,text,author,at} of data.comments){
    if(!anchors.has(anchor)||typeof id!=='string'||!/^[a-f\d-]{36}$/i.test(id)||typeof author!=='string'||!author.trim()||author.length>80||
       typeof text!=='string'||!text.trim()||text.length>4000||!Number.isSafeInteger(at)||at<0||at>8640000000000000)throw Error('Ungültiger Kommentar oder Ziel entfernt.');
    if(!seen.has(id))list.push({id,anchor,author,text,at,guest:true});
    seen.add(id)
  }
  return list
}
// The guest knows the key. Restrict replies using the owner's local record.
const invitationKey=id=>'konzeptkarten:invites:'+id;
function invitations(app,id){return app.loadLocalStorage(invitationKey(id))||[]}
function authorized(app,m,digest,data,now=Date.now()){
  const entry=invitations(app,m.id).find(inv=>inv.digest===digest);
  if(!entry||!Number.isFinite(entry.until)||entry.until<=now)throw Error('Keine gültige Einladung auf diesem Gerät.');
  const allowed=new Set(entry.ids),list=verify(m,data);
  if(list.some(c=>!allowed.has(c.anchor)))throw Error('Ziel außerhalb der Freigabe.');
  return list
}
function show(v,api){
  const {el,btn,Modal}=api,modal=new Modal(v.app),root=modal.contentEl,m=v.m;
  modal.setTitle('Feedback im Browser');
  el(root,'p',null,'Einmalige Kopie für die Offline-Prüfung. Geteilt werden Knotentitel und interne Beziehungen. Gäste können Kommentare zurückgeben. Eine versandte Datei kann nicht widerrufen werden.');
  const label=el(root,'label'),all=el(label,'input');all.type='checkbox';el(label,'span',null,' Ganze Karte statt Auswahl (auch eingeklappte Knoten)');
  const days=el(root,'select');days.setAttribute('aria-label','Annahme von Antworten');
  for(const n of [7,30,90])el(days,'option',null,'Antworten für '+n+' Tage annehmen').value=String(n);
  const records=el(root,'div');
  function active(){
    records.replaceChildren();
    for(const entry of invitations(v.app,m.id).filter(r=>r.until>Date.now())){
      const line=el(records,'div','labribbon');
      el(line,'small',null,entry.digest.slice(0,8)+' · '+entry.ids.length+' Objekte · bis '+new Date(entry.until).toLocaleDateString('de-DE'));
      btn(line,'Antworten sperren',()=>{
        v.app.saveLocalStorage(invitationKey(m.id),invitations(v.app,m.id).filter(e=>e.digest!==entry.digest));
        active()
      })
    }
  }
  active();
  const key=el(root,'input','guestkey');key.type='password';key.placeholder='Schlüssel für die Antwort';key.autocomplete='off';
  btn(root,'Schlüssel anzeigen',e=>{
    key.type=key.type==='password'?'text':'password';
    e.currentTarget.textContent=key.type==='password'?'Schlüssel anzeigen':'Schlüssel verbergen'
  });
  const status=el(root,'p');status.setAttribute('role','status');
  const list=el(root,'div','guestlist');
  btn(root,'Prüfdatei erstellen',async()=>{
    try{
      if(v.m!==m)throw Error('Karte gewechselt.');
      const data=project(v,all.checked,api),secret=btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))));
      const html=page(await crypt(secret,'map',data));
      const digest=await hash(secret),entry={digest,ids:[...data.nodes,...data.edges].map(t=>t.id),until:Date.now()+Number(days.value)*86400000};
      v.app.saveLocalStorage(invitationKey(m.id),[entry,...invitations(v.app,m.id).filter(inv=>inv.until>Date.now())]);
      active();
      download(root.ownerDocument,new Blob([html],{type:'text/html'}),'Kartenfeedback.html');
      key.value=secret;key.select();status.textContent='Einladung '+digest.slice(0,8)+' · '+data.nodes.length+' Knoten · '+data.edges.length+' Verbindungen. Schlüssel separat sicher aufbewahren und getrennt übermitteln. Für den Rückimport brauchst du ihn wieder.'
    }catch(e){status.textContent=e.message}
  });
  const input=el(root,'input');input.type='file';input.accept='.kkreply';input.hidden=true;
  btn(root,'Antwort prüfen',()=>input.click());
  input.onchange=async()=>{
    list.replaceChildren();
    try{
      const f=input.files[0];if(!f||f.size>3000000)throw Error();
      const secret=key.value.trim(),digest=await hash(secret);
      const data=await crypt(secret,'comments',await f.text(),true);
      const comments=authorized(v.app,m,digest,data);
      status.textContent=comments.length+' neue Gastkommentare. Namen und Zeiten sind Eigenangaben.';
      for(const c of comments)el(list,'p',null,c.author+' · '+new Date(c.at).toLocaleString()+'\n'+c.text);
      if(comments.length)btn(list,'Kommentare übernehmen',()=>{
        if(v.m!==m||v.model){status.textContent='Karte geändert. Erneut prüfen.';return}
        try{const add=authorized(v.app,m,digest,data);v.remember();(m.comments??=[]).unshift(...add);v.p.save();modal.close();v.openLab('discussion')}
        catch(e){status.textContent=e.message}
      })
    }catch{status.textContent='Antwort abgelehnt. Bitte Originalgerät, Einladung, Freigabeumfang, Schlüssel und Datei prüfen.'}
  };
  modal.open()
}
module.exports={authorized,invitationKey,crypt,page,project,verify,show};
