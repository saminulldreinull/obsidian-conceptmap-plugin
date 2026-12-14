'use strict';
// MUP v3 has a virtual root, ranked ideas, absolute positions and non-tree links.
// Parse text only. Never render HTML or fetch an attachment.
const clamp=(n,min,max)=>Math.max(min,Math.min(n,max));
function convert(text,filename,uid){
  if(text.length>20*1024*1024)throw Error('MUP-Datei größer als 20 MB.');
  const source=JSON.parse(text.replace(/^\uFEFF/,''));
  if(!source||source.formatVersion!==3||!source.ideas||typeof source.ideas!=='object')throw Error('Erwartet wird eine MindMup-Datei im Format 3.');
  const m={id:uid(),name:String(source.title||filename.replace(/\.mup$/i,'')),nodes:[],pins:[],notes:[],edges:[],theme:{}};
  const by=new Map(),unplaced=[],warnings=new Set(),pages=[];
  const root='Konzeptnotizen/MindMup-'+m.id;
  const color=s=>typeof s==='string'&&/^#[a-f0-9]{6}$/i.test(s);
  function note(attr,anchor){
    if(typeof attr?.note?.text==='string'&&attr.note.text.trim())
      m.notes.push({id:uid(),anchor,body:attr.note.text.split(/\r?\n/).map(line=>({tag:'div',kids:[line]}))});
    else if(attr?.note?.html)warnings.add('Notes ohne Klartext liegen nur im Original.');
    if(attr?.icon||attr?.attachment||attr?.image)warnings.add('Externe Anhänge und Bilder bleiben im Original.')
  }
  function edge(a,b,attr,tree){
    const s=attr?.style||{},ends=tree||s.arrowStyle==='none'?'none':({up:'start',down:'end',updown:'both'})[s.arrowDirection]||'end';
    const style={ends,dash:s.style==='dashed'?'dash':s.style==='dotted'?'dot':'solid'};
    if(color(s.color))style.border=s.color;
    if(Number.isFinite(s.strokeWidth))style.width=clamp(s.strokeWidth,1,8);
    const e={id:uid(),a:a.id,b:b.id,label:String(s.label||attr?.label||''),tree,style};
    m.edges.push(e);note(attr,e.id)
  }
  function read(o,parent,rank,depth){
    if(depth>200||by.size>=10000||!o||!['string','number'].includes(typeof o.id)||by.has(String(o.id)))throw Error('Ungültiger oder zu großer MindMup-Baum.');
    const a=o.attr||{},s=a.style||{},p=a.position,sticky=a.kind==='sticky',text=String(o.title??'');
    const t={id:uid(),x:0,y:0};
    by.set(String(o.id),t);
    if(Array.isArray(p)&&[p[0],p[1]].every(n=>Number.isFinite(n)&&Math.abs(n)<1000000)){
      t.x=Math.round(p[0]);t.y=Math.round(p[1])
    }else unplaced.push(t);
    const style=t.style={};
    if(color(s.background))style.bg=s.background;
    if(color(s.color))style.fg=s.color;
    else if(style.bg){
      const v=style.bg.match(/[a-f0-9]{2}/ig).map(k=>parseInt(k,16));
      style.fg=.299*v[0]+.587*v[1]+.114*v[2]<146?'#ffffff':'#202124'
    }
    if(Number.isFinite(s.width))style.span=clamp(Math.round(s.width),100,500);
    if(s.shadow==='None')style.shadow=0;
    if(s.cornerRadius==='Rnd')style.radius=24;
    if(sticky){t.text=text;m.pins.push(t)}
    else{
      const label=text.trim()||'Ohne Titel';
      const slug=label.replace(/[^\p{L}\p{N} _-]/gu,' ').replace(/\s+/g,' ').trim().slice(0,44)||'Knoten';
      t.alias=label;t.path=root+'/'+(pages.length+1)+' - '+slug+'.md';
      t.side=a.side==='left'||rank<0?-1:1;
      if(a.collapsed)t.fold=true;
      m.nodes.push(t);pages.push({path:t.path,text:'# '+label.replace(/[\r\n]+/g,' ').replace(/([\\\x60*_{}[\]()<>!|#])/g,'\\$1')+'\n'});
      if(parent&&parent.path){t.parent=parent.id;edge(parent,t,a.parentConnector,true)}
      else if(parent)warnings.add('Unterthemen an Haftnotizen wurden freie Knoten.')
    }
    note(a,t.id);
    for(const [k,c] of Object.entries(o.ideas||{}))read(c,t,Number(k),depth+1)
  }
  for(const [k,o] of Object.entries(source.ideas))read(o,null,Number(k),0);
  if(!by.size)throw Error('Keine Objekte gefunden.');
  const y=350+Math.max(0,...[...by.values()].map(n=>n.y));
  for(const [i,t] of unplaced.entries()){t.x=i%5*300;t.y=y+Math.floor(i/5)*200}
  if(unplaced.length)warnings.add('Fehlende Positionen wurden ergänzt.');
  if((source.links?.length||0)>30000)throw Error('Zu viele Verbindungen.');
  for(const l of source.links||[]){
    const a=by.get(String(l.ideaIdFrom)),b=by.get(String(l.ideaIdTo));
    if(!a||!b||a===b){warnings.add('Unbekannte Endpunkte wurden übersprungen.');continue}
    if(a.path&&b.path)edge(a,b,l.attr,false);
    else if(a.path||b.path){
      const [n,t]=a.path?[a,b]:[b,a];
      if(t.anchor){(t.extraAnchors??=[]).push(n.id);warnings.add('Mehrfach verbundene Zettel folgen dem ersten Anker.');continue}
      t.anchor=n.id;t.x-=n.x+(n.style.span||212)/2;t.y-=n.y+68
    }else warnings.add('Direkte Verbindungen zwischen zwei Zetteln bleiben im Original.')
  }
  return {map:m,pages,root,warnings:[...warnings]}
}
async function install(plan,plugin){
  const vault=plugin.app.vault;
  if(plugin.data.maps.some(m=>m.id===plan.map.id)||vault.getAbstractFileByPath(plan.root))throw Error('Importziel existiert bereits.');
  if(!vault.getAbstractFileByPath('Konzeptnotizen'))await vault.createFolder('Konzeptnotizen');
  await vault.createFolder(plan.root);
  for(const page of plan.pages)await vault.create(page.path,page.text);
  plugin.data.maps.push(plan.map);
  await plugin.save();
  if(plugin.storageError)throw Error(plugin.storageError)
}
function choose(v,{Modal,Notice,id,el,btn,validateMap}){
  const input=v.area.ownerDocument.createElement('input');
  input.type='file';input.multiple=true;input.accept='.mup';
  input.onchange=async()=>{
    try{
      const plans=[];
      for(const file of input.files){
        if(file.size>20*1024*1024)throw Error('MUP-Datei größer als 20 MB.');
        const plan=convert(await file.text(),file.name,id);validateMap(plan.map);plans.push(plan)
      }
      if(!plans.length)return;
      const modal=new Modal(v.app),root=modal.contentEl;
      modal.setTitle('MindMup importieren');
      el(root,'p',null,'Jede Datei wird eine eigene Karte mit neuen Markdown-Seiten. Farben und Positionen werden angenähert, Kurven neu gezeichnet. Notes werden als Text übernommen.');
      for(const {map:m,warnings} of plans){
        el(root,'strong',null,m.name);
        el(root,'p',null,[m.nodes.length+' Seiten',m.edges.length+' Pfeile',m.notes.length+' Notes',m.pins.length+' Zettel',...warnings].join(' · '))
      }
      const status=el(root,'p');status.setAttribute('role','status');
      const commit=btn(root,'Als neue Karten importieren',async()=>{
        commit.disabled=true;
        try{
          for(const plan of plans){status.textContent=plan.map.name+' …';await install(plan,v.p)}
          modal.close();if(v.area.isConnected&&!v.model&&!v.editing)v.switchTo(plans[0].map);
          new Notice(plans.length+' Karte(n) importiert.')
        }catch(e){new Notice('Import gestoppt. Bereits erzeugte Dateien bleiben unter Konzeptnotizen. '+e.message,10000)}
      });commit.classList.add('mod-cta');modal.open()
    }catch(e){new Notice('Import nicht möglich. '+e.message)}
  };
  input.click()
}
module.exports={convert,install,choose};
