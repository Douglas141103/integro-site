import assert from 'node:assert/strict';
import {levels} from '../integro-box/cruzagrama/levels.mjs';
import {home,analyze,assist,move,valid,initial} from '../integro-box/cruzagrama/engine.mjs';
assert.equal(levels.length,60);
assert.equal(new Set(levels.map(l=>l.name)).size,60);
for(const [index,l] of levels.entries()){
 const target=home(l);
 assert.ok(analyze(l,target)?.win,l.name);
 for(const [word,clue] of l.words){assert.ok(word.length>=3&&clue.length>8)}
 for(const seed of [index+1,100,3000+index]){
  let p=initial(l,seed);
  assert.equal(analyze(l,p).hits.size,0);
  assert.equal(move(l,p,new Set([0]),-12,0),null);
  for(let i=0;i<p.length&&!analyze(l,p).win;i++){p=assist(l,p);assert.ok(valid(l,p));}
  assert.ok(analyze(l,p).win,l.name);
 }
 let p=initial(l,index+1);
 const settled=new Set();
 // Solve with ordinary drags, clearing the path by moving obstructing pieces.
 for(let i=0;i<p.length;i++){
  const [tx,ty,cells]=l.blocks[i];
  const goal=cells.map(([a,b])=>(tx+a)+(ty+b)*32);
  const occupied=analyze(l,p).map;
  for(const j of new Set(goal.map(k=>occupied.get(k)?.i).filter(j=>j!==undefined&&j!==i))){
   assert.ok(!settled.has(j));let q;
   for(let t=0;t<120&&!q;t++){
    const x=t%10,y=Math.floor(t/10);
    if(!l.blocks[j][2].some(([a,b])=>goal.includes(x+a+(y+b)*32)))q=move(l,p,new Set([j]),x-p[j][0],y-p[j][1]);
   }
   assert.ok(q);p=q;
  }
  p=move(l,p,new Set([i]),tx-p[i][0],ty-p[i][1]);assert.ok(p);settled.add(i);
 }
 assert.ok(analyze(l,p).win);
}
console.log('60 grades, '+levels.reduce((s,l)=>s+l.words.length,0)+' pistas, soluções livres e assistidas conferidas');

import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';
const read=f=>readFileSync(new URL('../integro-box/'+f,import.meta.url),'utf8');
const gate=read('gate.js');
assert.match(read('index.html'),/href="\.\/jogar\.html\?jogo=cruzagrama"/);
assert.ok(gate.indexOf('await requireFamily()')<gate.indexOf('cruzagrama/loader.js')&&gate.indexOf('cruzagrama/loader.js')<gate.indexOf('catalog.js'));
assert.match(read('cruzagrama/game.mjs'),/location.replace\('\.\.\/jogar.html\?jogo=cruzagrama'\)/);
const dom=new JSDOM('<div id="lobby"><div class="cards"></div></div><button id="brandHome"></button>',{url:'https://example.test/integro-box/jogar.html',runScripts:'outside-only'});
const w=dom.window;
w.BoxStorage=w.localStorage;
w.eval(read('cruzagrama/loader.js'));
w.eval(read('catalog.js'));
assert.ok(w.BoxCatalog.games.includes('cruzagrama'));
assert.equal(w.document.querySelectorAll('iframe').length,0);
w.document.querySelector('#playCruzagrama').click();
await Promise.resolve();
const frame=w.document.querySelector('iframe');
assert.match(frame.src,/integro-box\/cruzagrama\/index.html/);
const close=origin=>w.dispatchEvent(new w.MessageEvent('message',{origin,source:frame.contentWindow,data:{type:'integro-cruzagrama-exit'}}));
close('https://other.test');assert.ok(frame.isConnected);
close(w.location.origin);assert.ok(!frame.isConnected);
w.BoxCruzagrama.stop();w.close();
