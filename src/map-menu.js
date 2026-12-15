'use strict';
const {uiText:t}=require('./locale');
const uri=(vault,id)=>'obsidian://konzeptkarten?vault='+encodeURIComponent(vault)+'&map='+encodeURIComponent(id);
function menuFor(p,{Menu,Modal,Notice,id},visit){
 const active=k=>p.data.maps.find(x=>x.id===k);
 const notice=e=>new Notice(t(e.message||'Karte nicht verfügbar.'));
 const open=async(k,run)=>{
  if(!await visit(k))return;
  const v=await p.show();
  if(v?.m.id===k&&v.clipAllowed())return run(v)
 };
 const copy=async link=>{await navigator.clipboard.writeText(link);new Notice(t('Link kopiert'))};
 function dialog(m,action){
  const locking=action==='lock'&&!p.storage.keys.has(m.id),unlocking=action==='unlock';
  const labels={lock:'Karte sperren',unlock:'Entsperren',trash:'In den Papierkorb',restore:'Wiederherstellen',tags:'Tags bearbeiten'};
  const modal=new Modal(p.app),root=modal.contentEl,doc=root.ownerDocument;
  modal.setTitle(t(labels[action]));
  root.classList.add('kk-mapdialog');
  const el=(tag,text)=>{const a=doc.createElement(tag);if(text)a.textContent=text;root.appendChild(a);return a};
  el('strong',m.name);
  if(locking)el('p',t('Karte und Versionen werden verschlüsselt. Titel, Markdown-Seiten, Anhänge und alte Sicherungen bleiben lesbar. Ohne Passwort ist keine Wiederherstellung möglich.'));
  if(unlocking)el('p',t('Bleibt bis zum erneuten Sperren oder Entladen des Plugins geöffnet. Änderungen werden verschlüsselt gespeichert.'));
  if(action==='trash')el('p',t('Diese Karte wird auf allen synchronisierten Geräten in den Papierkorb verschoben. Seiten und Anhänge bleiben erhalten.'));
  const field=(label,kind)=>{
   const a=el('input');a.type=kind;a.placeholder=t(label);a.setAttribute('aria-label',t(label));a.maxLength=512;
   a.autocomplete=unlocking?'current-password':'new-password';return a
  };
  const secret=(locking||unlocking)&&field('Passwort · mindestens 12 Zeichen','password');
  const repeat=locking&&field('Passwort bestätigen','password');
  const tags=action==='tags'&&field('Tags mit Komma trennen','text');
  if(tags)tags.value=(m.tags||[]).join(', ');
  const error=el('div');error.setAttribute('role','alert');
  const footer=el('div');footer.className='modal-button-container';
  const cancel=el('button',t('Abbrechen')),submit=el('button',t(labels[action]));
  footer.append(cancel,submit);submit.className=action==='trash'?'mod-warning':'mod-cta';
  cancel.onclick=()=>modal.close();
  submit.onclick=async()=>{
   if(submit.disabled)return;
   submit.disabled=cancel.disabled=true;
   try{
    if(repeat&&secret.value!==repeat.value)throw Error('Passwörter stimmen nicht überein.');
    if(tags){
     if(active(m.id)!==m)throw Error('Karte wurde geändert.');
     m.tags=[...new Set(tags.value.split(',').map(s=>s.trim()).filter(Boolean))].slice(0,20);
     await p.save()
    }else{
     await p.lifecycle.change(m.id,action,secret?.value);
     if(unlocking||action==='restore')await visit(m.id)
    }
    modal.close()
   }catch(e){error.textContent=t(e.message);submit.disabled=cancel.disabled=false}
  };
  root.onkeydown=e=>{if(e.key==='Enter'&&e.target.tagName==='INPUT'&&!e.isComposing){e.preventDefault();submit.click()}};
  modal.onClose=()=>{for(const f of root.querySelectorAll('input'))f.value=''};
  modal.open();(secret||tags||cancel).focus()
 }
 return (m,event,button)=>{
  const menu=new Menu(),k=m.id,session=p.storage.keys.has(k);
  const item=(icon,text,action)=>menu.addItem(i=>i.setIcon(icon).setTitle(t(text)).onClick(()=>Promise.resolve().then(action).catch(notice)));
  const line=()=>menu.addSeparator?.();
  const link=uri(p.app.vault.getName?.()||'',k);
  if(m.kind){
   const trash=m.kind==='kk-trash-v1';
   item(trash?'undo-2':'lock-open',trash?'Wiederherstellen':'Entsperren',()=>dialog(m,trash?'restore':'unlock'))
  }else{
   item('workflow','Öffnen',()=>visit(k));
   item('link','Kartenlink kopieren',()=>copy(link));
   line();
   const fav=p.preferences.prefs.favorites;
   item('star',fav.includes(k)?'Aus Favoriten entfernen':'Zu Favoriten hinzufügen',()=>{
    const list=p.preferences.prefs.favorites;
    p.preferences.change('favorites',list.includes(k)?list.filter(x=>x!==k):[...list,k])
   });
   item('pencil','Karte umbenennen',()=>open(k,v=>v.nameMap(false)));
   if(!session)item('copy','Duplizieren',()=>open(k,v=>{
    if(v.m.id!==k||p.storage.keys.has(k))return;
    const clone=structuredClone(v.m);clone.id=id();clone.name+=' · '+t('Kopie');
    for(const n of clone.nodes)if(n.linkedMap===k)n.linkedMap=clone.id;
    clone.reminders=[];p.data.maps.push(clone);v.switchTo(clone)
   }));
   item('tags','Tags bearbeiten',()=>dialog(m,'tags'));
   item('lock','Karte sperren',()=>dialog(m,'lock'));
   line();
   item('history','Versionshistorie',()=>open(k,v=>v.openLab('versions')));
   item('share-2','Teilen und exportieren',()=>open(k,v=>v.openLab('transfer')));
   if(!session){line();item('trash-2','In den Papierkorb',()=>dialog(m,'trash'))}
  }
  const r=button.getBoundingClientRect();
  menu.showAtPosition({x:event?.clientX||r.left,y:event?.clientY||r.bottom})
 }
}
module.exports={menuFor,uri};
