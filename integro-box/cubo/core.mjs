import { install, danger } from './cycle.mjs?v=2';
import { layouts } from './layouts.mjs?v=2';
// Canonical world coordinates. R, D and N are right, down and outward on each face.
export const X = [1, 0, 0],
  Y = [0, 1, 0],
  Z = [0, 0, 1];
export const mul = (p, k) => [p[0] * k, p[1] * k, p[2] * k];
export const add = (p, q) => [p[0] + q[0], p[1] + q[1], p[2] + q[2]];
export const dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
const neg = (p) => mul(p, -1);
export const faces = [
  [X, Y, Z],
  [neg(Z), Y, X],
  [neg(X), Y, neg(Z)],
  [Z, Y, neg(X)],
  [X, Z, neg(Y)],
  [X, neg(Z), Y],
].map(([r, d, n], id) => ({ r, d, n, id, axes: [r, d, neg(r), neg(d)] }));
export const LEVELS = 60,
  DIRS = [0, 1, 2, 3],
  arrows = ['→', '↓', '←', '↑', '•'];
export function random(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
export function dateCode(now = new Date()) {
  // The puzzle changes at midnight in Manaus, including on devices in other zones.
  return new Date(+now - 14400000).toISOString().slice(0, 10);
}
const cache = new Map();
export function topology(n) {
  if (cache.has(n)) return cache.get(n);
  const cells = [],
    m = (n - 1) / 2,
    at = (face, x, y) => face * n * n + y * n + x;
  for (const f of faces)
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const p = add(mul(f.n, n / 2), add(mul(f.r, x - m), mul(f.d, y - m)));
        const edges = DIRS.map((i) => {
          const dx = [1, 0, -1, 0][i],
            dy = [0, 1, 0, -1][i],
            u = x + dx,
            v = y + dy;
          if (u >= 0 && u < n && v >= 0 && v < n) return { id: at(f.id, u, v), turn: 0 };
          // Fold a square of grid across the common edge. Carry the viewer's direction too.
          const adjacent = faces.find((g) => dot(g.n, f.axes[i]) === 1);
          const dest = add(p, mul(add(f.axes[i], neg(f.n)), 0.5));
          const j = adjacent.axes.findIndex((a) => dot(a, f.n) === -1);
          return {
            id: at(adjacent.id, dot(dest, adjacent.r) + m, dot(dest, adjacent.d) + m),
            turn: (4 + j - i) % 4,
          };
        });
        cells.push({ face: f.id, x, y, p, edges, id: cells.length });
      }
  const graph = { cells, n, at };
  cache.set(n, graph);
  return graph;
}
export function oriented(cell, rot, d) {
  const edge = cell.edges[(rot + d) % 4];
  return { id: edge.id, rot: (rot + edge.turn) % 4 };
}
export function local(cell, n, rot) {
  const { x, y } = cell,
    l = n - 1;
  return [
    [x, y],
    [y, l - x],
    [l - x, l - y],
    [l - y, x],
  ][rot];
}
export const spawn = (level) => ({
  id: level.start,
  rot: 0,
  bits: 0,
  tick: 0,
  turn: 0,
  steps: 0,
  faults: 0,
});
export const collected = (s) => {
  let v = s.bits & 31,
    sum = 0;
  while (v) {
    v &= v - 1;
    sum++;
  }
  return sum;
};
export const won = (l, s) => s.id === l.exit && (s.bits & l.all) === l.all;
export function tile(l, id, s) {
  const type = l.tiles[id];
  if (type === 'gate' && s.bits & 32) return '';
  if (type === 'key' && s.bits & 32) return '';
  if (type === 'pulse0' || type === 'pulse1') return Number(type[5]) === s.tick ? 'hot' : 'cool';
  if (type === 'gem' && s.bits & l.items[id]) return '';
  return type;
}
// Shared movement rules for the game, hint engine and level validator.
export function move(l, s, d) {
  const here = l.cells[s.id];
  const turn = (s.turn + 1) % l.period;
  if (d === 4 && !l.canWait) return { state: s, block: 'wait' };
  if (d === 4) return { state: { ...s, turn, tick: 1 - s.tick, steps: s.steps + 1 }, wait: true };
  const mid = oriented(here, s.rot, d);
  const jump = l.tiles[s.id] === 'spring';
  const land = jump ? oriented(l.cells[mid.id], mid.rot, d) : mid;
  const kind = tile(l, land.id, s);
  if (kind === 'gate' || kind === 'wall') return { state: s, block: kind };
  const risk = danger(l, land.id, s);
  if (risk)
    return {
      state: { ...s, turn, tick: 1 - s.tick, steps: s.steps + 2, faults: s.faults + 1 },
      hit: true,
      risk,
    };
  if (kind === 'spike' || kind === 'hot')
    return { state: { ...s, steps: s.steps + 2, faults: s.faults + 1 }, hit: true };
  const warp = kind === 'warp';
  const to = warp ? { id: l.warps[land.id], rot: land.rot } : land;
  const state = {
    ...s,
    ...to,
    turn,
    bits: s.bits | l.items[land.id],
    tick: 1 - s.tick,
    steps: s.steps + 1,
  };
  return { state, land, mid, jump, warp, kind };
}
// All four headings are available from any orientation, so orientation changes the
// answer's arrows but not reachability. Retain the first heading for each BFS node.
export function solve(l, initial = spawn(l)) {
  if (won(l, initial)) return [];
  const n = l.cells.length,
    seen = new Uint8Array(n * 64 * l.period),
    queue = [initial],
    prev = [-1],
    action = [-1];
  const code = (s) => (s.bits * l.period + s.turn) * n + s.id;
  seen[code(initial)] = 1;
  for (let k = 0; k < queue.length; k++) {
    const s = queue[k];
    for (let d = 0; d < (l.canWait ? 5 : 4); d++) {
      const result = move(l, s, d);
      if (result.block || result.hit) continue;
      const v = result.state,
        key = code(v);
      if (seen[key]) continue;
      seen[key] = 1;
      queue.push(v);
      prev.push(k);
      action.push(d);
      if (won(l, v)) {
        const path = [];
        for (let j = queue.length - 1; j > 0; j = prev[j]) path.push(action[j]);
        return path.reverse();
      }
    }
  }
  return null;
}
function board(n, start, exit, gems, obstacles = {}, theme = 0) {
  const graph = topology(n),
    size = graph.cells.length,
    items = new Uint8Array(size);
  const tiles = Array(size).fill(''),
    warps = {};
  gems.forEach((id, i) => {
    tiles[id] = 'gem';
    items[id] = 1 << i;
  });
  if (exit >= 0) tiles[exit] = 'exit';
  for (const [type, ids] of Object.entries(obstacles)) {
    for (const id of ids) {
      tiles[id] = type;
      if (type === 'key') items[id] = 32;
    }
    if (type === 'warp') {
      warps[ids[0]] = ids[1];
      warps[ids[1]] = ids[0];
    }
  }
  return install({
    ...graph,
    items,
    tiles,
    warps,
    theme,
    start,
    exit,
    gems,
    all: (1 << gems.length) - 1,
    pulses: tiles.includes('pulse0') || tiles.includes('pulse1'),
  });
}
export function generate(index, seed) {
  const tier = Math.floor((index - 1) / 10),
    n = index <= 10 ? 3 : index <= 35 ? 4 : 5;
  if (index === 1) return board(3, 6, 2, [7, 4, 5]);
  if (index === 2) return board(3, 3, 11, [4, 5, 12, 13]);
  if (index === 3) return board(3, 7, 37, [4, 1, 43, 40], { spike: [5, 3] });
  if (index === 4) return board(3, 4, 14, [1, 10, 16], { wall: [5, 13], spike: [2, 8] });
  const { at, cells } = topology(n),
    r = random(seed),
    start = at(0, n >> 1, n >> 1);
  const pool = cells.map((c) => c.id).filter((id) => id !== start);
  function choose(face = -1) {
    const list = face < 0 ? pool : pool.filter((id) => cells[id].face === face);
    const id = list[Math.floor(r() * list.length)];
    pool.splice(pool.indexOf(id), 1);
    return id;
  }
  const take = (k) => Array.from({ length: k }, () => choose());
  const order = [1, 4, 3, 5, 2];
  for (let i = 4; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const count = index % 10 === 0 ? 5 : index < 16 ? 3 : index < 36 ? 4 : 5;
  const gems = [choose(0), ...order.slice(0, count - 1).map((f) => choose(f))];
  const exit = choose(order[count - 1]);
  const features = {};
  if (tier >= 1) features.spring = [choose(0), ...take(tier === 1 ? 4 : 3)];
  if (tier >= 2) features.warp = [choose(0), choose(order[2])];
  if (tier >= 3) {
    features.pulse0 = [choose(0), ...take(6)];
    features.pulse1 = take(6);
  }
  if (tier >= 4) {
    features.key = [choose(order[1])];
    features.gate = take(8);
  }
  features.wall = take(Math.floor(cells.length * (0.085 + tier * 0.012)));
  features.spike = take(Math.floor(cells.length * (0.07 + tier * 0.005)));
  return board(n, start, exit, gems, features, tier);
}
// Extra steps for three stars. Each row is a ten-level chapter.
// Tuned against safe detours, wait turns and alternate crystal orders.
// Keep these out of the shortest-path solver so hints still find the best route.
const allowance = [
  [2, 2, 2, 2, 2, 3, 3, 3, 3, 4],
  [4, 2, 3, 3, 3, 4, 6, 5, 4, 4],
  [5, 3, 3, 4, 4, 4, 4, 5, 4, 5],
  [5, 4, 4, 5, 5, 5, 5, 5, 7, 5],
  [5, 5, 5, 5, 10, 5, 5, 6, 5, 6],
  [7, 6, 5, 6, 6, 6, 6, 7, 6, 7],
].flat();

// A few boards have very long but natural detours when the player follows
// the nearest pickup. Give those routes a chance to earn a second star.
const longDetours = { 11: 9, 17: 14, 21: 12, 34: 14, 39: 20, 45: 24, 51: 19, 55: 19, 57: 21, 58: 19 };
function goals(minimum, extra, detour = 0) {
  const three = minimum + extra;
  const two = Math.max(
    Math.floor(minimum * 1.5),
    three + Math.max(2, Math.round(minimum * 0.3)),
    minimum + detour,
  );
  return Object.freeze({ three, two });
}
export const campaignGoals = Object.freeze(
  layouts.map(([minimum], i) => goals(minimum, allowance[i], longDetours[i + 1])),
);
function dailyGoals(minimum) {
  return goals(minimum, Math.max(2, Math.round(minimum * 0.2)));
}
export function stars(steps, limits) {
  return steps <= limits.three ? 3 : steps <= limits.two ? 2 : 1;
}
export function campaign(index) {
  const l = generate(index, SEEDS[index - 1]);
  l.number = index;
  const [par, ...data] = layouts[index - 1];
  l.par = par;
  l.goals = campaignGoals[index - 1];
  install(l, data);
  return l;
}
// A spring or a warp may make a route one-way. Check the reverse graph from spawn.
// On alternating floors the player can wait, so both tick values are available.
export function recoverable(l, bits = 0) {
  const m = spawn(l);
  const rev = l.cells.map(() => []);
  for (const cell of l.cells)
    for (let d = 0; d < 4; d++) {
      for (let t = 0; t < l.period; t++) {
        const a = move(l, { ...m, bits, id: cell.id, turn: t, tick: t % 2 }, d);
        if (!a.hit && !a.block) rev[a.state.id].push(cell.id);
      }
    }
  const q = [m.id],
    seen = new Set(q);
  for (let j = 0; j < q.length; j++)
    for (const x of rev[q[j]])
      if (!seen.has(x)) {
        seen.add(x);
        q.push(x);
      }
  return l.cells.every(
    (c) =>
      seen.has(c.id) || ['wall', 'spike'].includes(l.tiles[c.id]) || (!bits && l.tiles[c.id] === 'gate'),
  );
}

export function daily(day) {
  const seed = Number(day.replaceAll('-', ''));
  for (let k = 0; k < 48; k++) {
    const l = generate(25 + (seed % 10), seed + Math.imul(k, 7919));
    // Give the daily puzzle a deterministic weather system on its starting face
    // and a guard or cannon elsewhere, retaining the original board generator.
    const open = (c) => c.id !== l.start && !l.tiles[c.id];
    const freeNeighbors = (c) =>
      c.edges.map((e) => l.cells[e.id]).filter((o) => o.face === c.face && open(o));
    const drain = l.cells.find((c) => !c.face && open(c) && freeNeighbors(c).length >= 2);
    const wall = l.cells.find(
      (c) => c.face === 1 && l.tiles[c.id] === 'wall' && freeNeighbors(c).length,
    );
    const mid = l.cells.find((c) => c.face === 4 && open(c) && freeNeighbors(c).length >= 2);
    const ends = mid && freeNeighbors(mid);
    install(l, [
      drain ? [[drain.id, seed % 6]] : [],
      wall ? [[wall.id, freeNeighbors(wall)[0].id, 0]] : [],
      mid ? [[ends[0].id, mid.id, ends[1].id, seed % 6]] : [],
      seed % 2 ? 3 : -1,
    ]);
    const route = solve(l);
    if (route?.length && recoverable(l)) {
      l.par = route.length;
      l.goals = dailyGoals(l.par);
      l.day = day;
      delete l.number;
      return l;
    }
  }
  const l = campaign(24);
  l.goals = dailyGoals(l.par);
  delete l.number;
  l.day = day;
  return l;
}
export function sprint() {
  const l = board(
    4,
    9,
    -1,
    [],
    { spike: [0, 7, 14, 17, 25, 39, 44, 49, 62, 68, 77, 82, 95], wall: [15, 19, 37, 57, 73, 84] },
    1,
  );
  l.race = true;
  install(l, [
    [
      [5, 0],
      [21, 3],
      [43, 1],
      [66, 4],
      [89, 2],
    ],
  ]);
  return l;
}
// Select the next crystal within a known, safe number of turns. A short path
// always exists and the target never spawns underneath the player.
export function place(l, s, rand, total) {
  if (l.gems.length) l.tiles[l.gems[0]] = '';
  const q = [s],
    seen = new Set([s.id]),
    length = [0],
    candidates = [];
  const target = total === 0 ? 2 : 3 + Math.min(3, Math.floor(total / 5));
  for (let i = 0; i < q.length; i++) {
    if (length[i] === target) {
      candidates.push(i);
      continue;
    }
    for (let d = 0; d < 4; d++) {
      const v = move(l, q[i], d).state;
      if (seen.has(v.id)) continue;
      q.push(v);
      seen.add(v.id);
      length.push(length[i] + 1);
    }
  }
  const id = q[candidates[Math.floor(rand() * candidates.length)] ?? q.length - 1].id;
  l.gems = [id];
  l.tiles[id] = 'gem';
  return id;
}
export function chase(l, s) {
  const q = [s],
    seen = new Set([s.id]),
    first = [-1];
  for (let i = 0; i < q.length; i++)
    for (let d = 0; d < 4; d++) {
      const v = move(l, q[i], d).state;
      if (seen.has(v.id)) continue;
      if (l.tiles[v.id] === 'gem') return i === 0 ? d : first[i];
      q.push(v);
      seen.add(v.id);
      first.push(i === 0 ? d : first[i]);
    }
  return -1;
}
const SEEDS = [
  97755313, 195510626, 293265939, 391021252, 490323627, 588078940, 687381315, 782816035, 880571348,
  977553130, 1077629036, 1176931411, 1271592600, 1370894975, 1469423819, 1567179132, 1664160914,
  1761142696, 1859671540, 1958973915, 2055182166, 2151390417, 2256881040, 2347674574, 2444656356,
  2545505793, 2647128761, 2737922295, 2835677608, 2938847638, 3033508827, 3128170016, 3231340046,
  3325227704, 3426077141, 3520738330, 3623134829, 3715475425, 3814777800, 3912533113, 4009514895,
  4122740828, 4233646168, 22510627, 104021789, 221888908, 303400070, 399608321, 503551882, 626833718,
  690553667, 804553131, 921646719, 986140199, 1086216105, 1202536162, 1281726731, 1391858540, 1475690295,
  1577313263,
];

// Short guidance to the closest collectible or exit off the current face.
export function compass(l, s) {
  const wantsKey = l.tiles.includes('key') && !(s.bits & 32);
  const goal = (id) =>
    (l.tiles[id] === 'gem' && !(s.bits & l.items[id])) ||
    (l.tiles[id] === 'key' && wantsKey) ||
    (id === l.exit && (s.bits & l.all) === l.all);
  if (l.cells.some((c) => c.face === l.cells[s.id].face && goal(c.id))) return -1;
  const q = [s],
    seen = new Set(),
    first = [-1];
  for (let i = 0; i < q.length; i++)
    for (let d = 0; d < (l.canWait ? 5 : 4); d++) {
      const x = move(l, q[i], d);
      if (x.hit || x.block) continue;
      const v = x.state,
        code = v.id * l.period + v.turn;
      if (seen.has(code)) continue;
      const path = i === 0 ? d : first[i];
      if (goal(v.id)) return path;
      q.push(v);
      seen.add(code);
      first.push(path);
    }
  return -1;
}
