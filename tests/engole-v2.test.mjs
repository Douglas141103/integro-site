import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { JSDOM } from 'jsdom';
import { Match, applySnapshot, city, MAPS, DURATION } from '../integro-box/engole/core.mjs';
import { growthGuide } from '../integro-box/engole/guide.mjs';
const seats = Array.from({ length: 8 }, (_, slot) => ({ id: String(slot), slot }));
test('all cities have distinct layouts, fair starts and safe targets', () => {
  for (let z = 0; z < MAPS.length; z++) {
    const m = new Match(42, seats, z);
    m.step(0.05);
    assert.deepEqual(city(42, z), m.objects);
    assert.notDeepEqual(city(42, (z + 1) % 3), m.objects);
    for (const p of m.players) {
      assert.equal(p.score, 0);
      const g = growthGuide(m, p);
      assert(g.target.r <= p.r * 0.82);
      assert.equal(g.next, 'carros');
      assert(Math.hypot(g.target.x - p.x, g.target.y - p.y) < 40);
    }
  }
});
test('turbo recovers, expires and never carries through a lost input', () => {
  const m = new Match(5, [seats[0]]),
    p = m.players[0],
    x = p.x;
  m.input(p.id, { x: 1, y: 0, boost: true });
  m.step(0.05);
  assert(p.x - x > 12);
  assert(p.cool > 4);
  for (let i = 0; i < 31; i++) m.step(0.05);
  assert.equal(p.boost, 0);
  const stop = p.x;
  m.step(0.05);
  assert.equal(p.x, stop);
  for (let i = 0; i < 76; i++) m.step(0.05);
  assert.equal(p.cool, 0);
});
test('pickups, combo and city refills propagate after missed snapshots', () => {
  const m = new Match(5, [seats[0]]),
    v = new Match(5, [seats[0]]),
    p = m.players[0];
  for (const kind of ['shield', 'magnet', 'star', 'tree']) {
    const o = m.objects.find((q) => q.kind === kind && !q.gone);
    p.x = o.x;
    p.y = o.y;
    m.step(0.05);
  }
  assert(p.immune > 5 && p.magnet > 5 && p.combo >= 4 && p.score > 41);
  const o = m.objects.find((q) => q.gone && q.kind === 'shield');
  assert(applySnapshot(v, m.snapshot()));
  assert(v.objects[o.id].gone);
  m.time = 29.99;
  m.step(0.05);
  assert(!o.gone);
  assert(applySnapshot(v, m.snapshot()));
  assert(!v.objects[o.id].gone);
  assert.deepEqual(v.snapshot(), m.snapshot());
});
test('rival returns protected without starting over', () => {
  const m = new Match(3, seats.slice(0, 2)),
    [a, b] = m.players;
  Object.assign(a, { x: 400, y: 400, r: 95 });
  Object.assign(b, { x: 400, y: 400, r: 55, immune: 0, score: 100 });
  m.objects = [];
  m.step(0.05);
  assert.equal(a.kos, 1);
  assert.equal(b.score, 90);
  assert(b.respawn > 0 && b.r > 40);
  for (let i = 0; i < 32; i++) m.step(0.05);
  assert(!b.respawn && b.immune > 4);
  assert(Math.hypot(a.x - b.x, a.y - b.y) > 200);
});
test('full matches have fresh objects in every wave and finish exactly once', () => {
  const m = new Match(
    4,
    seats.slice(0, 6).map((p) => ({ ...p, bot: true })),
  );
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 601 && !m.done; j++) m.step(0.05);
    assert(m.objects.some((o) => !o.gone));
    assert(m.players.every((p) => Number.isFinite(p.score) && p.r <= 150));
  }
  assert(m.done);
  assert.equal(m.time, DURATION);
  const s = m.snapshot();
  m.step(0.04);
  assert.deepEqual(m.snapshot(), s);
});
test('explicit Engole link waits for login, runs once and returns to the catalog', async () => {
  const read = (f) => readFile(new URL('../integro-box/' + f, import.meta.url), 'utf8');
  const script = (await read('gate.js'))
    .replace(/^import .*;\n/gm, '')
    .replaceAll('await import(', 'await loadModule(');
  const dom = new JSDOM(await read('jogar.html'), {
    url: 'https://example.test/integro-box/jogar.html?jogo=engole-engole',
    runScripts: 'outside-only',
  });
  const w = dom.window,
    d = w.document;
  let launches = 0;
  w.requireFamily = async () => null;
  w.supabase = { auth: { onAuthStateChange() {} } };
  const run = () => w.eval('(async()=>{' + script + '})()');
  try {
    await run();
    assert(w.sessionStorage.getItem('box-engole-request'));
    w.history.replaceState({}, '', w.location.pathname);
    w.requireFamily = async () => ({ id: 'one' });
    w.loadModule = async () =>
      new Proxy(
        {
          installEngole() {
            w.BoxEngole = {};
            const b = d.createElement('button');
            b.id = 'playEngole';
            b.onclick = () => launches++;
            d.body.append(b);
          },
        },
        { get: (o, k) => (k === 'then' ? undefined : o[k] || (() => {})) },
      );
    const append = d.body.append.bind(d.body);
    d.body.append = (...nodes) => {
      append(...nodes);
      for (const n of nodes) if (n.tagName === 'SCRIPT') queueMicrotask(() => n.onload());
    };
    await run();
    assert.equal(launches, 1);
    assert.equal(w.sessionStorage.getItem('box-engole-request'), null);
    await run();
    assert.equal(launches, 1);
  } finally {
    w.close();
  }
});
