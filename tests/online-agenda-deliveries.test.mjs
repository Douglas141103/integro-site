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
  const lessons = [
    ['B', 'ended', -8], ['Longe', 'scheduled', 96], ['A', 'ended', -24],
    ['Cancelada', 'cancelled', -48], ['Perto', 'scheduled', 3], ['AoVivo', 'live', -0.5],
  ].map(([id, status, hours]) => {
    const start = Date.now() + hours * 3600000;
    return {id, title: 'Encontro ' + id, status, starts_at: new Date(start).toISOString(), ends_at: new Date(start + 3600000).toISOString()};
  });
  const listing = (title = 'Turma de teste') => ({role, classes: [{id: 'turma', title,
    teacher_name: 'Docente', active: true, can_manage: role !== 'responsavel', enrolled_count: 2,
    students: [{id: 'student', name: 'Aluno de teste'}, {id: 'sibling', name: 'Segunda aluna'}], lessons}]});
  Object.assign(handlers, {
    list: () => listing(),
    options: () => ({teachers: [{id: 'teacher', name: 'Docente'}], students: []}),
    submissions: ({lesson_id}) => [submission('Caderno ' + lesson_id)],
    submission_create: () => ({id: 'atividade'}),
    upload: () => {},
    health: () => ({ok: true}),
    join: () => { throw Error('Simulação finalizada após registrar a entrada'); },
  });
  const db = {
    auth: {getUser: async () => ({data: {user: {id: 'user'}}})},
    from() { return {select() {return this;}, eq() {return this;}, single: async () => ({data: {full_name: 'Usuário teste'}})}; },
    functions:{invoke:async(name,opts)=>{calls.push({action:'photo',lesson:new URLSearchParams(name.split('?')[1]).get('lesson')});await handlers.upload(opts);return {data:{status:'processing'}};}},
    rpc(_name, {p_action, p_data}) {
      if(_name==='online_notebook_list')return Promise.resolve({data:[{student:'student',name:'Aluno',used:0,pages:[]}]});
      if(_name==='online_notebook_guide')return Promise.resolve({data:''});
      calls.push({action: p_action, data: p_data});
      const respond = handlers[p_action];
      const result = Promise.resolve().then(() => respond(p_data)).then(data => ({data}));
      result.abortSignal = () => result;
      return result;
    },
    storage: {from() {return {
      list: async path => ({data: [{id: 'file', name: '0'.repeat(36) + '-' + path.split('/')[0] + '.pdf'}]}),
      upload: async (...args) => ({data: await handlers.upload(...args)}),
    };}},
  };
  window.INTEGRO_SUPABASE = {url: 'https://db.test', anonKey: 'fixture'};
  window.INTEGRO_ONLINE = {mode: 'direct'};
  window.RTCPeerConnection = class {};
  Object.defineProperty(window.navigator, 'mediaDevices', {value: {}});
  window.AbortSignal = AbortSignal;
  window.HTMLElement.prototype.scrollIntoView = () => {};
  window.setInterval = (fn, ms) => { timers.push({fn, ms}); return timers.length; };
  const realMount=dependencies.mountNotebook;
  const bindings = {...dependencies, mountNotebook:args=>realMount({...args,prepareFiles:async function*(f){yield new Blob([f.name],{type:"image/jpeg"});}}), createClient: () => db, zipSync() { throw Error('Unexpected ZIP request'); }};
  const start = window.eval('(async function(' + Object.keys(bindings).join(',') + '){\n' + bootstrap + '\n})');
  await start(...Object.values(bindings));
  const el = selector => window.document.querySelector(selector);
  assert.equal(el('#workspace').hidden, false);
  const view = name => el('[data-agenda-view="' + name + '"]').click();
  const open = lesson => {
    const selector = '#classes [data-action="deliveries"][data-lesson="' + lesson + '"]';
    if (el('[data-agenda-view="history"]').getAttribute('aria-pressed') !== 'true') view('history');
    el(selector).click();
  };
  return {window, handlers, calls, listing, el, open, timers, view};
}

for (const [role, portal] of [['professor', '/portal-professor/dashboard.html'], ['integro_admin', '/portal/dashboard.html'], ['responsavel', '/portal-familia/dashboard.html']]) {
  test('logo and back link use the portal for ' + role, async t => {
    const {el} = await setup(t, role);
    const hint=el('.featured-lesson').textContent;
    assert.match(hint,role==='responsavel'?/dois dispositivos.*Caderno/:/três dispositivos/);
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
  assert.equal(calls.find(c => c.action === 'photo')?.lesson, 'A');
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

for (const role of ['professor', 'integro_admin', 'responsavel']) {
  test('agenda, turmas and histórico expose the correct lessons and tools for ' + role, async t => {
    const {el, view} = await setup(t, role);
    const visible = selector => Boolean(el(selector) && !el(selector).closest('[hidden]'));
    const lessonsIn = selector => [...el(selector).querySelectorAll('[data-action="deliveries"]')].map(button => button.dataset.lesson);
    assert.deepEqual(lessonsIn('.agenda-main'), ['AoVivo', 'Perto', 'Longe']);
    assert.deepEqual(lessonsIn('.agenda-aside'), ['B', 'A']);
    el('.agenda-aside [data-lesson="B"]').click(); await settle();
    assert.match(el('#submissions').textContent, /Caderno B/);
    el('#close-deliveries').click();
    assert.equal(visible('#class-form'), false);
    assert.equal(el('#classes [data-form="lesson"]'), null);

    view('history');
    assert.deepEqual(lessonsIn('#classes'), ['B', 'A', 'Cancelada']);
    assert.equal(visible('#class-form'), false);
    assert.equal(el('#classes [data-action="join"], #classes [data-action="start"]'), null);

    view('classes');
    const staff = role !== 'responsavel';
    assert.equal(visible('#class-form'), staff);
    assert.equal(Boolean(el('#classes [data-form="lesson"]')), staff);
    assert.equal(Boolean(el('#classes [data-form="enroll"]')), staff);
    assert.equal(Boolean(el('#classes [data-action="unenroll"]')), staff);

    view('agenda');
    assert.deepEqual(lessonsIn('.agenda-main'), ['AoVivo', 'Perto', 'Longe']);
    assert.equal(visible('#class-form'), false);
    assert.equal(Boolean(el('#classes [data-action="start"]')), staff);
    assert.equal(Boolean(el('#classes [data-action="join"]')), !staff);
  });
}

test('family enters the selected live lesson with the selected child', async t => {
  const {window, el, calls, view} = await setup(t);
  el('[data-join-student="AoVivo"]').value = 'sibling';
  el('[data-join-student="AoVivo"]').dispatchEvent(new window.Event('change', {bubbles: true}));
  view('classes'); view('agenda');
  assert.equal(el('[data-join-student="AoVivo"]').value, 'sibling');
  const join = el('[data-action="join"][data-lesson="AoVivo"]');
  assert.equal(join.disabled, false);
  join.click(); await settle();
  const entry = calls.find(call => call.action === 'join');
  assert.equal(entry?.data.lesson_id, 'AoVivo');
  assert.equal(entry?.data.student_id, 'sibling');
});

test('a family without upcoming meetings can still open the notebook from history', async t => {
  const {handlers, listing, el, view, open} = await setup(t);
  const data = listing();
  data.classes[0].lessons = data.classes[0].lessons.filter(lesson => lesson.status === 'ended');
  handlers.list = () => data;
  el('#refresh').click(); await settle();
  assert.equal(el('#classes [data-action="join"]'), null);
  view('history'); open('A'); await settle();
  assert.equal(el('#deliveries').hidden, false);
  assert.match(el('#submissions').textContent, /Caderno A/);
});

test('polling during class scheduling preserves the teacher draft and selected view', async t => {
  const {window, handlers, listing, el, view, timers} = await setup(t, 'professor');
  view('history');
  view('classes');
  const titleField = '#classes [data-form="lesson"] input[name="title"]';
  el(titleField).closest('details').open = true;
  el(titleField).value = 'Atividade ainda em preparação';
  el(titleField).dispatchEvent(new window.Event('input', {bubbles: true}));
  el(titleField).focus();
  handlers.list = () => listing('Nome atualizado da turma');
  timers.find(timer => timer.ms === 30000).fn(); await settle();
  assert.equal(el(titleField)?.value, 'Atividade ainda em preparação');
  assert.equal(el(titleField).closest('details').open, true);
  assert.equal(window.document.activeElement, el(titleField));
  view('history'); view('classes');
  assert.equal(el(titleField).value, 'Atividade ainda em preparação');
  assert.equal(el(titleField).closest('details').open, true);
});

async function loadTwoClasses(app) {
  const {handlers, listing, el} = app;
  const data = listing('Turma da manhã');
  const morning = data.classes[0];
  const afternoon = {...morning, id: 'afternoon', title: 'Turma da tarde',
    students: [...morning.students], lessons: morning.lessons.map(lesson => ({...lesson, id: 'T-' + lesson.id, title: 'Tarde ' + lesson.title}))};
  morning.students = [morning.students[0]];
  morning.enrolled_count = 1;
  data.classes.push(afternoon);
  handlers.list = () => data;
  el('#refresh').click(); await settle();
}

function selectFilter(app, id, value) {
  const field = app.el(id);
  assert.ok(field && !field.closest('[hidden]'), 'filter is visible: ' + id);
  field.value = value;
  assert.equal(field.value, value);
  field.dispatchEvent(new app.window.Event('change', {bubbles: true}));
}
const classIdsIn = (app, selector) => [...new Set([...app.window.document.querySelectorAll(selector)].map(item => item.dataset.class))].sort();

for (const role of ['professor', 'integro_admin']) {
  test('staff class filter applies to meetings, recent notebooks, history and classes for ' + role, async t => {
    const app = await setup(t, role);
    const {el, view} = app;
    assert.ok(!el('#class-filter') || el('#class-filter').closest('[hidden]'));
    await loadTwoClasses(app);
    assert.equal(el('#class-filter').value, '');
    selectFilter(app, '#class-filter', 'afternoon');
    assert.equal(el('[data-agenda-view="agenda"]').getAttribute('aria-pressed'), 'true');
    assert.deepEqual(classIdsIn(app, '.agenda-main [data-class]'), ['afternoon']);
    assert.deepEqual(classIdsIn(app, '.agenda-aside .agenda-notebook'), ['afternoon']);
    view('history');
    assert.deepEqual(classIdsIn(app, '#classes .lesson[data-class]'), ['afternoon']);
    assert.ok(el('[data-action="deliveries"][data-lesson="T-A"]'));
    view('classes');
    assert.deepEqual(classIdsIn(app, '#classes .class-card'), ['afternoon']);
    view('agenda');
    assert.equal(el('#class-filter').value, 'afternoon');
    selectFilter(app, '#class-filter', '');
    assert.deepEqual(classIdsIn(app, '.agenda-main [data-class]'), ['afternoon', 'turma']);
    assert.deepEqual(classIdsIn(app, '.agenda-aside .agenda-notebook'), ['afternoon', 'turma']);
  });
}

test('family filter follows the selected child across lessons, recent notebooks, history and class cards', async t => {
  const app = await setup(t);
  const {el, view, calls} = app;
  await loadTwoClasses(app);
  assert.equal(el('#student-filter').value, '');
  assert.ok(!el('#class-filter') || el('#class-filter').closest('[hidden]'));
  selectFilter(app, '#student-filter', 'sibling');
  assert.deepEqual(classIdsIn(app, '.agenda-main [data-class]'), ['afternoon']);
  assert.deepEqual(classIdsIn(app, '.agenda-aside .agenda-notebook'), ['afternoon']);
  const picker = el('input[type="hidden"][data-join-student="T-AoVivo"]');
  assert.equal(picker?.value, 'sibling');
  el('[data-action="join"][data-lesson="T-AoVivo"]').click(); await settle();
  assert.equal(calls.find(call => call.action === 'join')?.data.student_id, 'sibling');
  const recent = el('.agenda-notebook [data-action="deliveries"]');
  const lesson = recent.dataset.lesson;
  recent.click(); await settle();
  assert.equal(el('#submission-form [name="student_id"]').value, 'sibling');
  assert.equal(el('#submission-form [name="student_id"]').options.length, 1);
  const request = calls.findLast(call => call.action === 'submissions');
  assert.equal(request?.data.student_id, 'sibling');
  assert.equal(request?.data.lesson_id, lesson);
  assert.match(el('#submissions').textContent, new RegExp('Caderno ' + lesson));
  el('#close-deliveries').click();
  view('history');
  assert.deepEqual(classIdsIn(app, '#classes .lesson[data-class]'), ['afternoon']);
  view('classes');
  assert.deepEqual(classIdsIn(app, '#classes .class-card'), ['afternoon']);
  view('agenda');
  assert.equal(el('#student-filter').value, 'sibling');
  selectFilter(app, '#student-filter', '');
  assert.deepEqual(classIdsIn(app, '.agenda-main [data-class]'), ['afternoon', 'turma']);
  assert.ok(el('select[data-join-student="T-AoVivo"]'));
});
