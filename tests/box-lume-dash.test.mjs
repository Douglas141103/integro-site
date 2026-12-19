import assert from 'node:assert/strict';
import {Round,dirs,key,count,restore,worldOf,perWorld} from '../integro-box/lume/engine.mjs';
for(let l=1;l<=count;l++){
  for(const fps of [30,60,120]){
    const r=new Round(l);
    assert.equal(new Set(r.path.map(p=>key(p.x,p.y))).size,r.path.length);
    r.tick(500);assert.equal(r.time,0);
    for(const i of [0,...r.turns]){
      const p=r.path[i],q=r.path[i+1];
      assert.deepEqual(r.hero,{x:p.x,y:p.y});
      r.input(dirs.findIndex(([x,y])=>p.x+x===q.x&&p.y+y===q.y));
      for(let j=0;r.dir!==-1&&!r.done&&j<500;j++)r.tick(1/fps);
      r.tick(.32);
    }
    assert.equal(r.done,'win');assert.equal(r.gems,r.target);assert.equal(r.stars,3);
    if(fps===60)console.log(l,r.path.length,r.turns.length,(r.cells.size-r.path.length)/2,r.time.toFixed(1));
  }
  const s=new Round(l);s.input(0);s.tick(30);assert.equal(s.done,'caught');
  const t=new Round(l,true);t.input(0);t.tick(30);assert.equal(t.done,'');
}
const combo=new Round(1);for(const dir of [0,1,2,1])combo.input(dir);
combo.tick(1.5);assert.equal(combo.gems,18);assert.equal(combo.dir,-1);
for(let level=3;level<=count;level++){
 const r=new Round(level,true);
 for(const i of [0,...r.turns]){
  const p=r.path[i],q=r.path[i+1];
  const trap=dirs.findIndex(([x,y])=>r.cells.get(key(p.x+x,p.y+y))?.kind==='empty');
  r.input(trap>=0?trap:dirs.findIndex(([x,y])=>p.x+x===q.x&&p.y+y===q.y));
  r.tick(1);
  if(trap>=0){assert.equal(r.done,'thorn');break}
 }
}
console.log('OK')
assert.equal(count,60);
assert.equal(perWorld,6);
assert.equal(worldOf(19),3);
assert.equal(worldOf(60),9);
const times=Object.fromEntries(Array.from({length:18},(_,i)=>[i+1,i+4.1]));
assert.deepEqual(restore({chosen:18,unlocked:18,times,sound:false}),{chosen:19,unlocked:19,times,sound:false});
assert.equal(restore({chosen:18,unlocked:18,times:{17:8}}).chosen,18);
assert.equal(restore({chosen:60,unlocked:60,times:{60:24}}).unlocked,60);
assert.equal(restore(null).unlocked,1);
const shapes=new Set();
for(let level=1;level<=count;level++){
 const r=new Round(level);
 assert.equal(r.path.filter(p=>p.kind==='star').length,3);
 shapes.add(r.path.map(p=>key(p.x,p.y)).join(';'));
}
assert.equal(shapes.size,count);
