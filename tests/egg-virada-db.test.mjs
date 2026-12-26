import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
import {intgemDatabase} from './intgem-db-fixture.mjs';
import {EggAdventure} from '../integro-box/egg-src/egg-rules.js';
const migration=async name=>readFile(new URL('../supabase/migrations/'+name,import.meta.url),'utf8');
test('Feliz 2027 saves the new species, preserves older IDs and protects against stale clients',async()=>{
 const {db,run}=await intgemDatabase();try{
  for(const file of ['20261020233803_egg_room_traps.sql','20261020235725_egg_jetpack.sql','20261021001638_egg_welcome_gift.sql','20261021014434_egg_income_tax_luxury.sql','20261023004052_egg_winter_2026.sql','20261103195438_egg_flaming_stones.sql','20261103201639_egg_shared_flame.sql','20261103204608_egg_grande_pedregulho.sql','20261104220216_egg_corral_progression_fusion.sql','20261111215656_egg_five_floor_corrals.sql','20261111223646_egg_modular_player_house.sql']){if(file==='20261111215656_egg_five_floor_corrals.sql')await db.exec(`do $$declare f text;begin f:=pg_get_functiondef('public.box_egg(text,integer,jsonb,uuid,integer,uuid,text,text,integer)'::regprocedure);f:=replace(f,'''vehicles'',12)', '''vehicles'',12,''event'',null)');execute f;end $$;`);await db.exec(await migration(file));}
  const wealth=(await migration('20261023043009_egg_six_minute_redistribution.sql')).split('create or replace function private.egg_economic_wealth')[1].split('revoke all on function private.egg_economic_wealth')[0];
  await db.exec('create or replace function private.egg_economic_wealth'+wealth);
  await db.exec(await migration('20261113205038_egg_triple_track_width.sql'));
  await db.exec(await migration('20261113210051_egg_heaven_bonus.sql'));
  await db.exec(await migration('20261113212115_egg_subsoil_bonus.sql'));
  await db.exec(await migration('20261113213317_egg_subsoil_guardian.sql'));
  await db.exec(await migration('20261116212609_egg_egypt_pyramid.sql'));
  const apply=async()=>db.exec(await migration('20261226170222_egg_virada_2027.sql'));
  await apply();await apply();
  assert.equal((await run(1,"select public.box_egg('capabilities') r")).worlds,27);
  const g=new EggAdventure();g.save.upgrades.pen=2;
  const save=(data,rev)=>run(1,"select public.box_egg('save',p_data=>$1,p_revision=>$2) r",[data,rev]);
  g.save.eggs=[23,24,25,26].map((world,i)=>({id:i+1,world,rarity:'common',mutation:'normal',remaining:40}));
  const saved=await save(g.save,0);assert.equal(saved.revision,1,JSON.stringify(saved));
  const loaded=await run(1,"select public.box_egg('load') r");
  assert.deepEqual(loaded.save.eggs.map(e=>e.world),[23,24,25,26]);
  assert.equal((await save({...g.save,eggs:[],contentVersion:26},1)).error,'progression_update_required');
  const pet={uid:'peacock',world:26,rarity:'rare',mutation:'gold'};
  g.save.eggs.pop();g.save.creatures=[pet];assert.equal((await save(g.save,1)).revision,2);
  assert.equal((await save({...g.save,creatures:[{...pet,world:27}]},2)).error,'invalid_save');
  const rate=(await db.query('select private.egg_fusion_rate($1)::float8 rate',[pet])).rows[0].rate;
  assert(Math.abs(rate-g.baseCreatureIncomeRate(pet))<1e-8);
  const assessed=(await db.query('select private.egg_economic_wealth($1) value',[{...g.save,eggs:[]}])).rows[0].value;
  assert.equal(Number(assessed),Math.ceil(2027*3*1.5*4.2));
 }finally{await db.close();}
});
