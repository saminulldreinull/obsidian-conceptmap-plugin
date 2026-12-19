'use strict';
// MUP v3 has a virtual root, ranked ideas, absolute positions and non-tree links.
// Parse text only. Never render HTML or fetch an attachment.
const clamp=(n,min,max)=>Math.max(min,Math.min(n,max));
const {hash}=require('./merge');
const {richNote,embedded,graphLinks}=require('./mup-assets');
function convert(text,filename,uid,options={}){
  const assets=[],references=new Map();let total=0;
  if(text.length>20*1024*1024)throw Error('MUP-Datei größer als 20 MB.');
  const source=JSON.parse(text.replace(/^\uFEFF/,''));
  if(!source||source.formatVersion!==3||!source.ideas||typeof source.ideas!=='object')throw Error('Erwartet wird eine MindMup-Datei im Format 3.');
  const place=require('./mup-layout')(source,options);
  const m={id:uid(),name:String(source.title||filename.replace(/\.mup$/i,'')),nodes:[],pins:[],notes:[],edges:[],theme:{}};
  const by=new Map(),unplaced=[],warnings=new Set(),pages=[];
  const root='Konzeptnotizen/MindMup-'+m.id;
  const color=s=>typeof s==='string'&&/^#[a-f0-9]{6}$/i.test(s);
  function note(attr,anchor){
    const body=richNote(attr?.note,options.doc,options.encodeNote);
    if(body)m.notes.push({id:uid(),anchor,body});
    else if(attr?.note?.html)warnings.add('Eine Note ohne lesbaren Text bleibt im Original.')
  }
  function image(a,t){
    if(!a||(!a.icon&&!a.attachment&&!a.image))return;
    const key=a.icon?.url||a.image?.url||a.image||a.icon||a.attachment;
    if(t?.path&&references.has(key)){t.image=references.get(key);return}
    const item=t?.path&&embedded(a,source.resources||{},options.rasterType);
    if(!item){warnings.add('Externe oder nicht unterstützte Anhänge bleiben im Original.');return}
    total+=item.bytes.byteLength;
    if(total>20000000)throw Error('Zu viele Bilddaten.');
    t.image=root+'/Bild-'+(assets.length+1)+'.'+item.ext;
    references.set(key,t.image);assets.push({path:t.image,bytes:item.bytes});
    if(!t.alias||t.alias==='Ohne Titel')t.hideCaption=true
  }
  function edge(a,b,attr,tree){
    const s=attr?.style||{},ends=tree||s.arrowStyle==='none'?'none':({up:'start',down:'end',updown:'both'})[s.arrowDirection]||'end';
    const style={ends,dash:s.style==='dashed'?'dash':s.style==='dotted'?'dot':'solid'};
    if(color(s.color))style.border=s.color;
    else if(tree&&source.layout?.style==='BUBBLES')style.border='#d5d5d6';
    if(Number.isFinite(s.strokeWidth))style.width=clamp(s.strokeWidth,1,8);
    const e={id:uid(),a:a.id,b:b.id,label:String(s.label||attr?.label||''),tree,style};
    const size=({XS:10,S:12,M:14,L:16,XL:20})[s.labelStyle?.fontSize];
    if(Number.isFinite(size))style.size=size;
    const control=s.controlPoint;
    if(s.controlPointSource==='custom'&&control&&[control.x,control.y].every(n=>Number.isFinite(n)&&Math.abs(n)<1000000)){
      // Preserve the transverse component of a quadratic control point as
      // two cubic handle offsets. Let the normal leads follow the ports.
      const ax=a.x+(a.style.span||212)/2,ay=a.y+(a.style.minHeight||68)/2;
      const dx=b.x+(b.style.span||212)/2-ax,dy=b.y+(b.style.minHeight||68)/2-ay;
      const k=clamp(((control.y-ay)*dx-(control.x-ax)*dy)/(dx*dx+dy*dy||1),-1.5,1.5)*2/3;
      e.c1={x:-dy*k,y:dx*k};e.c2={...e.c1}
    }
    m.edges.push(e);note(attr,e.id);image(attr)
  }
  function read(o,parent,rank,depth){
    if(depth>200||by.size>=10000||!o||!['string','number'].includes(typeof o.id)||by.has(String(o.id)))throw Error('Ungültiger oder zu großer MindMup-Baum.');
    const a=o.attr||{},s=a.style||{},p=a.position,sticky=a.kind==='sticky',text=String(o.title??'');
    const t={id:uid(),x:0,y:0};
    by.set(String(o.id),t);
    if(Array.isArray(p)&&[p[0],p[1]].every(n=>Number.isFinite(n)&&Math.abs(n)<1000000)){
      t.x=p[0];t.y=p[1]
    }else unplaced.push(t);
    const style=t.style={};
    if(color(s.background))style.bg=s.background;
    if(color(s.color))style.fg=s.color;
    else if(style.bg){
      const v=style.bg.match(/[a-f0-9]{2}/ig).map(k=>parseInt(k,16));
      style.fg=.299*v[0]+.587*v[1]+.114*v[2]<146?'#ffffff':'#202124'
    }
    if(Number.isFinite(s.width))style.span=clamp(s.width,40,1000);
    if(s.shadow==='None')style.shadow=0;
    if(s.cornerRadius==='Rnd')style.radius=24;
    if(color(s.borderColor))style.border=s.borderColor;
    if(Number.isFinite(s.borderThickness))style.width=clamp(s.borderThickness,0,8);
    if(Number.isFinite(s.height))style.minHeight=clamp(s.height,32,800);
    if(['left','center','right'].includes(s.textAlign))style.align=s.textAlign;
    if(s.fontWeight==='bold'||s.fontWeight==='normal')style.bold=s.fontWeight==='bold';
    if(s.fontStyle==='italic')style.italic=true;
    if(Number.isFinite(s.fontSize))style.size=clamp(s.fontSize,10,48);
    const padding=({XS:4,S:7,M:10,L:13,XL:16})[s.padding];
    if(Number.isFinite(padding))style.pad=padding;
    place(o,t,sticky);
    if(sticky){t.text=text;m.pins.push(t)}
    else{
      const label=text.trim()||'Ohne Titel';
      const slug=label.replace(/[^\p{L}\p{N} _-]/gu,' ').replace(/\s+/g,' ').trim().slice(0,44)||'Knoten';
      t.alias=label;t.path=root+'/'+(pages.length+1)+' - '+slug+'.md';
      t.side=a.side==='left'||rank<0?-1:1;
      if(a.collapsed)t.fold=true;
      m.nodes.push(t);pages.push({path:t.path,text:''});
      if(parent&&parent.path){t.parent=parent.id;edge(parent,t,a.parentConnector,true)}
      else if(parent)warnings.add('Unterthemen an Haftnotizen wurden freie Knoten.')
    }
    note(a,t.id);image(a,t);
    for(const [k,c] of Object.entries(o.ideas||{}))read(c,t,Number(k),depth+1)
  }
  for(const [k,o] of Object.entries(source.ideas))read(o,null,Number(k),0);
  if(!by.size)throw Error('Keine Objekte gefunden.');
  const y=350+Math.max(0,...[...by.values()].map(n=>n.y));
  for(const [i,t] of unplaced.entries()){t.x=i%5*300;t.y=y+Math.floor(i/5)*200}
  if(unplaced.length)warnings.add('Fehlende Positionen wurden ergänzt.');
  if((source.links?.length||0)>30000)throw Error('Zu viele Verbindungen.');
  const absolute=new Map(m.pins.map(t=>[t.id,{x:t.x,y:t.y}]));
  for(const l of source.links||[]){
    const a=by.get(String(l.ideaIdFrom)),b=by.get(String(l.ideaIdTo));
    if(!a||!b||a===b){warnings.add('Unbekannte Endpunkte wurden übersprungen.');continue}
    if(a.path&&b.path)edge(a,b,l.attr,false);
    else if(a.path||b.path){
      const [n,t]=a.path?[a,b]:[b,a];
      const cp=l.attr?.style?.controlPoint;
      if(cp&&l.attr.style.controlPointSource==='custom'&&[cp.x,cp.y].every(Number.isFinite)){
        const ax=n.x+(n.style.span||212)/2,ay=n.y+(n.style.minHeight||68)/2;
        const dx=absolute.get(t.id).x-ax,dy=absolute.get(t.id).y+(t.style.minHeight||62)/2-ay;
        const bend=clamp(((cp.y-ay)*dx-(cp.x-ax)*dy)/(dx*dx+dy*dy||1),-1.5,1.5);
        (t.tethers??=[]).push({id:n.id,bend})
      }
      if(t.anchor){(t.extraAnchors??=[]).push(n.id);warnings.add('Mehrfach verbundene Zettel folgen dem ersten Anker.');continue}
      t.anchor=n.id;t.x-=n.x+(n.style.span||212)/2;t.y-=n.y+(n.style.minHeight||68)
    }else warnings.add('Direkte Verbindungen zwischen zwei Zetteln bleiben im Original.')
  }
  for(const [i,n] of m.nodes.entries())if(n.image)pages[i].text+='\n![['+n.image+']]\n';
  const plan={map:m,pages,root,assets,warnings:[...warnings]};
  if(options.links)graphLinks(plan);
  return plan
}
async function prepare(text,filename,uid,options){
  const plan=convert(text,filename,uid,options);
  plan.map.mupHash=await hash(text);
  return plan
}
async function install(plan,plugin){
  const vault=plugin.app.vault;
  if(plugin.data.maps.some(m=>m.id===plan.map.id||plan.map.mupHash&&m.mupHash===plan.map.mupHash)||vault.getAbstractFileByPath(plan.root))throw Error('Importziel existiert bereits.');
  if(!vault.getAbstractFileByPath('Konzeptnotizen'))await vault.createFolder('Konzeptnotizen');
  await vault.createFolder(plan.root);
  for(const item of plan.assets)await vault.createBinary(item.path,item.bytes);
  for(const page of plan.pages){
    const file=await vault.create(page.path,page.text);
    if(vault.read&&await vault.read(file)!==page.text)throw Error('Eine neue Seite konnte nicht verifiziert werden.')
  }
  plugin.data.maps.push(plan.map);
  await plugin.save();
  if(plugin.storageError)throw Error(plugin.storageError)
}
function choose(v,{Modal,Notice,id,el,btn,validateMap,encodeNote,rasterType}){
  const input=v.area.ownerDocument.createElement('input');
  input.type='file';input.multiple=true;input.accept='.mup';
  input.onchange=async()=>{
    try{
      let bytes=0;
      const plans=[],seen=new Set(v.p.data.maps.map(m=>m.mupHash));let skipped=0;
      for(const file of input.files){
        if((bytes+=file.size)>80000000)throw Error('Bitte maximal 80 MB gleichzeitig importieren.');
        if(file.size>20*1024*1024)throw Error('MUP-Datei größer als 20 MB.');
        const plan=await prepare(await file.text(),file.name,id,{doc:input.ownerDocument,encodeNote,rasterType});
        if(seen.has(plan.map.mupHash)){skipped++;continue}
        seen.add(plan.map.mupHash);validateMap(plan.map);plans.push(plan)
      }
      if(skipped)new Notice(skipped+' identische Datei(en) übersprungen.');
      if(!plans.length)return;
      const modal=new Modal(v.app),root=modal.contentEl;
      modal.setTitle('MindMup importieren');
      el(root,'p',null,'Jede Datei wird eine eigene Karte mit neuen Markdown-Seiten. Vorhandene Positionen werden übernommen. Automatische Größen und Kurven können abweichen. Externe Bilder werden nicht geladen.');
      for(const {map:m,warnings,assets} of plans){
        el(root,'strong',null,m.name);
        el(root,'p',null,[m.nodes.length+' Seiten',m.edges.length+' Pfeile',m.notes.length+' Notes',m.pins.length+' Zettel',assets.length+' Bilder',...warnings].join(' · '))
      }
      const label=el(root,'label'),links=el(label,'input');links.type='checkbox';links.checked=true;
      if(v.p.pages){label.hidden=true;el(root,'p','labhelp','Notes und Graph-Links werden automatisch abgeglichen.')}
      el(label,'span',null,' Graph-Links in die neuen Markdown-Seiten schreiben');
      const status=el(root,'p');status.setAttribute('role','status');
      const commit=btn(root,'Als neue Karten importieren',async()=>{
        commit.disabled=true;links.disabled=true;
        try{
          for(const plan of plans){if(links.checked&&!v.p.pages)graphLinks(plan);status.textContent=plan.map.name+' …';await install(plan,v.p)}
          modal.close();if(v.area.isConnected&&!v.model&&!v.editing)v.switchTo(plans[0].map);
          new Notice(plans.length+' Karte(n) importiert.')
        }catch(e){new Notice('Import gestoppt. Bereits erzeugte Dateien bleiben unter Konzeptnotizen. '+e.message,10000)}
      });commit.classList.add('mod-cta');modal.open()
    }catch(e){new Notice('Import nicht möglich. '+e.message)}
  };
  input.click()
}
module.exports={convert,prepare,install,choose};
