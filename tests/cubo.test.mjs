import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import {
  topology,
  oriented,
  local,
  DIRS,
  spawn,
  move,
  won,
  solve,
  recoverable,
  campaign,
  daily,
  dateCode,
  sprint,
  place,
  chase,
  random,
  stars,
  collected,
  LEVELS,
} from '../integro-box/cubo/core.mjs';

test('The 3D surface is continuous and all orientations work when crossing and returning', () => {
  for (const n of [3, 4, 5]) {
    const { cells } = topology(n);
    assert.equal(cells.length, 6 * n * n);
    for (const c of cells)
      for (const rot of DIRS)
        for (const dir of DIRS) {
          const next = oriented(c, rot, dir);
          const dest = cells[next.id];
          assert.deepEqual(oriented(dest, next.rot, (dir + 2) % 4), { id: c.id, rot });
          const [x, y] = local(c, n, rot);
          assert.deepEqual(local(dest, n, next.rot), [
            (n + x + [1, 0, -1, 0][dir]) % n,
            (n + y + [0, 1, 0, -1][dir]) % n,
          ]);
        }
  }
});

function replay(l) {
  const route = solve(l);
  assert.equal(route?.length, l.par, 'par for ' + (l.number ?? l.day));
  const seen = new Set();
  let s = spawn(l);
  for (const d of route) {
    assert(!won(l, s));
    assert(d !== 4 || l.pulses);
    const a = move(l, s, d);
    assert(!a.hit && !a.block);
    if (a.jump) seen.add('jump');
    if (a.warp) seen.add('warp');
    if (a.kind === 'cool' || a.wait) seen.add('pulse');
    s = a.state;
    if (l.tiles[s.id] === 'gate') {
      assert(s.bits & 32);
      seen.add('gate');
    }
  }
  assert(won(l, s));
  assert.equal(collected(s), l.gems.length);
  assert.equal(s.steps, l.par);
  assert.equal(stars(s.steps, l.par), 3);
  return seen;
}
test('All sixty puzzles are solvable at the advertised goal and detours cannot trap the player', () => {
  assert.equal(LEVELS, 60);
  const layouts = new Set();
  for (let i = 1; i <= LEVELS; i++) {
    const l = campaign(i);
    layouts.add(l.tiles.join(','));
    assert(recoverable(l));
    if (i > 40) assert(recoverable(l, 32));
    const used = replay(l);
    if (i >= 11 && i <= 20) assert(used.has('jump'));
    if (i >= 21 && i <= 30) assert(used.has('warp'));
    if (i >= 31 && i <= 40) assert(used.has('pulse'));
    if (i >= 41) assert(used.has('gate'));
    if (i > 50) assert(used.has('warp') || used.has('jump'));
  }
  assert.equal(layouts.size, LEVELS);
  assert.equal(stars(6, 4), 2);
  assert.equal(stars(7, 4), 1);
});
test('Spikes cost two moves, walls keep the turn and gems count only once', () => {
  const l = campaign(3);
  const a = move(l, spawn(l), 3);
  assert.equal(collected(a.state), 1);
  const b = move(l, a.state, 0);
  assert(b.hit);
  assert.equal(b.state.steps, 3);
  assert.equal(b.state.id, a.state.id);
  const c = move(l, move(l, b.state, 1).state, 3);
  assert.equal(collected(c.state), 1);
  const w = campaign(4),
    s = spawn(w);
  assert.equal(move(w, s, 0).block, 'wall');
  assert.equal(move(w, s, 0).state, s);
});
test('Daily puzzles change at midnight UTC−04, are repeatable and have no dead ends', () => {
  const before = dateCode(new Date('2026-12-27T03:59:59Z')),
    after = dateCode(new Date('2026-12-27T04:00:00Z'));
  assert.equal(before, '2026-12-26');
  assert.equal(after, '2026-12-27');
  assert.deepEqual(daily(before), daily(before));
  assert.notDeepEqual(daily(before).tiles, daily(after).tiles);
  for (let i = 0; i < 14; i++) {
    const day = dateCode(new Date(Date.UTC(2026, 11, 26 + i, 12)));
    const l = daily(day);
    assert.equal(l.day, day);
    assert(recoverable(l));
    replay(l);
  }
});
test('Pulse spawns only reachable gems with accurate directions as distances increase', () => {
  const l = sprint(),
    rng = random(32001);
  let s = spawn(l);
  for (let i = 0; i < 150; i++) {
    const gem = place(l, s, rng, i);
    assert.notEqual(s.id, gem);
    assert.equal(l.tiles.filter((t) => t === 'gem').length, 1);
    let steps = 0;
    while (s.id !== gem) {
      const d = chase(l, s);
      assert(d >= 0 && d < 4);
      const a = move(l, s, d);
      assert(!a.hit && !a.block);
      s = a.state;
      assert(++steps <= 6);
    }
    assert.equal(steps, i === 0 ? 2 : 3 + Math.min(3, Math.floor(i / 5)));
  }
});

const read = (f) => readFileSync(new URL('../integro-box/' + f, import.meta.url), 'utf8');
test('An explicit O Cubo link survives sign-in, opens once, records its catalog entry and closes cleanly', async (t) => {
  const gate = read('gate.js')
    .replace(/^import .*;\n/gm, '')
    .replaceAll('await import(', 'await loadModule(')
    .replace("location.replace('./entrar.html')", "location.hash='signed-out'");
  const { window: w } = new JSDOM(read('jogar.html'), {
    url: 'https://example.test/integro-box/jogar.html?jogo=o-cubo',
    runScripts: 'outside-only',
  });
  t.after(() => w.close());
  const d = w.document;
  w.sessionStorage.setItem('box-shark-request', String(Date.now()));
  w.requireFamily = async () => null;
  const run = () => w.eval('(async()=>{' + gate + '})()');
  await run();
  assert(w.sessionStorage.getItem('box-cubo-request'));
  assert.equal(w.sessionStorage.getItem('box-shark-request'), null);
  assert(!d.querySelector('#cuboApp'));
  w.history.replaceState({}, '', w.location.pathname);
  w.requireFamily = async () => ({ id: 'test-user' });
  let change;
  w.supabase = {
    auth: {
      onAuthStateChange(cb) {
        change = cb;
      },
    },
  };
  w.loadModule = async () => new Proxy({}, { get: (_, k) => (k === 'then' ? undefined : () => {}) });
  const append = d.body.append.bind(d.body);
  d.body.append = (...nodes) => {
    append(...nodes);
    for (const node of nodes)
      if (node.tagName === 'SCRIPT')
        queueMicrotask(() => {
          if (node.src.includes('cubo/loader.js')) w.eval(read('cubo/loader.js'));
          if (node.src.includes('/catalog.js')) w.eval(read('catalog.js'));
          node.onload();
        });
  };
  d.getElementById('brandHome').onclick = () => d.getElementById('lobby').classList.remove('hidden');
  await run();
  const getFrame = () => d.querySelector('#cuboApp iframe');
  assert.equal(w.sessionStorage.getItem('box-cubo-request'), null);
  assert.equal(w.localStorage.getItem('box:test-user:catalog-recent-v1'), '["o-cubo"]');
  assert.equal(getFrame()?.title, 'O Cubo');
  assert.match(getFrame().src, /\/cubo\/index\.html/);
  const art = d.querySelector('[data-catalog-game="o-cubo"] .catalog-cover');
  assert.match(art.querySelector('img').src, /\/cubo\/capa\.webp/);
  const exit = (origin, source) =>
    w.dispatchEvent(
      new w.MessageEvent('message', { origin, source, data: { type: 'integro-cubo-exit' } }),
    );
  exit('https://other.example', getFrame().contentWindow);
  assert(getFrame());
  exit(w.location.origin, w);
  assert(getFrame());
  exit(w.location.origin, getFrame().contentWindow);
  assert(!getFrame());
  assert(!d.body.classList.contains('cubo-playing'));
  assert(!d.getElementById('lobby').classList.contains('hidden'));
  art.click();
  await Promise.resolve();
  assert(getFrame());
  change('SIGNED_OUT', null);
  assert(!getFrame());
  assert.equal(d.body.style.overflow, '');
});
