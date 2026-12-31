'use strict';
const {uiText}=require('./locale');
const {focusKey,fieldKey}=require('./interface');
const documents=require('./documents');
const actions=require('./actions');
const contextOf=require('./context');
const providers=require('./providers');
function chatState(v){
  if(v.chat?.id!==v.m.id){
    v.chat?.abort?.abort();
    v.chat={id:v.m.id,mode:'read',service:'codex',messages:[],question:'',include:false,comments:true,attachments:[],model:'gpt-5-mini',secret:'',info:''}
  }
  return v.chat
}
function refresh(v,s){
  if(v.panel==='ai'&&v.chat===s&&v.m.id===s.id&&v.area.isConnected&&!v.editing&&!v.tracking&&!v.model){
    const prior=v.side.querySelector('.kk-question'),doc=v.side.ownerDocument;
    const caret=prior&&doc.activeElement===prior?[prior.selectionStart,prior.selectionEnd,prior.selectionDirection,prior.scrollTop]:null;
    const log=v.side.querySelector('.kk-chatlog');
    const keep=log&&log.scrollHeight-log.scrollTop-log.clientHeight>32?log.scrollTop:null;
    const focusedHere=v.side.contains(doc.activeElement);
    const key=focusedHere&&doc.activeElement.dataset.kkField;
    const scroll=v.side.querySelector('.kk-chatsettings')?.scrollTop;
    v.inspector();
    const next=v.side.querySelector('.kk-question');
    if(keep!==null&&s.messages.length)v.side.querySelector('.kk-chatlog').scrollTop=keep;
    const options=v.side.querySelector('.kk-chatsettings');
    if(options&&scroll)options.scrollTop=scroll;
    if(focusKey(v.side,key))return;
    if(next&&focusedHere){
      next.focus({preventScroll:true});
      if(caret&&prior.value===next.value){next.setSelectionRange(...caret.slice(0,3));next.scrollTop=caret[3]}
    }
  }
}
function canUse(v,s){
  return v.chat===s&&v.area.isConnected&&v.panel==='ai'&&!v.p.stopped&&v.m.id===s.id&&
    !v.editing&&!v.tracking&&!v.busy&&!v.naming&&!v.playback&&!v.model&&!v.preview&&!v.live
}
async function apply(v,s){
  const job=s.pending;
  if(!job||!canUse(v,s)||job.before!==JSON.stringify(v.m)||job.scope!==contextOf.scope(v,s)||s.mode==='read'){
    s.pending=null;s.info=uiText('Karte oder Modus geändert. Bitte neu anfragen.');refresh(v,s);return
  }
  s.pending=null;
  v.openModel(false);
  const draft=v.model;
  if(!draft){s.info=uiText('Editor ist belegt.');refresh(v,s);return}
  draft.generated=true;draft.input.value=job.source;draft.refresh();
  if(!draft.valid||draft.result.removed.length||draft.result.create.length!==job.files||draft.apply.disabled){
    v.leaveModel(true);s.info=uiText('Änderung konnte nicht erneut bestätigt werden.');v.openLab('ai');return
  }
  await v.applyModel();
  if(v.model===draft){
    s.info=uiText('Speichern abgebrochen. Bitte überprüfe den Entwurf.');return
  }
  s.info=v.p.storageError?uiText('Lokaler Speicherfehler. Bitte Status prüfen.'):uiText('Übernommen · ⌘ Z in der Karte zum Rückgängigmachen.');
  if(v.area.isConnected&&v.m.id===s.id&&!v.p.stopped)v.openLab('ai')
}
async function ask(v,s,{modelSource,compileModel},transport=providers){
  if(!canUse(v,s)||s.abort||!s.question.trim())return;
  const controller=s.abort=new AbortController(),mode=s.mode,before=JSON.stringify(v.m);
  const question=s.question.trim(),scope=contextOf.scope(v,s);
  // Release the composer before waiting for attachments. The next draft belongs to the user.
  s.info='';s.pending=null;s.question='';
  try{
    if(s.attachments?.length||s.extra?.length)refresh(v,s);
    const session=modelSource(structuredClone(v.m));
    const map=contextOf.current(v,s,session);
    if(s.attachments?.length)map.documents=await documents.context(v,s,question);
    if(s.extra?.length)map.references=await contextOf.extras(v,s,modelSource);
    if(!canUse(v,s)||before!==JSON.stringify(v.m)||scope!==contextOf.scope(v,s)||controller.signal.aborted)throw Error('Kontext geändert. Bitte neu senden.');
    if(scope!==s.lastScope){s.messages=[];s.lastScope=scope}
    const prompt=actions.prompt(map,s.messages,question,mode);
    s.messages.push({role:'user',text:question});refresh(v,s);
    const raw=s.service==='api'?await transport.api(prompt,controller.signal,s.secret,s.model):await transport.codex(prompt,controller.signal);
    if(v.chat!==s||controller.signal.aborted)return;
    if(scope!==contextOf.scope(v,s))throw Error('Auswahl geändert. Bitte erneut anfragen.');
    const {answer,changes}=actions.parse(raw,mode);
    s.messages.push({role:'assistant',text:answer});
    if(s.messages.length>40)s.messages.splice(0,s.messages.length-40);
    if(changes.length){
      if(mode!==s.mode||JSON.stringify(v.m)!==before)throw Error('Karte oder Modus geändert. Bitte neu anfragen.');
      if(s.only&&v.m.autoLayout&&changes.some(a=>a?.op==='node'))throw Error('Neue Knoten würden die ganze Karte anordnen. Automatik ausschalten oder ganze Karte wählen.');
      if(!s.include&&changes.some(a=>session.index.get(a?.id)?.kind==='pins'))throw Error('Haftnotizen sind ausgeblendet.');
      contextOf.validateTargets(map,changes);
      s.pending={...actions.plan(session,changes,compileModel,v.app.vault),before,scope};
      if(mode==='edit'&&canUse(v,s))await apply(v,s)
    }
  }catch(e){
    s.info=controller.signal.aborted?uiText('Abgebrochen.'):String(e.message).replaceAll(s.secret||'\0','…').slice(0,320);
    if(!s.question)s.question=question
  }finally{if(s.abort===controller)s.abort=null;refresh(v,s)}
}
function renderChat(v,body,api){
  const {el,btn,iconButton}=api,s=chatState(v),busy=!!s.abort;
  body.classList.add('kk-chat');
  const top=el(body,'div','chatopts');
  const modes=[['read',uiText('Lesen'),uiText('Nur Fragen beantworten')],['review',uiText('Vorschlagen'),uiText('Änderungen vor dem Speichern prüfen')],['edit',uiText('Bearbeiten'),uiText('Änderungen direkt in der Karte speichern')]];
  top.setAttribute('role','group');top.setAttribute('aria-label',uiText('Modus'));
  for(const [key,name,hint] of modes){
    const option=btn(top,name,()=>{
      if(s.mode===key)return;
      s.mode=key;s.pending=null;s.info='';refresh(v,s)
    },hint);
    fieldKey(option,'mode:'+key);option.disabled=busy;option.setAttribute('aria-pressed',String(s.mode===key))
  }
  el(top,'div','spacer');
  const settings=iconButton(top,'settings-2',uiText('Chat-Einstellungen'),()=>{
    s.settings=!s.settings;refresh(v,s);
    if(s.settings)v.side.querySelector('.kk-chatsettings select')?.focus()
  },null,true);
  fieldKey(settings,'settings');settings.disabled=busy;settings.setAttribute('aria-expanded',String(!!s.settings));
  const options=el(body,'div','chatsettings');options.hidden=!s.settings;
  const provider=el(options,'select','choice');provider.setAttribute('aria-label',uiText('Anbieter'));
  for(const [key,name] of [['codex',uiText('ChatGPT über Codex')],['api','OpenAI API']]){
    el(provider,'option',null,name).value=key
  }
  fieldKey(provider,'provider');provider.value=s.service;provider.disabled=busy;
  provider.onchange=()=>{
    if(s.service===provider.value)return;
    s.messages=[];s.secret='';s.service=provider.value;s.pending=null;s.info='';refresh(v,s)
  };
  if(s.service==='api'){
    for(const [label,k] of [[uiText('Modell-ID'),'model'],[uiText('API-Key · nur diese Sitzung'),'secret']]){
      const input=el(options,'input','labfield');input.type=k==='secret'?'password':'text';
      fieldKey(input,k);input.autocomplete='off';input.disabled=busy;input.placeholder=label;input.setAttribute('aria-label',label);
      input.value=s[k];input.oninput=()=>{s[k]=input.value}
    }
    el(options,'small','chathelp',uiText('Separate API-Abrechnung. Der Schlüssel bleibt im Arbeitsspeicher.'))
  }else{
    const check=btn(options,s.loginNeeded?uiText('Mit ChatGPT anmelden'):uiText('ChatGPT-Anmeldung prüfen'),async()=>{
      const login=!!s.loginNeeded,ctl=s.abort=new AbortController();
      check.disabled=true;check.textContent=login?uiText('Im Browser anmelden …'):uiText('Prüfe Anmeldung …');
      try{s.info=await providers.codex(null,ctl.signal,login);s.loginNeeded=false}
      catch(e){s.info=e.message;s.loginNeeded=true}
      finally{if(s.abort===ctl)s.abort=null;refresh(v,s)}
    },uiText('Lokale Codex-Anmeldung prüfen · keine Karte senden'));
    check.disabled=busy
  }
  contextOf.options(v,s,options,api,()=>{s.messages=[];s.pending=null;s.info='';refresh(v,s)});
  const include=el(options,'label','chatcheck'),box=el(include,'input');fieldKey(box,'notes');box.type='checkbox';box.checked=s.include;box.disabled=busy;
  el(include,'span',null,uiText('Notes und Haftnotizen mitsenden'));
  box.onchange=()=>{s.include=box.checked;s.messages=[];s.pending=null;s.info='';refresh(v,s)};
  el(options,'small','chathelp',uiText('OpenAI erhält Titel, Positionen, Beziehungen und den letzten Verlauf im gewählten Umfang. Zusatzkarten und Canvas-Texte sind nur zum Lesen. Nur ausdrücklich angehängte Dokumenttexte werden mitgesendet.'));
  const thread=el(body,'div','chatlog');thread.setAttribute('role','log');
  if(s.only)el(thread,'small','chathelp',uiText('Bei einer neuen Auswahl beginnt ein neuer Verlauf.'));
  if(s.mode==='edit')el(thread,'p','caution',uiText('Änderungen werden direkt gespeichert. Neue Knoten legen Markdown-Seiten an.'));
  if(!s.messages.length){
    el(thread,'strong','chattitle',v.m.name);
    el(thread,'p','chathelp',s.mode==='read'?uiText('Was möchtest du über diese Karte wissen?'):s.mode==='review'?uiText('Beschreibe deine Idee. Prüfe den Vorschlag vor dem Übernehmen.'):uiText('Was möchtest du ändern?'))
  }
  for(const entry of s.messages){
    const row=el(thread,'div',entry.role==='user'?'fromme':'fromai',entry.text);
    if(entry.role==='assistant')iconButton(row,'copy',uiText('Antwort kopieren'),async e=>{
      const button=e.currentTarget;
      try{await row.ownerDocument.defaultView.navigator.clipboard.writeText(entry.text);button.setAttribute('aria-label',uiText('Kopiert'));button.title=uiText('Kopiert')}
      catch{s.info=uiText('Bitte Text markieren und kopieren.');refresh(v,s)}
    },null,true)
  }
  if(s.pending){
    const proposal=el(thread,'div','proposal');
    el(proposal,'strong',null,s.pending.files?uiText('Vorschlag · ')+s.pending.files+(s.pending.files===1?uiText(' neue Seite'):uiText(' neue Seiten')):uiText('Vorschlag'));
    for(const line of s.pending.summary)el(proposal,'p',null,line);
    const job=s.pending;
    if(api.showComparison)btn(proposal,uiText('Auf der Karte vergleichen'),()=>{
      if(s.pending!==job||job.before!==JSON.stringify(v.m)||job.scope!==contextOf.scope(v,s)){
        s.info=uiText('Karte oder Auswahl geändert. Bitte neu anfragen.');s.pending=null;refresh(v,s);return
      }
      const preview=structuredClone(job.preview);
      if(preview.autoLayout&&job.files)api.layout(preview);
      api.showComparison(v.app,v.m,preview,[uiText('Deine Karte'),uiText('KI-Vorschlag')],{
        label:uiText('Vorschlag übernehmen'),detail:job.summary.join(' · '),
        run:async()=>{
          if(s.pending!==job)throw Error('Dieser Vorschlag ist abgelaufen.');
          await apply(v,s)
        }
      })
    });
    btn(proposal,uiText('Übernehmen'),()=>apply(v,s)).classList.add('mod-cta');
    btn(proposal,uiText('Verwerfen'),()=>{s.pending=null;refresh(v,s)})
  }
  if(busy||s.info)el(thread,'div','chatinfo',busy?uiText('Antwort wird erstellt …'):s.info).setAttribute('role','status');
  const compose=el(body,'div','composer');
  const input=el(compose,'textarea','question');
  input.placeholder=s.mode==='read'?uiText('Frage zur Karte …'):uiText('Änderung beschreiben …');
  input.setAttribute('aria-label',uiText('Nachricht an die KI'));
  input.value=s.question;input.rows=2;input.maxLength=5000;
  const bar=el(compose,'div','chatfooter');
  documents.mount(v,s,compose,bar,api,()=>refresh(v,s));
  const label=s.service==='api'?'OpenAI API':'ChatGPT';
  const context=btn(bar,label+(s.only?' · '+uiText('Auswahl')+' ('+v.pickedKeys().size+')':uiText(' · Karte'))+(s.include?' '+uiText('und Notes'):'')+(s.comments?uiText(' + Threads'):'')+(s.extra?.length?' +'+s.extra.length:''),()=>settings.click(),uiText('Anbieter und gesendete Inhalte ansehen'));
  context.classList.add('kk-context');context.disabled=busy;
  el(bar,'div','spacer');
  const clear=iconButton(bar,'trash-2',uiText('Chat und API-Key leeren'),()=>{
    if(s.abort||v.chat!==s||!compose.isConnected)return;
    const open=compose.querySelector('.kk-confirmbar');
    if(open){open.remove();return}
    const ask=el(compose,'div','confirmbar');
    ask.setAttribute('role','group');
    el(ask,'span',null,uiText('Chat, Entwurf, Anhänge und API-Key aus dieser Sitzung entfernen?'));
    const cancel=()=>{ask.remove();clear.focus()};
    const back=btn(ask,uiText('Abbrechen'),cancel);
    btn(ask,uiText('Chat leeren'),()=>{
      if(s.abort||v.chat!==s||!ask.isConnected)return;
      s.secret='';v.chat=null;refresh(v,chatState(v))
    });
    ask.onkeydown=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();cancel()}};
    back.focus()
  },null,true);
  clear.disabled=busy;
  const submit=()=>{
    s.question=input.value;
    if(!s.question.trim()){s.info=uiText('Gib zuerst eine Frage oder einen Auftrag ein.');refresh(v,s);return}
    return ask(v,s,api)
  };
  if(busy)iconButton(bar,'square',uiText('Stoppen'),()=>s.abort?.abort(),null,true);
  else iconButton(bar,'arrow-up',uiText('Senden · ⌘ Enter'),submit,null,true).classList.add('mod-cta');
  input.oninput=()=>{s.question=input.value;input.style.height='auto';input.style.height=Math.max(48,input.scrollHeight+2)+'px'};
  if(s.question)input.oninput();
  input.onkeydown=e=>{
    e.stopPropagation();
    if(e.isComposing)return;
    if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)&&!e.shiftKey&&!e.altKey){
      e.preventDefault();if(!busy&&!e.repeat)submit()
    }
    if(e.key==='Escape'){e.preventDefault();v.focus()}
  };
  const summary=[s.extra?.length&&uiText('Weitere Karten und Canvas')+' ('+s.extra.length+')',s.comments&&uiText('Kommentare und Antworten'),s.include&&'Notes',s.attachments?.length&&uiText('Dokumente')+' ('+s.attachments.length+')'].filter(Boolean);
  el(body,'small','privacy',uiText('An OpenAI · ')+[s.only?uiText('Auswahl'):uiText('Karte'),...summary].join(' · '));
  thread.scrollTop=thread.scrollHeight;
}
module.exports={renderChat,ask,apply,chatState};
