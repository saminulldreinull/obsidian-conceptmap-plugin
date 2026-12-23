'use strict';
const {uiText}=require('./locale');
const tools=require('./deck-tools');
const lesson=require('./lesson');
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
      const step=el(root,'small'),title=el(root,'h2'),cue=el(root,'div','livecue'),notes=el(root,'div','speakertext');
      cue.setAttribute('aria-label',uiText('Im Vortrag sichtbar'));
      step.setAttribute('role','status');
      el(root,'small',null,uiText('Als Nächstes'));
      const next=el(root,'h3'),nav=el(root,'div','speakerbar');
      const run=fn=>{
        if(v.playback!==show||show.speaker!==this)return;
        fn();
        if(root.isConnected)root.focus({preventScroll:true})
      };
      const go=d=>run(()=>{if(v.deckGo)v.deckGo(d);else v.playShot(show.index+d)});
      const back=btn(nav,uiText('← Zurück'),()=>go(-1)),forward=btn(nav,uiText('Weiter →'),()=>go(1));
      btn(nav,uiText('Beenden'),()=>{if(v.playback===show)v.stopTour()});
      let select,editor,comments,lastKey;
      if(show.screen){
        const privateTools=el(root,'div','speakerbar');
        select=el(privateTools,'select');select.setAttribute('aria-label',uiText('Gliederung'));
        for(const [i,s] of show.slides.entries())el(select,'option',null,(i+1)+' · '+s.name).value=i;
        select.onchange=()=>run(()=>v.playShot(+select.value));
        if(show.mode!=='recall'){
          for(const [label,kind] of [['Zwischenübersicht','review'],['Beziehung aufbauen','build'],['Definition','definition']]){
            if(kind==='review'&&show.mode==='map')continue;
            const b=btn(privateTools,uiText(label),()=>run(()=>v.lesson(kind)));
            b.dataset.regie=kind;
            b.title+=' · '+({review:'M',build:'E',definition:'D'})[kind]
          }
          for(const [delta,key,label] of [[-1,'prev','Vorherige Beziehung'],[1,'next','Nächste Beziehung']]){
            const b=btn(privateTools,uiText(label),()=>run(()=>show.relationMove?.(delta)));
            b.dataset.regie=key;b.title+=' · '+(delta<0?'[':']')
          }
          btn(privateTools,uiText('Beziehung vergrößern'),()=>run(()=>show.relationToggle?.())).dataset.regie='detail';
          btn(privateTools,uiText('Zurück zur Folie'),()=>run(()=>v.deckEscape())).dataset.regie='back'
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
        if(e.target.closest('input,textarea,select')||e.isComposing||e.metaKey||e.ctrlKey||e.altKey)return;
        const key=e.key.toLowerCase(),shortcut={e:'build',m:'review',d:'definition',r:show.detail?'back':'detail','[':'prev',']':'next',escape:'back'}[key];
        const control=shortcut&&root.querySelector('[data-regie="'+shortcut+'"]');
        if(control&&!control.hidden&&!control.disabled){
          e.preventDefault();e.stopPropagation();if(!e.repeat)control.click()
        }else if(key==='c'&&this.focusComment){
          e.preventDefault();e.stopPropagation();this.focusComment()
        }else if(['arrowright','arrowleft','pagedown','pageup'].includes(key)||key===' '&&e.target===root){
          e.preventDefault();e.stopPropagation();go(['arrowleft','pageup'].includes(key)?-1:1)
        }
      };
      this.update=()=>{
        const {slides,index}=show,shot=slides[index],keys=new Set([...shot.keys,shot.topic?.edge,shot.edge].filter(Boolean));
        if(show.activeEdge)keys.add(show.activeEdge.id);
        const pause=show.interlude;
        if(pause?.key)keys.add(pause.key);
        if(show.screen){
          for(const [kind,visible] of [['build',!!show.buildButton&&!show.buildButton.disabled],['definition',!!lesson.topic(v,shot)],
            ['review',lesson.canReview(show)],['detail',!!show.relationToggle&&!show.detail],
            ['next',!!show.relationMove],['prev',!!show.relationMove],['back',!!pause||!!show.detail]]){
            const button=root.querySelector('[data-regie="'+kind+'"]');
            if(button)button.hidden=!visible||!!pause&&kind!=='back'
          }
          cue.textContent=pause?.kind==='definition'?pause.root.querySelector('h2')?.textContent:
            pause?.kind==='review'?pause.root.querySelector('h2')?.textContent:
            pause?.sentence||show.activeSentence||'';
          cue.hidden=!cue.textContent
        }
        step.textContent=uiText('Schritt ')+(index+1)+uiText(' von ')+slides.length+
          (pause?' · '+pause.root.querySelector('.kk-chaptertag').textContent+(pause.kind==='build'?' · '+(pause.stage+1)+' / 4':''):'');
        if(select)select.value=String(index);
        if(editor){
          const key=JSON.stringify([index,show.activeEdge?.id,show.detail,pause?.kind,pause?.key]);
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
        title.textContent=shot.name;
        next.textContent=pause&&!pause.advance?(pause.steps?.[pause.stage+1]||uiText('Zurück zur Folie')):
          slides[index+1]?.name||uiText('Ende');
        const copy=(v.m.notes||[]).filter(n=>keys.has(n.anchor)).map(n=>noteText(n.body)).join('\n\n')||uiText('Keine Sprechernotizen für diesen Schritt.');
        if(notes.textContent!==copy){notes.textContent=copy;notes.scrollTop=0}
        back.disabled=pause?.kind==='build'?pause.stage===0:!index&&!pause;
        forward.disabled=index===slides.length-1&&!pause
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
