'use strict';
const {uiText}=require('./locale');
const tools=require('./deck-tools');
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
      show.screen?.classList.add('kk-audience');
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
      const go=d=>{if(v.playback===show){if(v.deckGo)v.deckGo(d);else v.playShot(show.index+d)}};
      const back=btn(nav,uiText('← Zurück'),()=>go(-1)),forward=btn(nav,uiText('Weiter →'),()=>go(1));
      btn(nav,uiText('Beenden'),()=>{if(v.playback===show)v.stopTour()});
      let select,editor,comments,lastKey;
      if(show.screen){
        const privateTools=el(root,'div','speakerbar');
        select=el(privateTools,'select');select.setAttribute('aria-label',uiText('Gliederung'));
        for(const [i,s] of show.slides.entries())el(select,'option',null,(i+1)+' · '+s.name).value=i;
        select.onchange=()=>v.playShot(+select.value);
        if(show.mode!=='recall'){
          for(const [label,kind] of [['Zwischenübersicht','review'],['Beziehung aufbauen','build'],['Definition','definition']]){
            if(kind==='review'&&show.mode==='map')continue;
            btn(privateTools,uiText(label),()=>v.lesson(kind)).dataset.regie=kind
          }
          btn(privateTools,uiText('Nächste Beziehung'),()=>{if(!show.interlude)show.relationMove?.(1)}).dataset.regie='next';
          btn(privateTools,uiText('Zurück zur Folie'),()=>{if(show.interlude||show.detail)v.deckEscape()}).dataset.regie='back'
        }
        if(!v.preview&&!v.model){
          el(root,'small',null,uiText('Kommentare'));
          comments=el(root,'div','privatecomments');
          editor=el(root,'div','deckcomposer');
          this.focusComment=()=>{
            root.ownerDocument.defaultView.focus();
            editor.querySelector('textarea')?.focus()
          }
        }
        el(root,'small',null,uiText('Nur das Präsentationsfenster teilen.'))
      }
      root.tabIndex=0;
      root.onkeydown=e=>{
        if(e.target.closest('input,textarea,select')||e.isComposing)return;
        if(e.key==='ArrowRight'||e.key==='ArrowLeft'||e.key===' '&&e.target===root){
          e.preventDefault();e.stopPropagation();go(e.key==='ArrowLeft'?-1:1)
        }
      };
      this.update=()=>{
        const {slides,index}=show,shot=slides[index],keys=new Set([...shot.keys,shot.topic?.edge,shot.edge].filter(Boolean));
        if(show.activeEdge)keys.add(show.activeEdge.id);
        for(const [kind,enabled] of [['build',!show.buildButton?.disabled],['definition',!!shot.keys.length],
          ['next',!!show.relationMove&&!show.interlude],['back',!!show.interlude||!!show.detail]]){
          const button=root.querySelector('[data-regie="'+kind+'"]');
          if(button)button.disabled=!enabled
        }
        step.textContent=uiText('Schritt ')+(index+1)+uiText(' von ')+slides.length+
          (show.interlude?' · '+show.interlude.root.querySelector('.kk-chaptertag').textContent:'');
        if(select)select.value=String(index);
        if(editor){
          const key=[index,show.activeEdge?.id,show.detail].join('/');
          if(lastKey!==key){
            lastKey=key;
            editor.replaceChildren();
            tools.composer(v,show,editor,{...ui,private:true})
          }
          comments.replaceChildren();
          for(const c of v.m.comments||[])if(keys.has(c.anchor)){
            el(comments,'p',null,c.author+' · '+c.text)
          }
        }
        title.textContent=shot.name;next.textContent=slides[index+1]?.name||uiText('Ende');
        notes.textContent=(v.m.notes||[]).filter(n=>keys.has(n.anchor)).map(n=>noteText(n.body)).join('\n\n')||uiText('Keine Sprechernotizen für diesen Schritt.');
        notes.scrollTop=0;back.disabled=!index&&!show.interlude;forward.disabled=index===slides.length-1&&!show.interlude
      };
      this.update();root.focus()
    }
    async onClose(){
      if(this.show?.speaker===this){
        this.show.speaker=null;this.show.screen?.classList.remove('kk-audience')
      }
      this.focusComment=null;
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
    if(show.drawer)v.deckDrawer(null);
    show.opts.notes=false;v.playShot(show.index);leaf.view.attach(v,show)
  }catch{
    if(leaf&&leaf!==v.leaf&&leaf.view?.getViewType?.()===type)leaf.detach();
    new Notice(uiText('Für die Regie wird ein separates Obsidian-Fenster benötigt.'))
  }finally{show.opening=false}
}
module.exports={open,register};
