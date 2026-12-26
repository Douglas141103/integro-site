// Real DOM, gameplay, transforms and geometry; GPU drawing is stubbed.
import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {createRequire} from 'node:module';import vm from 'node:vm';import {JSDOM} from 'jsdom';
import {buildSync} from '../integro-box/egg-src/node_modules/esbuild/lib/main.js';
const require=createRequire(new URL('../integro-box/egg-src/entry.js',import.meta.url)),T=require('three');
test('retired heaven portal is absent in the scene, help and routes; the event replaces it',()=>{
 const dom=new JSDOM(readFileSync(new URL('../integro-box/jogar.html',import.meta.url),'utf8'),{url:'https://example.test/integro-box/jogar.html',pretendToBeVisual:true}),w=dom.window;
 w.HTMLCanvasElement.prototype.getContext=()=>new Proxy({},{get:(o,k)=>o[k]||(()=>{})});w.HTMLCanvasElement.prototype.toDataURL=()=> 'data:image/png;base64,AA';w.scrollTo=()=>{};
 let frame,clock=0,adapter,renderCamera;
 class Renderer{constructor({canvas}={}){this.domElement=canvas||w.document.createElement('canvas');this.shadowMap={};}setPixelRatio(){}setSize(){}dispose(){}forceContextLoss(){}render(s,c){s.updateMatrixWorld(true);c.updateMatrixWorld(true);renderCamera=c;}}
 const exports={},context=vm.createContext({exports,require:id=>id==='three'?{...T,WebGLRenderer:Renderer}:require(id),window:w,document:w.document,localStorage:w.localStorage,performance:{now:()=>clock},devicePixelRatio:1,innerWidth:390,ResizeObserver:class{observe(){}},requestAnimationFrame:cb=>{frame=cb;return 1;},console,setTimeout,clearTimeout});
 const code=buildSync({stdin:{contents:"export {mountEggGame} from './egg-game.js';export {EggAdventure} from './egg-rules.js';",resolveDir:new URL('../integro-box/egg-src/',import.meta.url).pathname},bundle:true,format:'cjs',platform:'node',external:['three'],write:false}).outputFiles[0].text;
 context.module={exports};vm.runInContext(code,context);let game;
 // Capture the instance through an existing read method, only inside this test bundle.
 const proto=context.module.exports.EggAdventure.prototype,original=proto.snapshot;proto.snapshot=function(){game=this;return original.call(this);};
 const api=context.module.exports.mountEggGame({onExit(){},registerAdapter:(_,a)=>(adapter={...a})});
 const key=(k,up=false)=>w.document.getElementById('eggCanvas').dispatchEvent(new w.KeyboardEvent(up?'keyup':'keydown',{key:k,bubbles:true,cancelable:true})),tick=(n=1)=>{for(let i=0;i<n;i++){clock+=1000/60;frame(clock);}},state=()=>w.IntegroOvo.getState();
 try{
  api.show();tick();state();game.save.training=100;Object.assign(game.player,{x:0,y:0,z:-1098,vy:0});tick(10);
  const button=w.document.getElementById('eggInteract');
  assert(button.disabled);assert.equal(game.interact(),false);
  const scene=adapter.scene();assert(!scene.getObjectByName('HeavenInvertedTrack'));assert(!scene.getObjectByName('SubsoilEntranceDoor'));
  w.document.getElementById('eggRoute').click();
  const body=w.document.getElementById('eggSheetBody');
  assert.equal(body.querySelectorAll('.egg-track-card').length,25);
  assert.doesNotMatch(body.textContent,/Porta do Céu|Porta do Subsolo/);assert.match(body.textContent,/Feliz 2027/);
  w.document.getElementById('eggCloseSheet').click();
  w.document.getElementById('eggSettings').click();w.document.querySelector('[data-egg-action="help"]').click();
  assert.doesNotMatch(body.textContent,/Porta do Céu|Porta do Subsolo/);assert.match(body.textContent,/Pavão da Virada/);
  w.document.getElementById('eggCloseSheet').click();
  Object.assign(game.player,{x:-4,z:-5,y:0,vy:0});tick(10);
  assert.match(button.textContent,/Feliz 2027/);button.click();tick(5);assert.equal(state().virada,true);
  assert.equal(w.document.getElementById('eggWorldName').textContent,'Feliz 2027');
  for(const star of [0,-2.8,1.8,3,-1.8,-3,0]){const p=game.viradaGoal();assert.equal(p.x,star);Object.assign(game.player,p);tick(2);}
  Object.assign(game.player,game.viradaGoal());tick(10);assert.equal(state().viradaStars,7);
  button.click();assert.equal(state().sheet,'nest');w.document.querySelector('[data-steal="0"]').click();tick(5);
  assert.equal(state().carrying,26);assert.match(w.document.getElementById('eggTarget').textContent,/Arco de saída/);
  key('w');tick(740);key('w',true);assert(!game.inVirada());assert.equal(game.carrying,26);
  Object.assign(game.player,{x:-5,z:14});tick(10);button.click();assert.equal(game.save.eggs[0].world,26);
  api.hide();
 }finally{dom.window.close();}
});
