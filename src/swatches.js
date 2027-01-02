'use strict';
// Columns follow one hue from tint to ink in both colour pickers.
const tones=[
 ['#ffffff','#eff1f3','#ddf3e8','#d6f1f0','#e5efff','#ebe2fe','#f9dfe7','#fce0d4','#fff0b5'],
 ['#acb3bc','#677685','#5baf84','#3baaa6','#548cd6','#9a7bdd','#db7398','#e8603c','#e9b33f'],
 ['#191a1c','#193447','#336147','#155a55','#2754a5','#53378c','#963852','#983c22','#795114']
];
function render(host,label,initial,choose,{btn,luminance}){
 host.setAttribute('role','group');host.setAttribute('aria-label',label);
 const buttons=[];
 for(const [index,value] of tones.flat().entries()){
  const b=btn(host,'',()=>choose(value),label+' · '+value.toUpperCase());
  b.style.backgroundColor=value;b.dataset.hex=value;
  b.style.setProperty('--swatch-ink',luminance(value)>.179?'#000':'#fff');
  b.setAttribute('aria-label',b.title);buttons.push(b);
  b.onkeydown=e=>{
   if(e.altKey||e.ctrlKey||e.metaKey||e.isComposing)return;
   const cols=tones[0].length;
   const pos={ArrowLeft:index-1,ArrowRight:index+1,ArrowDown:index+cols,ArrowUp:index-cols,Home:0,End:buttons.length-1}[e.key];
   if(typeof pos!=='number')return;
   e.preventDefault();e.stopPropagation();
   if(buttons[pos]){for(const swatch of buttons)swatch.tabIndex=-1;buttons[pos].tabIndex=0;buttons[pos].focus()}
  }
 }
 const mark=current=>{
  let active;
  for(const b of buttons){
   const on=b.dataset.hex===current?.toLowerCase();
   b.setAttribute('aria-pressed',String(on));b.tabIndex=-1;
   if(on)active=b
  }
  (active||buttons[0]).tabIndex=0
 };
 mark(initial);return mark
}
module.exports={render};
