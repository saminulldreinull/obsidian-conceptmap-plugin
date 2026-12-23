'use strict';
const {uiText,dateLocale}=require('./locale');
// An interrupted text session never becomes a map just because the tab reopens.
// Obsidian's vault-scoped local storage is specific to this installation.
const key=id=>'konzeptkarten:drafts-v1:'+id;
function fingerprint(snapshot){
  return require('node:crypto').createHash('sha256').update(snapshot).digest('hex')
}
function list(app,id){
  const value=app.loadLocalStorage(key(id));
  return Array.isArray(value)?value.filter(d=>d&&typeof d.source==='string'&&typeof d.id==='string'):[]
}
function remember(view){
  const s=view.model;
  if(view.p?.storage?.keys?.has(s?.base?.id)||!s||s.generated||!s.input||s.input.value===s.text&&!s.arrange)return;
  const app=view.app,map=s.base.id,source=s.input.value;
  const drafts=list(app,map),prior=drafts.find(d=>d.id===s.recoveryId);
  if(prior?.source===source&&prior.arrange===!!s.arrange)return;
  const entry={id:crypto.randomUUID(),source,at:Date.now(),base:fingerprint(s.snapshot),
    names:[...s.names],cursor:s.input.selectionStart,arrange:!!s.arrange};
  app.saveLocalStorage(key(map),[entry,...drafts.filter(d=>d!==prior)]);
  s.recoveryId=entry.id
}
function forget(app,map,id){
  if(!id)return;
  const rest=list(app,map).filter(d=>d.id!==id);
  app.saveLocalStorage(key(map),rest.length?rest:null)
}
function matches(s,d){
  return fingerprint(s.snapshot)===d.base&&Array.isArray(d.names)&&d.names.length===s.names.size&&
    d.names.every(pair=>Array.isArray(pair)&&pair.length===2&&s.names.get(pair[0])===pair[1])
}
function offer(view,s,box,{el,btn,Notice}){
  const app=view.app;
  const draw=()=>{
    box.replaceChildren();
    let drafts;
    try{drafts=list(app,s.base.id).filter(d=>d.id!==s.recoveryId)}
    catch{box.hidden=false;el(box,'small',null,uiText('Lokale Entwürfe sind nicht verfügbar.'));return}
    box.hidden=!drafts.length;
    for(const d of drafts){
      const section=el(box,'details','draftitem');
      el(section,'summary',null,uiText('Entwurf vom ')+new Date(d.at).toLocaleString(dateLocale()));
      const text=el(section,'textarea','savedsource');
      text.readOnly=true;text.value=d.source;text.setAttribute('aria-label',uiText('Gesicherter Entwurf'));
      const compatible=matches(s,d);
      if(compatible){
        btn(section,uiText('Als Vorschau öffnen'),()=>{
          if((view.live||view.model)!==s||s.saving||s.input.value!==s.text||s.arrange||s.recoveryId||
             !matches(s,d)||JSON.stringify(s.base)!==s.snapshot||view.mapId!==s.base.id){
            s.status(uiText('Bitte zuerst die aktuelle Bearbeitung abschließen und den Editor erneut öffnen.'),true);return
          }
          view.leaveModel(true,true);view.openModel(false,d)
        })
      }else el(section,'p',null,uiText('Die Karte hat sich geändert. Übertrage nur die passenden Textstellen.'))
      btn(section,uiText('Text auswählen'),()=>{text.focus();text.select()});
      const drop=btn(section,uiText('Verwerfen'),()=>{
        if(!drop.dataset.confirm){drop.dataset.confirm='yes';drop.textContent=uiText('Wirklich verwerfen?');return}
        try{forget(app,s.base.id,d.id);draw();s.input.focus()}
        catch{new Notice(uiText('Lokaler Entwurf konnte nicht entfernt werden.'))}
      });
      const reset=()=>{delete drop.dataset.confirm;drop.textContent=uiText('Verwerfen')};
      drop.onblur=reset;
      drop.onkeydown=e=>{
        if(e.key==='Escape'&&drop.dataset.confirm){e.preventDefault();e.stopPropagation();reset()}
      }
    }
  };
  draw();return draw
}
module.exports={list,remember,forget,offer};
