// Real DOM, rules, Three geometry and animation. Only GPU drawing is replaced;
// this checks integration and is not a WebGL/browser visual test.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import vm from 'node:vm';
import {NEW_EGG_ITEMS} from '../integro-box/egg-intgem-catalog.mjs';
import {JSDOM} from 'jsdom';
import {buildSync} from '../integro-box/egg-src/node_modules/esbuild/lib/main.js';
const require=createRequire(new URL('../integro-box/egg-src/entry.js',import.meta.url)),T=require('three');
test('mounted Egg runs, jumps, carries eggs, pauses, trains and reloads equipped pets with the real actors',async()=>{
 const dom=new JSDOM(readFileSync(new URL('../integro-box/jogar.html',import.meta.url),'utf8'),{url:'https://example.test/integro-box/jogar.html',pretendToBeVisual:true}),w=dom.window;
 w.HTMLCanvasElement.prototype.getContext=()=>new Proxy({},{get:(o,k)=>o[k]||(()=>{})});w.HTMLCanvasElement.prototype.toDataURL=()=> 'data:image/png;base64,AA';w.scrollTo=()=>{};
 let frame,clock=0,adapter;const errors=[];
 class Renderer{constructor({canvas}={}){this.domElement=canvas||w.document.createElement('canvas');this.shadowMap={};}setPixelRatio(){}setSize(){}dispose(){}forceContextLoss(){}render(s,c){s.updateMatrixWorld(true);c.updateMatrixWorld(true);}}
 const exports={},context=vm.createContext({Date:class extends Date{static now(){return Date.parse('2026-10-28T21:32:00Z');}},exports,require:id=>id==='three'?{...T,WebGLRenderer:Renderer}:require(id),window:w,document:w.document,localStorage:w.localStorage,performance:{now:()=>clock},devicePixelRatio:1,innerWidth:390,ResizeObserver:class{observe(){}},requestAnimationFrame:cb=>{frame=cb;return 1;},console:{...console,error:(...args)=>errors.push(args)},setTimeout,clearTimeout});
 const code=buildSync({entryPoints:[new URL('../integro-box/egg-src/egg-game.js',import.meta.url).pathname],bundle:true,format:'cjs',platform:'node',external:['three'],write:false}).outputFiles[0].text;
 context.module={exports};vm.runInContext(code,context);const api=context.module.exports.mountEggGame({onExit(){},registerAdapter:(_,a)=>(adapter={...a})});
 const key=(k,up=false)=>w.document.getElementById('eggCanvas').dispatchEvent(new w.KeyboardEvent(up?'keyup':'keydown',{key:k,bubbles:true,cancelable:true})),tick=(n=1)=>{for(let i=0;i<n;i++){clock+=1000/60;frame(clock);}},state=()=>w.IntegroOvo.getState();
 try{
  api.show();tick();assert.deepEqual(errors,[]);assert(state().thumbnailCount>80);assert.equal(w.document.getElementById('eggWebglError').hidden,true);
  const shopImages=new Set();
  const collectShopArt=()=>{
   for(const image of w.document.querySelectorAll('#eggSheetBody img.egg-shop-art')){
    const path=image.getAttribute('src');assert.match(path,/^\/integro-box\/assets\/egg-shop-v1\/[a-zA-Z0-9_]+\.webp$/);
    assert.equal(image.getAttribute('loading'),'lazy');shopImages.add(path);
   }
  };
  const openMenuSheet=kind=>{
   w.document.getElementById('eggSettings').click();
   w.document.querySelector(`[data-egg-action="${kind}"]`).click();
  };
  openMenuSheet('shop');
  for(const tab of ['gear','supplies','vehicles','accessories','abilities','decor','intgem','traps','jetpack']){
   w.document.querySelector(`[data-shop-tab="${tab}"]`).click();collectShopArt();
  }
  w.document.querySelector('[data-shop-tab="gear"]').click();
  w.document.getElementById('eggCloseSheet').click();
  for(const sheet of ['house','corral','training']){
   openMenuSheet(sheet);collectShopArt();w.document.getElementById('eggCloseSheet').click();
  }
  assert.equal(shopImages.size,149);
  for(const path of shopImages){
   const bytes=readFileSync(new URL('..'+path,import.meta.url));
   assert.equal(bytes.toString('ascii',8,12),'WEBP');
  }
  const harborBoats=[];adapter.scene().traverse(n=>{if(n.name==='WindHarborSailboat')harborBoats.push(n);});assert.equal(harborBoats.length,4);
  const stationTrains=[];adapter.scene().traverse(n=>{if(n.name==='IntegroArrivingTrain')stationTrains.push(n);});assert.equal(stationTrains.length,2);
  for(const name of ['GalaxyBirthScenery','PopcornCookerScenery','NeonSphinxCycle']){let count=0;adapter.scene().traverse(n=>{if(n.name===name)count++;});assert.equal(count,4);}
  let auroras=0;adapter.scene().traverse(n=>{if(n.name==='BorealAuroraCurtain')auroras++;});assert.equal(auroras,3);
  const surfaces=[],gates=[];adapter.scene().traverse(n=>{if(n.name==='TrackSurface')surfaces.push(n);if(n.name==='TrackGate')gates.push(n);});
  assert.equal(gates.length,23);
  for(const gate of gates){const posts=gate.children.filter(n=>n.geometry?.parameters?.height===4.3);assert.equal(posts.length,2);assert(posts.every(n=>Math.abs(n.position.x)-.21>14.25));}
  const segments=new Map();
  for(const n of surfaces){const b=new T.Box3().setFromObject(n);const key=n.position.z;const ext=segments.get(key)||[Infinity,-Infinity];ext[0]=Math.min(ext[0],b.min.x);ext[1]=Math.max(ext[1],b.max.x);segments.set(key,ext);}
  assert(segments.size>100);for(const [min,max] of segments.values()){assert.equal(min,-14.25);assert.equal(max,14.25);}
  const eventClock=adapter.scene().getObjectByName('WinterEventClock');assert(eventClock);assert.equal(eventClock.userData.time,'06:00:00');
  const barriers=[];adapter.scene().traverse(n=>{if(n.name==='TrackEdgePebble')barriers.push(n);});
  const fissures=[],stones=[];adapter.scene().traverse(n=>{if(n.name==='FlameFissure')fissures.push(n);if(n.name==='RisingFlamingStone')stones.push(n);});assert.equal(fissures.length,gates.length*2);assert.equal(stones.length,12);
  adapter.enter();adapter.applyFlame({id:'shared-test',castAt:1000000,closed:false},1007000);tick();
  const lips=[];adapter.scene().traverse(n=>{if(n.name==='FlameGroundLip')lips.push(n);});
  assert(lips.every(l=>Math.abs(l.position.x)>.4&&l.position.y===0&&l.position.z===0),'room snapshot animates every track in the mounted game');
  adapter.applyFlame({id:'shared-test',castAt:1000000,closed:true},1007000);tick();assert(lips.every(l=>l.position.length()===0));
  const mountains=[];adapter.scene().traverse(n=>{if(n.name==='GrowingMountain')mountains.push(n);});assert.equal(mountains.length,gates.length*2);
  adapter.applyRock({id:'shared-rock',castAt:1000000,closed:false},1001000);tick();assert(mountains.every(m=>m.visible&&m.scale.y<.1));
  adapter.applyRock({id:'shared-rock',castAt:1000000,closed:false},1026000);tick();assert(mountains.every(m=>m.visible&&m.scale.y===1));
  adapter.leave();tick();assert(mountains.every(m=>!m.visible));assert.equal(adapter.state().rock,null);assert.equal(adapter.state().flame,null);
  let oldTrees=0;adapter.scene().traverse(n=>{if(n.name==='TrackEdgeDeadTree')oldTrees++;});assert.equal(oldTrees,0);assert.equal(barriers.length,gates.length*8,'visible pebbles cover both edges of every track');
  for(const barrier of barriers){const o=barrier.userData.obstacle;assert(o.h<=.5);assert.equal(barrier.position.x,o.x);assert.equal(barrier.position.z,o.z);const bounds=new T.Box3().setFromObject(barrier);assert(Math.abs(bounds.max.y-o.h)<.01,'visible height matches jump collision');}
  w.BoxEggCloud={ready:true,dirty(){},ranking:async()=>({mine:{position:5,integros:100,intgem:2},rows:[],total:0,updated_at:new Date().toISOString()})};tick(10);await new Promise(setImmediate);assert.equal(w.document.querySelector('#eggRanking [data-rank-position]').textContent,'5º');
  w.document.getElementById('eggRanking').click();assert.equal(state().sheet,'ranking');assert.match(w.document.getElementById('eggSheetTitle').textContent,/Ranking do Pegue o Ovo/);w.document.querySelector('[data-egg-action="settings"]').click();assert.equal(state().sheet,'settings');const musicToggle=w.document.querySelector('[data-egg-music-enabled]'),musicVolume=w.document.querySelector('[data-egg-music-volume]');assert(musicToggle.checked);musicVolume.value='30';musicVolume.dispatchEvent(new w.Event('input'));assert.equal(state().music.volume,.3);musicToggle.click();assert.equal(state().music.enabled,false);musicToggle.click();w.document.querySelector('[data-egg-action="resume"]').click();
  key('w');tick(220);key('w',true);key('d');tick(20);key('d',true);assert.equal(state().interaction.type,'nest');
  key('e');assert.equal(state().sheet,'nest');w.document.querySelector('[data-steal="0"]').click();tick(15);assert.equal(state().carrying,0);assert.equal(state().music.mode,'chase');
  let actor;adapter.scene().traverse(n=>{if(n.name==='EggExplorer'&&n.userData.actor?.carry.children.length)actor=n.userData.actor;});assert(actor);assert(actor.carryBlend>.8);assert.equal(actor.carry.parent,actor.model.bones.chest);
  key(' ');tick(8);key(' ',true);assert(state().player.y>0);assert.equal(actor.model.current,'jump');
  key('Escape');const frozen=JSON.stringify(state().player);tick(30);assert.equal(JSON.stringify(state().player),frozen);key('Escape');
  w.BoxEggRuntime.raceStart();w.BoxEggRuntime.apply({...w.BoxEggRuntime.save(),accessories:['crown'],equipped:{head:'crown'},creatures:[{id:1,uid:'pet-one',world:0,rarity:'common',mutation:'normal'}],companionId:'pet-one'});tick(20);assert.equal(state().equippedModels,2);assert.equal(state().creatures.length,1);
  key('d');tick(34);key('d',true);key('s');tick(40);key('s',true);key('e');assert.equal(state().mode,'train');tick(40);assert(state().trainXP>0);assert.equal(actor.model.current,'run');
  w.BoxEggCloud={frozen:true};const pose=actor.model.bones.kneeL.quaternion.toArray();tick(20);assert.deepEqual(actor.model.bones.kneeL.quaternion.toArray(),pose);w.BoxEggCloud.frozen=false;
  w.BoxEggRuntime.apply({...w.BoxEggRuntime.save(),vehicles:['skateBreeze','scooterPort'],vehicle:'skateBreeze'});tick(3);
  const joy=w.document.getElementById('eggJoystick'),jump=w.document.getElementById('eggJump'),sprint=w.document.getElementById('eggSprint');
  joy.getBoundingClientRect=()=>({left:0,top:0,width:100,height:100});for(const el of [joy,jump,sprint])el.setPointerCapture=()=>{};
  const pointer=(el,type,id,x=50,y=50)=>{const e=new w.Event(type,{bubbles:true,cancelable:true});Object.assign(e,{pointerId:id,pointerType:'touch',button:0,isPrimary:id===1,clientX:x,clientY:y});el.dispatchEvent(e);};
  pointer(joy,'pointerdown',1,50,10);pointer(sprint,'pointerdown',2);tick(3);const beforeJump=state().player.z;pointer(jump,'pointerdown',3);tick(5);assert(state().player.y>.3);assert(state().player.z<beforeJump-.8);assert.equal(actor.vehicleId,'skateBreeze');
  pointer(jump,'pointercancel',3);pointer(sprint,'pointerup',2);const stillRunning=state().player.z;tick(5);assert(state().player.z<stillRunning,'releasing action fingers preserves joystick');pointer(joy,'pointerup',1);tick(60);const stoppedZ=state().player.z;tick(5);assert.equal(state().player.z,stoppedZ);
  pointer(jump,'pointerdown',4);key('Escape');const pausedY=state().player.y;tick(10);pointer(jump,'pointerdown',5);assert.equal(state().player.y,pausedY);key('Escape');tick(70);
  w.BoxEggRuntime.apply({...w.BoxEggRuntime.save(),coins:1000000});w.document.getElementById('eggSettings').click();w.document.querySelector('[data-egg-action="shop"]').click();assert.equal(w.document.querySelector('[data-shop-tab="winter"]'),null);assert.equal(w.document.getElementById('eggWinterContent'),null);assert(w.document.querySelector('[data-shop-tab="gear"]').classList.contains('selected'));w.document.querySelector('[data-shop-tab="intgem"]').click();assert.equal(w.document.querySelectorAll('.egg-gem-card').length,41);assert(w.document.querySelector('[data-gem-item="egg_station_head"]').disabled);w.document.querySelector('[data-shop-tab="vehicles"]').click();assert.equal(w.document.querySelectorAll('[data-vehicle]').length,2);assert.match(w.document.getElementById('eggSheetTag').textContent,/149 ITENS NO JOGO/);w.document.querySelector('[data-vehicle="scooterPort"]').click();w.document.getElementById('eggCloseSheet').click();tick(2);assert.equal(actor.vehicleId,'scooterPort');
  const premium=NEW_EGG_ITEMS.find(i=>i.id==='egg_station_head');let gemEquipment={head:premium};
  w.BoxIntGem={balance:0,getCatalog:()=>[],getEquipped:()=>gemEquipment,refresh:async()=>{},toggleEquipment:async()=>{gemEquipment={};}};
  w.BoxEggRuntime.apply({...w.BoxEggRuntime.save(),accessories:['crown'],equipped:{head:'crown'}});tick(2);
  w.document.getElementById('eggSettings').click();w.document.querySelector('[data-egg-action="shop"]').click();w.document.querySelector('[data-shop-tab="accessories"]').click();
  assert.equal(w.document.querySelectorAll('[data-equip="clockworkCrown"]').length,0);
  assert.equal(w.document.querySelector('[data-equip="crown"]').textContent,'Equipar');
  w.document.querySelector('[data-equip="crown"]').click();await Promise.resolve();await Promise.resolve();
  assert.equal(w.BoxEggRuntime.save().equipped.head,'crown');assert.equal(gemEquipment.head,undefined);
  assert.equal(w.document.querySelector('[data-equip="crown"]').textContent,'Guardar');w.document.getElementById('eggCloseSheet').click();tick(2);
  let flights=12,flight=null;const jetCalls=[];w.BoxEggCloud.jet=async(action,id)=>{jetCalls.push(action);if(action==='jet_launch'){flights--;flight={id,until:new Date(Date.now()+45000).toISOString()};}if(action==='jet_land')flight=null;return {charges:flights,balance:15,flight,now:new Date().toISOString()};};
  w.document.getElementById('eggSettings').click();w.document.querySelector('[data-egg-action="shop"]').click();w.document.querySelector('[data-shop-tab="jetpack"]').click();await new Promise(r=>setImmediate(r));
  assert.match(w.document.getElementById('eggJetContent').textContent,/15 IntGem/);w.document.querySelectorAll('#eggJetContent button')[1].click();await new Promise(r=>setImmediate(r));tick(90);
  assert.equal(state().jetFlight.id,flight.id);assert.equal(state().player.y,8);assert.equal(actor.vehicleId,null,'vehicle is stowed while flying');assert.equal(actor.jetVisual.root.visible,true);assert.equal(actor.pack.visible,false);assert.equal(flights,11);
  w.document.querySelector('.egg-jet-home').click();tick(240);await new Promise(r=>setImmediate(r));assert.equal(state().jetFlight,null);assert.equal(state().player.y,0);assert.equal(state().player.z,14);assert.equal(actor.jetVisual.root.visible,false);assert.equal(jetCalls.filter(a=>a==='jet_launch').length,1);assert.equal(jetCalls.filter(a=>a==='jet_land').length,1);
  // Modular home is free initially; UI purchases persist and rebuild real Three geometry.
  const house=adapter.scene().getObjectByName('PlayerModularHouse');assert(house);assert(house.getObjectByName('HouseModule:home'));assert.equal(w.BoxEggRuntime.save().house.modules.length,1);
  w.document.getElementById('eggSettings').click();w.document.querySelector('[data-egg-action="house"]').click();assert.equal(w.document.getElementById('eggSheetTitle').textContent,'Minha casa');
  const coins=w.BoxEggRuntime.save().coins;w.document.querySelector('[data-house-type="bedroom"]').click();w.document.querySelector('[data-house-cell="0,0"]').click();assert.equal(w.BoxEggRuntime.save().coins,coins-40000);assert(house.getObjectByName('HouseModule:m1'));assert.equal(JSON.parse(w.localStorage.getItem('integro-box-eggs-v1')).house.modules.length,2);
  w.document.querySelector('[data-house-go]').click();tick(90);assert.equal(state().player.z,31);key('w');tick(35);key('w',true);assert(state().player.z>33&&state().player.z<37,'camera faces entry so forward enters home');const roofs=[];house.traverse(n=>{if(n.name==='ThatchedHouseRoof')roofs.push(n);});assert(roofs.every(n=>!n.visible),'inside reveals furnished rooms');
  w.BoxEggRuntime.apply(w.BoxEggRuntime.save());tick();assert.equal(w.BoxEggRuntime.save().house.modules.length,2);assert(house.getObjectByName('HouseModule:m1'));
  adapter.setPeers([{slot:2,state:{x:2,y:8,z:10,yaw:0,zone:'world',jetpack:true}}]);tick(3);let airbornePeer;adapter.scene().traverse(n=>{if(n.userData.actor?.jetVisual?.root.visible)airbornePeer=n.userData.actor;});assert(airbornePeer,'peers see the flying jetpack');adapter.clearPeers();
  let giftClaimed=false;const giftCalls=[];w.BoxEggCloud.gift=async action=>{giftCalls.push(action);if(action==='gift_claim'){giftClaimed=true;flights+=5;}return{claimed:giftClaimed};};w.BoxEggCloud.traps=async()=>({stock:{mine:1,bear:1},traps:[],hits:[],balance:15});
  tick(10);await new Promise(r=>setImmediate(r));tick(10);assert.equal(state().sheet,'gift');assert.deepEqual(giftCalls,['gift_state']);assert.match(w.document.getElementById('eggGiftContent').textContent,/5 recargas de voo/);
  w.document.querySelector('[data-gift-open]').click();await new Promise(r=>setImmediate(r));assert.equal(flights,16);assert.equal(w.document.querySelector('.egg-jet-button span').textContent,'×16');assert(w.document.querySelector('.egg-gift.is-open'));w.document.querySelector('[data-gift-open]').click();assert.equal(state().sheet,null);
  flights=1;w.document.getElementById('eggSettings').click();w.document.querySelector('[data-egg-action="shop"]').click();w.document.querySelector('[data-shop-tab="jetpack"]').click();await new Promise(r=>setImmediate(r));w.document.querySelectorAll('#eggJetContent button')[1].click();await new Promise(r=>setImmediate(r));tick(90);assert.equal(state().sheet,null,'last charge does not interrupt flight');w.document.querySelector('.egg-jet-home').click();tick(240);await new Promise(r=>setImmediate(r));tick(10);assert.equal(state().sheet,'empty');assert.match(w.document.getElementById('eggEmptyContent').textContent,/Acabou o item/);w.document.querySelector('#eggEmptyContent button').click();assert.equal(state().sheet,'shop');w.document.getElementById('eggCloseSheet').click();
  // A touch on the level bar must purchase level five, charge once and persist it.
  w.BoxEggRuntime.apply({...w.BoxEggRuntime.save(),coins:50000});
  w.document.getElementById('eggSettings').click();w.document.querySelector('[data-egg-action="shop"]').click();w.document.querySelector('[data-shop-tab="gear"]').click();
  for(const [id,base] of [['boots',80],['energy',90],['pen',150]]){
   const before=w.BoxEggRuntime.save();w.BoxEggRuntime.apply({...before,upgrades:{...before.upgrades,[id]:4}});
   const bar=w.document.querySelector('.egg-level-buy[data-buy="'+id+'"]');assert.equal(bar.disabled,false);bar.click();
   const purchased=w.BoxEggRuntime.save();assert.equal(purchased.upgrades[id],5);assert.equal(purchased.coins,before.coins-Math.round(base*2*5**2.4));
   assert.equal(JSON.parse(w.localStorage.getItem('integro-box-eggs-v1')).upgrades[id],5);
  }
  assert(w.document.querySelector('.egg-level-buy[data-buy="energy"]').disabled,'maximum level is not purchased again');
  w.BoxEggRuntime.apply({...w.BoxEggRuntime.save(),coins:0});assert(w.document.querySelector('.egg-level-buy[data-buy="boots"]').disabled);assert.match(w.document.getElementById('eggSheetBody').textContent,/Integros disponíveis insuficientes/);
  w.document.getElementById('eggCloseSheet').click();
  const beforeCredit=state(),oldPosition=JSON.stringify(beforeCredit.player);w.BoxEggRuntime.solidarityCredit(500);assert.equal(state().coins,beforeCredit.coins+500);assert.equal(JSON.stringify(state().player),oldPosition);assert.equal(state().tax.earned,beforeCredit.tax.earned);
  // A long-running egg retains one clock, pauses with the game and releases GPU resources on hatch.
  w.BoxEggRuntime.apply({...w.BoxEggRuntime.save(),incubationVersion:1,creatures:[],eggs:[{id:1,world:20,rarity:'secret',mutation:'normal',remaining:1200}]});tick(1);
  const hatchClock=adapter.scene().getObjectByName('EggHatchClock');assert(hatchClock);assert.equal(hatchClock.userData.time,'20:00');assert.equal(hatchClock.visible,true);
  tick(65);assert.equal(adapter.scene().getObjectByName('EggHatchClock'),hatchClock);assert.equal(hatchClock.userData.time,'19:59');
  key('Escape');const remaining=w.BoxEggRuntime.save().eggs[0].remaining;tick(65);assert.equal(w.BoxEggRuntime.save().eggs[0].remaining,remaining);assert.equal(hatchClock.userData.paused,true);key('Escape');
  const savedEgg=w.BoxEggRuntime.save();w.BoxEggRuntime.apply(savedEgg);tick(1);assert(w.BoxEggRuntime.save().eggs[0].remaining>1198,'reload must not clamp incubation to eight seconds');
  w.BoxEggRuntime.apply({...savedEgg,eggs:[{...savedEgg.eggs[0],remaining:.1}]});const finalClock=adapter.scene().getObjectByName('EggHatchClock');let disposed=0;finalClock.material.addEventListener('dispose',()=>disposed++);finalClock.material.map.addEventListener('dispose',()=>disposed++);tick(10);
  assert.equal(adapter.scene().getObjectByName('EggHatchClock'),undefined);assert.equal(disposed,2);assert.equal(state().creatures.length,1);
  // Real-time expiry continues while the menu pauses the simulation.
  key('Escape');const atEnd=state().player;w.BoxEggRuntime.syncEventClock('2026-10-29T03:32:00Z');tick(2);
  assert.equal(state().event.active,false);assert.equal(state().nestEggs[20].length,3);assert.equal(state().visibleNestEggs[20],3);assert.equal(state().visibleNestEggs.length,state().visited.length);assert.equal(eventClock.userData.time,'00:00:00');assert.equal(eventClock.parent.visible,false);
  const seasonGroups=[];adapter.scene().traverse(n=>{if(n.name==='WinterSeasonDecor')seasonGroups.push(n);});assert(seasonGroups.every(n=>!n.visible));assert.equal(state().player.z,atEnd.z);assert.doesNotMatch(w.document.getElementById('eggSheetBody').textContent,/XXXXX/);key('Escape');
  // Three physical treadmills, purchased loft and paid fusion machine survive reload.
  for(const id of ['normal','gold','galaxy'])assert(adapter.scene().getObjectByName('Treadmill-'+id));
  const loft=adapter.scene().getObjectByName('CorralWalkableFloors'),machine=adapter.scene().getObjectByName('CorralFusionMachine');assert(!loft.getObjectByName('CorralFloor-2'));assert(!machine.visible);
  w.BoxEggRuntime.apply({...w.BoxEggRuntime.save(),coins:300000,creatures:[{uid:'fusion-a',world:0,rarity:'common',mutation:'normal'},{uid:'fusion-b',world:1,rarity:'rare',mutation:'gold'}],eggs:[]});
  w.BoxIntGem={balance:20,getEquipped:()=>({}),refresh:async()=>{}};let fusionCalls=0;
  w.BoxEggCloud={ready:true,dirty(){},fusion:async action=>{assert.equal(action,'fusion_buy');fusionCalls++;w.BoxIntGem.balance-=10;w.BoxEggRuntime.apply({...w.BoxEggRuntime.save(),fusion:{owned:true,charges:10}},{keepPosition:true});}};
  w.document.getElementById('eggSettings').click();w.document.querySelector('[data-egg-action="corral"]').click();
  w.document.querySelector('[data-corral-floor="2"]').click();assert.equal(state().secondFloor,true);assert.equal(state().coins,50000);assert(loft.getObjectByName('CorralFloor-2'));
  assert.match(w.document.querySelector('[data-fusion-pack]').textContent,/10 IntGems/);w.document.querySelector('[data-fusion-pack]').click();await new Promise(setImmediate);assert.equal(fusionCalls,1);assert.equal(state().coins,50000);assert.equal(machine.visible,true);assert.equal(state().fusion.charges,10);assert.equal(w.BoxIntGem.balance,10);
  const expanded=w.BoxEggRuntime.save();expanded.creatures=Array.from({length:26},(_,i)=>({uid:'loft-'+i,world:0,rarity:'common',mutation:'normal'}));w.BoxEggRuntime.apply(expanded);tick(2);let upperActors=0;adapter.scene().traverse(n=>{if(n.userData.actors)upperActors+=n.userData.actors.filter(a=>a.baseY>2).length;});assert.equal(upperActors,26-(3+state().upgrades.pen*2));assert.equal(state().creatures.length,26);w.document.getElementById('eggCloseSheet').click();
  w.BoxEggRuntime.apply({...w.BoxEggRuntime.save(),corralFloors:5,secondFloor:true,coins:9000000,upgrades:{pen:10},decoration:'castle',decorations:['meadow','castle'],creatures:Array.from({length:119},(_,i)=>({uid:'five-'+i,world:0,rarity:'common',mutation:'normal'}))});tick(2);
  assert.equal(loft.children.filter(n=>n.name.startsWith('CorralFloor-')).length,5);assert.equal(loft.children.filter(n=>n.name.startsWith('CorralStairs-')).length,0);assert(loft.getObjectByName('CorralElevatorCabin'));
  const landings=[];loft.traverse(n=>{if(n.name==='CorralLanding')landings.push(n);});assert.equal(landings.length,5);for(const landing of landings){const b=new T.Box3().setFromObject(landing);assert(Math.abs(b.max.y-landing.userData.surfaceY)<1e-5);}
  w.document.getElementById('eggSettings').click();w.document.querySelector('[data-egg-action="corral"]').click();assert.match(w.document.getElementById('eggSheetBody').textContent,/5\/5 ANDARES/);w.document.querySelector('[data-egg-action="corralDesigns"]').click();assert.equal(w.document.querySelectorAll('.egg-corral-preview').length,1);assert.equal(w.document.querySelectorAll('.egg-upgrade .egg-shop-art').length,6);w.document.querySelector('[data-buy="neon"]').click();tick(2);assert.equal(w.BoxEggRuntime.save().decoration,'neon');assert.equal(w.BoxEggRuntime.save().coins,8950000);assert(loft.getObjectByName('CorralDesign-neon'));assert.equal(w.BoxEggRuntime.save().creatures.length,119);w.document.getElementById('eggCloseSheet').click();
  adapter.setPeers([{slot:2,state:{x:2,y:0,z:10,yaw:0,zone:'world'}}]);tick(3);adapter.clearPeers();api.hide();assert.equal(state().active,false);assert.equal(state().music.playing,false);assert(w.localStorage.getItem('integro-box-eggs-v1'));assert.deepEqual(errors,[]);
 }finally{dom.window.close();}
});
