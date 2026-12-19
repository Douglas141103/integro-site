import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';

const read=path=>readFileSync(new URL('../integro-box/'+path,import.meta.url),'utf8');
const html=read('jogar.html');
const gate=read('gate.js').replace(/^import .*;\n/gm,'').replaceAll('await import(','await loadModule(');

test('the entry screen, sign-in, catalog and public page share the same new logo',()=>{
 for(const name of ['index.html','jogar.html','entrar.html','intgem.html','catalog.js']){
  const s=read(name);
  assert.ok(s.includes('assets/abertura/integro-box.webp'));
  assert.doesNotMatch(s,/assets\/(67d3b99686389bbd.png|catalog-v1\/integro-box.webp)/);
 }
 assert.match(read('loading.css'),/prefers-reduced-motion:reduce/);
});

test('progress waits for components and never opens a locked catalog on failure',async()=>{
 for(const fail of [false,true]){
  const dom=new JSDOM(html,{url:'https://example.test/integro-box/jogar.html?jogo=acertei',runScripts:'outside-only'});
  const w=dom.window,d=w.document,section=d.getElementById('boxGate'),bar=section.querySelector('[role=progressbar]');
  const history=[0],original=bar.setAttribute.bind(bar);
  bar.setAttribute=(k,v)=>{if(k==='aria-valuenow')history.push(Number(v));original(k,v)};
  let notify,release;
  const waiting=new Promise(r=>notify=r);
  w.requireFamily=async()=>({id:'test'});
  w.supabase={auth:{onAuthStateChange(){}}};
  w.matchMedia=()=>({matches:true});
  w.loadModule=async()=>new Proxy({},{get:(t,k)=>k==='then'?undefined:()=>{}});
  d.body.append=s=>{
   if(s.src.includes('catalog.js')){
    release=fail?s.onerror:s.onload;
    notify();
   }else queueMicrotask(s.onload);
  };
  try{
   const pending=w.eval('(async()=>{'+gate+'})()');
   await Promise.race([waiting,pending]);
   assert.equal(typeof release,'function');
   assert.ok(history.at(-1)>90&&history.at(-1)<100);
   const percent=history.at(-1);
   await new Promise(r=>setTimeout(r,20));
   assert.equal(history.at(-1),percent);
   assert.ok(d.body.classList.contains('box-locked'));
   assert.equal(section.querySelector('.ib-percent').textContent,percent+'%');
   release();await pending;
   assert.ok(history.every((p,i)=>!i||p>history[i-1]));
   assert.equal(d.body.classList.contains('box-locked'),fail);
   if(fail){
    assert.equal(section.dataset.state,'error');
    assert.notEqual(history.at(-1),100);
    const retry=d.getElementById('boxRetry');
    assert.equal(retry.hidden,false);assert.equal(retry.search,'?jogo=acertei');
   }else{
    assert.equal(history.at(-1),100);
    assert.equal(section.hidden,true);
    assert.equal(section.dataset.state,'ready');
   }
  }finally{w.close()}
 }
});
