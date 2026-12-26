// Real DOM, gameplay, transforms and geometry; GPU drawing is stubbed.
import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {createRequire} from 'node:module';import vm from 'node:vm';import {JSDOM} from 'jsdom';
import {createSubsoilWorld} from '../integro-box/egg-src/egg-subsoil-world.js';
import {subsoilLavaShape,SUBSOIL_LAVA} from '../integro-box/egg-src/egg-subsoil.js';
import {buildSync} from '../integro-box/egg-src/node_modules/esbuild/lib/main.js';
const require=createRequire(new URL('../integro-box/egg-src/entry.js',import.meta.url)),T=require('three');
test('retired subsoil portal is absent in the scene, help and routes; the event replaces it',()=>{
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
  api.show();tick();state();Object.assign(game.player,{x:-9,y:0,z:-1098,vy:0});tick(10);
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
  key('w');tick(64);key('w',true);assert.equal(state().viradaStars,1);
  assert.equal(game.steal(0),false);assert(!game.inSubsoil());assert(!game.inHeaven());
  key('Escape');const z=game.player.z;tick(35);assert.equal(game.player.z,z);key('Escape');
  Object.assign(game.player,{x:0,z:-1912});tick(10);button.click();tick(10);assert(game.inBase());assert(!game.inVirada());
  api.hide();
 }finally{dom.window.close();}
});

test('essential lava growth stays synchronized with collision when decorative motion is reduced',()=>{
 const group=(p,x=0,y=0,z=0)=>{const g=new T.Group();g.position.set(x,y,z);p.add(g);return g;};
 const mesh=(p,geo,c,x=0,y=0,z=0)=>{const m=new T.Mesh(geo,new T.MeshStandardMaterial({color:c}));m.position.set(x,y,z);p.add(m);return m;};
 const helpers={group,label:(p,text,x,y,z)=>group(p,x,y,z),box:(p,w,h,d,c,x,y,z)=>mesh(p,new T.BoxGeometry(w,h,d),c,x,y,z),cyl:(p,a,b,h,c,x,y,z,n)=>mesh(p,new T.CylinderGeometry(a,b,h,n),c,x,y,z),ball:(p,r,c,x,y,z)=>mesh(p,new T.SphereGeometry(r,8,6),c,x,y,z),torus:(p,r,t,c,x,y,z)=>mesh(p,new T.TorusGeometry(r,t,6,8),c,x,y,z)};
 const root=new T.Group(),world=createSubsoilWorld({root,entrance:group(root),content:group(root),helpers}),game={inSubsoil:()=>true,time:0,emerging:0};
 const pool=root.getObjectByName('SubsoilLavaLake'),rim=root.getObjectByName('SubsoilLavaRim');
 world.update(game,true);const small=pool.scale.x;game.time=3.6;world.update(game,true);assert(pool.scale.x>small);assert.equal(pool.scale.x,subsoilLavaShape(SUBSOIL_LAVA[0],game.time).rx);assert.equal(rim.scale.x,pool.scale.x+.3);
 const reducedSize=pool.scale.clone();world.update(game,false);assert(pool.scale.equals(reducedSize),'motion preference cannot hide an active collision area');
 root.traverse(n=>{n.geometry?.dispose();n.material?.dispose();});
});
