'use strict';
const {uiText}=require('./locale');
module.exports=(Base,{Notice,id,title,items,defaults,clamp,pinPos,validateMap})=>class ClipboardView extends Base {
  // Keep the rich payload in this vault's plugin instance. The OS gets only
  // readable captions and an opaque token, never hidden notes or file paths.
  clipAllowed(){
    return !this.editing&&!this.tracking&&!this.busy&&!this.model&&!this.playback&&!this.preview&&!this.naming&&!this.live?.dirty
  }
  captureClip(){
    if(!this.clipAllowed())return;
    const m=this.m,keys=this.pickedKeys(),frame=m.frames?.find(g=>g.id===this.activeFrame&&g.area);
    if(frame){
      const r=frame.area;
      for(const [k,b] of [...this.rect,...this.pinRects])
        if(b.x>=r.x&&b.y>=r.y&&b.x+b.w<=r.x+r.w&&b.y+b.h<=r.y+r.h)keys.add(k)
    }
    if(!keys.size&&!frame)return;
    // A folded branch is one visible unit. Its hidden captions stay inside
    // this plugin, even when the user selects several branches at once.
    const children=new Map(),branch=new Set();
    for(const n of m.nodes){
      if(n.fold&&keys.has(n.id))branch.add(n.id);
      if(!n.parent)continue;
      if(!children.has(n.parent))children.set(n.parent,[]);
      children.get(n.parent).push(n.id)
    }
    const explicit=new Set(keys);
    for(const parent of branch)for(const child of children.get(parent)||[]){
      branch.add(child);keys.add(child)
    }
    const nodes=m.nodes.filter(n=>keys.has(n.id));
    const edges=m.edges.filter(e=>keys.has(e.id)||(keys.has(e.a)&&keys.has(e.b)));
    for(const e of edges)keys.add(e.id);
    const pins=m.pins.filter(p=>keys.has(p.id)||keys.has(p.anchor));
    for(const p of pins)keys.add(p.id);
    const notes=(m.notes||[]).filter(n=>keys.has(n.anchor));
    const frames=(m.frames||[]).filter(g=>g===frame||(!g.area&&g.keys.length&&g.keys.every(k=>keys.has(k))));
    const needed=new Set(edges.flatMap(e=>[e.a,e.b]));
    const ends=m.nodes.filter(n=>needed.has(n.id)&&!keys.has(n.id));
    const positions=new Map(pins.map(p=>[p.id,pinPos(p,this.rect,this.curves)]));
    const only=this.target;
    const captions=only?[only.path?title(only):only.a?only.label||uiText('Verbindung'):only.text]:frame?[frame.name]:[
      ...nodes.filter(n=>explicit.has(n.id)).map(title),
      ...edges.filter(e=>explicit.has(e.id)||explicit.has(e.a)&&explicit.has(e.b)).map(e=>e.label||uiText('Verbindung')),
      ...pins.filter(p=>explicit.has(p.id)||explicit.has(p.anchor)).map(p=>p.text),
      ...frames.filter(g=>g.keys.every(k=>explicit.has(k))).map(g=>g.name)];
    return structuredClone({token:id(),source:m.id,nodes,edges,pins,notes,frames,ends,positions,text:captions.join('\n')})
  }
  // Keep selection commands local even when a toolbar button owns focus.
  boardTarget(target){
    if(!target?.closest||target.closest('input,textarea,select,[contenteditable]:not([contenteditable="false"]),[role=textbox]'))return false;
    return this.area.contains(target)||this.bar.contains(target)||this.mapShelf.contains(target)
  }
  selectedObjects(){return !!(this.target||this.batch?.size||this.activeFrame)}
  boardShortcut(e){
    if(e.isComposing||e.keyCode===229||e.defaultPrevented||e.altKey||
       !this.boardTarget(e.target)||!this.clipAllowed()||this.commandPicker)return;
    const mod=e.metaKey||e.ctrlKey,k=e.key.toLowerCase();
    if(mod&&(k==='z'||e.ctrlKey&&!e.metaKey&&!e.shiftKey&&k==='y')){
      e.preventDefault();e.stopImmediatePropagation();
      if(!e.repeat){
        if(e.shiftKey||k==='y')this.restore(this.redo,this.undo);
        else this.restore(this.undo,this.redo)
      }
      return
    }
    if(e.shiftKey)return;
    const remove=!mod&&(k==='backspace'||k==='delete');
    if(!remove&&!(mod&&['c','v','x'].includes(k)))return;
    if(k!=='v'&&!this.selectedObjects())return;
    e.stopImmediatePropagation();
    if(e.repeat){e.preventDefault();return}
    if(remove){
      e.preventDefault();this.closeMenu();
      const frame=this.m.frames?.find(g=>g.id===this.activeFrame);
      if(frame)this.breakGroup(frame);
      else if(this.batch)this.removeBatch();
      else this.drop();
      return
    }
    if(k==='v'){
      // Leave the native paste event intact for images and mobile keyboards.
      this.focus();
      const clip=this.p.clip;
      if(clip&&this.desktopToken(clip)){
        e.preventDefault();this.pasteClip(clip)
      }
      return
    }
    if(k==='x'){e.preventDefault();this.cutClip();return}
    // Fall through to the native copy event if the host denies a programmatic copy.
    if(this.copyClip(null,true))e.preventDefault()
  }
  clipHTML(clip){
    const span=this.area.ownerDocument.createElement('span');
    span.dataset.kkCopy=clip.token;span.textContent=clip.text;
    return span.outerHTML
  }
  desktopToken(clip){
    try{return require('electron').clipboard?.readHTML()?.includes('data-kk-copy="'+clip.token+'"')}
    catch{return false}
  }
  writeClip(event,clip){
    const data=event.clipboardData;if(!data)return false;
    event.preventDefault();event.stopPropagation();
    try{
      data.setData('text/plain',clip.text);
      let marked=false;
      try{data.setData('text/html',this.clipHTML(clip));marked=true}catch{}
      try{data.setData('application/x-konzeptkarten',clip.token);marked=true}catch{}
      return marked
    }catch{return false}
  }
  writeSelection(clip){
    // Use the synchronous desktop clipboard only during an explicit shortcut.
    // Nothing is removed until a marker can be written.
    try{
      const api=require('electron').clipboard;
      if(api?.write&&api.readHTML){
        api.write({text:clip.text,html:this.clipHTML(clip)});
        if(this.desktopToken(clip))return true
      }
    }catch{}
    const doc=this.area.ownerDocument;
    let written=false;
    const write=e=>{written=this.writeClip(e,clip);e.stopImmediatePropagation()};
    doc.addEventListener('copy',write,true);
    try{return doc.execCommand('copy')&&written}catch{return false}
    finally{doc.removeEventListener('copy',write,true)}
  }
  copyClip(event,keyboard=false){
    const clip=this.captureClip();if(!clip)return false;
    if(event?!this.writeClip(event,clip):keyboard&&!this.writeSelection(clip))return false;
    this.p.clip=clip;this.focus();
    new Notice(uiText('Kopiert · ⌘ V zum Einfügen'),1400);return true
  }
  cutClip(event){
    const clip=this.captureClip();if(!clip)return;
    const written=event?this.writeClip(event,clip):this.writeSelection(clip);
    if(!written){new Notice(uiText('Zwischenablage nicht verfügbar. Die Auswahl bleibt erhalten.'));return}
    const keys=new Set([...clip.nodes,...clip.edges,...clip.pins].map(t=>t.id));
    this.p.clip=clip;
    this.removeBatch(keys,clip);
    // Only the very first paste into the unchanged source can safely move
    // original IDs, cross-boundary edges, frames and presentation references.
    clip.move={before:this.undo.at(-1),after:JSON.stringify(this.m)};
    new Notice(uiText('Ausgeschnitten · ⌘ V zum Einfügen · ⌘ Z zum Wiederherstellen'),2300)
  }
  moveClip(clip,here){
    const next=structuredClone(clip.move.before);
    const ids=new Set([...clip.nodes,...clip.edges,...clip.pins].map(t=>t.id));
    const area=next.frames?.find(g=>g.area&&clip.frames.some(f=>f.id===g.id));
    const shifted=[...next.nodes.filter(n=>ids.has(n.id)),...next.pins.filter(p=>ids.has(p.id)&&!ids.has(p.anchor))];
    if(area)shifted.unshift(area.area);
    const first=shifted[0],offset=Math.round(clamp(48/this.z,24,90));
    if(first){
      const base=first.anchor?clip.positions.get(first.id):first;
      const dx=here?here.x-base.x:offset,dy=here?here.y-base.y:offset;
      for(const g of next.frames||[])if(g.bounds&&g.keys.every(k=>ids.has(k)))shifted.push(g.bounds);
      for(const item of shifted){item.x+=dx;item.y+=dy}
    }
    validateMap(next);
    this.remember();Object.assign(this.m,next);delete clip.move;
    this.hand=false;this.spotlight=null;this.assignKeys(area?new Set():ids);
    if(area)this.activeFrame=this.lastFrame=area.id;
    this.save();
    const box=area?.area||this.groupBox||this.rect.get(this.sel)||this.pinRects.get(this.sel);
    if(box&&!here)this.reveal(box)
  }
  pasteClip(clip=this.p.clip,duplicate=false,here=null){
    if(!clip||!this.clipAllowed())return;
    if(clip.move&&!duplicate&&clip.source===this.m.id&&clip.move.before===this.undo.at(-1)&&
       clip.move.after===JSON.stringify(this.m)&&!(clip.edges.length===1&&!clip.nodes.length&&this.pickedKeys().size===2))
      return this.moveClip(clip,here);
    const m=this.m,ids=new Map(),add={nodes:[],edges:[],pins:[],notes:[],frames:[]};
    const copy=(kind,old)=>{
      const x=structuredClone(old);x.id=id();delete x.modelKey;
      ids.set(old.id,x.id);add[kind].push(x);return x
    };
    const sel=this.pickedKeys(),targets=[...sel].map(k=>m.nodes.find(n=>n.id===k)).filter(Boolean);
    const edgeOnly=!clip.nodes.length&&clip.edges.length===1&&!clip.frames.length;
    const redirect=edgeOnly&&targets.length===2&&!duplicate;
    if(redirect){
      ids.set(clip.edges[0].a,targets[0].id);ids.set(clip.edges[0].b,targets[1].id)
    }
    for(const old of clip.nodes)copy('nodes',old);
    for(const old of clip.ends){
      if(ids.has(old.id))continue;
      const match=m.nodes.find(n=>n.id===old.id&&clip.source===m.id)||m.nodes.find(n=>n.path===old.path);
      if(match)ids.set(old.id,match.id);else copy('nodes',old)
    }
    const selected=new Set(add.nodes.map(n=>n.id)),byId=new Map(add.nodes.map(n=>[n.id,n]));
    for(const n of add.nodes)delete n.parent;
    for(const old of clip.edges){
      const a=ids.get(old.a),b=ids.get(old.b);
      if(!a||!b||a===b){new Notice(uiText('Zum Einfügen zwei verschiedene Zielknoten auswählen.'));return}
      const e=copy('edges',old);e.a=a;e.b=b;
      if(old.before){if(redirect||!ids.has(old.before))delete e.before;else e.before=ids.get(old.before)}
      if(e.tree&&byId.has(a)&&byId.has(b))byId.get(b).parent=a;
      else if(e.tree){
        e.tree=false;
        e.style={...m.theme?.edge,...e.style,dash:e.style?.dash||m.theme?.edge?.dash||'solid',border:e.style?.border||m.theme?.edge?.border||defaults.edge.border}
      }
      if(redirect){this.resetBend(e);if(old.at!=null)e.at=old.at}
      else if(!byId.has(a)&&!byId.has(b)){
        // A pasted parallel edge needs its own lane, even for hand-drawn originals.
        for(const k of ['c1','c2','fixedBend','bendSpan'])delete e[k]
      }
      selected.add(e.id)
    }
    for(const old of clip.pins){
      const p=copy('pins',old);selected.add(p.id);
      if(old.extraAnchors)p.extraAnchors=old.extraAnchors.map(k=>ids.get(k)).filter(Boolean);
      if(ids.has(old.anchor))p.anchor=ids.get(old.anchor);
      else if(old.anchor&&m.id===clip.source&&items(m).some(o=>o.id===old.anchor))p.anchor=old.anchor;
      else if(old.anchor){Object.assign(p,clip.positions.get(old.id));delete p.anchor}
      if(old.tethers){
        const anchors=new Set([p.anchor,...p.extraAnchors||[]]);
        p.tethers=old.tethers.map(t=>({...t,id:ids.get(t.id)||t.id})).filter(t=>anchors.has(t.id))
      }
    }
    for(const old of clip.notes)if(ids.has(old.anchor))copy('notes',old).anchor=ids.get(old.anchor);
    for(const old of clip.frames){
      const g=copy('frames',old);g.keys=old.keys.map(k=>ids.get(k));
      if(g.keys.some(k=>!k))return;
    }
    const area=add.frames.find(g=>g.area);
    let dx=0,dy=0;
    const anchors=[...add.nodes,...add.pins.filter(p=>!p.anchor),...add.frames.filter(g=>g.area).map(g=>g.area)];
    const positions=anchors.length?anchors:add.pins;
    if(positions.length){
      const first=positions[0],margin=48/this.z;
      const offscreen=first.x*this.z+this.ox<0||first.y*this.z+this.oy<0||
        first.x*this.z+this.ox>this.area.clientWidth-60||first.y*this.z+this.oy>this.area.clientHeight-60;
      if(anchors.length&&(clip.source!==m.id||offscreen)&&!duplicate){
        dx=Math.round((this.area.clientWidth*.4-this.ox)/this.z-first.x);
        dy=Math.round((this.area.clientHeight*.4-this.oy)/this.z-first.y)
      }else dx=dy=Math.round(clamp(margin,24,90));
      const occupied=new Set([...m.nodes,...m.pins,...(m.frames||[]).map(g=>g.area).filter(Boolean)]
        .map(n=>Math.round(n.x)+','+Math.round(n.y)));
      for(let j=0;j<100&&positions.some(o=>occupied.has(Math.round(o.x+dx)+','+Math.round(o.y+dy)));j++){dx+=32;dy+=32}
    }
    if(here&&anchors.length){
      const first=area?.area||anchors[0];dx=here.x-first.x;dy=here.y-first.y
    }
    for(const obj of anchors){obj.x+=dx;obj.y+=dy}
    for(const p of add.pins)if(p.anchor&&!selected.has(p.anchor)){p.x+=dx;p.y+=dy}
    for(const g of add.frames)if(g.bounds){g.bounds.x+=dx;g.bounds.y+=dy}
    if(!selected.size&&!area)return;
    const next={...m};
    for(const [k,list] of Object.entries(add))if(list.length)next[k]=[...(m[k]||[]),...list];
    validateMap(next);
    this.remember();Object.assign(m,next);delete clip.move;
    this.spotlight=null;this.hand=this.pickSource=false;this.connect=this.binding=this.lastTap=null;
    this.assignKeys(area?new Set():selected);if(area)this.activeFrame=this.lastFrame=area.id;
    this.save();
    const box=area?.area||this.groupBox||this.rect.get(this.sel)||this.pinRects.get(this.sel);
    if(box&&box.w*this.z<this.area.clientWidth-70&&box.h*this.z<this.area.clientHeight-100)this.reveal(box);
    if(add.nodes.length)new Notice(uiText('Kopie mit denselben Markdown-Seiten · Rückgängig mit ⌘ Z'),2300)
  }
  duplicateSelection(){this.pasteClip(this.captureClip(),true)}
  pasteLabel(){
    const t=this.target,s=this.p.clip?.text;
    if(!this.clipAllowed()||!t||!s)return;
    this.remember();t[t.path?'alias':t.a?'label':'text']=s;this.save()
  }

};
