'use strict';
const {uiText}=require('./locale');
const kinds=[
  ['Karte','Karten','map'],['Knoten','Knoten (Plural)','file-text'],['Verbindung','Verbindungen','move-up-right'],
  ['Note','Notes','notebook-pen'],['Haftnotiz','Haftnotizen','sticky-note'],['Frame','Frames','frame'],
  ['Kommentar','Kommentare','message-circle']
];
function render(v,body,{el,btn,row,field,heading,mapMatches,normQuery}){
  const m=v.m,scope=el(body,'div','segments');
  const input=field(uiText('Titel, Inhalt oder Verknüpfung'),v.findText||'');
  input.type='search';
  const filters=el(body,'div','filters'),counter=heading(''),list=el(body,'div','labresults');
  counter.setAttribute('role','status');
  const sources=v.p.data.maps.flatMap(mapMatches).map(x=>({...x,index:normQuery(x.caption+' '+x.detail+' '+x.m.name)}));
  let index=0,limit=60;
  const scopes=[[uiText('Diese Karte'),true],[uiText('Alle Karten'),false]].map(([label,local])=>{
    const button=btn(scope,label,()=>{v.localSearch=local;refresh();input.focus()});
    return {button,local}
  });
  const chips=[['','Alle'],...kinds].map(([key,label])=>{
    const button=btn(filters,uiText(label),()=>{v.searchKind=key;refresh();input.focus()});
    return {button,key,label}
  });
  const results=()=>{
    list.replaceChildren();v.findText=input.value;
    const needle=normQuery(input.value),terms=needle.split(/\s+/).filter(Boolean);
    const buckets=new Map(kinds.map(([key])=>[key,[]]));
    let total=0;
    for(const x of sources){
      if(v.localSearch&&x.m.id!==m.id||!terms.every(word=>x.index.includes(word)))continue;
      buckets.get(x.type).push(x);total++
    }
    const kind=v.searchKind||'';
    for(const {button,local} of scopes)button.setAttribute('aria-pressed',String(!!v.localSearch===local));
    for(const {button,key,label} of chips){
      button.textContent=uiText(label)+' '+(key?buckets.get(key).length:total);
      button.setAttribute('aria-pressed',String(kind===key))
    }
    const count=kind?buckets.get(kind).length:total;
    counter.textContent=count?count+uiText(' Treffer'):uiText('Keine Treffer');
    if(!count)el(list,'p','labhelp',uiText('Prüfe den Suchbereich oder wähle eine andere Kategorie.'));
    index=0;let shown=0;
    for(const [key,label,icon] of kinds){
      const hits=buckets.get(key);
      if(!hits.length||kind&&kind!==key||shown>=limit)continue;
      if(needle)hits.sort((a,b)=>Number(normQuery(b.caption).startsWith(needle))-Number(normQuery(a.caption).startsWith(needle)));
      el(list,'div','labsub',uiText(label)+' · '+hits.length);
      for(const x of hits.slice(0,limit-shown)){
        const text=x.detail.replace(/\s+/g,' '),at=terms.length?normQuery(text).indexOf(terms[0]):-1;
        const start=Math.max(0,at-28);
        const excerpt=(start?'…':'')+text.slice(start,start+155)+(text.length>start+155?'…':'');
        const hit=row(icon,x.caption,()=>v.goToMap(x.m,x.key,x),
          [uiText(x.type),v.localSearch?'':x.m.name,excerpt].filter(Boolean).join(' · '),list);
        if(!shown++)hit.classList.add('kk-found')
      }
    }
    if(count>shown)btn(list,uiText('Weitere Treffer'),()=>{limit+=60;results()})
  };
  function refresh(){limit=60;results()}
  input.oninput=refresh;
  input.addEventListener('keydown',e=>{
    if(e.isComposing)return;
    const rows=[...list.querySelectorAll('.kk-labrow')];if(!rows.length)return;
    if(e.key==='Enter'){e.preventDefault();rows[index].click()}
    if(['ArrowUp','ArrowDown'].includes(e.key)){
      e.preventDefault();rows[index].classList.remove('kk-found');
      index=Math.max(0,Math.min(index+(e.key==='ArrowDown'?1:-1),rows.length-1));
      rows[index].classList.add('kk-found');rows[index].scrollIntoView?.({block:'nearest'})
    }
  });
  results()
}
module.exports={render};
