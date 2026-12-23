'use strict';
const {uiText:t}=require('./locale');
const palette=['#ad99ff','#70dacc','#f4ac70','#fa95b9','#89c7ff','#e1cf72'];
function validate(m){
 if(m.stories==null)return;
 const ids=new Set();
 if(!Array.isArray(m.stories))throw Error('Ungültige Vortragswege.');
 for(const path of m.stories){
  if(!path?.id||typeof path.id!=='string'||ids.has(path.id)||typeof path.name!=='string'||!Array.isArray(path.stops))
   throw Error('Ungültiger Vortragsweg.');
  ids.add(path.id);
  const steps=new Set();
  for(const s of path.stops){
   if(!s?.id||typeof s.id!=='string'||steps.has(s.id)||typeof s.key!=='string'||
    [s.ask,s.take].some(x=>x!=null&&typeof x!=='string'))throw Error('Ungültiges Kapitel.');
   steps.add(s.id)
  }
 }
}
// A route only stores references. Deleted nodes never supply stale slide text.
function slides(m,id,title){
 const path=m.stories?.find(p=>p.id===id);
 if(!path)return [];
 const nodes=new Map(m.nodes.map(n=>[n.id,n]));
 const chapters=[];
 for(const stop of path.stops){
  if(!nodes.has(stop.key))continue;
  if(!chapters.length||stop.chapter)chapters.push([]);
  chapters.at(-1).push(stop)
 }
 const out=[];
 for(const [i,chapter] of chapters.entries()){
  const first=chapter[0],last=chapter.at(-1);
  function add(stop,kind,name){
   const key=stop.key;
   out.push({id:stop.id+'-'+kind,key,keys:[key],name,kind,chapter:first.id,chapterName:title(nodes.get(first.key)),
    pathName:path.name,chapterNumber:i+1,color:palette[i%palette.length],depth:stop===first?0:1,
    chapterStart:stop===first&&kind!=='take'&&(kind==='ask'||!first.ask)})
  }
  if(first.ask)add(first,'ask',first.ask);
  for(const stop of chapter)add(stop,'topic',title(nodes.get(stop.key)));
  if(first.take)add(last,'take',first.take)
 }
 return out
}
function panel(v,ui){
 const {body,heading,row,icon,confirm,el}=ui,m=v.m;
 heading(t('Vortragswege'));
 const editable=!v.preview&&!v.model;
 if(editable)row('plus',t('Neuer Vortragsweg'),()=>edit(v,null,ui),t('Themen, Leitfragen und Kernaussagen'));
 for(const path of m.stories||[]){
  const ribbon=el(body,'div','labribbon');
  const keys=new Set(m.nodes.map(n=>n.id));
  const missing=path.stops.filter(s=>!keys.has(s.key)).length;
  const start=row('play',path.name,()=>v.startTour(0,'story',null,path.id),
   missing?missing+' '+t('fehlende Themen werden übersprungen'):path.stops.length+' '+t('Themen'),ribbon);
  start.disabled=missing===path.stops.length;
  if(!editable)continue;
  icon(ribbon,'pencil',t('Vortragsweg bearbeiten'),()=>edit(v,path,ui));
  const remove=icon(ribbon,'trash-2',t('Vortragsweg löschen'),()=>confirm(remove,t('Nur diesen Vortragsweg löschen?'),()=>{
   if(v.m!==m)return;
   v.remember();m.stories=m.stories.filter(p=>p!==path);v.save()
  }))
 }
}
function edit(v,path,{Modal,id,el,btn,title,normQuery}){
 const m=v.m,modal=new Modal(v.app);
 const stops=structuredClone(path?.stops||[]),nodes=new Map(m.nodes.map(n=>[n.id,n]));
 const defs=new Map();
 let selected=0;
 modal.onOpen=()=>{
  modal.setTitle(t('Vortragsweg'));
  modal.modalEl?.classList.add('kk-storymodal');
  const root=el(modal.contentEl,'div','storyeditor');
  const field=(parent,label,value='',tag='input')=>{
   const f=el(parent,tag);f.placeholder=t(label);f.setAttribute('aria-label',t(label));f.value=value;f.maxLength=tag==='input'?120:440;return f
  };
  const name=field(root,'Name des Vortrags',path?.name);
  const columns=el(root,'div','storycols');
  const left=el(columns,'section'),right=el(columns,'section');
  const search=field(left,'Thema hinzufügen …');
  const matches=el(left,'div','storymatches');
  const list=el(left,'div','storylist');
  const footer=el(root,'div','storyfooter');
  const status=el(footer,'small');status.setAttribute('role','status');
  const save=play=>{
   if(v.m!==m||v.preview||v.model||path&&!m.stories?.includes(path))return;
   if(!name.value.trim()){name.focus();return}
   if(!stops.length){search.focus();return}
   const item={id:path?.id||id(),name:name.value.trim(),stops};
   v.remember();
   if(path)m.stories[m.stories.indexOf(path)]=item;else (m.stories??=[]).push(item);
   for(const [key,text] of defs){
    if(text.trim())nodes.get(key).deckDefinition=text.trim();else delete nodes.get(key).deckDefinition
   }
   modal.close();v.save();
   if(play)v.startTour(0,'story',null,item.id)
  };
  btn(footer,t('Abbrechen'),()=>modal.close());
  btn(footer,t('Speichern'),()=>save(false)).classList.add('kk-savestory');
  btn(footer,t('Speichern und starten'),()=>save(true)).classList.add('mod-cta');
  function filter(){
   const q=normQuery(search.value);
   matches.replaceChildren();
   for(const n of m.nodes){
    if(q&&!normQuery(title(n)).includes(q))continue;
    const b=btn(matches,'＋  '+title(n),()=>{
     stops.push({key:n.id,id:id(),chapter:!stops.length});
     selected=stops.length-1;search.value='';filter();draw();search.focus()
    },title(n));
    b.classList.add('kk-addstop')
   }
   if(!matches.children.length)el(matches,'small',null,t('Keine Treffer'))
  }
  search.oninput=filter;
  search.onkeydown=e=>{
   if(e.key==='Enter'&&!e.isComposing){e.preventDefault();matches.querySelector('button')?.click()}
  };
  function draw(){
   status.textContent=stops.length+' '+t('Themen');
   list.replaceChildren();right.replaceChildren();
   if(!stops.length){el(right,'p',null,t('Wähle links die Themen in Vortragsreihenfolge aus.'));return}
   for(const [i,s] of stops.entries()){
    const n=nodes.get(s.key);
    const b=btn(list,(i+1)+'   '+(n?title(n):t('Thema fehlt')),()=>{selected=i;draw()});
    b.setAttribute('aria-pressed',String(i===selected));
    if(!i||s.chapter)b.classList.add('kk-storychapter');
    if(i===selected)b.scrollIntoView?.({block:'nearest'})
   }
   const stop=stops[selected],n=nodes.get(stop.key);
   el(right,'strong',null,n?title(n):t('Thema fehlt'));
   const actions=el(right,'div','storyactions');
   for(const [d,arrow,label] of [[-1,'↑','Nach oben'],[1,'↓','Nach unten']]){
    btn(actions,arrow,()=>{
     stops.splice(selected,1);selected+=d;stops.splice(selected,0,stop);draw()
    },t(label)).disabled=!stops[selected+d]
   }
   btn(actions,t('Entfernen'),()=>{stops.splice(selected,1);selected=Math.max(0,selected-1);draw()});
   const label=el(right,'label'),check=el(label,'input');
   check.type='checkbox';check.checked=!selected||!!stop.chapter;check.disabled=!selected;
   check.onchange=()=>{stop.chapter=check.checked;draw()};
   el(label,'span',null,t('Kapitel beginnen'));
   if(check.checked){
    for(const [key,label] of [['ask','Leitfrage'],['take','Kernaussage']]){
     el(right,'small',null,t(label));
     const f=field(right,label,stop[key]||'','textarea');f.oninput=()=>stop[key]=f.value.trim()
    }
   }
   if(n){
    el(right,'small',null,t('Definition für alle Vorträge'));
    const f=field(right,'Kurze Erklärung',defs.get(n.id)??n.deckDefinition??'','textarea');
    f.oninput=()=>defs.set(n.id,f.value);
    el(right,'small',null,t('Alternativ eine eigene Zeile „Definition: …“ in der Markdown-Notiz verwenden.'))
   }
  }
  filter();draw();name.focus()
 };
 modal.onClose=()=>modal.contentEl.replaceChildren();
 modal.open()
}
module.exports={slides,panel,validate};
