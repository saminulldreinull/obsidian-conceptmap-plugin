'use strict';
const {uiText}=require('./locale');
const kinds=[
  ['Karte','Karten','map'],['Knoten','Knoten (Plural)','file-text'],['Verbindung','Verbindungen','move-up-right'],
  ['Note','Notes','notebook-pen'],['Haftnotiz','Haftnotizen','sticky-note'],['Frame','Frames','frame'],
  ['Kommentar','Kommentare','message-circle']
];
function render(v,body,{el,btn,row,field,heading,mapMatches,normQuery}){
  const m=v.m,scope=el(body,'div','segments');
  const input=field(uiText('Titel, Inhalt oder Verknüpfung'),v.findText||'',el(body,'div','searchentry'));
  input.type='search';
  const filters=el(body,'div','filters'),counter=heading('');
  const hint=el(body,'div','searchhint',uiText('↑ ↓ auswählen · Enter öffnen'));
  const list=el(body,'div','labresults');
  counter.setAttribute('role','status');
  const sources=v.p.data.maps.flatMap(mapMatches).map(x=>{
    const title=normQuery(x.caption),content=title+' '+normQuery(x.detail);
    return {...x,title,content,index:content+' '+normQuery(x.m.name)}
  });
  let index=0,ordered=[],rows=[],terms=[],more;
  const scopes=[[uiText('Diese Karte'),true],[uiText('Alle Karten'),false]].map(([label,local])=>{
    const button=btn(scope,label,()=>{v.localSearch=local;refresh();input.focus()});
    return {button,local}
  });
  const chips=[['','Alle'],...kinds].map(([key,label])=>{
    const button=btn(filters,uiText(label),()=>{v.searchKind=key;refresh();input.focus()});
    return {button,key,label}
  });
  function select(next){
    const button=rows[next];if(!button)return;
    const old=rows[index];
    if(old){old.classList.remove('kk-found');old.removeAttribute('aria-current')}
    index=next;button.classList.add('kk-found');button.setAttribute('aria-current','true');
    button.scrollIntoView?.({block:'nearest'})
  }
  function append(){
    more?.remove();more=null;
    const first=rows.length;
    const limit=first+60;
    for(let i=first;i<Math.min(limit,ordered.length);i++){
      const {x,icon,heading}=ordered[i];
      const text=x.detail.replace(/\s+/g,' '),normalized=normQuery(text);
      const at=terms.map(word=>normalized.indexOf(word)).find(pos=>pos>=0);
      const start=Math.max(0,(at||0)-28);
      const excerpt=(start?'…':'')+text.slice(start,start+155)+(text.length>start+155?'…':'');
      if(heading)el(list,'div','labsub',heading);
      const detail=x.type==='Karte'
       ? [x.m.nodes.length+' '+uiText(x.m.nodes.length===1?'Knoten':'Knoten (Plural)'),
          x.m.edges.length+' '+uiText(x.m.edges.length===1?'Verbindung':'Verbindungen')].join(' · ')
       : [uiText(x.type),v.localSearch?'':x.m.name,excerpt].filter(Boolean).join(' · ');
      const hit=row(icon,x.caption,()=>v.goToMap(x.m,x.key,x),detail,list);
      hit.setAttribute('aria-label',[x.caption,detail].join(' · '));
      rows.push(hit)
    }
    if(ordered.length>rows.length)more=btn(list,uiText('Weitere Treffer'),()=>{
      const next=rows.length;append();select(next);rows[next].focus({preventScroll:true})
    })
  }
  function refresh(){
    list.replaceChildren();v.findText=input.value;
    const needle=normQuery(input.value);terms=needle.split(/\s+/).filter(Boolean);
    const buckets=new Map(kinds.map(([key])=>[key,[]]));
    let total=0,elsewhere=false;
    for(const x of sources){
      if(!terms.every(word=>x.index.includes(word)))continue;
      if(v.localSearch&&x.m.id!==m.id){elsewhere=true;continue}
      // A matching map name alone must not outrank a matching concept or note.
      const score=!needle?0:x.title===needle?5:x.title.startsWith(needle)?4:
        terms.every(word=>x.title.includes(word))?3:terms.every(word=>x.content.includes(word))?2:
        terms.some(word=>x.content.includes(word))?1:0;
      buckets.get(x.type).push({x,score});total++
    }
    const kind=v.searchKind||'';
    for(const {button,local} of scopes)button.setAttribute('aria-pressed',String(!!v.localSearch===local));
    for(const {button,key,label} of chips){
      button.textContent=uiText(label)+' '+(key?buckets.get(key).length:total);
      button.setAttribute('aria-pressed',String(kind===key))
    }
    const count=kind?buckets.get(kind).length:total;
    counter.textContent=count===1?uiText('1 Treffer'):count?count+uiText(' Treffer'):uiText('Keine Treffer');
    hint.hidden=count<2;
    if(!count){
      if(total||elsewhere)btn(list,uiText('Alle Bereiche durchsuchen'),()=>{
        v.searchKind='';if(!total)v.localSearch=false;refresh();input.focus()
      });
      else el(list,'p','labhelp',uiText('Prüfe den Suchbereich oder wähle eine andere Kategorie.'))
    }
    index=0;rows=[];ordered=[];
    const groups=[];
    for(const [key,label,icon] of kinds){
      const hits=buckets.get(key);
      if(!hits.length||kind&&kind!==key)continue;
      if(needle)hits.sort((a,b)=>b.score-a.score||Number(b.x.m===m)-Number(a.x.m===m));
      groups.push({hits,label,icon})
    }
    groups.sort((a,b)=>b.hits[0].score-a.hits[0].score);
    for(const {hits,label,icon} of groups){
      for(const [i,{x}] of hits.entries()){
        const heading=i?'':uiText(label)+' · '+hits.length;
        ordered.push({x,icon,heading})
      }
    }
    append();
    if(rows.length){rows[0].classList.add('kk-found');rows[0].setAttribute('aria-current','true')}
    const panel=body.closest('.kk-panel');if(panel)panel.scrollTop=0
  }
  input.oninput=refresh;
  input.addEventListener('keydown',e=>{
    if(e.isComposing||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||!rows.length)return;
    if(e.key==='Enter'){e.preventDefault();rows[index].click()}
    if(['ArrowUp','ArrowDown'].includes(e.key)){
      e.preventDefault();
      const next=index+(e.key==='ArrowDown'?1:-1);
      if(next===rows.length&&more)append();
      select(next)
    }
  });
  refresh()
}
module.exports={render};
