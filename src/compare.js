'use strict';
const {uiText,dateLocale}=require('./locale');
// Read-only comparison. Match persistent IDs, never titles or array positions.
const groups={stories:'Vortragsweg',comments:'Kommentar',reminders:'Erinnerung',nodes:'Knoten',edges:'Verbindung',pins:'Haftnotiz',notes:'Note',frames:'Frame',shots:'Ansicht'};
const fields={outlineOrder:'Reihenfolge',stops:'Themen',deckDefinition:'Definition',replies:'Antworten',author:'Name',done:'Erledigt',due:'Fällig',name:'Name',alias:'Titel',label:'Beschriftung',body:'Text',text:'Text',title:'Titel',path:'Seite',image:'Bild',
  style:'Stil',theme:'Design',parent:'Übergeordnet',tree:'Hierarchie',area:'Fläche',bounds:'Ausschnitt',keys:'Auswahl',
  anchor:'Anker',a:'Quelle',b:'Ziel',fold:'Eingeklappt',closed:'Eingeklappt',linkedMap:'Kartenverweis',at:'Textposition',
  c1:'Kurve',c2:'Kurve',startPort:'Startpunkt',endPort:'Endpunkt',autoLayout:'Automatisch anordnen',side:'Seite',
  hideCaption:'Titel ausblenden',bendSpan:'Kurvenbasis',fixedBend:'Feste Kurve',modelKey:'Kürzel'};
const equal=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
const unique=(a,b)=>new Set([...a,...b]);
function differences(a,b,{title,noteText,styleFor}){
  const rows=[];
  const names=m=>{
    const names=new Map(m.nodes.map(t=>[t.id,title(t)]));
    for(const e of m.edges){
      const arrow=({both:' ↔ ',start:' ← ',none:' — ',end:' → '})[styleFor(m,e).ends];
      names.set(e.id,(names.get(e.a)||'…')+(arrow||' → ')+(names.get(e.b)||'…'))
    }
    for(const k of ['pins','frames','shots','notes','stories','comments','reminders'])for(const o of m[k]||[])
      names.set(o.id,o.name||o.title||names.get(o.anchor)||o.text||uiText(groups[k]));
    return names
  };
  const left=names(a),right=names(b);
  const describe=(o,k,map)=>{
    const v=o[k];
    if(k==='position')return [o.x,o.y].map(n=>Number.isFinite(n)?Math.round(n*100)/100:'–').join(', ');
    if(v==null||v==='')return '–';
    if(k==='due'||k==='at'&&typeof v==='number'&&v>1000000)return new Date(v).toLocaleString(dateLocale());
    if(k==='outlineOrder'&&Number.isInteger(v))return String(v+1);
    if(k==='replies')return v.map(r=>r.author+' · '+r.text).join('\n')||'–';
    if(k==='body')return noteText(v,true);
    if(k==='ends')return uiText(({both:'↔ Beide',start:'← Anfang',end:'→ Ende',none:'— Ohne Spitze'})[v])||v;
    if(k==='dash')return ({solid:uiText('Durchgezogen'),dash:uiText('Gestrichelt'),dot:uiText('Gepunktet')})[v]||v;
    if(k==='startPort'||k==='endPort'){
      const side=({left:uiText('Links'),right:uiText('Rechts'),top:uiText('Oben'),bottom:uiText('Unten')})[v.side];
      if(side&&Number.isFinite(v.t))return side+' · '+Math.round(v.t*100)+' %'
    }
    if(k==='stops')return v.map(s=>[s.ask,map.get(s.key)||'…',s.take].filter(Boolean).join(' · ')).join('\n');
    if(k==='keys')return v.map(id=>map.get(id)||'…').join(', ');
    if(['parent','anchor','a','b'].includes(k))return map.get(v)||uiText('unbekannt');
    if(typeof v==='boolean')return v?uiText('Ja'):uiText('Nein');
    if(typeof v==='object')return JSON.stringify(v);
    return String(v)
  };
  function compare(type,id,l,r){
    const name=type==='map'?uiText('Karte'):uiText(groups[type])+' · '+(right.get(id)||left.get(id)||'');
    const changes=[];
    if(!l||!r){
      const o=l||r,caption=o.label||o.text||o.title||(o.body&&noteText(o.body))||o.name||left.get(id)||right.get(id)||uiText('Vorhanden');
      changes.push([uiText(l?'Nur links':'Nur rechts'),l?caption:'–',r?caption:'–'])
    }else{
      const changed=[...unique(Object.keys(l),Object.keys(r))].filter(k=>!(type==='map'&&Object.hasOwn(groups,k))&&!equal(l[k],r[k]));
      const keys=new Set(changed.map(k=>k==='x'||k==='y'?'position':k));
      for(const k of keys){
        const x=describe(l,k,left),y=describe(r,k,right);
        if(k==='style'&&l.style&&r.style){
          for(const prop of unique(Object.keys(l.style),Object.keys(r.style))){
            if(equal(l.style[prop],r.style[prop]))continue;
            const label=({bg:uiText('Fläche'),fg:uiText('Schriftfarbe'),border:uiText('Linie'),dash:uiText('Strich'),ends:uiText('Pfeilrichtung'),width:uiText('Breite'),size:uiText('Schriftgröße'),span:uiText('Breite'),bold:uiText('Fett'),italic:uiText('Kursiv'),align:uiText('Ausrichtung')})[prop]||prop;
            changes.push([label,describe(l.style,prop,left),describe(r.style,prop,right)])
          }
        }else changes.push([k==='position'?'Position':k==='at'&&type==='comments'?uiText('Zeitpunkt'):uiText(fields[k])||k,x===y?uiText('Abweichend')+' · '+x:x,y])
      }
    }
    if(changes.length){
      let mark=id;
      if(type==='reminders')mark=(r||l).anchor;
      if(['notes','comments','reminders'].includes(type)){
        const resolve=m=>[...m.comments||[],...m.notes||[]].find(o=>o.id===mark)?.anchor;
        mark=resolve(b)||resolve(a)
      }
      rows.push({id:mark,type,name,changes})
    }
  }
  compare('map',a.id,a,b);
  for(const k of Object.keys(groups)){
    const index=m=>new Map((m[k]||[]).map((o,i)=>[o.id??'#'+i,o]));
    const l=index(a),r=index(b);
    for(const id of unique(l.keys(),r.keys()))compare(k,id,l.get(id),r.get(id));
    const common=[...l.keys()].filter(id=>r.has(id));
    if(!equal(common,[...r.keys()].filter(id=>l.has(id))))rows.push({type:k,name:uiText(groups[k])+' · '+uiText('Reihenfolge'),
      changes:[[uiText('Reihenfolge'),common.map(id=>left.get(id)).join(', '),[...r.keys()].filter(id=>l.has(id)).map(id=>right.get(id)).join(', ')]]})
  }
  return rows
}
function diagram(map,{paths,styleFor,pinPos}){
  const nodes=new Map(map.nodes.map(t=>[t.id,{x:t.x,y:t.y,w:styleFor(map,t).span,h:68}]));
  const curves=paths(map,nodes);
  const shapes=[];
  for(const f of map.frames||[])if(f.area||f.bounds)shapes.push({id:f.id,...(f.area||f.bounds),frame:true});
  for(const [id,r] of nodes)shapes.push({id,...r});
  for(const t of map.pins||[]){
    const p=pinPos(t,nodes,curves),w=styleFor(map,t).span;
    shapes.push({id:t.id,x:p.x-w/2,y:p.y,w,h:60,pin:true})
  }
  return {shapes,curves}
}
function show(app,left,right,labels,api,action){
  const {Modal,el,svg,btn,tipAngles}=api;
  const modal=new Modal(app),root=modal.contentEl;
  modal.setTitle(uiText('Karten vergleichen'));root.classList.add('kk-compare');
  const rows=differences(left,right,api),marks=new Set(rows.map(r=>r.id));
  const pair=[diagram(left,api),diagram(right,api)];
  // Use one world-to-screen scale so movement stays visible between versions.
  let x=Infinity,y=Infinity,x2=-Infinity,y2=-Infinity;
  for(const {shapes} of pair)for(const r of shapes){
    x=Math.min(x,r.x);y=Math.min(y,r.y);x2=Math.max(x2,r.x+r.w);y2=Math.max(y2,r.y+r.h)
  }
  const header=el(root,'div','comparepair');
  const figures=new Map();
  for(const [i,{shapes,curves}] of pair.entries()){
    const panel=el(header,'div','comparepanel');
    el(panel,'strong',null,labels[i]);
    if(!Number.isFinite(x))continue;
    const scene=svg(panel,'svg',{viewBox:[x-28,y-28,x2-x+56,y2-y+56].join(' '),'aria-hidden':'true'});
    const draw=(id,tag,attrs)=>{
      const shape=svg(scene,tag,attrs);
      if(marks.has(id))shape.classList.add('kk-different');
      if(!figures.has(id))figures.set(id,[]);
      figures.get(id).push(shape)
    };
    for(const [id,c] of curves){
      draw(id,'path',{d:c.path,...(c.dashes?{'stroke-dasharray':'4 3'}:{})});
      const tip=(p,side)=>draw(id,'polygon',{points:c.points,transform:'translate('+p.x+' '+p.y+') rotate('+tipAngles[side]+')'});
      if(c.headA)tip(c.p,c.start);
      if(c.headB)tip(c.q,c.end)
    }
    for(const r of shapes)draw(r.id,'rect',{x:r.x,y:r.y,width:r.w,height:r.h,rx:9,class:r.frame?'kk-footprint':r.pin?'kk-paperpin':'kk-block'})
  }
  el(root,'small','comparehint',rows.length?uiText('Abweichungen sind farbig markiert. Bewege den Zeiger über einen Eintrag, um ihn zu finden.'):uiText('Beide Karten haben denselben Inhalt.'));
  let shown=rows,offset=0,counter;
  if(rows.length>8){
    const search=el(root,'input','comparesearch');
    search.type='search';search.placeholder=uiText('Unterschiede durchsuchen …');
    search.setAttribute('aria-label',search.placeholder);
    counter=el(root,'small','comparehint');
    counter.setAttribute('role','status');
    const index=rows.map(row=>[row.name,...row.changes.flat()].join(' ').toLowerCase());
    search.oninput=()=>{
      const q=search.value.toLowerCase().trim();
      shown=q?rows.filter((_,i)=>index[i].includes(q)):rows;
      offset=0;list.replaceChildren();list.scrollTop=0;
      for(const group of figures.values())for(const shape of group)shape.classList.remove('kk-traced');
      render()
    };
    search.onkeydown=e=>{
      if(e.isComposing)return;
      if(e.key==='Escape'&&search.value){e.preventDefault();e.stopPropagation();search.value='';search.oninput()}
      else if(e.key==='Enter'){e.preventDefault();e.stopPropagation();list.firstChild?.focus()}
    }
  }
  const list=el(root,'div','comparelist');
  const more=btn(root,uiText('Weitere Unterschiede'),render);
  function render(){
    if(counter)counter.textContent=shown.length?shown.length+' / '+rows.length:uiText('Keine Treffer');
    for(const row of shown.slice(offset,offset+50)){
      const item=el(list,'div','comparediff');item.tabIndex=0;
      el(item,'strong',null,row.name);
      const mark=flag=>{for(const shape of figures.get(row.id)||[])shape.classList.toggle('kk-traced',flag)};
      item.onpointerenter=item.onfocus=()=>mark(true);
      item.onpointerleave=item.onblur=()=>mark(false);
      for(const [label,l,r] of row.changes){
        el(item,'small',null,label);
        const cols=el(item,'div','comparepair');
        for(const value of [l,r]){
          const cell=el(cols,'span',null,value);
          if(/^#[a-f0-9]{6}$/i.test(value)){
            const sample=el(cell,'i','sample');sample.style.backgroundColor=value;cell.prepend(sample)
          }
        }
      }
    }
    offset+=50;more.hidden=offset>=shown.length
  }
  render();
  if(action){
    el(root,'p',null,action.detail);
    const status=el(root,'div','storageproblem');status.setAttribute('role','status');
    const keep=btn(root,action.label||uiText('Beide behalten'),async()=>{
      keep.disabled=true;
      try{await action.run();modal.close()}
      catch(e){status.textContent=e.message;keep.disabled=false}
    });
    keep.classList.add('mod-cta')
  }
  modal.open();return modal
}
module.exports={differences,show};
