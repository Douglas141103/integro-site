import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {createInkHandler} from '../supabase/functions/online-ink-recognize/handler.mjs';

const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const request={lesson_id:id(1),member_id:id(2),client_id:id(3),request_id:id(4),strokes:[[[10,20],[20,40]]]};
const result={kind:'ink',shape:null,barIndex:null};
function edge({userStatus=200,reserve='reserved'}={}){
 const quotaCalls=[],inkCalls=[];
 const handler=createInkHandler({
  env:name=>({SUPABASE_URL:'https://db.test',SUPABASE_ANON_KEY:'anon',SUPABASE_SERVICE_ROLE_KEY:'service',OPENAI_API_KEY:'fake-openai'})[name],
  fetcher:async(url,options)=>{
   if(url.endsWith('/auth/v1/user')){
    assert.equal(options.headers.Authorization,'Bearer test-session');assert.equal(options.headers.apikey,'anon');
    return Response.json({id:id(8)},{status:userStatus});
   }
   assert.equal(url,'https://db.test/rest/v1/rpc/online_ink_reserve');
   assert.equal(options.headers.apikey,'service');quotaCalls.push(JSON.parse(options.body));return Response.json(reserve);
  },
  recognize:async(data)=>{inkCalls.push(data);return result;}
 });
 const send=(data=request,headers={Authorization:'Bearer test-session'})=>handler(new Request('https://db.test/ink',{method:'POST',
  headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(data)}));
 return {send,inkCalls,quotaCalls,handler};
}

test('Edge verifies the user, passes only room identifiers to the reservation and only strokes to inference',async()=>{
 const {send,quotaCalls,inkCalls}=edge();const response=await send();assert.equal(response.status,200);
 assert.deepEqual(await response.json(),result);assert.deepEqual(inkCalls,[{strokes:request.strokes}]);
 assert.deepEqual(quotaCalls,[{p_user:id(8),p_lesson:id(1),p_member:id(2),p_client:id(3),p_request:id(4)}]);
});
test('origin, session, body, duplicates and quotas reject before inference',async()=>{
 const {send,inkCalls,quotaCalls,handler}=edge();
 const preflight=await handler(new Request('https://db.test/ink',{method:'OPTIONS',headers:{Origin:'https://www.institutointegro.com.br'}}));
 assert.equal(preflight.status,204);assert.equal(preflight.headers.get('Access-Control-Allow-Origin'),'https://www.institutointegro.com.br');
 assert.equal((await send(request,{Origin:'https://other.test'})).status,403);
 assert.equal((await send(request,{})).status,401);
 assert.equal((await edge({userStatus:401}).send()).status,401);
 assert.equal((await send({...request,role:'professor'})).status,400);
 assert.equal((await send({...request,strokes:Array(97).fill([[5,0]])})).status,413);
 assert.equal((await send({...request,strokes:[Array(4097).fill([1,2])]})).status,413);
 assert.equal((await send({...request,strokes:'A'.repeat(270000)})).status,413);
 assert.deepEqual(quotaCalls,[]);assert.deepEqual(inkCalls,[]);
 for(const [reserve,status] of [['denied',403],['duplicate',409],['user_limit',429],['global_limit',429]]){
  const blocked=edge({reserve});assert.equal((await blocked.send()).status,status);assert.deepEqual(blocked.inkCalls,[]);
 }
});

test('a sala recebe o prazo medido pelo servidor',async()=>{
 const response=await edge({reserve:'user_limit:17'}).send();
 assert.equal(response.status,429);assert.equal((await response.json()).retryAfterSeconds,17);
});

test('a caligrafia usa a mesma reserva da sala, sem enviar identidade do professor ao reconhecimento',async()=>{
 const {send,quotaCalls,inkCalls}=edge();
 assert.equal((await send({...request,mode:'identificarTudo'})).status,400);
 assert.equal(quotaCalls.length,0);assert.equal(inkCalls.length,0);
 assert.equal((await send({...request,mode:'handwriting'})).status,200);
 assert.equal(quotaCalls.length,1);
 assert.deepEqual(inkCalls,[{mode:'handwriting',strokes:request.strokes}]);
 for(const [reserve,status] of [['denied',403],['user_limit',429],['global_limit',429],['duplicate',409]]){
  const blocked=edge({reserve});
  assert.equal((await blocked.send({...request,mode:'handwriting'})).status,status);
  assert.equal(blocked.inkCalls.length,0);
 }
});

test('database reserves once for an active teaching seat and enforces the shared rolling quotas',async t=>{
 const db=new PGlite();t.after(()=>db.close());
 await db.exec(`
  create schema private;create role anon;create role authenticated;create role service_role;
  create table public.profiles(id uuid primary key,role text,active boolean);
  create table private.online_classes(id uuid primary key,teacher_id uuid,active boolean);
  create table private.online_lessons(id uuid primary key,class_id uuid,status text,starts_at timestamptz,ends_at timestamptz);
  create table private.online_call_members(id uuid primary key,lesson_id uuid,user_id uuid,client_id uuid,is_teacher boolean,seen_at timestamptz);
 `);
 await db.exec(await readFile(new URL('../supabase/migrations/20261209140138_online_ink_reservations.sql',import.meta.url),'utf8'));
 await db.exec(await readFile(new URL('../supabase/migrations/20261209164000_online_ink_retry_window.sql',import.meta.url),'utf8'));
 const user=id(8),lesson=id(1),member=id(2),client=id(3),classId=id(12);
 await db.query("insert into public.profiles values($1,'professor',true),($2,'responsavel',true)",[user,id(10)]);
 await db.query('insert into private.online_classes values($1,$2,true)',[classId,user]);
 await db.query("insert into private.online_lessons values($1,$2,'live',now()-interval '1 minute',now()+interval '1 hour')",[lesson,classId]);
 await db.query('insert into private.online_call_members values($1,$2,$3,$4,true,now()),($5,$2,$6,$7,false,now()),($8,$2,$3,$9,true,now())',[member,lesson,user,client,id(9),id(10),id(11),id(20),id(21)]);
 const reserve=(params,role='service_role')=>db.transaction(async tx=>{
  await tx.exec('set local role '+role);
  return (await tx.query('select public.online_ink_reserve($1,$2,$3,$4,$5) as status',params)).rows[0].status;
 });
 const first=[user,lesson,member,client,id(100)];
 await assert.rejects(reserve(first,'authenticated'),/permission denied/);
 await assert.rejects(reserve(first,'anon'),/permission denied/);
 for(const wrong of [[id(10),lesson,id(9),id(11),id(40)],[user,lesson,member,id(99),id(41)],[user,id(111),member,client,id(42)]]){
  assert.equal(await reserve(wrong),'denied');
 }
 await db.query("update private.online_call_members set seen_at=now()-interval '46 seconds' where id=$1",[member]);
 assert.equal(await reserve(first),'denied');await db.query('update private.online_call_members set seen_at=now() where id=$1',[member]);
 await db.query("update private.online_lessons set status='ended'");assert.equal(await reserve(first),'denied');
 await db.query("update private.online_lessons set status='live'");
 await db.query('update private.online_classes set teacher_id=$1',[id(333)]);assert.equal(await reserve(first),'denied');
 await db.query('update private.online_classes set teacher_id=$1',[user]);
 assert.equal(await reserve(first),'reserved');assert.equal(await reserve(first),'duplicate');
 assert.equal(await reserve([user,lesson,id(20),id(21),id(101)]),'reserved');
 for(let i=102;i<106;i++)assert.equal(await reserve([user,lesson,member,client,id(i)]),'reserved');
 const next=[user,lesson,member,client,id(106)];assert.match(await reserve(next),/^user_limit:(59|60)$/);
 await db.exec("update private.online_ink_reservations set reserved_at=now()-interval '2 minutes'");
 await db.query("insert into private.online_ink_reservations select $1,gen_random_uuid(),now()-interval '10 minutes' from generate_series(1,34)",[user]);
 assert.match(await reserve(next),/^user_limit:3[0-6]\d\d$/);
 await db.exec("update private.online_ink_reservations set reserved_at=now()-interval '2 hours'");
 await db.query("insert into private.online_ink_reservations select $1,gen_random_uuid(),now()-interval '3 hours' from generate_series(1,80)",[id(300)]);
 assert.match(await reserve(next),/^global_limit:75\d{3}$/);await db.exec("update private.online_ink_reservations set reserved_at=now()-interval '25 hours'");
 assert.equal(await reserve(next),'reserved');assert.equal((await db.query('select count(*) as n from private.online_ink_reservations')).rows[0].n,1);
});
