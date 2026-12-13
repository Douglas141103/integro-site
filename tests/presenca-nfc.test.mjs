import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { fingerprint, normalizeCard } from '../portal/presenca-nfc.mjs';

test('leitura USB preserva zeros, normaliza caixa e rejeita leituras incompletas', async () => {
  assert.equal(normalizeCard('0000135790\r\n'), '0000135790');
  assert.equal(await fingerprint('0aBcDE12'), await fingerprint('0ABCDE12'));
  assert.notEqual(await fingerprint('00123456'), await fingerprint('123456'));
  for (const bad of ['', 'a', '12345', '12-34-56', '0'.repeat(33), '123456G']) {
    assert.throws(() => normalizeCard(bad));
  }
});

test('cadastro, substituição, permissões, frequência e conflitos de cartão', async t => {
  const db = new PGlite();
  t.after(() => db.close());
  const id = n => '00000000-0000-4000-8000-' + String(n).padStart(12,'0');
  const script = name => readFileSync(new URL('../supabase/migrations/' + name, import.meta.url), 'utf8');
  await db.exec(`
    create role authenticated;
    create role anon;
    create schema auth;
    create function auth.uid() returns uuid language sql as $$ select current_setting('app.uid',true)::uuid $$;
    create table schools(id uuid primary key);
    create table profiles(id uuid primary key, school_id uuid, role text, active bool default true);
    create table students(id uuid primary key, school_id uuid, active bool default true, enrollment_status text default 'matriculado');
    create table student_attendance(student_id uuid, attendance_date date, status text, notes text,
      teacher_id uuid, updated_at timestamptz, unique(student_id,attendance_date));
    insert into schools values ('${id(1)}'), ('${id(2)}');
    insert into profiles values ('${id(3)}','${id(1)}','coordenacao',true), ('${id(4)}','${id(1)}','professor',true),
      ('${id(5)}','${id(2)}','diretor',true), ('${id(6)}','${id(1)}','diretor',false);
    insert into students(id,school_id) values ('${id(7)}','${id(1)}'), ('${id(8)}','${id(1)}'), ('${id(9)}','${id(2)}');
  `);
  await db.exec(script('20260721_presenca_facial.sql'));
  await db.exec(script('20261213191606_presenca_nfc.sql'));
  const as = n => db.exec("set role authenticated; set app.uid = '" + id(n) + "'");
  const run = async (action, n, card, expected=null) => (await db.query('select public.school_nfc($1,$2,$3,$4) as data',
    [action,n ? id(n):null,card,expected])).rows[0].data;
  const a = await fingerprint('0012345678'), b = await fingerprint('00ABCDEF'), c = await fingerprint('0099999999');
  await db.exec('set role anon');
  await assert.rejects(run('list'), /permission denied/);
  await as(3);
  await assert.rejects(db.query('select * from private.student_nfc_cards'), /permission denied/);
  await assert.rejects(run('assign',9,a), /matrícula ativa/);
  await assert.rejects(run('assign',7,'invalid'), /inválida/);
  await run('assign',7,a);
  await run('assign',8,b);
  const rows = await run('list');
  assert.equal(rows.length,2);
  assert.ok(!JSON.stringify(rows).includes(a));
  const first = rows.find(row=>row.student_id === id(7)).id;
  await assert.rejects(run('assign',7,b,first), /já vinculado/);
  await assert.rejects(run('assign',7,c), /vínculo mudou/);
  await as(5);
  assert.deepEqual(await run('list'),[]);
  await assert.rejects(run('scan',7,a), /desconhecido/);
  await as(6);
  await assert.rejects(run('scan',7,a), /permissão/);
  await as(4);
  await assert.rejects(run('list'), /permissão/);
  await assert.rejects(run('revoke',7,null,first), /permissão/);
  await assert.rejects(run('assign',7,c,first), /permissão/);
  const saved = await run('scan',8,a);
  assert.equal(saved.student_id,id(7));
  assert.equal(saved.status,'registered');
  assert.equal((await run('scan',null,a)).status,'already_registered');
  const terminal = async (n,source) => (await db.query('select register_facial_attendance($1,0.9,0.9,0.9,$2) as result',[id(n),source])).rows[0].result;
  assert.equal((await terminal(7,'manual')).status,'already_registered');
  await assert.rejects(terminal(8,'nfc'),/inválido/);
  await assert.rejects(terminal(8,'facial'),/cadastro facial/);
  await db.exec(`reset role;
    insert into student_attendance values ('${id(8)}',(now() at time zone 'America/Manaus')::date,'justificada','resguardar',null,now());
    update students set enrollment_status='pre_matricula' where id='${id(7)}';`);
  await as(3);
  await assert.rejects(run('scan',null,a), /matrícula ativa/);
  await assert.rejects(run('scan',null,b), /justificativa/);
  await db.exec(`reset role; update students set enrollment_status='matriculado';
    insert into student_face_templates(school_id,student_id,embeddings,model_version,consent_guardian_name,consent_recorded_at,created_by,updated_by)
      values ('${id(1)}','${id(8)}','[]','test','Test',now(),'${id(3)}','${id(3)}');`);
  assert.equal((await db.query("select notes from student_attendance where status='justificada'")).rows[0].notes,'resguardar');
  await db.exec("delete from student_attendance where status='justificada'");
  await as(3);
  assert.equal((await terminal(8,'facial')).status,'registered');
  assert.equal((await run('scan',null,b)).status,'already_registered');
  await run('assign',7,c,first);
  await assert.rejects(run('scan',null,a), /desconhecido/);
  await assert.rejects(run('revoke',7,null,first), /vínculo mudou/);
  await run('revoke',7,null,(await run('list')).find(row=>row.student_id===id(7)).id);
  await assert.rejects(run('scan',null,c), /desconhecido/);
  await db.exec('reset role');
  assert.deepEqual((await db.query('select source from student_attendance_events order by source')).rows,[{source:'facial'},{source:'nfc'}]);
  assert.equal((await db.query('select * from student_attendance')).rows.length,2);
});
