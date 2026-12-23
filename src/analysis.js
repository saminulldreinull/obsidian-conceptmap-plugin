'use strict';
const {uiText}=require('./locale');
function analyze(m,title,styleFor){
  const connected=new Set(),pairs=new Map(),titles=new Map(),duplicates=[],parallel=[];
  const normalized=s=>s.normalize('NFC').trim().toLowerCase().replace(/\s+/g,' ');
  for(const n of m.nodes){
    const key=normalized(title(n));
    if(key&&titles.has(key))duplicates.push([titles.get(key),n]);
    else titles.set(key,n)
  }
  for(const e of m.edges){
    connected.add(e.a);connected.add(e.b);
    const ends=styleFor(m,e).ends;
    const keys=ends==='start'?[e.b,e.a]:[e.a,e.b];
    if(['both','none'].includes(ends))keys.sort();
    const key=JSON.stringify([keys,ends==='start'?'end':ends,normalized(e.label||''),!!e.tree]);
    if(pairs.has(key))parallel.push(e);else pairs.set(key,e)
  }
  return {duplicates,parallel,isolated:m.nodes.filter(n=>!connected.has(n.id))}
}
// Work on a copy. Reject ambiguous combinations before touching the editor.
function combine(original,keep,drop,validate){
  const m=structuredClone(original);
  const a=m.nodes.find(n=>n.id===keep),b=m.nodes.find(n=>n.id===drop);
  if(!a||!b||a===b)throw Error('Zwei unterschiedliche Knoten wählen.');
  if(m.edges.some(e=>e.a===keep&&e.b===drop||e.a===drop&&e.b===keep))throw Error('Die beiden Knoten sind direkt verbunden. Zuerst diese Verbindung prüfen.');
  for(const k of ['image','linkedMap','deckDefinition']){
    if(a[k]&&b[k]&&a[k]!==b[k])throw Error(k==='deckDefinition'?uiText('Unterschiedliche Definitionen. Bitte zuerst abgleichen.'):'Unterschiedliche Bilder oder Detailkarten. Bitte zuerst abgleichen.');
    if(!a[k]&&b[k]){a[k]=b[k];if(k==='image'&&b.hideCaption)a.hideCaption=true}
  }
  if(!a.parent&&b.parent){a.parent=b.parent;a.side=b.side}
  const replace=id=>id===drop?keep:id;
  m.nodes=m.nodes.filter(n=>n!==b);
  for(const n of m.nodes)if(n.parent===drop)n.parent=keep;
  let parentEdge=false;
  for(const e of m.edges){
    e.a=replace(e.a);e.b=replace(e.b);
    if(e.b===keep&&e.tree){
      if(parentEdge||e.a!==a.parent)e.tree=false;
      else parentEdge=true
    }
  }
  for(const item of [...m.notes||[],...m.comments||[],...m.pins||[]]){
    if(item.anchor===drop)item.anchor=keep;
    if(item.tethers)for(const t of item.tethers)t.id=replace(t.id);
    if(item.extraAnchors)item.extraAnchors=[...new Set(item.extraAnchors.map(replace))].filter(k=>k!==item.anchor)
  }
  for(const g of [...m.frames||[],...m.shots||[]])g.keys=[...new Set(g.keys.map(replace))];
  for(const path of m.stories||[])for(const stop of path.stops)stop.key=replace(stop.key);
  const groups=(m.frames||[]).filter(g=>g.keys.includes(keep));
  if(groups.length>1)throw Error('Die Knoten gehören zu verschiedenen Gruppen.');
  validate(m);return m
}
function show(v,ui){
  const {title,styleFor,heading,row,help,compare,validateMap,Notice}=ui,m=v.m;
  const {duplicates,parallel,isolated}=analyze(m,title,styleFor);
  const focus=t=>{v.ensureVisible(m,t);v.select(t);const c=v.curves.get(t.id);if(c)v.reveal({...c.label,w:80,h:40})};
  function preview(a,b){
    try{
      const before=JSON.stringify(m),merged=combine(m,a.id,b.id,validateMap);
      compare(v.app,m,merged,[uiText('Aktuell'),uiText('Nach Zusammenführen')],{
        label:uiText('Zusammenführen'),detail:uiText('Behalten wird ')+a.path+uiText('. Auch die Datei ')+b.path+uiText(' bleibt im Vault. Verbindungen, Notes und Kommentare wechseln zum ersten Knoten. Ein zweiter Elternpfeil wird zum Querverweis.'),
        run:()=>{
          if(v.m!==m||JSON.stringify(m)!==before||v.busy||v.editing||v.tracking||v.live||!v.p.data.maps.includes(m))throw Error('Ansicht geändert. Bitte erneut prüfen.');
          v.checkpoint('Vor Zusammenführen',m,true,true);v.remember();
          v.p.data.maps[v.p.data.maps.indexOf(m)]=merged;v.sel=a.id;v.spotlight=null;v.save()
        }
      })
    }catch(error){new Notice(error.message)}
  }
  const picked=v.pickedKeys(),pair=m.nodes.filter(n=>picked.has(n.id));
  if(pair.length===2){
    heading(uiText('Auswahl zusammenführen'));
    for(const a of pair)row('merge',title(a)+uiText(' behalten'),()=>preview(a,pair.find(n=>n!==a)),a.path)
  }
  heading(uiText('Gleiche Titel · ')+duplicates.length);
  help(uiText('Öffne den Vergleich oder wähle zwei Knoten aus, um die Zielseite selbst festzulegen.'));
  for(const [a,b] of duplicates)row('columns-2',title(a),()=>preview(a,b),a.path===b.path?uiText('Gleiche Seite'):uiText('Verschiedene Markdown-Seiten'));
  heading(uiText('Gleichartige Pfeile · ')+parallel.length);
  for(const e of parallel)row('move-up-right',e.label||uiText('Ohne Titel'),()=>focus(e),uiText('Auf Karte zeigen'));
  heading(uiText('Ohne Verbindung · ')+isolated.length);
  for(const n of isolated)row('locate',title(n),()=>focus(n),n.path)
}
module.exports={analyze,combine,show};
