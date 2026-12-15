'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {spawnSync}=require('node:child_process'),assert=require('node:assert/strict');
const {EventEmitter}=require('node:events');
const {context,parse,plan,prompt}=require('../src/actions');
const {ask,apply}=require('../src/chat');
const {JSDOM}=require('jsdom');
const {disk,connect}=require('./vault.js');
const root=fs.mkdtempSync(path.join(os.tmpdir(),'kk-tests-'));
const map={id:'minimal',name:'Beispiel',theme:{},nodes:[
 {id:'x',x:10,y:15,path:'private/A.md',alias:'Knoten A'},
 {id:'y',x:300,y:40,path:'private/B.md',alias:'Knoten B'}],
 edges:[{id:'arc',a:'x',b:'y'}],pins:[{id:'p',text:'SensitivePin',anchor:'arc',x:1,y:2}],
 notes:[{id:'n',anchor:'x',body:['SensitiveNote']}],frames:[]};
async function run(){
 const file=path.join(root,'map-minimal.kmap.json');
 const bytes=JSON.stringify({format:1,revision:6,map,versions:[{secret:'SensitiveHistory'}]});fs.writeFileSync(file,bytes);
 const requests=[['initialize',{protocolVersion:'2025-06-18'}],['notifications/initialized'],['tools/list'],
  ['tools/call',{name:'get_map'}],['tools/call',{name:'find_nodes',arguments:{query:'Knoten B'}}],
  ['tools/call',{name:'get_map',arguments:{path:'other'}}],['tools/call',{name:'delete'}],['invalid']];
 const invoke=(...extra)=>{
  const input=requests.map(([method,params],i)=>JSON.stringify({jsonrpc:'2.0',id:i===1?undefined:i,method,params})).join('\n')+'\n';
  const p=spawnSync(process.execPath,['../scripts/konzeptkarten-mcp.cjs',file,...extra],{input,encoding:'utf8'});
  assert.equal(p.status,0,p.stderr);return p.stdout.trim().split('\n').map(l=>JSON.parse(l))
 };
 const responses=invoke();
 assert.equal(responses.length,7);assert.equal(responses[0].result.protocolVersion,'2025-06-18');
 assert(responses[1].result.tools.every(t=>t.annotations.readOnlyHint));assert(!/Sensitive|private|\.md/.test(JSON.stringify(responses)));
 assert.equal(JSON.parse(responses[3].result.content[0].text).nodes.length,1);assert(responses[4].result.isError&&responses[5].result.isError);
 assert.equal(responses[6].error.code,-32601);assert(JSON.stringify(invoke('--notes')).includes('SensitivePin'));
 assert.equal(fs.readFileSync(file,'utf8'),bytes);
 console.log('PASS MCP: real stdio client, initialization, tool list, map read, search, optional notes, file scope and no mutations');
 const dom=new JSDOM('<main/>');global.window=dom.window;global.document=window.document;
 const views=[],store=disk({active:'minimal',maps:[map]}),pages=new Map();
 class TFile{constructor(path){this.path=path}}
 class Dummy{}
 class Plugin{constructor(){this.app=app}registerView(k,f){this.factory=f}registerEvent(){}addCommand(){}addRibbonIcon(){}}
 class ItemView{constructor(){this.app=app;this.contentEl=document.querySelector('main')}registerDomEvent(t,k,f,c){t.addEventListener(k,f,c)}}
 class Menu{
   constructor(){this.items=[];Menu.last=this}
   addItem(fn){const i={};for(const k of ['setIcon','setTitle','setDisabled','setChecked','onClick'])i[k]=v=>{i[k+'Value']=v;return i};fn(i);this.items.push(i)}
   addSeparator(){}showAtMouseEvent(e){this.event=e}showAtPosition(){}
 }
 const app={vault:{on(){},getAbstractFileByPath:p=>pages.get(p),createFolder:async p=>pages.set(p,{}),
  create:async p=>{const f=new TFile(p);pages.set(p,f);return f}},workspace:{getLeavesOfType:()=>views}};
 connect(app,store);
 const mod={},api={};
 new Function('module','require','api',fs.readFileSync('../main.js','utf8')+'\nObject.assign(api,{modelSource,compileModel})')(mod,()=>({ItemView,Plugin,TFile,Notice:Dummy,Modal:Dummy,FuzzySuggestModal:Dummy,Menu}),api);
 const p=new mod.exports();await p.onload();const v=p.factory();views.push({view:v});await v.onOpen();
 const grid=()=>{
  v.area.oncontextmenu({target:v.area,clientX:240,clientY:120,preventDefault(){},stopPropagation(){}});
  return text=>Menu.last.items.find(i=>i.setTitleValue===text)
 };
 assert(grid()('Hier einfügen').setDisabledValue);
 grid()('Punktraster').onClickValue();assert(v.m.theme.plain);
 grid()('Neue Knoten automatisch anordnen').onClickValue();assert(v.m.autoLayout);
 v.select(v.m.nodes[0]);v.copyClip();assert(!grid()('Hier einfügen').setDisabledValue);
 const pt=v.worldPoint({clientX:240,clientY:120});grid()('Hier einfügen').onClickValue();
 assert.equal(v.node.x,pt.x);assert.equal(v.node.y,pt.y);
 v.restore(v.undo,v.redo);assert.equal(v.m.nodes.length,2);
 grid()('Alle Äste einklappen');await p.pending;
 console.log('PASS grid menu: native actions, toggles, cursor-based paste, undo');
 const session=api.modelSource(v.m),brief=context(v.m,session,new Set(['x']),false);
 assert(!/private|Sensitive/.test(JSON.stringify(brief)));assert.equal(brief.selected[0],'n1');
 assert.throws(()=>prompt(brief,[],'x'.repeat(60000),'read'));
 for(const changes of [[{op:'delete',id:'n1',text:'ok'}],[{op:'node',id:'foo',text:'../escape'}],
  [{op:'edge',id:'test',from:'n1',to:'missing',text:'x'}],[{op:'move',id:'n1',x:1e10,y:1}],
  [{op:'color',id:'n1',value:'url(javascript:foo)'}],[{op:'note',id:'t',anchor:'n1',text:'overwrite'}]]){
   assert.throws(()=>plan(session,changes,api.compileModel,app.vault))
 }
 assert.throws(()=>parse('not json','edit'));assert.throws(()=>parse(JSON.stringify({answer:'x',changes:Array(25).fill({})}),'edit'));
 const safe=plan(session,[{op:'rename',id:'e1',text:'a | {} \nother = fake'}],api.compileModel,app.vault);
 assert.equal(api.compileModel(session,safe.source,app.vault).map.nodes.length,2);
 console.log('PASS AI validator: data minimization, malformed and oversized replies, injection, file traversal, forbidden operations');
 v.openLab('ai');const s=v.chat;assert.equal(s.mode,'read');
 assert(prompt(brief,[],'Frage','read').includes('natürlichen Sätzen'));
 assert(v.side.querySelector('.kk-chatsettings').hidden);
 const enter=(target,extras={})=>{
   const e=new window.KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true,...extras});
   target.dispatchEvent(e);return e
 };
 const input=()=>v.side.querySelector('.kk-question');
 const intercept=e=>{if(e.metaKey||e.ctrlKey)e.stopImmediatePropagation()};
 document.addEventListener('keydown',intercept,true);
 assert(!enter(input()).defaultPrevented);
 assert(!enter(input(),{metaKey:true,isComposing:true}).defaultPrevented);
 assert(enter(input(),{metaKey:true}).defaultPrevented);
 assert(s.info.includes('Gib zuerst'));assert(!s.abort);
 assert(enter(input(),{ctrlKey:true}).defaultPrevented);
 assert(!s.abort);assert.equal(s.messages.length,0);
 // Route a typed request through the real key handler, with no network access.
 s.service='api';s.secret='';v.inspector();input().value='Test';
 assert(enter(input(),{metaKey:true}).defaultPrevented);
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(s.messages.length,1);assert.equal(s.question,'Test');assert(s.info.includes('API-Schlüssel'));
 document.removeEventListener('keydown',intercept,true);
 s.messages=[];s.question='';s.service='codex';v.inspector();
 console.log('PASS chat shortcuts: host capture, native Enter, IME, empty request and single submit');
 const change={op:'rename',id:'n1',text:'Neuer Titel'};
 const transport={codex:async()=>JSON.stringify({answer:'<img src=x>',changes:[change]})};
 s.question='Frage';await ask(v,s,api,transport);assert.equal(v.m.nodes[0].alias,'Knoten A');assert(!s.pending);
 assert(!v.side.querySelector('img'));
 s.mode='review';s.question='Vorschlag';await ask(v,s,api,transport);assert(s.pending);assert.equal(v.m.nodes[0].alias,'Knoten A');
 await apply(v,s);assert.equal(v.m.nodes[0].alias,change.text);assert.equal(v.m.nodes[0].path,'private/A.md');
 s.question='Stale';await ask(v,s,api,transport);v.remember();v.m.name='Neu';v.save();await apply(v,s);
 assert(!s.pending);assert(s.info.includes('geändert'));await p.pending;
 s.mode='edit';s.question='Ergänzen';
 await ask(v,s,api,{codex:async()=>JSON.stringify({answer:'Zusatz',changes:[
   {op:'node',id:'neu',text:'Begriff'},{op:'edge',id:'neu2',from:'n1',to:'neu',text:'umfasst'},
   {op:'pin',id:'neu3',anchor:'neu2',text:'Beispiel'}]})});
 assert.equal(v.m.nodes.length,3,s.info);assert.equal(v.m.pins.at(-1).anchor,v.m.edges.at(-1).id);assert(pages.has('Konzeptnotizen/Begriff.md'));
 v.restore(v.undo,v.redo);assert.equal(v.m.nodes.length,2);assert(pages.has('Konzeptnotizen/Begriff.md'));
 v.m.comments=[{id:'com-a',anchor:'x',at:10,author:'PrivateAuthor',text:'Antwort A',replies:[{id:'com-r',text:'Antwort im Thread',author:'PrivateAuthor',at:11}]},{id:'com-b',anchor:'y',at:12,author:'PrivateAuthor',text:'Antwort B'}];
 s.comments=true;s.only=true;s.include=false;v.select(v.m.nodes[0]);s.mode='edit';
 let sent;
 const capture=async raw=>{sent=raw;return JSON.stringify({answer:'ok',changes:[{op:'rename',id:'n2',text:'Falsch'}]})};
 s.question='Erklären';await ask(v,s,api,{codex:capture});
 assert(!/Knoten B|private|Sensitive|Zusatz|PrivateAuthor|Antwort B/.test(sent));assert(sent.includes('Antwort A')&&sent.includes('Antwort im Thread'));assert(s.info.includes('außerhalb'),s.info);
 assert.notEqual(v.m.nodes[1].alias,'Falsch');
 const extra=structuredClone(v.m);extra.id='extra';extra.name='Zusatz';v.p.data.maps.push(extra);
 const canvas={extension:'canvas',path:'x.canvas',basename:'Example',stat:{size:100}};
 app.vault.getFiles=()=>[canvas];app.vault.read=async()=>JSON.stringify({nodes:[{id:'a',text:'Aus Canvas',type:'text'}],edges:[]});
 s.extra=['map:extra','canvas:x.canvas'];s.mode='read';s.question='Vergleiche';
 await ask(v,s,api,{codex:async raw=>{sent=raw;return 'Ergebnis'}});
 assert(sent.includes('Aus Canvas')&&sent.includes('Zusatz'));assert(!sent.includes('SensitiveNote'));
 v.select(v.m.nodes[1]);s.extra=[];s.question='Weiter';
 await ask(v,s,api,{codex:async raw=>{sent=raw;return 'Antwort'}});
 assert(!sent.includes('Ergebnis')&&!sent.includes('Aus Canvas'));assert(sent.includes('Knoten B'));
 console.log('PASS chat scopes: selected data only, write fence, full extra map and Canvas, history reset');
 s.secret='mock-sensitive-credential';await p.save();assert(!JSON.stringify([...store.files]).includes(s.secret));
 v.openLab(null);await v.onClose();p.onunload();dom.window.close();
 console.log('PASS chat: read-only, approve, stale proposal blocked, direct edit and undo, no API key persistence');
 const fake={},providerCode=fs.readFileSync('../src/providers.js','utf8');
 const ssl={request:(url,params,fn)=>{
   assert.equal(url,'https://api.openai.com/v1/responses');assert.equal(params.headers.Authorization,'Bearer mock-key');
   const r=new EventEmitter();r.setTimeout=()=>{};r.end=body=>{
     const b=JSON.parse(body);assert.equal(b.store,false);assert.equal(b.tools.length,0);
     const res=new EventEmitter();res.setEncoding=()=>{};res.statusCode=200;fn(res);
     res.emit('data',JSON.stringify({status:'completed',output:[{content:[{type:'output_text',text:'Antwort'}]}]}));res.emit('end')
   };return r
 }};
 new Function('module','require',providerCode)(fake,k=>k==='node:https'?ssl:require(k));
 assert.equal(await fake.exports.api('probe',new AbortController().signal,'mock-key','gpt-5-mini'),'Antwort');
 assert(fake.exports.flags.includes('--ignore-user-config'));assert(fake.exports.flags.includes('read-only'));
 console.log('PASS provider: HTTPS endpoint, authentication header, no tools, store false, response parsing, Codex flags')
}
run().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>fs.rmSync(root,{recursive:true,force:true}));
