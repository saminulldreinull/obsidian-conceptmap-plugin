'use strict';
// Generate a standalone, offline layout check. Only the bundled demo is read.
// node scripts/layout-preview.cjs > layout.html
const fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.resolve(__dirname,'..',f),'utf8');
const fixture={main:read('main.js'),data:JSON.parse(read('tests/demo.json')),mock:read('tests/mock.js'),vault:read('tests/vault.js')};
async function run({main,data,mock,vault}){
 const report=document.querySelector('pre');
 const errors=[],results=[];
 const print=str=>{report.textContent=str};
 const tick=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 const overlap=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
 window.addEventListener('error',e=>errors.push(e.message));
 const lib={};new Function('module',vault)(lib);
 const env={};new Function('module','require',mock)(env,()=>lib.exports);
 await env.exports({main,data});
 const v=window.v;
 const sizes=[[1480,850],[1280,720],[1024,680],[941,480],[850,520],[768,544],[721,600],[720,600],[600,540],[540,420],[430,800],[390,289],[375,667],[320,460],[280,285],[1440,840]];
 const rect=el=>el.getBoundingClientRect();
 const shown=el=>el.getClientRects().length&&getComputedStyle(el).visibility!=='hidden';
 for(const [w,h] of sizes){
  print('Prüfe '+w+' × '+h);
  Object.assign(v.contentEl.style,{width:w+'px',height:h+'px'});
  for(const [type,panel,obj] of [['Knoten',null,v.m.nodes[0]],['Pfeil',null,v.m.edges[0]],['Notes','notes',v.m.nodes[0]],['Suche','findAll',v.m.pins[0]]]){
   v.sel=obj.id;v.panel=panel;v.draw();v.fit();await tick();
   const name=w+'×'+h+' '+type;
   for(const el of [v.bar,v.foot,v.tools]){
    if(!shown(el)){errors.push(name+' fehlt '+el.className);continue}
    const r=rect(el),parent=rect(el.parentElement);
    if(el.scrollWidth>el.clientWidth+1||r.left<parent.left-1||r.right>parent.right+1)
     errors.push(name+' Überlauf '+el.className+' '+el.scrollWidth+'/'+el.clientWidth);
    const buttons=[...el.querySelectorAll('button')].filter(shown);
    if(buttons.some(b=>rect(b).bottom>r.bottom+1))errors.push(name+' Höhe '+el.className);
    if(!buttons.length)errors.push(name+' keine Knöpfe '+el.className)
   }
   if(v.area.clientWidth<120||v.area.clientHeight<85)errors.push(name+' zu wenig Fläche');
   if(shown(v.mini)&&overlap(rect(v.mini),rect(v.foot)))errors.push(name+' Minimap überdeckt Navigation');
   if(type==='Pfeil')for(const grip of v.world.querySelectorAll('.kk-handle')){
    if(shown(grip)&&overlap(rect(grip),rect(v.tools)))errors.push(name+' verdeckter Pfeilgriff')
   }
   results.push(name)
  }
 }
 v.panel=null;v.sel=v.m.nodes[0].id;v.draw();v.fit();
 print(results.length+' Layouts geprüft · '+errors.length+' Auffälligkeiten\n'+errors.join('\n'));
 document.title='Konzeptkarten · '+results.length+' Layouts · '+errors.length+' Auffälligkeiten'
}
const script='('+run.toString()+')('+JSON.stringify(fixture).replaceAll('<','\\u003c')+').catch(e=>document.querySelector("pre").textContent=e.stack)';
process.stdout.write(`<!doctype html><html lang="de"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval'; style-src 'unsafe-inline'; connect-src 'none'; base-uri 'none'; form-action 'none'">
<title>Konzeptkarten · Layoutprüfung</title><style>
body{margin:0;font:14px system-ui}pre{padding:10px;white-space:pre-wrap}main{width:1280px;height:740px}button,input,select{font:inherit}
${read('styles.css')}
</style></head><body><pre>Teste …</pre><main></main><script>${script}</script></body></html>`);
