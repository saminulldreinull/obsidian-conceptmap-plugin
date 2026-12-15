'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const api={};
class Stub{}
new Function('require','module','api',fs.readFileSync('../main.js','utf8')+'\nObject.assign(api,{curve,minus,vectors})')(
 ()=>({Modal:Stub,ItemView:Stub,Plugin:Stub,FuzzySuggestModal:Stub}),{},api);
const {curve,minus,vectors}=api;
const map={theme:{}};
const rect=(x,y)=>({x,y,w:212,h:68,radius:14});
const pair=(x,y)=>new Map([['a',rect(0,0)],['b',rect(x,y)]]);
const norm=p=>Math.hypot(p.x,p.y);
function aligned(a,b){
 assert(a.x*b.x+a.y*b.y>0,JSON.stringify({a,b}));
 assert(Math.abs(a.x*b.y-a.y*b.x)<1e-6*norm(a)*norm(b))
}
// Verify the actual painted SVG, independently of the hit-test interpolation.
function inspect(c){
 const tokens=c.shaft.split(' '),pt=()=>({x:Number(tokens.shift()),y:Number(tokens.shift())});
 assert.equal(tokens.shift(),'M');
 let prev=pt(),axis=vectors[c.start];
 for(const [end,base,side,head] of [[prev,c.p,c.start,c.headA],[{x:+tokens.at(-2),y:+tokens.at(-1)},c.q,c.end,c.headB]]){
  const n=vectors[side],d=head?c.length+c.neck:0;
  assert(norm(minus(minus(end,base),{x:d*n.x,y:d*n.y}))<1e-6)
 }
 while(tokens.length){
  const kind=tokens.shift();
  assert(['C','L'].includes(kind));
  const first=pt(),last=kind==='C'?pt():prev,end=kind==='C'?pt():first;
  if(kind==='L'&&norm(minus(first,prev))<1e-8)continue;
  aligned(axis,minus(first,prev));
  axis=minus(end,last);prev=end
 }
 const n=vectors[c.end];aligned(axis,{x:-n.x,y:-n.y})
}
let trials=0;
for(const [x,y] of [[74,147],[227,104],[404,156],[316,286],[452,110],[105,350],[280,50],[211,105],[0,200],[500,0]])
for(const sx of [1,-1])for(const sy of [1,-1])for(const ends of ['both','end','start','none'])
for(const route of ['straight','curve'])for(const dash of ['solid','dash']){
 const edge={a:'a',b:'b',style:{ends,route,dash}},boxes=pair(sx*x,sy*y);
 const c=curve(map,edge,boxes);
 inspect(c);
 let last=c.p;
 for(let i=1;i<=128;i++){
  const p=c.at(i/128);
  assert((p.x-last.x)*sx>=-1e-6&&(p.y-last.y)*sy>=-1e-6,JSON.stringify({edge,x,y,last,p}));
  last=p
 }
 const bent={...edge,bendSpan:minus(c.q,c.p),c1:{x:16,y:42},c2:{x:-7,y:56}};
 const snapshot=JSON.stringify(bent);
 inspect(curve(map,bent,boxes));
 const moved=pair(sx*(x+850),sy*(y+450));
 const auto=curve(map,edge,moved),faded=curve(map,bent,moved);
 assert.equal(faded.shaft,auto.shaft);
 assert.equal(curve(map,bent,boxes).shaft,curve(map,JSON.parse(snapshot),boxes).shaft);
 assert.notEqual(curve(map,{...bent,fixedBend:true},moved).shaft,auto.shaft);
 assert.equal(JSON.stringify(bent),snapshot);
 trials++
}
console.log('PASS '+trials+' connector cases: no reversal, tangent joins, arrow trim, manual bend, move, restore, locked bend');
