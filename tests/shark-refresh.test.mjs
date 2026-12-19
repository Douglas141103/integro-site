import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';
import {createSharkGame} from '../integro-box/shark-src/app.mjs';
import {clean} from '../integro-box/shark-src/rules.mjs';

test('old saves, cosmetics and the home navigation stack survive a shop visit and reopen',()=>{
 const dom=new JSDOM('<section id="sharkApp"></section>',{url:'https://example.test',pretendToBeVisual:true});
 const w=dom.window,key='shark-ocean-v1',p=clean({level:25,xp:84,coins:715,skin:'coral',owned:['coral','crown'],accessories:['crown'],eaten:117,discovered:[0,2,3],position:{x:640,y:40,z:-350}});
 const globals=['window','document','requestAnimationFrame','cancelAnimationFrame'];
 const old=Object.fromEntries(globals.map(k=>[k,globalThis[k]]));
 Object.assign(globalThis,{window:w,document:w.document,requestAnimationFrame:()=>1,cancelAnimationFrame:()=>{}});
 w.BoxStorage=w.localStorage;w.BoxStorage.setItem(key,JSON.stringify(p));
 const app=w.document.querySelector('#sharkApp'),game=createSharkGame(app,()=>{}),click=q=>app.querySelector(q).click();
 try{
  game.open();assert.match(app.querySelector('.sk-rank').textContent,/Navios Esquecidos/);
  click('.sk-dock [data-panel=shop]');click('[data-tab="1"]');
  assert.equal(app.querySelectorAll('.shark-item:not([hidden]) .sk-look').length,5);
  assert.equal(app.querySelector('[data-buy=coral]').disabled,true);
  click('.sk-body [data-panel=cages]');click('[data-back]');assert.equal(game.state().mode,'shop');
  click('[data-back]');assert.equal(game.state().mode,'home');assert.equal(game.state().joints,undefined);
  click('.sk-dock [data-panel=missions]');assert.equal(app.querySelectorAll('.shark-missions>div').length,5);
  click('[data-back]');game.hide();game.open();
  assert.deepEqual(game.state().progress,p);assert.deepEqual(JSON.parse(w.BoxStorage.getItem(key)),p);
 }finally{
  game.stop();w.close();for(const k of globals){if(old[k]===undefined)delete globalThis[k];else globalThis[k]=old[k];}
 }
});
test('the landing page points to a session-checked game link and local graphics',()=>{
 const read=path=>readFileSync(new URL('../integro-box/'+path,import.meta.url),'utf8');
 assert.match(read('index.html'),/href="\.\/jogar\.html\?jogo=shark"/);
 const gate=read('gate.js');
 assert.ok(gate.indexOf('await requireFamily(')>0);
 assert.ok(gate.indexOf('if(!unloaded&&openShark')>gate.indexOf('await requireFamily('));
 for(const file of ['bay.webp','regions.webp','skins.webp','title.svg','nunito.woff2'])assert.ok(read('assets/shark/'+file).length>1000);
});
