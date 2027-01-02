import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

test('Carteirinha: só a gestão ativa da unidade lê e altera a foto, sem sobrescrever outra revisão', async t => {
  const db = new PGlite();
  t.after(() => db.close());
  const migration = readFileSync(new URL('../supabase/migrations/20270102141839_student_card_photos.sql', import.meta.url), 'utf8');
  const id = n => '00000000-0000-4000-8000-' + String(n).padStart(12,'0');
  const identity = n => db.exec("set test.uid = '" + id(n) + "'");
  await db.exec("create role anon; create role authenticated; create schema auth;");
  await db.exec("create function auth.uid() returns uuid language sql stable as $$ select current_setting('test.uid')::uuid $$;");
  await db.exec("create table students(id uuid primary key,school_id uuid); create table profiles(id uuid primary key,school_id uuid,role text,active bool);grant usage on schema auth to authenticated;grant select on students,profiles to authenticated;");
  await db.query('insert into students values ($1,$2),($3,$4)',[id(1),id(10),id(2),id(20)]);
  for(const [n,school,role,active] of [[3,10,'coordenacao',true],[4,10,'diretor',true],[5,20,'diretor',true],[6,10,'professor',true],[7,10,'integro_admin',false],[8,10,'integro_admin',true]]) {
    await db.query('insert into profiles values ($1,$2,$3,$4)', [id(n),id(school),role,active]);
  }
  await db.exec(migration);
  const photo=Buffer.concat([Buffer.from([255,216,255]),Buffer.alloc(200),Buffer.from([255,217])]).toString('base64');
  const insert = (student, body=photo) => db.query('insert into student_card_photos(student_id,jpeg_base64) values ($1,$2) returning revision',[student,body]);
  const visible = async () => (await db.query('select revision from student_card_photos')).rows;
  await db.exec('set role anon');
  await assert.rejects(visible, /permission denied/);
  await db.exec('set role authenticated');
  await identity(3);
  await assert.rejects(insert(id(2)), /row-level security/);
  await assert.rejects(insert(id(1),'not-a-photo'), /check constraint/);
  const [{revision}] = (await insert(id(1))).rows;
  await assert.rejects(insert(id(1)),/duplicate key/);
  for (const n of [5,6,7]) {
    await identity(n);
    assert.deepEqual(await visible(), []);
    assert.equal((await db.query('delete from student_card_photos returning revision')).rows.length,0);
    assert.equal((await db.query('update student_card_photos set revision=gen_random_uuid() returning revision')).rows.length,0);
  }
  await identity(4);
  const update = () => db.query('update student_card_photos set jpeg_base64=$1,revision=gen_random_uuid() where revision=$2 returning revision',[photo,revision]);
  assert.equal((await update()).rows.length,1);
  assert.equal((await update()).rows.length,0);
  await identity(8);
  assert.equal((await visible()).length,1);
  assert.equal((await db.query('delete from student_card_photos returning revision')).rows.length,1);
  await insert(id(1));
  await db.exec("reset role; delete from students;");
  assert.deepEqual(await visible(),[]);
});

test('Ficha: descarta consulta atrasada de outro aluno e encerra a câmera mesmo se a permissão demorar', async t => {
  const { JSDOM } = await import('jsdom');
  const read = file => readFileSync(new URL('../portal/' + file, import.meta.url), 'utf8');
  const { window: w } = new JSDOM(read('gestao-escolar.html'), {runScripts:'outside-only'});
  t.after(() => w.close());
  const studio = w.document.getElementById('photoStudio');
  studio.showModal = () => { studio.open = true; };
  studio.close = () => { studio.open = false; };
  w.HTMLCanvasElement.prototype.getContext = () => ({clearRect() {}});
  const wait = () => new Promise(resolve => setImmediate(resolve));
  const requests = {};
  const client = {from(name) {
    assert.equal(name, 'student_card_photos');
    return {
      select(){return this;},
      eq(key,id){assert.equal(key,'student_id');this.id=id;return this;},
      maybeSingle(){return new Promise(resolve => { requests[this.id] = resolve; });}
    };
  }};
  w.eval(read('foto-aluno.js'));
  const ui = w.mountStudentPhotos(client);
  ui.edit({id:'a',full_name:'Teste A'});
  ui.clearEdit();
  ui.edit({id:'b',full_name:'Teste B'});
  requests.b({data:null});
  requests.a({data:{revision:'r',jpeg_base64:'aaaa'}});
  await wait();
  assert.equal(w.document.querySelector('#editStudentPhoto img').hasAttribute('src'),false);
  let grant, stopped = false;
  w.navigator.mediaDevices = { getUserMedia: () => new Promise(resolve => { grant = resolve; }) };
  w.document.querySelector('#editStudentPhoto [data-photo=camera]').click();
  assert.equal(studio.querySelector('h2').textContent,'Teste B');
  studio.querySelector('[data-photo=close]').click();
  grant({getTracks:()=>[{stop(){stopped=true;}}]});
  await wait();
  assert.equal(stopped,true);
  assert.equal(studio.open,false);
});
