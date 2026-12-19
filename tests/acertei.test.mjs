import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';
import {answer,target,readRound,grade,question,packs} from '../integro-box/acertei/rules.mjs';
import {choreography} from '../integro-box/acertei/view.mjs';
const read=p=>readFileSync(new URL('../integro-box/'+p,import.meta.url),'utf8');
test('80 distinct physics recordings, valid objects, exact counts and reveal grids',async()=>{
 const ids=new Set(),data=new Set(),modes=new Set(),shapes=new Set();
 for(let p=0;p<8;p++){
  const {default:levels}=await import('../integro-box/acertei/rounds/'+p+'.mjs');
  assert.equal(levels.length,10);
  for(const r of levels){
   const n=answer(r),ani=choreography(r),at=readRound(r);
   assert.equal(r.n,ids.size);ids.add(r.n);data.add(r.data);modes.add(r.mode);
   assert.equal(atob(r.data).length,r.frames*7*r.items.length);
   assert.ok(n>=1&&n<100);assert.ok(question(r).endsWith('?'));
   for(let i=0;i<r.items.length;i++){
    const it=r.items[i];shapes.add(it.type);
    assert.ok(it.color>=0&&it.color<5);
    assert.ok(at(i,0)[1]>5.3);
    const [x,y,z]=at(i,4);
    assert.ok(Math.abs(x)<3&&Math.abs(z)<3&&y>0&&y<5.3);
    for(let f=0;f<r.frames;f++){
     assert.ok(at(i,f/24).every(Number.isFinite));
    }
   }
   const final=ani.frame(4,.2,.45,ani.duration);
   const active=final.items.filter(i=>i.scale>0);
   assert.equal(active.length,n);assert.equal(ani.count(ani.duration),n);
   assert.equal(new Set(active.map(it=>it.point.join(','))).size,n);
   for(const item of active){assert.ok(target(r,item));assert.ok(item.point.every(x=>Math.abs(x)<4.6))}
   assert.equal(grade(n,n).stars,3);
   for(let d=1;d<=70;d++){assert.ok(grade(n,n+d).stars<=grade(n,n+d-1).stars);assert.ok(!grade(n,n+d).exact)}
  }
 }
 assert.equal(ids.size,80);assert.equal(data.size,80);assert.equal(packs.length,8);
 assert.deepEqual([...modes],['all','color','type']);assert.equal(shapes.size,4);
});
test('corrected title and family-gated launcher, lazy loading and exit',async()=>{
 const gate=read('gate.js');
 assert.ok(gate.indexOf('await requireFamily()')<gate.indexOf('acertei/loader.js')&&gate.indexOf('acertei/loader.js')<gate.indexOf('catalog.js'));
 for(const path of ['index.html','catalog.js','acertei/loader.js','acertei/index.html','acertei/game.mjs'])assert.ok(read(path).includes('Acertei ou Chutei?'));
 assert.ok(read('index.html').includes('./jogar.html?jogo=acertei'));
 const dom=new JSDOM('<div id="lobby"><div class="cards"></div></div><button id="brandHome"></button>',{url:'https://example.test/integro-box/jogar.html',runScripts:'outside-only'});
 const w=dom.window;w.BoxStorage=w.localStorage;
 w.eval(read('acertei/loader.js'));w.eval(read('catalog.js'));
 assert.ok(w.BoxCatalog.games.includes('acertei'));
 assert.equal(w.document.querySelectorAll('iframe').length,0);
 w.document.querySelector('#playAcertei').click();await Promise.resolve();
 const frame=w.document.querySelector('iframe');
 assert.match(frame.src,/integro-box\/acertei\/index.html/);
 const close=origin=>w.dispatchEvent(new w.MessageEvent('message',{origin,source:frame.contentWindow,data:{type:'integro-acertei-exit'}}));
 close('https://other.test');assert.ok(frame.isConnected);
 close(w.location.origin);assert.ok(!frame.isConnected);w.BoxAcertei.stop();w.close();
});
