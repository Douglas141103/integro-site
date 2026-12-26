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
  campaignGoals,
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
    assert(d !== 4 || l.canWait);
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
  assert.equal(stars(s.steps, l.goals), 3);
  const { three, two } = l.goals;
  assert(three >= l.par + 2 && three <= l.par + Math.max(2, Math.ceil(l.par * 0.35)));
  assert(two >= three + 2 && two >= Math.floor(l.par * 1.5));
  assert.equal(stars(three, l.goals), 3);
  assert.equal(stars(three + 1, l.goals), 2);
  assert.equal(stars(two, l.goals), 2);
  assert.equal(stars(two + 1, l.goals), 1);
  return seen;
}
test('All sixty puzzles retain their optimal route with reachable three- and two-star targets', () => {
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
  assert.equal(campaignGoals.length, LEVELS);
  assert.deepEqual(campaignGoals[0], { three: 6, two: 8 });
  assert.deepEqual(campaignGoals[44], { three: 41, two: 55 });
  assert.deepEqual(campaignGoals[59], { three: 45, two: 57 });
});
test('A detour can still earn three stars and saved results never lose stars', () => {
  for (let i = 1; i <= LEVELS; i++) {
    const l = campaign(i);
    assert.equal(l.goals, campaignGoals[i - 1]);
    for (let score = 1; score <= l.goals.two + 5; score++) {
      const old = score <= l.par ? 3 : score <= Math.floor(l.par * 1.5) ? 2 : 1;
      assert(stars(score, campaignGoals[i - 1]) >= old);
    }
  }
  const l = campaign(1);
  for (const [extra, expected] of [
    [0, 3],
    [1, 3],
    [2, 2],
    [3, 1],
  ]) {
    let s = spawn(l);
    for (let k = 0; k < extra; k++) for (const d of [3, 1]) s = move(l, s, d).state;
    for (const d of solve(l, s)) s = move(l, s, d).state;
    assert(won(l, s));
    assert.equal(s.steps, l.par + 2 * extra);
    assert.equal(stars(s.steps, l.goals), expected);
  }
  assert.equal(sprint().goals, undefined);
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

import { travel, phaseOf, patrolCell, untilQuake } from '../integro-box/cubo/cycle.mjs';
import { worldFor, locations } from '../integro-box/cubo/worlds.mjs';
import { rollPose } from '../integro-box/cubo/roll.mjs';
import { dot } from '../integro-box/cubo/core.mjs';
test('Quarter turns have orthonormal faces, rise onto an edge and roll in the selected direction', () => {
  const almost = (a, b) => assert(Math.abs(a - b) < 1e-7, a + ' vs ' + b);
  for (const d of DIRS) {
    const initial = rollPose(d, 0),
      mid = rollPose(d, 0.5),
      end = rollPose(d, 1);
    almost(initial.along, 0);
    almost(mid.along, 0.5);
    almost(end.along, 1);
    almost(mid.lift, Math.SQRT1_2);
    almost(end.lift, 0.5);
    almost(end.normal[0], [1, 0, -1, 0][d]);
    almost(end.normal[1], [0, 1, 0, -1][d]);
    for (let n = 0; n <= 20; n++) {
      const { right, down, normal } = rollPose(d, n / 20);
      for (let v of [right, down, normal]) almost(dot(v, v), 1);
      almost(dot(right, down), 0);
      almost(dot(right, normal), 0);
      almost(dot(normal, down), 0);
    }
    almost(rollPose(d, 0.5, true).along, 0.5);
    almost(rollPose(d, 0.25, true).lift, Math.SQRT1_2);
  }
});
test('Unique stage colors, alternating landscapes and staggered introduction of hazards', () => {
  const levels = Array.from({ length: 60 }, (_, i) => campaign(i + 1)),
    worlds = levels.map(worldFor);
  assert.equal(new Set(worlds.map((w) => w.colors.join())).size, 60);
  assert.equal(new Set(locations).size, 60);
  assert.equal(new Set(worlds.map((w) => w.scene)).size, 6);
  for (let i = 1; i < 60; i++) assert.notEqual(worlds[i].scene, worlds[i - 1].scene);
  assert.equal(levels.find((l) => l.quake !== -1).number, 4);
  assert.equal(levels.find((l) => l.pools.length).number, 5);
  assert.equal(levels.find((l) => l.guards.length).number, 6);
  assert.equal(levels.find((l) => l.guns.length).number, 7);
  const last = levels.at(-1);
  assert(last.guns.length >= 2 && last.guards.length >= 2 && last.pools.length >= 2 && last.quake >= 0);
});
test('Shots launch toward a marked tile, burn down over two turns and go out. Flooding prevents reignition.', () => {
  const l = campaign(7),
    g = l.guns[0],
    target = g[1];
  assert.equal(l.tiles[g[0]], 'wall');
  assert.equal(l.beats[0].danger[target], 'aim');
  const s = spawn(l),
    wait = move(l, s, 4);
  assert(travel(l, s, wait).shot);
  assert.equal(l.beats[1].fire[target], 1);
  assert(l.beats[2].fire[target] > 0 && l.beats[2].fire[target] < 1);
  assert.equal(l.beats[3].fire[target], 0);
  assert.equal(l.beats[3].danger[target], '');
  const next = move(l, s, 0),
    hit = move(l, next.state, 1);
  assert.equal(hit.risk, 'fire');
  assert.equal(hit.state.id, next.state.id);
  assert.equal(hit.state.steps, 3);
  assert.equal(hit.state.faults, 1);
  assert.equal(hit.state.turn, 2);
  assert.deepEqual(move(l, s, 0).state, next.state);
  let steam = 0,
    extinguished = 0;
  for (let i = 7; i <= 60; i++) {
    const a = campaign(i);
    for (const gun of a.guns) {
      const id = gun[1];
      assert.equal(a.cells[gun[0]].face, a.cells[id].face);
      for (let t = 0; t < 6; t++) {
        const b = a.beats[t],
          after = a.beats[(t + 1) % 6];
        if (phaseOf(gun, t) === 0 && after.water[id] > 0) {
          steam++;
          assert.equal(b.danger[id], '');
          assert.equal(after.fire[id], 0);
          assert.equal(a.beats[(t + 2) % 6].fire[id], 0);
        }
        if (b.fire[id] && after.water[id]) {
          extinguished++;
          assert.equal(after.fire[id], 0);
        }
      }
    }
  }
  assert(steam > 0 && extinguished > 0);
});
test('Walking through a flooded square takes longer than after draining, without charging extra steps', () => {
  const l = campaign(5),
    s = spawn(l),
    wet = move(l, s, 2),
    id = wet.state.id;
  assert.equal(id, l.pools[0].id);
  assert.equal(l.beats[0].water[id], 1);
  assert(l.beats[1].water[id] > l.beats[2].water[id]);
  assert.equal(l.beats[3].water[id], 0);
  const wait = move(l, move(l, move(l, s, 4).state, 4).state, 4).state;
  const dry = move(l, wait, 2);
  assert.equal(dry.state.id, id);
  assert.equal(wet.state.steps, 1);
  assert.equal(travel(l, wait, dry).depth, 0);
  assert(travel(l, s, wet).duration > travel(l, wait, dry).duration * 1.7);
});
test('Guard collisions, safe waiting and quake stun use the same clock as the route planner', () => {
  const l = campaign(6),
    s = spawn(l),
    hit = move(l, s, 0);
  assert.equal(hit.risk, 'guard');
  assert.equal(hit.state.steps, 2);
  let v = s;
  for (let i = 0; i < 6; i++) v = move(l, v, 4).state;
  assert.equal(v.id, s.id);
  assert.equal(v.faults, 0);
  assert.equal(v.turn, 0);
  const q = campaign(10),
    p = q.guards[0];
  let w = spawn(q);
  while (untilQuake(q, w.turn) > 1) w = move(q, w, 4).state;
  const a = move(q, w, 4);
  assert(travel(q, w, a).shake);
  assert(q.beats[a.state.turn].quake);
  assert.equal(q.beats[q.quake].danger[patrolCell(p, q.quake)], '');
  assert.equal(q.beats[(q.quake + 1) % 6].danger[patrolCell(p, q.quake + 1)], 'guard');
  assert.equal(move(q, a.state, 4).state.faults, 0);
});

import { sprites, paint } from '../integro-box/cubo/art.mjs';
import { skins } from '../integro-box/cubo/scene.mjs';
import { icon } from '../integro-box/cubo/design.mjs';
test('Each robot has a visor and casing. Each painted tile, prop and power stays inside its WebP sheet.', () => {
  const sheets = new Map();
  for (const [id, r] of sprites) {
    if (!sheets.has(r.name)) {
      const data = readFileSync(new URL('../integro-box/cubo/' + r.name + '.webp', import.meta.url));
      assert.equal(data.toString('ascii', 8, 16), 'WEBPVP8X');
      assert(data[20] & 16, 'Missing transparency on ' + r.name);
      sheets.set(r.name, {
        width: data.readUIntLE(24, 3) + 1,
        height: data.readUIntLE(27, 3) + 1,
        boxes: [],
      });
    }
    const s = sheets.get(r.name);
    assert(
      r.w > 0 && r.h > 0 && r.x >= 0 && r.y >= 0 && r.x + r.w <= s.width && r.y + r.h <= s.height,
      id,
    );
    for (const other of s.boxes)
      assert(
        r.x + r.w <= other.x ||
          other.x + other.w <= r.x ||
          r.y + r.h <= other.y ||
          other.y + other.h <= r.y,
        id + ' crosses into another sprite',
      );
    s.boxes.push(r);
  }
  assert.equal(sheets.size, 4);
  for (const s of sheets.values()) assert.equal(s.boxes.length, 16);
  for (let i = 0; i < skins.length; i++) {
    assert(sprites.has('face' + i));
    assert(sprites.has('case' + i));
  }
  for (let i = 0; i < 6; i++) assert(sprites.has('floor' + i));
  for (const id of 'guard sentry cannon shot fire ember spikes water drain swirl jump warp gate key bonus shield bubble cool hot'.split(
    ' ',
  )) {
    assert(sprites.has(id), id);
    assert.equal(paint(null, id, 0, 0, 1), false);
    assert(icon(id).includes('#art-' + id + '"'));
  }
  assert(!icon('arrow').includes('<use'));
});
