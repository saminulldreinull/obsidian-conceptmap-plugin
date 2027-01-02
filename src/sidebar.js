'use strict';
const {uiText}=require('./locale');
const type='konzeptkarten-browser';
const normalize=value=>value.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replaceAll('ß','ss').trim();

function registerSidebar(plugin,{ItemView,setIcon,Platform,Notice,Modal},actions){
 const workspace=plugin.app.workspace;
 if(!workspace.getLeftLeaf||!ItemView)return;
 const {prefs,change}=plugin.preferences;
 const leaves=()=>workspace.getLeavesOfType(type);
 const signature=()=>JSON.stringify([prefs.favorites,[...plugin.storage.keys.keys()],[...plugin.storage.hidden.keys()],plugin.data.maps.map(m=>[m.id,m.name,m.nodes.length,m.edges.length,m.tags])]);
 const make=(parent,tag,css,text)=>{
  const e=parent.ownerDocument.createElement(tag);
  e.className=css;if(text!=null)e.textContent=text;parent.appendChild(e);return e
 };
 const icon=(parent,name)=>{
  const el=make(parent,'span','kk-browser-icon');
  el.setAttribute('aria-hidden','true');require('./glyphs').put(el,name,setIcon);return el
 };
 const button=(parent,name,label,action)=>{
  const b=make(parent,'button','clickable-icon');
  b.type='button';b.title=label;b.setAttribute('aria-label',label);
  icon(b,name);b.onclick=action;return b
 };
 const withMaps=Base=>class extends Base{
  getViewType(){return type}
  getDisplayText(){return uiText('Kartenübersicht')}
  getIcon(){return 'workflow'}
  async onOpen(){this.build()}
  build(){
   const root=this.contentEl,query=this.filter?.value||'';
   root.replaceChildren();root.classList.add('kk-browser');
   const run=fn=>()=>{this.dismiss?.();fn()};
   const header=make(root,'div','kk-browser-head');
   make(header,'strong','kk-browser-heading',uiText('Konzeptkarten'));
   button(header,'arrow-right-left',uiText('Import & Export'),run(actions.transfer));
   button(header,'plus',uiText('Neue Karte'),run(actions.create));
   const field=make(root,'div','kk-browser-field');
   icon(field,'search');
   this.filter=make(field,'input','kk-browser-search');
   this.filter.type='search';this.filter.value=query;
   this.filter.placeholder=uiText('Karten filtern …');
   this.filter.setAttribute('aria-label',this.filter.placeholder);
   this.filter.title=uiText('Karten oder #Tags filtern …');
   this.list=make(root,'div','kk-browser-list');
   this.results=make(root,'span','kk-browser-result');
   this.results.setAttribute('role','status');
   this.list.setAttribute('role','navigation');this.list.setAttribute('aria-label',this.getDisplayText());
   this.filter.oninput=()=>{this.list.scrollTop=0;this.render()};
   this.filter.onkeydown=e=>{
    if(e.isComposing||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
    if(e.key==='Escape'&&this.filter.value){this.filter.value='';this.render()}
    else if(e.key==='ArrowDown')this.list.querySelector('.kk-browser-map')?.focus();
    else if(e.key==='Enter')this.list.querySelector('.kk-browser-map')?.click();
    else return;
    e.preventDefault();e.stopPropagation()
   };
   this.list.onkeydown=e=>{
    if(e.isComposing||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
    const i=['ArrowDown','ArrowUp','Home','End'].indexOf(e.key);
    if(i===-1&&e.key!=='Escape')return;
    e.preventDefault();e.stopPropagation();
    if(e.key==='Escape'){if(this.dismiss)this.dismiss();else this.filter.focus();return}
    const rows=[...this.list.querySelectorAll('.kk-browser-map')];
    const at=rows.indexOf(e.target.closest('.kk-browser-row')?.firstElementChild);
    if(at===0&&e.key==='ArrowUp'){this.filter.focus();return}
    rows[[Math.min(at+1,rows.length-1),Math.max(0,at-1),0,rows.length-1][i]]?.focus()
   };
   const footer=make(root,'div','kk-browser-footer');
   const search=button(footer,'search',uiText('Karten durchsuchen'),run(actions.search));
   make(search,'span','',uiText('Karten durchsuchen'));
   this.render()
  }
  markActive(){
   for(const row of this.list.querySelectorAll('.kk-browser-row')){
    const yes=row.dataset.mapId===plugin.data.active;
    row.classList.toggle('is-active',yes);
    if(yes)row.firstElementChild.setAttribute('aria-current','page');
    else row.firstElementChild.removeAttribute('aria-current')
   }
  }
  render(stamp=signature()){
   this.stamp=stamp;
   const list=this.list,scroll=list.scrollTop,selected=list.ownerDocument.activeElement;
   const focusId=list.contains(selected)&&selected?.closest('.kk-browser-row')?.dataset.mapId,star=selected?.classList.contains('kk-browser-star');
   const words=normalize(this.filter.value).split(/\s+/).filter(Boolean),favorites=new Set(prefs.favorites);
   const matches=m=>{
    if(!words.length)return true;
    const title=normalize(m.name),tags=Array.isArray(m.tags)?m.tags.map(t=>normalize(t).replace(/^#/,'')):[];
    return words.every(w=>w.startsWith('#')?tags.some(tag=>tag.startsWith(w.slice(1))):
      title.includes(w)||tags.some(tag=>tag.includes(w)))
   };
   const maps=plugin.data.maps.filter(matches),hidden=[...plugin.storage.hidden.values()].map(e=>e.hidden).filter(matches);
   list.replaceChildren();
   const total=maps.length+hidden.length;
   this.results.textContent=words.length?total+' '+uiText('Treffer'):'';
   if(!total){
    make(list,'p','kk-browser-none',uiText('Keine passende Karte'));
    if(words.length){
     const reset=make(list,'button','kk-browser-reset',uiText('Filter löschen'));
     reset.type='button';reset.onclick=()=>{this.filter.value='';this.filter.oninput();this.filter.focus()}
    }
   }
   let focus;
   const groups=[['Favoriten',maps.filter(m=>favorites.has(m.id))],['Karten',maps.filter(m=>!favorites.has(m.id))],
    ['Gesperrt',hidden.filter(m=>m.kind==='kk-lock-v1')],['Papierkorb',hidden.filter(m=>m.kind==='kk-trash-v1')]];
   for(const [heading,group] of groups){
    const pinned=heading==='Favoriten';
    if(!group.length)continue;
    make(list,'div','kk-browser-group',uiText(heading));
    for(const m of group){
     const row=make(list,'div','kk-browser-row');
     row.dataset.mapId=m.id;
     const active=m.id===plugin.data.active;
     row.classList.toggle('is-active',active);
     const open=make(row,'button','kk-browser-map');
     open.type='button';open.title=m.name;
     if(active)open.setAttribute('aria-current','page');
     icon(open,m.kind==='kk-trash-v1'?'trash-2':m.kind?'lock':plugin.storage.keys.has(m.id)?'lock-open':'workflow');
     const text=make(open,'span','kk-browser-text');
     make(text,'span','kk-browser-name',m.name);
     if(!m.kind){
      const label=m.nodes.length+' '+uiText(m.nodes.length===1?'Knoten':'Knoten (Plural)')+' · '+m.edges.length+' '+uiText(m.edges.length===1?'Verbindung':'Verbindungen');
      const stats=make(text,'small','kk-browser-stats');stats.title=label;
      make(stats,'span','kk-browser-counts',label);
      const short=make(stats,'span','kk-browser-short');short.setAttribute('aria-hidden','true');
      for(const [glyph,count] of [['square',m.nodes.length],['move-up-right',m.edges.length]]){
       icon(short,glyph);make(short,'span','',count)
      }
     }
     if(Array.isArray(m.tags)&&m.tags.length)make(text,'small','kk-rowtags',m.tags.map(t=>'#'+t.replace(/^#/,'')).join(' '));
     const options=e=>{
      e?.preventDefault();e?.stopPropagation();
      const current=plugin.data.maps.find(a=>a.id===m.id)||plugin.storage.hidden.get(m.id)?.hidden;
      if(current){
       const r=more.getBoundingClientRect();
       this.dismiss?.();actions.menu(current,e,r)
      }
     };
     row.oncontextmenu=options;
     open.ondblclick=options;
     row.onkeydown=e=>{if(e.key==='ContextMenu'||e.shiftKey&&e.key==='F10')options(e)};
     open.onclick=async e=>{
      if(e?.detail>1)return;
      if(m.kind)return options(e);

      this.dismiss?.();
      if(await actions.visit(m.id)&&!this.dismiss&&Platform?.isMobile)workspace.leftSplit?.collapse?.()
     };
     if(!m.kind){
      const label=uiText(pinned?'Aus Favoriten entfernen':'Zu Favoriten hinzufügen');
      const pin=button(row,'star',label+' · '+m.name,()=>{
       const next=prefs.favorites.filter(k=>k!==m.id);
       if(!pinned)next.push(m.id);
       change('favorites',next);if(this.dismiss)this.render()
      });
      pin.classList.add('kk-browser-star');
      pin.setAttribute('aria-pressed',String(pinned));
      if(focusId===m.id)focus=star?pin:open
     }
     const more=button(row,'ellipsis',uiText('Kartenoptionen')+' · '+m.name,()=>options());
     more.classList.add('kk-browser-more');more.setAttribute('aria-haspopup','menu');
     if(focusId===m.id&&selected.classList.contains('kk-browser-more'))focus=more;
     else if(focusId===m.id&&!focus)focus=open
    }
   }
   list.scrollTop=scroll;
   if(focus){focus.focus({preventScroll:true});focus.scrollIntoView?.({block:'nearest'})}
   else if(focusId)this.filter.focus({preventScroll:true})
  }
 }
 class Browser extends withMaps(ItemView){}
 class Switcher extends withMaps(Modal){
  onOpen(){
   this.setTitle(uiText('Karte wechseln'));
   this.dismiss=()=>this.close();
   this.contentEl.classList.add('kk-switcher');
   this.build();this.filter.focus()
  }
  onClose(){this.contentEl.replaceChildren()}
 }
 plugin.registerView(type,leaf=>new Browser(leaf));
 let opening;
 async function open(){
  let leaf=leaves()[0];
  if(!leaf){
   leaf=workspace.getLeftLeaf(false);
   if(!leaf){new Notice(uiText('Seitenleiste nicht verfügbar.'));return}
   await leaf.setViewState({type,active:true})
  }
  await workspace.revealLeaf(leaf)
 }
 return {
  choose:()=>new Switcher(plugin.app).open(),
  show:()=>opening??=open().finally(()=>{opening=null}),
  close:()=>leaves().forEach(l=>l.detach()),
  refresh(rebuild=false){
   let stamp;
   for(const leaf of leaves()){
    const v=leaf.view;
    if(!(v instanceof Browser)||!v.list)continue;
    if(rebuild)v.build();
    else if(v.stamp!==(stamp??=signature()))v.render(stamp);
    else if(v.active!==plugin.data.active)v.markActive();
    v.active=plugin.data.active
   }
  }
 }
}
module.exports={registerSidebar,type};
