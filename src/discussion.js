'use strict';
const {uiText,dateLocale}=require('./locale');
const threads=require('./threads');
const {location}=require('./annotations');
const {download}=require('./output');
const stamp=ms=>new Date(ms).toISOString().replace(/[-:]|\.\d{3}/g,'');
const fmt=ms=>new Date(ms).toLocaleString(dateLocale(),{dateStyle:'medium',timeStyle:'short'});
function calendar(items){
  // Generic by design: no map text, file paths or guest names in the calendar.
  const list=Array.isArray(items)?items:[items],now=stamp(Date.now());
  const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Konzeptlabor//Reminder//DE'];
  for(const r of list){
    if(Array.isArray(items)&&r.done)continue;
    lines.push('BEGIN:VEVENT','UID:'+r.id.replace(/[^a-zA-Z0-9-]/g,'').slice(0,40)+'@konzeptlabor.local',
      'SEQUENCE:'+(Number.isSafeInteger(r.sequence)?r.sequence:0),'DTSTAMP:'+now,
      'DTSTART:'+stamp(r.due),'DTEND:'+stamp(r.due+900000),'SUMMARY:Konzeptkarten prüfen',
      'BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:Konzeptkarten prüfen','TRIGGER:PT0S',
      'END:VALARM','END:VEVENT')
  }
  return [...lines,'END:VCALENDAR',''].join('\r\n')
}
function postpone(v,r,minutes){
  v.remember();r.due=Date.now()+minutes*60000;r.sequence=(r.sequence||0)+1;v.save()
}
function due(plugin,notify){
  if(plugin.stopped||!plugin.data)return;
  const seen=plugin.seenReminders??=new Set();
  for(const m of plugin.data.maps)for(const r of m.reminders||[]){
    const key=m.id+'/'+r.id+'/'+r.due;
    if(r.done||r.due>Date.now()||seen.has(key))continue;
    seen.add(key);notify(m,r)
  }
}
function init(plugin,Notice){
  if(!plugin.registerInterval)return;
  const tick=()=>due(plugin,()=>{
    new Notice(uiText('Konzeptkarten · Erinnerung fällig. Öffne Werkzeuge → Kommentare → Erinnerungen.'),15000);
    try{
      if(plugin.app.loadLocalStorage('konzeptkarten:alerts')===true&&window.Notification?.permission==='granted')
        new window.Notification('Konzeptkarten',{body:uiText('Eine Erinnerung ist fällig.')})
    }catch{}
  });
  tick();plugin.registerInterval(window.setInterval(tick,20000))
}
function remind(v,anchor,api,existing){
  const {Modal,el,btn,id}=api,modal=new Modal(v.app),root=modal.contentEl,m=v.m;
  modal.setTitle(uiText('Erinnerung'));
  const label=el(root,'label',null,uiText('Datum und Uhrzeit auf diesem Gerät'));
  const input=el(label,'input','when');input.type='datetime-local';
  const date=new Date(existing?.due||Date.now()+3600000);
  input.value=new Date(+date-date.getTimezoneOffset()*60000).toISOString().slice(0,16);
  const info=el(root,'p',null,uiText('Für Hinweise bei geschlossenem Obsidian die Kalenderdatei importieren und den Alarm prüfen. Die Datei enthält nur einen neutralen Titel.'));
  info.setAttribute('role','status');
  const save=ics=>{
    const time=new Date(input.value).getTime();
    if(!(time>Date.now())){info.textContent=uiText('Wähle einen Zeitpunkt in der Zukunft.');input.focus();return}
    if(v.m!==m||v.model||existing&&!m.reminders?.includes(existing)||![...m.notes||[],...m.comments||[]].some(n=>n.id===anchor)){
      info.textContent=uiText('Bitte zuerst die Note speichern oder das Objekt erneut öffnen.');return
    }
    v.remember();
    const r=existing||{id:id(),anchor};
    if(!existing)(m.reminders??=[]).push(r);
    if(existing)r.sequence=(r.sequence||0)+1;
    r.due=time;r.done=false;
    if(ics)send(v,r,api);
    modal.close();v.discussionTab='reminders';v.openLab('discussion');v.p.save()
  };
  btn(root,uiText('Speichern'),()=>save(false)).classList.add('mod-cta');
  btn(root,uiText('Speichern und .ics laden'),()=>save(true));
  modal.open()
}
async function send(v,r,api){
  const text=calendar(r),name=Array.isArray(r)?'Konzeptkarten-Termine.ics':'Erinnerung-'+r.id+'.ics';
  try{
    if(api.mobile){
      const saved=await v.app.vault.create(api.id()+'-'+name,text);
      new api.Notice(uiText('Kalenderdatei im Vault · ')+saved.path)
    }else download(v.area.ownerDocument,new Blob([text],{type:'text/calendar;charset=utf-8'}),name)
  }catch(e){new api.Notice(uiText('Kalenderexport fehlgeschlagen. ')+e.message)}
}
function add(v,id,author,text,anchor,point){
  v.commentAuthor=author.trim();
  try{v.app.saveLocalStorage('konzeptkarten:author',v.commentAuthor)}catch{}
  const c={id:id(),author:v.commentAuthor,at:Date.now(),text:text.trim()};
  if(anchor)c.anchor=anchor;else if(point)c.point={...point};
  v.remember();(v.m.comments??=[]).unshift(c);
  return c
}
function render(v,body,api){
  const {el,btn,id,iconButton,title,noteTitle}=api,m=v.m;
  const icon=(p,i,n,f)=>iconButton(p,i,n,f,n,true);
  body.classList.add('kk-discussion');
  const tabs=el(body,'div','segments');
  const reminders=v.discussionTab==='reminders';
  for(const [key,label] of [['comments',uiText('Kommentare')],['reminders',uiText('Erinnerungen')]]){
    const tab=btn(tabs,label,()=>{v.discussionTab=key;v.inspector();v.side.scrollTop=0});
    tab.setAttribute('aria-pressed',String((key==='reminders')===reminders))
  }
  const selected=v.target||m.frames?.find(g=>g.id===v.activeFrame);
  const name=t=>t?.path?title(t):t?.a?noteTitle(m,t):t?.name||t?.text||t?.title||uiText('Karte');
  const targets=new Map([...m.nodes,...m.edges,...m.pins,...m.frames||[],...m.notes||[],...m.comments||[]].map(n=>[n.id,n]));
  const show=n=>{
    const target=targets.get(n.anchor);
    if(m.comments?.includes(n)){v.openThread(n,true);return}
    if(m.notes?.includes(n)){
      if(target)v.showMapNotes(target,false,true,n.id);
      else{v.freeNoteKey=n.id;v.noteOverview=false;v.panel='notes';v.draw();v.focusNoteEditor()}
    }else if(target?.path||target?.a||m.pins.includes(target)){
      v.ensureVisible(m,target);v.select(target);
      const c=v.curves.get(target.id);if(c)v.reveal({...c.label,w:100,h:40})
    }else if(m.frames?.includes(target))v.visitFrame(target)
  };
  if(reminders){
    const now=Date.now();
    const dueList=v.p.data.maps.flatMap(map=>(map.reminders||[]).filter(r=>!r.done).map(r=>({map,r}))).sort((a,b)=>a.r.due-b.r.due);
    el(body,'strong','labsub',uiText('Erinnerungen · alle Karten (')+dueList.length+')');
    if(!dueList.length)el(body,'p','labhelp',uiText('Über die Glocke an einer Note oder einem Kommentar legst du eine Erinnerung an.'));
    const future=dueList.filter(({r})=>r.due>now);
    if(future.length){
      btn(body,uiText('Künftige Erinnerungen als .ics'),()=>send(v,future.map(({r})=>r),api));
      el(body,'p','labhelp',uiText('Einmaliger Kalenderexport. Geänderte oder erledigte Termine im Kalender separat aktualisieren.'))
    }
    const N=body.ownerDocument.defaultView.Notification;
    if(N){
      const key='konzeptkarten:alerts',on=v.app.loadLocalStorage(key)===true;
      btn(body,on?uiText('Systemhinweise ausschalten'):uiText('Systemhinweise bei geöffnetem Vault aktivieren'),async()=>{
        if(!on&&await N.requestPermission()!=='granted'){new api.Notice(uiText('Systemhinweise nicht erlaubt.'));return}
        v.app.saveLocalStorage(key,!on);v.inspector()
      })
    }
    for(const {map,r} of dueList){
      const card=el(body,'div','versionitem');
      el(card,'strong',r.due<=now?'overdue':null,fmt(r.due)+' · '+map.name);
      if(map!==m){btn(card,uiText('Karte öffnen'),()=>{v.switchTo(map);v.openLab('discussion')});continue}
      const t=targets.get(r.anchor);
      el(card,'div','excerpt',t?name(t):uiText('Ursprünglicher Eintrag entfernt'));
      const actions=el(card,'div','labribbon');
      if(t)icon(actions,'locate',uiText('Anzeigen'),()=>show(t));
      if(t)icon(actions,'calendar-clock',uiText('Termin ändern'),()=>remind(v,r.anchor,api,r));
      icon(actions,'calendar-plus',uiText('Kalenderdatei laden'),()=>send(v,r,api));
      if(r.due<=now)for(const mins of [10,60])btn(actions,'+'+mins+' min',()=>postpone(v,r,mins));
      icon(actions,'check',uiText('Erledigen'),()=>{v.remember();r.done=true;v.save()})
    }
    return
  }
  const all=m.comments||[],point=selected?null:v.commentPoint;
  const tools=el(body,'div','labribbon');
  const toggle=btn(tools,v.showComments?uiText('Vorschauen ausblenden'):uiText('Auf Karte einblenden'),()=>v.toggleComments());
  toggle.setAttribute('aria-pressed',String(!!v.showComments));
  icon(tools,'map-pin-plus',uiText('Kommentar platzieren'),()=>v.beginPlacement('comment'));
  const box=el(body,'div','composer');
  el(box,'strong','contextname',selected?name(selected):point?uiText('Position auf der Karte'):m.name);
  const drafts=v.commentDrafts??=new Map();
  const key=JSON.stringify([m.id,selected?.id||location(point)]);
  const author=el(box,'input','labfield');author.placeholder=uiText('Dein Anzeigename');author.maxLength=80;
  author.setAttribute('aria-label',uiText('Dein Anzeigename'));
  author.value=v.commentAuthor??v.app.loadLocalStorage('konzeptkarten:author')??'';
  author.oninput=()=>v.commentAuthor=author.value;
  const text=el(box,'textarea','commenttext');text.placeholder=uiText('Kommentar schreiben …');text.maxLength=4000;
  text.setAttribute('aria-label',uiText('Kommentar schreiben'));text.value=drafts.get(key)||'';
  text.oninput=()=>text.value?drafts.set(key,text.value):drafts.delete(key);
  const feedback=el(box,'small','validation');
  feedback.setAttribute('role','status');feedback.hidden=true;
  const need=field=>{
    feedback.textContent=field===author?uiText('Bitte deinen Anzeigenamen eingeben.'):uiText('Bitte einen Kommentar eingeben.');
    feedback.hidden=false;field.setAttribute('aria-invalid','true');field.focus();
    field.addEventListener('input',()=>{field.removeAttribute('aria-invalid');feedback.hidden=true},{once:true})
  };
  let returnTo=text;
  const requestName=field=>{returnTo=field;need(author)};
  author.onkeydown=e=>{
    if(e.isComposing)return;
    if(e.key==='Enter'){e.preventDefault();e.stopPropagation();if(author.value.trim()){returnTo.focus();returnTo=text}else need(author)}
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();v.focus()}
  };
  const submit=()=>{
    if(!author.value.trim()){requestName(text);return}
    if(!text.value.trim()){need(text);return}
    if(m!==v.m||!box.isConnected)return;
    const c=add(v,id,author.value,text.value,selected?.id,point);
    drafts.delete(key);v.completed=false;v.threadId=c.id;v.save();
    v.side.querySelector('.kk-threadfocus')?.scrollIntoView?.({block:'nearest'})
  };
  text.onkeydown=e=>{
    if(e.isComposing)return;
    if((e.metaKey||e.ctrlKey)&&e.key==='Enter'){e.preventDefault();e.stopPropagation();if(!e.repeat)submit()}
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();v.focus()}
  };
  const submitRow=el(box,'div','submitrow');
  el(submitRow,'small',null,'⌘ / Ctrl + Enter');
  btn(submitRow,uiText('Kommentieren'),submit,uiText('Kommentieren · ⌘ Enter')).classList.add('mod-cta');
  const filters=el(body,'div','labribbon');
  btn(filters,v.onlyThreads?uiText('Alle Kommentare'):uiText('Nur Auswahl'),()=>{v.onlyThreads=!v.onlyThreads;v.inspector()}).disabled=!selected&&!point&&!v.onlyThreads;
  btn(filters,v.completed?uiText('Offene'):uiText('Erledigte'),()=>{v.completed=!v.completed;v.inspector()});
  const filtered=all.filter(c=>!!c.done===!!v.completed&&(!v.onlyThreads||(selected?c.anchor===selected.id:point?location(point)===location(c.point):true)));
  if(!filtered.length)el(body,'p','labhelp',uiText('Keine passenden Kommentare.'));
  for(const c of filtered.sort((a,b)=>threads.activity(b)-threads.activity(a))){
    const card=el(body,'div','versionitem'),target=targets.get(c.anchor);
    card.dataset.thread=c.id;
    card.classList.toggle('kk-threadfocus',c.id===v.threadId);
    el(card,'strong',null,(c.guest?uiText('Gast · '):'')+c.author);
    el(card,'small',null,fmt(c.at)+' · '+(c.anchor&&!target?uiText('Objekt entfernt'):c.point?uiText('Position auf der Karte'):name(target)));
    el(card,'div','commentbody',c.text);
    const actions=threads.renderThread(v,card,c,api,fmt,author,requestName);
    if(target||c.point)icon(actions,'locate',uiText('Auf Karte zeigen'),()=>v.openThread(c,true));
    icon(actions,'bell',uiText('Erinnerung setzen'),()=>remind(v,c.id,api));
    icon(actions,c.done?'rotate-ccw':'check',c.done?uiText('Wieder öffnen'):uiText('Kommentar erledigen'),()=>{v.remember();c.done=!c.done;v.save()});
    const remove=()=>{
      if(!card.isConnected||m!==v.m||!m.comments.includes(c))return;
      v.remember();m.comments=m.comments.filter(n=>n!==c);
      if(m.reminders)m.reminders=m.reminders.filter(n=>n.anchor!==c.id);
      v.save()
    };
    const trash=icon(actions,'trash-2',c.replies?.length?uiText('Verlauf löschen'):uiText('Kommentar löschen'),()=>{
      const count=m.reminders?.filter(r=>r.anchor===c.id&&!r.done).length||0;
      const draft=drafts.has(JSON.stringify([m.id,c.id,'reply']));
      if(!c.replies?.length&&!count&&!draft){remove();return}
      const prior=card.querySelector('.kk-confirmbar');
      if(prior){prior.remove();return}
      const box=el(card,'div','confirmbar');
      box.setAttribute('role','group');
      const detail=[uiText('Verlauf löschen?'),c.replies?.length&&threads.count(c),draft&&uiText('Entwurf'),count&&uiText('Erinnerungen')+' ('+count+')'].filter(Boolean).join(' · ');
      el(box,'span',null,detail);
      const cancel=()=>{box.remove();trash.focus()};
      const back=btn(box,uiText('Abbrechen'),cancel);
      btn(box,uiText('Löschen'),remove);
      box.onkeydown=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();cancel()}};
      back.focus()
    })
  }
}
module.exports={add,calendar,postpone,due,init,render,remind};
