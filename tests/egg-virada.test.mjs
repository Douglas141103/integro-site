import test from 'node:test';
import assert from 'node:assert/strict';
import {EggAdventure,NESTS,CORRAL,PLAYABLE,WORLDS} from '../integro-box/egg-src/egg-rules.js';
import {STARS,START_LINE,VIRADA} from '../integro-box/egg-src/egg-virada.js';
function approach(g,q,done=()=>Math.hypot(g.player.x-q.x,g.player.z-q.z)<.4){
 for(let i=0;i<900&&!done();i++){
   const x=q.x-g.player.x,z=q.z-g.player.z,len=Math.hypot(x,z);
   g.update(.02,{x:x/len,z:z/len});
 }
 assert(done(),JSON.stringify({player:g.player,goal:q,stars:g.viradaStars}));
}
test('start line clears the elevator at every upgrade and preserves chosen pace outside the pen',()=>{
 for(const floors of [1,2,5]){
  const g=new EggAdventure({version:4,corralFloors:floors,training:80});
  assert(g.inBase());assert(!g.corralWalking());assert(!g.elevatorFloor());
  assert.deepEqual(g.player,START_LINE);g.update(.02,{z:-1});
  assert(Math.abs(g.motionSpeed-g.speed())<1e-6);
  assert(g.setPace(5));g.update(.02,{z:-1});assert(Math.abs(g.motionSpeed-g.speed()/5)<1e-6);
  Object.assign(g.player,CORRAL);g.update(.02,{z:-1});assert(Math.abs(g.motionSpeed-(floors>1?7:9))<1e-6);
  assert.equal(g.interaction().type,'corral');
 }
});
test('closed gates stay closed and the list contains only playable areas',()=>{
 const g=new EggAdventure();
 assert.deepEqual(PLAYABLE,[...Array(23).keys(),25,26]);
 for(const x of [0,-9]){Object.assign(g.player,{x,z:-1098});assert(!g.interact());g.movePlayer(0,-500);assert.equal(g.zone(),22);}
 assert.equal(WORLDS[26].kind,'peacock');
 Object.assign(g.player,VIRADA.gate);g.raceMode=true;assert(!g.interact());g.raceMode=false;
 g.player.y=1;assert(!g.interact());g.player.y=0;g.carrying=0;assert(!g.interact());
});
test('seven distinct stars open the nest; beginners and trained runners can escape, deliver and hatch',()=>{
 for(const training of [0,80,600]){
  const g=new EggAdventure({version:4,training});
  assert.equal(g.interact(),'viradaEnter');assert(g.inVirada());assert.equal(g.zone(),26);
  assert.equal(g.startJetFlight('fake'),false);
  for(const [i,s] of STARS.entries()){
   approach(g,s);g.update(.05);assert.equal(g.viradaStars,i+1);
  }
  approach(g,VIRADA.nest);assert.equal(g.interact(),'nest');
  assert(g.steal(1));const chosen={...g.carriedEgg};
  approach(g,VIRADA.exit,()=>!g.inVirada());assert.equal(g.carrying,26);assert.deepEqual(g.carriedEgg,chosen);
  approach(g,CORRAL,()=>g.interaction().type==='deposit');assert.equal(g.interact(),'deposit');
  g.interact();assert.equal(g.save.eggs.length,1);assert.equal(g.save.eggs[0].world,26);
  g.save.eggs[0].remaining=.01;g.update(.02);
  const reloaded=new EggAdventure(JSON.parse(JSON.stringify(g.save)));
  assert.equal(reloaded.save.creatures[0].world,26);assert.equal(reloaded.save.creatures[0].rarity,chosen.rarity);assert(reloaded.save.seen[26]);
 }
});
test('no shortcuts, pause, catch, second attempt and dropped egg recovery',()=>{
 const g=new EggAdventure();g.interact();
 Object.assign(g.player,VIRADA.nest);assert(!g.steal(0));assert.equal(g.interaction().type,'walk');
 for(const p of STARS){Object.assign(g.player,p);g.update(.02);}
 Object.assign(g.player,VIRADA.nest);assert(g.steal(0));assert(g.dropCarriedEgg());
 assert.equal(g.viradaGoal(),g.droppedEgg);g.time+=2;assert.equal(g.interact(),'pickup');
 for(let i=0;i<200;i++)g.update(0);assert.equal(g.carrying,26);
 for(let i=0;i<100;i++)g.update(.05);
 assert.equal(g.carrying,null);assert.equal(g.save.caught,1);assert.deepEqual(g.player,START_LINE);
 assert.equal(g.interact(),'viradaEnter');assert.equal(g.viradaStars,0);
 Object.assign(g.player,VIRADA.exit);assert.equal(g.interact(),'viradaExit');assert(g.inBase());
});
test('earlier creatures and eggs survive the new event with original IDs and values',()=>{
 const g=new EggAdventure({version:4,contentVersion:26,creatures:[{world:23,uid:'sky',rarity:'common'},{world:24,uid:'magma',rarity:'common'}],eggs:[{world:25,rarity:'rare',remaining:120}]});
 assert.deepEqual(g.save.creatures.map(c=>c.world),[23,24]);assert.equal(g.save.eggs[0].world,25);
 assert.equal(g.saleValue(23),85000);assert.equal(g.saleValue(24),100000);assert.equal(g.saleValue(25),110000);assert.equal(g.saleValue(26),2027);
});
