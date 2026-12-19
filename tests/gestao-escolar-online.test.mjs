import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

const source = name => readFileSync(new URL('../portal/' + name, import.meta.url), 'utf8');

test('Gestão Escolar mantém Online no cadastro, filtro, vínculo e edição', async t => {
  const dom = new JSDOM(source('gestao-escolar.html'), { runScripts: 'outside-only', url: 'https://example.org/portal/gestao-escolar.html' });
  const { window: w } = dom;
  t.after(() => w.close());
  const field = id => w.document.getElementById(id);
  const staff = { id: 'staff', school_id: 'unit', role: 'diretor', full_name: 'Teste' };
  const rows = [{ id: 'old', full_name: 'Presencial', shift: 'tarde', enrollment_status: 'matriculado' }];
  const writes = [];
  const client = {
    auth: {
      getUser: async () => ({ data: { user: staff } }),
      getSession: async () => ({ data: { session: { access_token: 'fake' } } }),
    },
    from(table) {
      let result = { students: rows, profiles: [staff], schools: [{ id: 'unit', name: 'Teste' }] }[table] || [];
      return {
        select() { return this; }, eq() { return this; },
        order: async () => ({ data: result }), limit: async () => ({ data: result }),
        maybeSingle: async () => ({ data: result[0] }),
        insert(payload) {
          writes.push(payload);
          result = [{ ...payload, id: 'new' }];
          rows.push(result[0]);
          return this;
        },
        update(payload) {
          writes.push(payload);
          result = [Object.assign(rows[1], payload)];
          return this;
        },
      };
    },
  };
  w.INTEGRO_SUPABASE = { url: 'https://example.org', anonKey: 'test' };
  w.supabase = { createClient: () => client };
  w.fetch = async () => ({ ok: true, json: async () => ({ success: true }) });
  const tick = () => new Promise(resolve => setImmediate(resolve));
  const scripts = [...w.document.scripts].filter(s => /\/gestao-escolar(-turnos)?\.js/.test(s.src));
  assert.equal(scripts.length, 2);
  for (const script of scripts) w.eval(source(new URL(script.src).pathname.split('/').pop()));
  await tick();
  assert.equal(field('studentShift').value, 'manha');
  assert.match(field('studentsTable').textContent, /Tarde/);
  for (const [key, value] of Object.entries({
    studentName: 'Aluna Teste', studentBirthDate: '2015-02-03', studentShift: 'online',
    guardianPrimaryEmail: 'teste@example.org', guardianPrimaryName: 'Responsável Teste',
    guardianPrimaryCpf: '00000000000', guardianPrimaryPhone: '00000000000',
    guardianPassword: 'fake-password', studentNotes: 'Teste de turno',
  })) field(key).value = value;
  field('studentForm').dispatchEvent(new w.Event('submit', { cancelable: true }));
  await tick();
  assert.equal(writes[0].shift, 'online');
  assert.match(field('turnoCounts').textContent, /Online: 1 matriculados/);
  assert.ok(field('linkStudent').querySelector('optgroup[label="Online"] option[value="new"]'));
  field('studentShiftFilter').value = 'online';
  field('studentShiftFilter').dispatchEvent(new w.Event('change'));
  assert.doesNotMatch(field('studentsTable').textContent, /Presencial/);
  field('studentsTable').querySelector('[data-edit-student="new"]').click();
  assert.equal(field('editStudentShift').value, 'online');
  field('studentEditForm').dispatchEvent(new w.Event('submit', { cancelable: true }));
  await tick();
  assert.equal(writes.length, 2);
  assert.equal(writes[1].shift, 'online');
  assert.equal(writes[1].notes, 'Teste de turno');
  assert.equal(rows[0].shift, 'tarde');
});
