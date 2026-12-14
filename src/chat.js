'use strict';
const actions=require('./actions');
const providers=require('./providers');
function chatState(v){
  if(v.chat?.id!==v.m.id){
    v.chat?.abort?.abort();
    v.chat={id:v.m.id,mode:'read',service:'codex',messages:[],question:'',include:false,model:'gpt-5-mini',secret:'',info:''}
  }
  return v.chat
}
function refresh(v,s){
  if(v.panel==='ai'&&v.chat===s&&v.m.id===s.id&&v.area.isConnected&&!v.editing&&!v.tracking&&!v.model){
    v.inspector();v.side.querySelector('.kk-question')?.focus()
  }
}
function canUse(v,s){
  return v.chat===s&&v.area.isConnected&&v.panel==='ai'&&!v.p.stopped&&v.m.id===s.id&&
    !v.editing&&!v.tracking&&!v.busy&&!v.naming&&!v.playback&&!v.model&&!v.preview&&!v.live
}
async function apply(v,s){
  const job=s.pending;
  if(!job||!canUse(v,s)||job.before!==JSON.stringify(v.m)||s.mode==='read'){
    s.pending=null;s.info='Karte oder Modus geändert. Bitte neu anfragen.';refresh(v,s);return
  }
  s.pending=null;
  v.openModel(false);
  const draft=v.model;
  if(!draft){s.info='Editor ist belegt.';refresh(v,s);return}
  draft.input.value=job.source;draft.refresh();
  if(!draft.valid||draft.result.removed.length||draft.result.create.length!==job.files||draft.apply.disabled){
    v.leaveModel(true);s.info='Änderung konnte nicht erneut bestätigt werden.';v.openLab('ai');return
  }
  await v.applyModel();
  if(v.model===draft){
    s.info='Speichern abgebrochen. Bitte überprüfe den Entwurf.';return
  }
  s.info=v.p.storageError?'Lokaler Speicherfehler. Bitte Status prüfen.':'Übernommen · ⌘ Z in der Karte zum Rückgängigmachen.';
  if(v.area.isConnected&&v.m.id===s.id&&!v.p.stopped)v.openLab('ai')
}
async function ask(v,s,{modelSource,compileModel},transport=providers){
  if(!canUse(v,s)||s.abort||!s.question.trim())return;
  const controller=s.abort=new AbortController(),mode=s.mode,before=JSON.stringify(v.m);
  const session=modelSource(structuredClone(v.m)),question=s.question.trim();
  const map=actions.context(session.base,session,v.pickedKeys(),s.include);
  s.info='';s.pending=null;
  try{
    const prompt=actions.prompt(map,s.messages,question,mode);
    s.question='';s.messages.push({role:'user',text:question});refresh(v,s);
    const raw=s.service==='api'?await transport.api(prompt,controller.signal,s.secret,s.model):await transport.codex(prompt,controller.signal);
    if(v.chat!==s||controller.signal.aborted)return;
    const {answer,changes}=actions.parse(raw,mode);
    s.messages.push({role:'assistant',text:answer});
    if(s.messages.length>40)s.messages.splice(0,s.messages.length-40);
    if(changes.length){
      if(mode!==s.mode||JSON.stringify(v.m)!==before)throw Error('Karte oder Modus geändert. Bitte neu anfragen.');
      if(!s.include&&changes.some(a=>session.index.get(a?.id)?.kind==='pins'))throw Error('Haftnotizen sind ausgeblendet.');
      s.pending={...actions.plan(session,changes,compileModel,v.app.vault),before};
      if(mode==='edit'&&canUse(v,s))await apply(v,s)
    }
  }catch(e){
    s.info=controller.signal.aborted?'Abgebrochen.':String(e.message).replaceAll(s.secret||'\0','…').slice(0,320);
    if(!s.question)s.question=question
  }finally{if(s.abort===controller)s.abort=null;refresh(v,s)}
}
function renderChat(v,body,api){
  const {el,btn,iconButton}=api,s=chatState(v),busy=!!s.abort;
  body.classList.add('kk-chat');
  const top=el(body,'div','chatopts');
  const picker=(label,choices,field)=>{
    const box=el(top,'select','choice');box.setAttribute('aria-label',label);
    for(const [key,name] of choices){const option=el(box,'option',null,name);option.value=key}
    box.value=s[field];box.disabled=busy;
    box.onchange=()=>{
      if(field==='service'&&s.service!==box.value){s.messages=[];s.secret=''}
      s[field]=box.value;s.pending=null;s.info='';refresh(v,s)
    }
  };
  picker('Anbieter',[['codex','ChatGPT · Codex'],['api','OpenAI API']],'service');
  picker('Modus',[['read','Lesen'],['review','Vorschlagen'],['edit','Bearbeiten']],'mode');
  const help=el(body,'p','chathelp',({read:'Nur Fragen und Antworten.',review:'Änderungen erst nach deiner Freigabe.',edit:'Gültige Änderungen werden direkt gespeichert. Neue Knoten erzeugen Markdown-Seiten.'})[s.mode]);
  help.classList.toggle('kk-caution',s.mode==='edit');
  if(s.service==='api'){
    for(const [label,k] of [['Modell-ID','model'],['API-Key · nur diese Sitzung','secret']]){
      const input=el(body,'input','labfield');input.type=k==='secret'?'password':'text';
      input.autocomplete='off';input.disabled=busy;input.placeholder=label;input.setAttribute('aria-label',label);
      input.value=s[k];input.oninput=()=>{s[k]=input.value}
    }
    el(body,'small','chathelp','Separate API-Abrechnung. Der Schlüssel bleibt im Arbeitsspeicher.')
  }else{
    const check=btn(body,s.loginNeeded?'Mit ChatGPT anmelden':'ChatGPT-Anmeldung prüfen',async()=>{
      const login=!!s.loginNeeded,ctl=s.abort=new AbortController();
      check.disabled=true;check.textContent=login?'Im Browser anmelden …':'Prüfe Anmeldung …';
      try{s.info=await providers.codex(null,ctl.signal,login);s.loginNeeded=false}
      catch(e){s.info=e.message;s.loginNeeded=true}
      finally{if(s.abort===ctl)s.abort=null;refresh(v,s)}
    },'Lokale Codex-Anmeldung prüfen · keine Karte senden');
    check.disabled=busy
  }
  const include=el(body,'label','chatcheck'),box=el(include,'input');box.type='checkbox';box.checked=s.include;box.disabled=busy;
  el(include,'span',null,'Notes und Haftnotizen mitsenden');
  box.onchange=()=>{s.include=box.checked;s.messages=[];s.pending=null;s.info='';refresh(v,s)};
  el(body,'small','chathelp','Beim Senden gehen Kartenname, Knoten, Verbindungen, Frames und Chatkontext an OpenAI. Seiteninhalte und Bilddateien bleiben lokal.');
  const thread=el(body,'div','chatlog');thread.setAttribute('role','log');
  if(!s.messages.length)el(thread,'p','chathelp','Frage zum Beispiel, welche Zusammenhänge in deiner Karte fehlen.');
  for(const entry of s.messages)el(thread,'div',entry.role==='user'?'fromme':'fromai',entry.text);
  if(s.pending){
    const proposal=el(thread,'div','proposal');
    el(proposal,'strong',null,'Vorschlag · '+s.pending.files+' neue Markdown-Datei(en)');
    for(const line of s.pending.summary)el(proposal,'p',null,line);
    btn(proposal,'Übernehmen',()=>apply(v,s)).classList.add('mod-cta');
    btn(proposal,'Verwerfen',()=>{s.pending=null;refresh(v,s)})
  }
  if(busy||s.info)el(thread,'div','chatinfo',busy?'Antwort wird erstellt …':s.info).setAttribute('role','status');
  thread.scrollTop=thread.scrollHeight;
  const input=el(body,'textarea','question');input.placeholder='Frage oder Auftrag …';input.setAttribute('aria-label','Nachricht an die KI');
  input.value=s.question;input.rows=3;input.maxLength=5000;
  input.oninput=()=>{s.question=input.value};
  input.onkeydown=e=>{
    e.stopPropagation();
    if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)&&!e.isComposing){e.preventDefault();ask(v,s,api)}
    if(e.key==='Escape'){e.preventDefault();v.focus()}
  };
  const bar=el(body,'div','chatopts');
  iconButton(bar,'trash-2','Chat und API-Key leeren',()=>{s.abort?.abort();v.chat=null;refresh(v,chatState(v))},null,true).disabled=busy;
  if(busy)btn(bar,'Stoppen',()=>s.abort?.abort());
  else btn(bar,'Senden · ⌘ ↵',()=>ask(v,s,api)).classList.add('mod-cta')
}
module.exports={renderChat,ask,apply,chatState};
