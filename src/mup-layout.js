'use strict';
// MUP stores the top-left corner. Our notes use the top centre and, when
// pinned, an offset relative to the bottom centre of the first anchor.
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
function layoutFor(source,options){
  const bubbles=source.layout?.style==='BUBBLES';
  let ctx;
  if(bubbles&&options.doc?.defaultView?.CanvasRenderingContext2D)
    ctx=options.doc.createElement('canvas').getContext('2d');
  return (idea,t,sticky)=>{
    const a=idea.attr||{},s=a.style||{},style=t.style;
    if(sticky){
      style.span=Number.isFinite(s.width)?clamp(s.width,40,1000):260;
      style.minHeight??=150;
      if(bubbles){
        style.bg??='#fcf0bc';style.fg??='#2c2e33';style.pad??=8;
        style.size??=14;style.radius??=8;style.align??='left';style.mup=true
      }
      t.x+=style.span/2;
      return
    }
    if(!bubbles||a.icon||a.image||a.attachment)return;
    const root=a.kind==='root',pad=({XS:4,S:8,M:12,L:16,XL:24})[s.padding]??16;
    const size=style.size??14;
    const measured=options.measurements?.get(String(idea.id));
    const max=264-2*pad;
    let width=0,lines=0;
    if(ctx)ctx.font=(style.bold?'bold ':'')+size+'px Inter, sans-serif';
    const measure=str=>ctx?ctx.measureText(str).width:str.length*size*.55;
    for(const line of String(idea.title||' ').split('\n')){
      const w=measure(line);
      width=Math.max(width,w);
      lines+=Math.max(1,Math.ceil(w/max))
    }
    // A cached measurement is the content box, excluding padding and border.
    const inset=2*(pad+1);
    // Explicit Bubbles dimensions include padding but exclude the 1px border.
    if(style.span!=null)style.span=clamp(style.span+2,40,1000);
    if(style.minHeight!=null)style.minHeight=clamp(style.minHeight+2,32,800);
    style.span??=clamp((measured?.width??Math.min(max,Math.ceil(width)+1))+inset,40,1000);
    style.minHeight??=clamp((measured?.height??lines*size*1.2)+inset,32,800);
    style.bg??=root?'#2c2e33':'#ffffff';
    if(!s.color){
      const [r,g,b]=style.bg.slice(1).match(/../g).map(k=>parseInt(k,16)/255)
        .map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);
      style.fg=.2126*r+.7152*g+.0722*b<.18?'#ffffff':'#2c2e33'
    }
    style.pad=pad;style.size=size;style.bold??=false;
    style.width??=s.borderColor?1:0;
    style.radius=s.cornerRadius==='Rnd'?Math.min(55,style.minHeight/2):12;
    style.mup=true
  }
}
module.exports=layoutFor;
