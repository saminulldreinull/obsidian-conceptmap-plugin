'use strict';
const {uiText}=require('./locale');
const type='konzeptkarten-presenter';
function register(plugin,ItemView,ui){
  class Speaker extends ItemView{
    getViewType(){return type}
    getDisplayText(){return uiText('Regie · privat')}
    getIcon(){return 'monitor-play'}
    async onOpen(){
      this.contentEl.textContent=uiText('Öffne die Regie über die laufende Präsentation.')
    }
    attach(v,show){
      this.show=show;show.speaker=this;
      const {el,btn,noteText}=ui,root=this.contentEl;
      root.replaceChildren();root.classList.add('kk-speaker');
      const bar=el(root,'div','speakerbar'),clock=el(bar,'time');
      const tick=()=>{
        const t=Math.floor((Date.now()-show.started)/1000);
        clock.textContent=Math.floor(t/60)+':'+String(t%60).padStart(2,'0')
      };
      tick();this.registerInterval(root.ownerDocument.defaultView.setInterval(tick,1000));
      btn(bar,uiText('Zeit zurücksetzen'),()=>{show.started=Date.now();tick()});
      const step=el(root,'small'),title=el(root,'h2'),notes=el(root,'div','speakertext');
      el(root,'small',null,uiText('Als Nächstes'));
      const next=el(root,'h3'),nav=el(root,'div','speakerbar');
      const go=d=>{if(v.playback===show)v.playShot(show.index+d)};
      const back=btn(nav,uiText('← Zurück'),()=>go(-1)),forward=btn(nav,uiText('Weiter →'),()=>go(1));
      btn(nav,uiText('Beenden'),()=>{if(v.playback===show)v.stopTour()});
      root.tabIndex=0;
      root.onkeydown=e=>{
        if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();e.stopPropagation();go(e.key==='ArrowRight'?1:-1)}
      };
      this.update=()=>{
        const {slides,index}=show,shot=slides[index],keys=new Set([...shot.keys,shot.topic?.edge,shot.edge].filter(Boolean));
        step.textContent=uiText('Schritt ')+(index+1)+' von '+slides.length;
        title.textContent=shot.name;next.textContent=slides[index+1]?.name||uiText('Ende');
        notes.textContent=(v.m.notes||[]).filter(n=>keys.has(n.anchor)).map(n=>noteText(n.body)).join('\n\n')||uiText('Keine Sprechernotizen für diesen Schritt.');
        notes.scrollTop=0;back.disabled=!index;forward.disabled=index===slides.length-1
      };
      this.update();root.focus()
    }
    async onClose(){
      if(this.show?.speaker===this)this.show.speaker=null;
      this.contentEl.replaceChildren();this.contentEl.onkeydown=null;this.update=null;this.show=null
    }
  }
  plugin.registerView(type,leaf=>new Speaker(leaf))
}
async function open(v,show,Notice){
  if(show.speaker){show.speaker.contentEl.ownerDocument.defaultView.focus();return}
  if(show.opening)return;
  show.opening=true;
  let leaf;
  try{
    leaf=v.app.workspace.getLeaf('window');
    if(!leaf||leaf===v.leaf)throw Error();
    await leaf.setViewState({type,active:true});
    if(v.playback!==show||leaf.view.contentEl.ownerDocument===v.area.ownerDocument)throw Error();
    show.opts.notes=false;v.playShot(show.index);leaf.view.attach(v,show)
  }catch{
    if(leaf&&leaf!==v.leaf&&leaf.view?.getViewType?.()===type)leaf.detach();
    new Notice(uiText('Für die Regie wird ein separates Obsidian-Fenster benötigt.'))
  }finally{show.opening=false}
}
module.exports={open,register};
