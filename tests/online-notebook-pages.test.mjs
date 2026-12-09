import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {paperFrame} from '../aulas-online/notebook-capture.mjs';
import {gradePage} from '../supabase/functions/online-notebook-review/grade.mjs';
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
test('moldura mantém o recorte dentro da câmera em retrato e paisagem',()=>{
 for(const [w,h] of [[1080,1920],[1920,1080],[320,240],[800,800]]){
  const f=paperFrame(w,h);assert(f.x>0&&f.y>0&&f.x+f.width<w&&f.y+f.height<h);assert(Math.abs(f.width/f.height-.72)<.001);
 }
});
test('correção estruturada só aceita uma leitura completa e conserva o que ficou incerto',async()=>{
 const result={observacao:'',questoes:[{numero:'1',enunciado:'Calcule a soma.',leitura:'1/2 + 1/3 = 2/5',situacao:'Rever',orientacao:'Use denominadores iguais.'},{numero:'2',enunciado:'',leitura:'',situacao:'Leitura incerta',orientacao:'Fotografe o segundo item mais de perto.'}]};
 const call=async(status,read)=>gradePage(new Uint8Array([255,216,255]),'Somar frações','test',async(_,init)=>{
  const p=JSON.parse(init.body);assert.equal(p.store,false);assert.equal(p.input[0].content[1].detail,'original');assert.match(p.input[0].content[0].text,/Somar/);
  return Response.json({status,output:[{type:'message',content:[{type:'output_text',text:JSON.stringify(read)}]}]});});
 assert.deepEqual(await call('completed',result),result);await assert.rejects(call('incomplete',result));await assert.rejects(call('completed',{}));
});
test('cota por aluno e aula, duplicatas, autorização, foto legada e nova tentativa com a mesma página',async()=>{
 const db=new PGlite();
 try{
 await db.exec(`create role anon;create role authenticated;create role service_role;create schema private;create schema storage;
 create table storage.objects(bucket_id text,name text);create table public.students(id uuid,active boolean,full_name text);
 create table public.profiles(id uuid,role text,active boolean);create table public.student_guardians(student_id uuid,guardian_profile_id uuid);
 create table private.online_classes(id uuid,teacher_id uuid);create table private.online_lessons(id uuid primary key,class_id uuid);
 create table private.online_enrollments(class_id uuid,student_id uuid);create table private.online_submissions(id uuid primary key default gen_random_uuid(),lesson_id uuid,student_id uuid,uploaded_by uuid,title text,message text,status text default 'received',created_at timestamptz default now(),feedback text);
 create function private.online_teacher(uuid) returns boolean language sql as $$select current_setting('test.viewer',true)='teacher'$$;
 create function private.online_guardian(uuid) returns boolean language sql as $$select current_setting('test.viewer',true)=$1::text$$;`);
 await db.exec(await readFile(new URL('../supabase/migrations/20261209183000_online_notebook_pages.sql',import.meta.url),'utf8'));
 const user=id(1),teacher=id(2),s=id(3),s2=id(4),classId=id(5),l=id(6),l2=id(7);
 await db.exec(`insert into public.profiles values('${user}','responsavel',true),('${teacher}','professor',true);
 insert into public.students values('${s}',true,'A'),('${s2}',true,'B');
 insert into public.student_guardians values('${s}','${user}'),('${s2}','${user}');
 insert into private.online_classes values('${classId}','${teacher}');insert into private.online_lessons values('${l}','${classId}'),('${l2}','${classId}');
 insert into private.online_enrollments values('${classId}','${s}'),('${classId}','${s2}');
 insert into private.online_submissions(id,lesson_id,student_id,title) values('${id(20)}','${l}','${s}','legada');
 insert into storage.objects values('online-classwork','${id(20)}/original/foto.jpg');`);
 const claim=async(n,who=user,lesson=l,student=s,retry=null)=>(await db.query('select public.online_notebook_claim($1,$2,$3,$4,$5,$6,$7) v',[who,lesson,student,n.toString(16).padStart(64,'0'),'Página','',retry])).rows[0].v;
 const list=async()=>(await db.query('select public.online_notebook_list($1,null) v',[l])).rows[0].v;
 await assert.rejects(claim(1,id(99)),/Acesso/);
 await db.exec("set test.viewer='teacher'");await db.query('select public.online_notebook_guide($1,$2)',[l,'Critérios']);
 const first=await claim(1);assert.equal(first.guide,'Critérios');assert.equal((await claim(1)).run,false);
 await db.query('select public.online_notebook_finish($1,$2,null,false)',[first.id,first.lease]);
 const retry=await claim(1,teacher,l,s,first.id);assert(retry.run);assert.notEqual(retry.lease,first.lease);
 await db.query('select public.online_notebook_finish($1,$2,$3,false)',[first.id,retry.lease,JSON.stringify({questoes:[]})]);
 for(let i=2;i<=29;i++)await claim(i);
 await assert.rejects(claim(30),/30 páginas/);assert((await claim(1)).run===false);assert((await claim(30,user,l2)).run);assert((await claim(30,user,l,s2)).run);
 assert.equal((await list()).length,2);await db.exec("set test.viewer='"+s+"'");const rows=await list();assert.equal(rows.length,1);assert.equal(rows[0].used,30);assert.equal(rows[0].pages.find(p=>p.id===first.id).status,'ready');
 await db.exec("set test.viewer='outsider'");assert.deepEqual(await list(),[]);
 }finally{await db.close();}
});
