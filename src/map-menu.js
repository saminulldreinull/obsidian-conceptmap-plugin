'use strict';
const {uiText:t}=require('./locale');
const uri=(vault,id)=>'obsidian://konzeptkarten?vault='+encodeURIComponent(vault)+'&map='+encodeURIComponent(id);
function menuFor(p,{Menu,Modal,Notice,id},visit){
 const active=k=>p.data.maps.find(x=>x.id===k);
 const notice=e=>new Notice(t(e.message||'Karte nicht verfügbar.'));
 const open=async(k,run)=>{
  const v=await visit(k);
  if(v?.m?.id===k&&v.clipAllowed())return run(v)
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
   a.autocomplete=kind==='text'?'off':unlocking?'current-password':'new-password';return a
  };
  const secret=(locking||unlocking)&&field('Passwort · mindestens 12 Zeichen','password');
  const repeat=locking&&field('Passwort bestätigen','password');
  const tags=action==='tags'&&field('Tags mit Komma trennen','text');
  if(tags){tags.removeAttribute('maxlength');tags.value=(m.tags||[]).join(', ')}
  const error=el('div');error.setAttribute('role','alert');
  const footer=el('div');footer.className='modal-button-container';
  const cancel=el('button',t('Abbrechen')),submit=el('button',t(tags?'Speichern':labels[action]));
  footer.append(cancel,submit);submit.className=action==='trash'?'mod-warning':'mod-cta';
  cancel.onclick=()=>modal.close();
  submit.onclick=async()=>{
   if(submit.disabled)return;
   submit.disabled=cancel.disabled=true;
   try{
    if(repeat&&secret.value!==repeat.value)throw Error('Passwörter stimmen nicht überein.');
    if(tags){
     if(active(m.id)!==m)throw Error('Karte wurde geändert.');
     const next=[...new Set(tags.value.split(',').map(s=>s.trim()).filter(Boolean))];
     if(JSON.stringify(next)!==JSON.stringify(m.tags||[])){
      if(next.length>20)throw Error('Bis zu 20 Tags pro Karte. Entferne überzählige Tags und speichere erneut.');
      const v=await visit(m.id);if(!v||v.m!==m)throw Error('Karte wurde geändert.');
      v.remember();m.tags=next;await p.save();v.draw()
     }
    }else{
     await p.lifecycle.change(m.id,action,secret?.value);
     if(unlocking||action==='restore')await visit(m.id)
    }
    modal.close()
   }catch(e){error.textContent=t(e.message);submit.disabled=cancel.disabled=false;if(tags)tags.focus()}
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
   if(p.openMapTab)item('square-arrow-out-up-right','In neuem Tab öffnen',()=>p.openMapTab(k));
   item('link','Kartenlink kopieren',()=>copy(link));
   item('share-2','Teilen',()=>open(k,v=>v.shareMap()));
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
   const group=()=>p.data.maps.filter(x=>p.preferences.prefs.favorites.includes(x.id)===p.preferences.prefs.favorites.includes(k));
   if(group().length>1)item('arrow-up-down','In der Liste verschieben',()=>{
    const choices=new Menu(),list=group(),index=list.findIndex(x=>x.id===k);
    if(index<0)return;
    for(const dir of [-1,1]){
     const other=list[index+dir];if(!other)continue;
     choices.addItem(i=>i.setIcon(dir<0?'arrow-up':'arrow-down').setTitle(t(dir<0?'Nach oben':'Nach unten')).onClick(()=>{
      const all=p.data.maps,now=group(),at=now.findIndex(x=>x.id===k);
      if(at<0||now[at+dir]!==other)return;
      const a=all.indexOf(now[at]),b=all.indexOf(other);
      [all[a],all[b]]=[all[b],all[a]];p.save()
     }))
    }
    choices.showAtPosition(pos)
   });
   item('download','Exportieren',()=>open(k,v=>v.openLab('transfer')));
   if(!session){line();item('trash-2','In den Papierkorb',()=>dialog(m,'trash'))}
  }
  const r=button.getBoundingClientRect?.()||button;
  const pos={x:event?.clientX||r.left,y:event?.clientY||r.bottom};
  menu.showAtPosition(pos)
 }
}
module.exports={menuFor,uri};
