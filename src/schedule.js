'use strict';
const {uiText,dateLocale}=require('./locale');
// Calendar arithmetic uses UTC day numbers. Never turn estimates into deadlines.
const DAY=86400000,iso=d=>new Date(d*DAY).toISOString().slice(0,10);
function period(value){
 const a=/^([1-9]\d{3})(?:-(Q[1-4]|0[1-9]|1[0-2])(?:-(\d{2}))?)?$/.exec(value);
 if(!a)return;
 const year=+a[1],q=a[2]?.startsWith('Q'),month=q?(+a[2][1]-1)*3:+(a[2]||1)-1;
 const start=Date.UTC(year,month,+(a[3]||1))/DAY;
 if(a[3]&&(q||iso(start)!==value))return;
 return [start,a[3]?start:Date.UTC(year,month+(q?3:a[2]?1:12),0)/DAY]
}
function range(p){
 if(!p?.start)return;
 const a=period(p.start),b=p.end?period(p.end):a;
 if(a&&b&&a[0]<=b[1])return [a[0],b[1]]
}
const exact=p=>p?.start?.length===10&&(!p.end||p.end.length===10);
const months=['Jan','Feb','Mär','Apr','Mai','Jun','Jul','Aug','Sep','Okt','Nov','Dez'];
function display(s){
 const [year,month,day]=s.split('-');
 if(!month)return year;
 if(month.startsWith('Q'))return month+' '+year;
 if(dateLocale()==='en-GB')return (day?Number(day)+' ':'')+['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][Number(month)-1]+' '+year;
 return (day?Number(day)+'. ':'')+months[Number(month)-1]+' '+year
}
const stamp=p=>p?.start?[p.start,p.end].filter(Boolean).map(display).join(' – '):uiText('Ohne Termin');
const defaults=['Jetzt','Als Nächstes','Später'],statuses=['Offen','In Arbeit','Blockiert','Erledigt'];
function validate(m){
 for(const n of m.nodes){
  const p=n.plan;if(p==null)continue;
  if(typeof p!=='object'||Array.isArray(p)||Object.entries(p).some(([k,x])=>!['start','end','phase','owner','status'].includes(k)||typeof x!=='string'||x.length>120)||
   ((p.end||p.start)&&!range(p))||(p.status&&!statuses.includes(p.status)))throw Error('Zeitangaben prüfen.')
 }
 for(const e of m.edges)if(e.before!=null&&typeof e.before!=='string')throw Error('Ungültige Abhängigkeit.')
}
function links(m,overrides=new Map()){
 const result=[];
 for(const e of m.edges){
  const a=overrides.get(e.id)??e.before;
  if(a&&(a===e.a||a===e.b))result.push([a,a===e.a?e.b:e.a])
 }
 return result
}
// Only walk explicit finish-to-start dependencies. Keep the entire proposal
// detached from the map until the user has reviewed all changed dates.
function proposal(m,key,plan,overrides){
 const map=new Map(m.nodes.map(n=>[n.id,n.plan])),after=new Map(),prior=new Map();
 map.set(key,plan);
 for(const [a,b] of links(m,overrides)){
  if(!map.has(a)||!map.has(b))continue;
  if(!after.has(a))after.set(a,[]);
  if(!prior.has(b))prior.set(b,[]);
  after.get(a).push(b);prior.get(b).push(a)
 }
 const set=new Set([key]);
 for(const a of set)for(const b of after.get(a)||[])set.add(b);
 const degree=new Map([...set].map(k=>[k,(prior.get(k)||[]).filter(a=>set.has(a)).length]));
 const queue=[...set].filter(k=>!degree.get(k)),moves=new Map(),uncertain=new Set();
 for(const a of queue){
  const p=map.get(a);
  for(const k of prior.get(a)||[]){
   const source=map.get(k);
   if(!exact(source)||!exact(p)){uncertain.add(a);continue}
   const [start,end]=range(map.get(a)),min=range(source)[1]+1;
   if(start>=min)continue;
   if(min+end-start>period('9999')[1])return {error:'Die Verschiebung überschreitet das Jahr 9999.'};
   const next={...p,start:iso(min)};if(p.end)next.end=iso(min+end-start);
   map.set(a,next);moves.set(a,next)
  }
  for(const b of after.get(a)||[]){degree.set(b,degree.get(b)-1);if(!degree.get(b))queue.push(b)}
 }
 if(queue.length!==set.size)return {error:'Kreis in den Abhängigkeiten. Bitte zuerst eine Voraussetzung entfernen.'};
 return {moves,uncertain}
}
function normalize(v){
 const s=v.trim().toUpperCase(),q=/^Q([1-4])\s+(\d{4})$/.exec(s);
 const date=/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(s);
 if(date)return date[3]+'-'+date[2].padStart(2,'0')+'-'+date[1].padStart(2,'0');
 return q?q[2]+'-Q'+q[1]:s
}
function animate(from,to,win){
 if(win.matchMedia?.('(prefers-reduced-motion: reduce)').matches||from.size>220)return;
 const targets=[];
 for(const e of to)if(from.has(e.dataset.key)&&e.animate){
  const a=from.get(e.dataset.key),b=e.getBoundingClientRect();
  if(!a.width||!b.width||b.bottom<0||b.top>win.innerHeight||a.right<0||a.left>win.innerWidth)continue;
  targets.push([e.closest('.kk-planitem')||e,(a.left+a.right-b.left-b.right)/2,(a.top+a.bottom-b.top-b.bottom)/2])
 }
 for(const [e,x,y] of targets)if(Math.abs(x)+Math.abs(y)>3)e.animate([{translate:x+'px '+y+'px',opacity:.25},{translate:'0px 0px',opacity:1}],{duration:340,easing:'cubic-bezier(.2,.8,.2,1)'})
}
function positions(list){return new Map([...list].slice(0,221).map(e=>[e.dataset.key,e.getBoundingClientRect()]))}

function open(v,mode,kit,selected){
 if(v.schedule||!v.clipAllowed())return;
 v.flushMapNotes();v.closeMenu();
 const {el,btn,title,iconButton}=kit,win=v.area.ownerDocument.defaultView;
 const d=el(v.contentEl,'dialog','schedule'),mapId=v.m.id;
 const canvas=()=>v.world.querySelectorAll('.kk-node[data-key]');
 let from=positions(canvas()),filter='',editing=selected,active=false,returnKey=selected,returnProp;
 const cards=()=>d.querySelectorAll('[data-key]');
 const close=(focus=true)=>{
  if(!v.schedule)return;
  const old=positions(cards());v.schedule=null;d.close?.();d.remove();
  if(focus){v.focus();animate(old,canvas(),win)}
 };
 v.schedule={close};
 d.setAttribute('aria-label','Zeitansicht');d.oncancel=e=>{e.preventDefault();if(editing){editing=null;draw()}else close()};
 d.onkeydown=e=>{
  e.stopPropagation();
  if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='z'&&!e.target.matches('input,textarea')){
   e.preventDefault();if(!editing)undo(e.shiftKey)
  }
 };
 const undo=redo=>{v.restore(redo?v.redo:v.undo,redo?v.undo:v.redo);draw()};
 if(d.showModal)d.showModal();else d.open=true;
 function draw(){
  if(!v.schedule||v.m.id!==mapId){close(false);return}
  const m=v.m,byId=new Map(m.nodes.map(n=>[n.id,n])),name=k=>byId.has(k)?title(byId.get(k)):'—';
  const phaseName=x=>defaults.includes(x)?uiText(x):x;
  const phases=[...new Set([...defaults,...m.nodes.map(n=>n.plan?.phase).filter(Boolean)])];
  const scroll=d.querySelector('.kk-planbody');
  const top=scroll?.scrollTop||0,left=scroll?.scrollLeft||0;
  if(active)from=positions(cards());active=true;
  d.replaceChildren();
  const bar=el(d,'div','planbar');
  btn(bar,'← Canvas',()=>close());
  const tabs=el(bar,'div','plantabs');
  for(const label of ['Roadmap','Timeline','Gantt']){
   const b=btn(tabs,label,()=>{mode=label;draw()});b.setAttribute('aria-pressed',String(mode===label))
  }
  const q=el(bar,'input','plansearch');q.type='search';q.placeholder=uiText('Konzepte suchen');q.value=filter;
  q.setAttribute('aria-label',q.placeholder);
  q.oninput=()=>{filter=q.value;populate()};
  iconButton(bar,'undo-2',uiText('Rückgängig'),()=>undo(false),null,true).disabled=!v.undo.length;
  iconButton(bar,'redo-2',uiText('Wiederholen'),()=>undo(true),null,true).disabled=!v.redo.length;
  const caption=el(d,'div','plancaption');el(caption,'strong',null,m.name);
  el(caption,'span',null,mode==='Roadmap'?uiText('Karten in eine Phase ziehen oder zum Planen öffnen.'):mode==='Timeline'?uiText('Zeitpunkte und Zeiträume in chronologischer Reihenfolge.'):uiText('Nur explizite Voraussetzungen wirken auf Termine.'));
  const body=el(d,'div','planbody');body.tabIndex=0;
  const openNode=n=>{editing=returnKey=n.id;draw()};
  const commit=fn=>{
   if(v.m!==m||!d.isConnected||!v.clipAllowed())return;
   v.remember();fn();v.p.save();v.draw();editing=null;draw()
  };
  const picked=v.pickedKeys();
  function card(host,n){
   const wrap=el(host,'div','planitem');
   const b=btn(wrap,'',()=>openNode(n),title(n));b.dataset.key=n.id;
   b.classList.add('kk-plancard');b.classList.toggle('kk-planselected',picked.has(n.id));
   el(b,'strong',null,title(n));
   const p=n.plan||{};if(p.status)b.dataset.status=p.status;
   const detail=[mode!=='Timeline'&&p.start&&stamp(p),p.owner].filter(Boolean);
   if(detail.length)el(b,'small',null,detail.join(' · '));
   const actions=el(wrap,'div','planprops');
   function property(key,label,values,empty){
    const select=el(actions,'select','planprop');
    select.dataset.prop=key;select.dataset.value=p[key]||'';
    select.setAttribute('aria-label',label+' · '+title(n));
    const caption=x=>x?(key==='phase'?phaseName(x):uiText(x)):empty;
    select.title=label+' · '+caption(p[key]);
    for(const value of ['',...values])el(select,'option',null,caption(value)).value=value;
    select.value=p[key]||'';
    select.onchange=()=>{
     if(select.value===(p[key]||''))return;
     returnKey=n.id;returnProp=key;
     commit(()=>{
      if(select.value)(n.plan??={})[key]=select.value;
      else if(n.plan)delete n.plan[key]
     })
    }
   }
   property('status','Status',statuses,'+ Status');
   if(mode!=='Gantt')property('phase','Phase',phases,'+ Phase');
   return b
  }
  function populate(){
   body.replaceChildren();
   const query=filter.trim().toLowerCase();
   const nodes=m.nodes.filter(n=>!query||[title(n),n.plan?.owner,phaseName(n.plan?.phase),uiText(n.plan?.status)].join(' ').toLowerCase().includes(query));
   if(!nodes.length){el(body,'p','planempty',m.nodes.length?uiText('Keine Treffer.'):uiText('Erstelle zuerst ein Konzept auf der Canvas.'));return}
   if(mode==='Roadmap'){
    const board=el(body,'div','planboard');
    for(const phase of ['',...phases]){
     const col=el(board,'section','planlane'),group=nodes.filter(n=>(n.plan?.phase||'')===phase);
     const heading=el(col,'div','planheading');el(heading,'strong',null,phaseName(phase)||uiText('Ohne Phase'));el(heading,'span',null,group.length);
     for(const n of group){
      const b=card(col,n);b.draggable=true;
      b.ondragstart=e=>{e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('application/x-kk-plan',n.id)}
     }
     col.ondragover=e=>{if([...e.dataTransfer.types].includes('application/x-kk-plan')){e.preventDefault();col.classList.add('kk-over')}}
     col.ondragleave=e=>{if(!col.contains(e.relatedTarget))col.classList.remove('kk-over')};
     col.ondrop=e=>{
      e.preventDefault();col.classList.remove('kk-over');
      const n=byId.get(e.dataTransfer.getData('application/x-kk-plan'));
      if(n&&(n.plan?.phase||'')!==phase)commit(()=>{if(phase)(n.plan??={}).phase=phase;else delete n.plan.phase})
     }
    }
   }else{
    const dated=nodes.filter(n=>range(n.plan)).sort((a,b)=>range(a.plan)[0]-range(b.plan)[0]);
    const loose=nodes.filter(n=>!range(n.plan));
    if(mode==='Timeline'){
     const list=el(body,'div','plantimeline');
     for(const n of dated){
      const row=el(list,'div','plantime');el(row,'time',null,stamp(n.plan));
      card(row,n)
     }
    }else if(dated.length){
     const guide=el(body,'div','planguide');
     for(const label of [uiText('Zeitraum'),uiText('Meilenstein'),uiText('Grobe Angabe')])el(guide,'span',null,label);
     const grid=el(body,'div','plangrid');
     const start=range(dated[0].plan)[0],end=Math.max(...dated.map(n=>range(n.plan)[1])),span=end-start+1;
     const dates=el(grid,'div','planrow');el(dates,'strong',null,uiText('Vorgang / Voraussetzung'));
     const axis=el(dates,'div','planaxis');
     const ticks=Math.min(5,span);
     for(let i=0;i<ticks;i++)el(axis,'span',null,display(iso(start+Math.round(i*(span-1)/Math.max(ticks-1,1)))));
     const deps=new Map();
     for(const [a,b] of links(m)){if(!deps.has(b))deps.set(b,[]);deps.get(b).push(a)}
     const rows=new Map(),neighbours=new Map();
     for(const [a,b] of links(m))for(const [x,y] of [[a,b],[b,a]]){
      if(!neighbours.has(x))neighbours.set(x,new Set());
      neighbours.get(x).add(y)
     }
     for(const n of dated){
      const row=el(grid,'div','planrow'),label=card(row,n),[a,b]=range(n.plan);
      rows.set(n.id,row);
      const mark=on=>{
       for(const k of neighbours.get(n.id)||[])rows.get(k)?.classList.toggle('kk-dependency',on)
      };
      row.onpointerenter=row.onfocusin=()=>mark(true);
      row.onpointerleave=row.onfocusout=()=>mark(false);
      for(const k of deps.get(n.id)||[]){
       const prev=byId.get(k)?.plan,conflict=exact(prev)&&exact(n.plan)&&range(prev)[1]>=a;
       el(label,'small',conflict?'stale':null,(conflict?uiText('Konflikt')+' · ':uiText('Nach '))+name(k))
      }
      const track=el(row,'div','plantrack'),bar=btn(track,'',()=>openNode(n),name(n.id)+' · '+stamp(n.plan));
      bar.classList.add('kk-planbaritem');bar.setAttribute('aria-label',bar.title);
      bar.style.left=(a-start)*100/span+'%';bar.style.width=(b-a+1)*100/span+'%';
      if(!exact(n.plan))bar.classList.add('kk-estimate');
      else if(!n.plan.end){bar.classList.add('kk-milestone');bar.style.left=(a-start+.5)*100/span+'%'}
     }
    }
    if(loose.length){
     const group=el(body,'section','planloose');el(group,'strong',null,uiText('Ohne Termin')+' · '+loose.length);
     for(const n of loose)card(group,n)
    }
   }
  }
  populate();body.scrollTop=top;body.scrollLeft=left;
  if(!editing){
   const target=returnKey&&[...cards()].find(b=>b.dataset.key===returnKey);
   const field=target&&returnProp&&target.parentElement.querySelector('[data-prop="'+returnProp+'"]');
   (field||target||body).focus({preventScroll:true});
   if(target)target.scrollIntoView?.({block:'nearest',inline:'nearest'});
   returnKey=returnProp=null;
   const first=body.querySelector('.kk-planselected');
   if(first&&!scroll)first.scrollIntoView?.({block:'nearest',inline:'nearest'});
   animate(from,cards(),win);return
  }
  const n=byId.get(editing);if(!n){editing=null;draw();return}
  body.inert=bar.inert=true;
  const layer=el(d,'div','planlayer'),form=el(layer,'form','planform');
  el(form,'small',null,uiText('ZEITPLAN'));el(form,'h2',null,title(n));
  const fields=el(form,'div','planfields'),p=n.plan||{};
  function field(label,val,options){
   const l=el(fields,'label',null,label),a=el(l,options?'select':'input');
   if(options)for(const [key,text] of options){const opt=el(a,'option',null,text);opt.value=key}
   a.value=val||'';a.maxLength=120;a.setAttribute('aria-label',label);return a
  }
  const start=field(uiText('Beginn / Meilenstein'),p.start),end=field(uiText('Ende (optional)'),p.end);
  start.placeholder='15.04.2027';end.placeholder='Q3 2027';
  start.autocomplete=end.autocomplete='off';
  el(fields,'small',null,uiText('Tag, Monat (2027-04), Quartal oder Jahr. Ein Tag ohne Ende ist ein Meilenstein.'));
  const ph=field('Phase',phaseName(p.phase));ph.placeholder=uiText('Ohne Phase');
  const list=el(form,'datalist');list.id='phases-'+kit.id();ph.setAttribute('list',list.id);
  for(const x of phases)el(list,'option').value=phaseName(x);
  const status=field('Status',p.status,[['',uiText('Ohne Status')],...statuses.map(x=>[x,uiText(x)])]);
  const owner=field(uiText('Verantwortlich'),p.owner);
  const related=m.edges.filter(e=>e.a===n.id||e.b===n.id),selectors=[];
  if(related.length){
   const details=el(form,'details','briefold');el(details,'summary',null,uiText('Zeitliche Abhängigkeiten')+' · '+related.length);
   for(const e of related){
    const other=e.a===n.id?e.b:e.a;
    const label=el(details,'label','brieffield',name(other)+(e.label?' · '+e.label:''));
    const a=el(label,'select');a.setAttribute('aria-label',uiText('Zeitliche Beziehung zu ')+name(other));
    for(const [value,text] of [['',uiText('Nur fachlich')],[other,uiText('Endet vor diesem Vorgang')],[n.id,uiText('Beginnt nach diesem Vorgang')]])el(a,'option',null,text).value=value;
    a.value=e.before||'';selectors.push([e,a])
   }
  }
  const result=el(form,'div','planresult');result.setAttribute('role','status');
  const actions=el(form,'div','briefline');
  btn(actions,uiText('Abbrechen'),()=>{editing=null;draw()});
  const apply=el(actions,'button','btn',uiText('Speichern'));apply.type='submit';apply.classList.add('mod-cta');
  const visit=btn(actions,uiText('Auf Canvas zeigen'),()=>{close();v.goToMap(m,n.id)});
  const values=()=>Object.fromEntries(Object.entries({start:normalize(start.value),end:normalize(end.value),status:status.value,phase:ph.value===phaseName(p.phase)?p.phase:(defaults.find(x=>uiText(x)===ph.value.trim())||ph.value.trim()),owner:owner.value.trim()}).filter(([,x])=>x));
  let preview;
  const showError=(input,text)=>{
   result.textContent=text;input.setAttribute('aria-invalid','true');input.focus();input.select()
  };
  form.oninput=()=>{start.removeAttribute('aria-invalid');end.removeAttribute('aria-invalid');preview=null;apply.textContent=uiText('Speichern');result.replaceChildren();visit.disabled=true};
  form.onsubmit=e=>{
   e.preventDefault();result.replaceChildren();
   const plan=values(),overrides=new Map(selectors.map(([e,a])=>[e.id,a.value]));
   if((plan.start||plan.end)&&!period(plan.start))return showError(start,uiText('Gültigen Beginn eingeben, z. B. 15.04.2027.'));
   if(plan.end&&!period(plan.end))return showError(end,uiText('Gültiges Ende eingeben, z. B. Q3 2027.'));
   if(plan.end&&!range(plan))return showError(end,uiText('Das Ende liegt vor dem Beginn.'));
   const change=proposal(m,n.id,plan,overrides);
   if(change.error){result.textContent=change.error;return}
   const signature=JSON.stringify([plan,[...overrides],[...change.moves]]);
   if((change.moves.size||change.uncertain.size)&&preview!==signature){
    preview=signature;
    for(const [key,next] of change.moves)el(result,'p',null,name(key)+' · '+stamp(key===n.id?plan:byId.get(key).plan)+' → '+stamp(next));
    if(change.uncertain.size)el(result,'p',null,change.uncertain.size+' Abhängigkeit(en) ohne genaue Termine. Manuell prüfen.');
    apply.textContent=uiText('Plan bestätigen');result.scrollIntoView?.({block:'nearest'});return
   }
   if(!change.moves.size&&selectors.every(([e,a])=>(e.before||'')===a.value)&&
      [...new Set([...Object.keys(p),...Object.keys(plan)])].every(k=>p[k]===plan[k])){
    editing=null;draw();return
   }
   commit(()=>{
    if(Object.keys(plan).length)n.plan=plan;else delete n.plan;
    for(const [e,a] of selectors)if(a.value)e.before=a.value;else delete e.before;
    for(const [key,p] of change.moves)byId.get(key).plan=p
   })
  };
  start.focus()
 }
 draw()
}
module.exports={open,validate,period,range,proposal,links,normalize};
