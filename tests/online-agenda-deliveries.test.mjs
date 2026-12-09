import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {setImmediate as settle} from 'node:timers/promises';
import test from 'node:test';
import {JSDOM} from 'jsdom';

const roomUrl = new URL('../aulas-online/', import.meta.url);
const html = readFileSync(new URL('index.html', roomUrl), 'utf8');
const source = readFileSync(new URL('app.js', roomUrl), 'utf8');
// jsdom doesn't execute module scripts. Supply the app's imports to its real
// bootstrap and DOM handlers, replacing only the two external CDN packages.
const staticImport = /^import\s*\{([^}]+)\}\s*from\s*['"]([^'"]+)['"];?$/gm;
const dependencies = {};
for (const [, names, path] of source.matchAll(staticImport)) {
  if (!path.startsWith('.')) continue;
  const module = await import(new URL(path, roomUrl));
  for (const name of names.split(',').map(value => value.trim())) dependencies[name] = module[name];
}
const bootstrap = source.replace(staticImport, '');
function pending() {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return {promise, resolve, reject};
}
function submission(title) {
  return {id: title, title, status: 'received', student_name: 'Aluno de teste',
    message: '', created_at: '2026-09-01T12:00:00Z'};
}
async function setup(t, role = 'responsavel') {
  const dom = new JSDOM(html, {url: 'https://portal.test/aulas-online/', pretendToBeVisual: true, runScripts: 'outside-only'});
  t.after(() => dom.window.close());
  const {window} = dom;
  const handlers = {}, calls = [], timers = [];
  const lessons = ['A', 'B'].map(id => ({id, title: 'Encontro ' + id, status: 'ended',
    starts_at: '2026-09-01T12:00:00Z', ends_at: '2026-09-01T13:00:00Z'}));
  const listing = (title = 'Turma de teste') => ({role, classes: [{id: 'turma', title,
    teacher_name: 'Docente', active: true, can_manage: role !== 'responsavel', enrolled_count: 1,
    students: [{id: 'student', name: 'Aluno de teste'}], lessons}]});
  Object.assign(handlers, {
    list: () => listing(),
    options: () => ({teachers: [{id: 'teacher', name: 'Docente'}], students: []}),
    submissions: ({lesson_id}) => [submission('Caderno ' + lesson_id)],
    submission_create: () => ({id: 'atividade'}),
    upload: () => {},
  });
  const db = {
    auth: {getUser: async () => ({data: {user: {id: 'user'}}})},
    from() { return {select() {return this;}, eq() {return this;}, single: async () => ({data: {full_name: 'Usuário teste'}})}; },
    async rpc(_name, {p_action, p_data}) {
      calls.push({action: p_action, data: p_data});
      return {data: await handlers[p_action](p_data)};
    },
    storage: {from() {return {
      list: async path => ({data: [{id: 'file', name: '0'.repeat(36) + '-' + path.split('/')[0] + '.pdf'}]}),
      upload: async (...args) => ({data: await handlers.upload(...args)}),
    };}},
  };
  window.INTEGRO_SUPABASE = {url: 'https://db.test', anonKey: 'fixture'};
  window.HTMLElement.prototype.scrollIntoView = () => {};
  window.setInterval = (fn, ms) => { timers.push({fn, ms}); return timers.length; };
  const bindings = {...dependencies, createClient: () => db, zipSync() { throw Error('Unexpected ZIP request'); }};
  const start = window.eval('(async function(' + Object.keys(bindings).join(',') + '){\n' + bootstrap + '\n})');
  await start(...Object.values(bindings));
  const el = selector => window.document.querySelector(selector);
  assert.equal(el('#workspace').hidden, false);
  assert.ok(el('[data-lesson="A"]'), el('#notice').textContent);
  const open = lesson => el('[data-action="deliveries"][data-lesson="' + lesson + '"]').click();
  return {window, handlers, calls, listing, el, open, timers};
}

for (const [role, portal] of [['professor', '/portal-professor/dashboard.html'], ['integro_admin', '/portal/dashboard.html'], ['responsavel', '/portal-familia/dashboard.html']]) {
  test('logo and back link use the portal for ' + role, async t => {
    const {el} = await setup(t, role);
    for (const link of ['.brand', '#back']) assert.equal(el(link).pathname, portal);
  });
}

test('switching lesson clears the previous activity, attachment and draft before the new request settles', async t => {
  const {handlers, el, open} = await setup(t);
  open('A'); await settle();
  assert.ok(el('#submissions [data-download]'));
  const form = el('#submission-form');
  form.elements.title.value = 'Rascunho apenas para A';
  form.elements.message.value = 'Recado de A';
  const next = pending();
  handlers.submissions = () => next.promise;
  open('B');
  assert.equal(el('#delivery-title').textContent, 'Encontro B');
  assert.equal(el('#submissions [data-download]'), null);
  assert.doesNotMatch(el('#submissions').textContent, /Caderno A/);
  assert.equal(form.elements.title.value, '');
  assert.equal(form.elements.message.value, '');
  next.reject(Error('Falha simulada')); await settle();
  assert.equal(el('#submissions [data-download]'), null);
  assert.doesNotMatch(el('#submissions').textContent, /Caderno A/);
  handlers.submissions = () => [submission('Atividade recuperada')];
  el('#submissions [data-reload]').click(); await settle();
  assert.match(el('#submissions').textContent, /Atividade recuperada/);
});

test('an older list response cannot replace the reopened notebook for the same lesson', async t => {
  const {handlers, el, open} = await setup(t);
  const first = pending();
  handlers.submissions = () => first.promise;
  open('A');
  el('#close-deliveries').click();
  assert.equal(el('#deliveries').hidden, true);
  handlers.submissions = () => [submission('Versão nova')];
  open('A'); await settle();
  assert.match(el('#submissions').textContent, /Versão nova/);
  first.resolve([submission('Versão antiga')]); await settle();
  assert.match(el('#submissions').textContent, /Versão nova/);
  assert.doesNotMatch(el('#submissions').textContent, /Versão antiga/);
});

test('an error from the previous lesson does not replace the current notebook status', async t => {
  const {handlers, el, open} = await setup(t);
  const first = pending();
  handlers.submissions = ({lesson_id}) => lesson_id === 'A' ? first.promise : [submission('Caderno B')];
  open('A');
  open('B'); await settle();
  first.reject(Error('Erro exclusivo do encontro A')); await settle();
  assert.match(el('#submissions').textContent, /Caderno B/);
  assert.doesNotMatch(el('#notice').textContent + el('#deliveries').textContent, /Erro exclusivo do encontro A/);
});

test('finishing an upload for A leaves the draft for B intact', async t => {
  const {window, handlers, calls, el, open} = await setup(t);
  open('A'); await settle();
  const form = el('#submission-form');
  form.elements.title.value = 'Enviar para A';
  const file = new window.File(['x'], 'caderno.pdf', {type: 'application/pdf'});
  Object.defineProperty(form.elements.files, 'files', {configurable: true, value: [file]});
  const upload = pending();
  handlers.upload = () => upload.promise;
  form.dispatchEvent(new window.SubmitEvent('submit', {bubbles: true, cancelable: true, submitter: form.querySelector('button')}));
  await settle();
  assert.equal(calls.find(c => c.action === 'submission_create')?.data.lesson_id, 'A');
  open('B'); await settle();
  form.elements.title.value = 'Meu novo rascunho de B';
  upload.resolve(); await settle();
  assert.equal(el('#delivery-title').textContent, 'Encontro B');
  assert.equal(form.elements.title.value, 'Meu novo rascunho de B');
  assert.match(el('#submissions').textContent, /Caderno B/);
});

test('manual refresh during polling displays the newer agenda', async t => {
  const {handlers, listing, el, timers} = await setup(t);
  const previous = pending();
  handlers.list = () => previous.promise;
  const poll = timers.find(timer => timer.ms === 30000);
  assert.ok(poll, 'agenda polling is scheduled');
  poll.fn(); await settle();
  handlers.list = () => listing('Turma atualizada');
  el('#refresh').click();
  previous.resolve(listing('Turma antes da alteração')); await settle();
  assert.match(el('#classes').textContent, /Turma atualizada/);
});
