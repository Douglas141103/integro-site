export const WORLD = 1600,
  DURATION = 120,
  BOOST = 1.25,
  COOLDOWN = 5,
  WAVE = 30;
export const COLORS = [
  '#18fbe0',
  '#ffad29',
  '#b690ff',
  '#ff6199',
  '#adf335',
  '#55bbff',
  '#ff7045',
  '#fff056',
];
export const MAPS = ['Baía do Sol', 'Cidade Neon', 'Vila Nevada'];
export function random(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const distance = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
export function city(seed, zone = Math.abs(seed) % 3) {
  const rng = random(seed),
    a = [];
  for (let bx = 0; bx < 5; bx++)
    for (let by = 0; by < 5; by++) {
      const put = (x, y, kind, r, value) =>
        a.push({
          id: a.length,
          x: bx * 320 + x,
          y: by * 320 + y,
          kind,
          r,
          value,
          color: Math.floor(rng() * 5),
        });
      // Open lanes, with space between pickups even at a small radius.
      for (let i = 0; i < 10; i++) put(26 + i * 29, 26 + rng() * 9, 'cone', 5, 1);
      for (let i = 0; i < 6; i++) put(24 + rng() * 10, 102 + i * 36, 'bin', 7, 2);
      for (let i = 0; i < 3; i++) put(121 + i * 78, 65, 'car', 17, 8);
      put(64, 160, 'tree', 13, 5);
      put(64, 245, 'tree', 13, 5);
      put(63, 65, (bx + by + zone) % 3 === 0 ? 'shield' : 'magnet', 10, 4);
      const lot = (bx + by * 3 + zone + Math.abs(seed)) % 5;
      if (lot === 0) {
        // Park, neon plaza or snow garden with a bonus at its centre.
        for (let i = 0; i < 10; i++)
          put(
            202 + Math.cos((i * Math.PI) / 5) * 82,
            202 + Math.sin((i * Math.PI) / 5) * 82,
            'tree',
            13,
            5,
          );
        put(202, 202, 'star', 12, 28);
      } else if (lot === 1 || (zone === 2 && lot === 2)) {
        for (const x of [149, 254]) for (const y of [159, 265]) put(x, y, 'house', 25, 16);
        for (let i = 0; i < 4; i++) put(202, 125 + i * 51, 'tree', 13, 5);
      } else {
        put(143, 153, 'house', 25, 16);
        put(248, 153, 'tower', 42, 36);
        put(lot === 3 ? 168 : 241, 252, 'tower', 58, 65);
        put(lot === 3 ? 266 : 136, 226, 'tree', 13, 5);
        put(
          lot === 3 ? 250 : 147,
          278,
          zone === 1 ? 'car' : 'tree',
          zone === 1 ? 17 : 13,
          zone === 1 ? 8 : 5,
        );
      }
    }
  return a;
}
export function spawn(slot) {
  const [x, y] = [
    [1344, 766],
    [1024, 1406],
    [384, 1406],
    [64, 1086],
    [384, 446],
    [704, 126],
    [1344, 446],
    [704, 1086],
  ][slot];
  return { x, y };
}
function respawnPoint(m, me) {
  let best = -Infinity,
    point;
  for (let i = 0; i < 8; i++) {
    const s = spawn((me.slot + i) % 8);
    let separation = WORLD,
      food = 0;
    for (const p of m.players)
      if (p !== me && !p.respawn) separation = Math.min(separation, Math.sqrt(distance(s, p)) - p.r);
    for (const o of m.objects) if (!o.gone && o.r <= me.r * 0.82 && distance(s, o) < 230 ** 2) food++;
    const merit = separation + Math.min(16, food) * 8;
    if (merit > best) {
      point = s;
      best = merit;
    }
  }
  return point;
}
function steer(m, p) {
  const live = m.players.filter((q) => q !== p && !q.respawn);
  const danger = !p.immune && live.find((q) => q.r >= p.r * 1.4 && distance(q, p) < (q.r + 125) ** 2);
  let x = 0,
    y = 0;
  if (danger) {
    x = p.x - danger.x;
    y = p.y - danger.y;
    if (p.x < 60 || p.x > WORLD - 60) x += (WORLD / 2 - p.x) * 0.2;
    if (p.y < 60 || p.y > WORLD - 60) y += (WORLD / 2 - p.y) * 0.2;
  } else {
    if (!p.target || p.target.gone || p.rethink < m.time) {
      let best = Infinity;
      p.target = null;
      for (const o of m.objects) {
        if (o.gone || o.r > p.r * 0.82) continue;
        const merit = distance(o, p) / (1 + Math.min(50, o.value) * 0.085);
        if (merit < best) {
          best = merit;
          p.target = o;
        }
      }
      p.rethink = m.time + 0.38;
    }
    const prey = live.find((q) => !q.immune && q.r * 1.4 <= p.r && distance(p, q) < (p.r + 52) ** 2);
    const t = prey || p.target;
    if (t) {
      x = t.x - p.x;
      y = t.y - p.y;
    }
  }
  const d = Math.max(1, Math.hypot(x, y));
  return { x: x / d, y: y / d, boost: !!danger };
}
export class Match {
  constructor(seed, roster, zone = Math.abs(seed) % 3) {
    this.zone = zone;
    this.seed = seed;
    this.objects = city(seed, zone);
    this.time = 0;
    this.done = false;
    this.events = [];
    this.wave = 0;
    this.players = roster.map((p, i) => ({
      ...p,
      slot: p.slot ?? i,
      ...spawn(p.slot ?? i),
      r: 18,
      score: 0,
      immune: 3,
      respawn: 0,
      input: { x: 0, y: 0 },
      lastInput: 0,
      boost: 0,
      cool: 0,
      magnet: 0,
      combo: 0,
      chain: 0,
      maxCombo: 0,
      eaten: 0,
      kos: 0,
    }));
  }
  input(id, v) {
    const p = this.players.find((x) => x.id === id);
    if (!p || !Number.isFinite(v?.x) || !Number.isFinite(v?.y)) return;
    const len = Math.max(1, Math.hypot(v.x, v.y));
    p.input = { x: v.x / len, y: v.y / len, boost: v.boost === true };
    p.lastInput = this.time;
  }
  eat(p, o) {
    o.gone = true;
    o.eater = p.slot;
    o.at = this.time;
    p.eaten++;
    p.combo++;
    p.chain = 1.5;
    p.maxCombo = Math.max(p.combo, p.maxCombo);
    const value = o.value + Math.min(5, Math.floor(p.combo / 4));
    p.score += value;
    p.r = Math.min(
      150,
      Math.sqrt(p.r * p.r + (o.value * (p.bot ? 9 : 15)) / (1 + Math.max(0, p.r - 50) * 0.035)),
    );
    if (o.kind === 'magnet') p.magnet = 6;
    if (o.kind === 'shield') p.immune = Math.max(p.immune, 6);
    this.events.push({ slot: p.slot, value });
  }
  step(dt) {
    if (this.done || !Number.isFinite(dt) || dt <= 0) return;
    dt = Math.min(dt, 0.05);
    this.time = Math.min(DURATION, this.time + dt);
    this.events = [];
    if (this.time < DURATION && this.time >= (this.wave + 1) * WAVE) {
      this.wave++;
      for (const o of this.objects)
        if (
          o.gone &&
          (o.r <= 25 || this.wave === 2) &&
          this.time - o.at > 3 &&
          !this.players.some((p) => !p.respawn && distance(o, p) < (p.r + 15) ** 2)
        )
          o.gone = false;
    }
    for (const p of this.players) {
      for (const k of ['immune', 'respawn', 'boost', 'cool', 'magnet', 'chain'])
        p[k] = Math.max(0, p[k] - dt);
      if (!p.chain) p.combo = 0;
      if (p.respawn) continue;
      const v = p.bot ? steer(this, p) : this.time - p.lastInput > 0.7 ? { x: 0, y: 0 } : p.input;
      if (v.boost && !p.cool) {
        p.boost = BOOST;
        p.cool = COOLDOWN;
      }
      const speed =
        (p.bot ? 65 + p.slot * 6 : 174) * (1 - Math.min(0.26, p.r * 0.0019)) * (p.boost ? 1.85 : 1);
      const edge = p.r * 0.46;
      p.x = clamp(p.x + v.x * speed * dt, edge, WORLD - edge);
      p.y = clamp(p.y + v.y * speed * dt, edge, WORLD - edge);
    }
    for (const o of this.objects) {
      // Stagger refills between waves, especially in a busy eight-player city.
      if (
        o.gone &&
        this.time - o.at > 18 + (o.id % 7) &&
        o.r <= 25 &&
        !this.players.some((p) => !p.respawn && distance(o, p) < (p.r + 35) ** 2)
      )
        o.gone = false;
      if (o.gone) continue;
      let winner = null,
        best = Infinity;
      for (const p of this.players) {
        if (p.respawn || o.r > p.r * 0.82) continue;
        const d = distance(p, o),
          reach = p.r - o.r * 0.18 + (p.magnet ? 40 : 0);
        if (d < reach ** 2 && (d < best || (d === best && p.slot < winner.slot))) {
          best = d;
          winner = p;
        }
      }
      if (winner) this.eat(winner, o);
    }
    for (const p of this.players)
      for (const q of this.players) {
        if (
          p === q ||
          p.respawn ||
          q.respawn ||
          q.immune ||
          p.r < q.r * 1.4 ||
          distance(p, q) > (p.r - q.r * 0.45) ** 2
        )
          continue;
        const bonus = Math.max(10, Math.min(120, Math.floor(q.score * 0.14)));
        p.score += bonus;
        p.kos++;
        p.r = Math.min(150, Math.sqrt(p.r * p.r + bonus * 8));
        q.score = Math.floor(q.score * 0.9);
        q.r = Math.max(18, q.r * 0.76);
        q.respawn = 1.4;
        q.immune = 6.4;
        q.boost = q.cool = q.magnet = q.combo = q.chain = 0;
        Object.assign(q, respawnPoint(this, q));
        q.input = { x: 0, y: 0 };
      }
    this.done = this.time >= DURATION;
  }
  snapshot() {
    return {
      time: this.time,
      done: this.done,
      players: this.players.map(
        ({
          id,
          slot,
          x,
          y,
          r,
          score,
          immune,
          respawn,
          bot,
          boost,
          cool,
          magnet,
          combo,
          chain,
          maxCombo,
          eaten,
          kos,
        }) => ({
          id,
          slot,
          x,
          y,
          r,
          score,
          immune,
          respawn,
          bot,
          boost,
          cool,
          magnet,
          combo,
          chain,
          maxCombo,
          eaten,
          kos,
        }),
      ),
      gone: this.objects.filter((o) => o.gone).map((o) => [o.id, o.eater, o.at]),
    };
  }
}
export function applySnapshot(view, s) {
  if (
    !s ||
    !Number.isFinite(s.time) ||
    s.time < view.time ||
    s.time > DURATION ||
    !Array.isArray(s.players) ||
    !s.players.length ||
    s.players.length > 8 ||
    !Array.isArray(s.gone) ||
    s.gone.length > view.objects.length
  )
    return false;
  if (
    s.players.some(
      (p) =>
        !p ||
        ![
          p.x,
          p.y,
          p.r,
          p.score,
          p.slot,
          p.immune,
          p.respawn,
          p.boost,
          p.cool,
          p.magnet,
          p.combo,
          p.chain,
          p.maxCombo,
          p.eaten,
          p.kos,
        ].every(Number.isFinite) ||
        p.x < 0 ||
        p.y < 0 ||
        p.x > WORLD ||
        p.y > WORLD ||
        p.r < 1 ||
        p.r > 150 ||
        !Number.isInteger(p.slot) ||
        p.slot < 0 ||
        p.slot > 7,
    )
  )
    return false;
  if (
    s.gone.some(
      (item) =>
        !Array.isArray(item) ||
        item.length !== 3 ||
        !Number.isInteger(item[0]) ||
        item[0] < 0 ||
        item[0] >= view.objects.length ||
        !Number.isInteger(item[1]) ||
        item[1] < 0 ||
        item[1] > 7 ||
        !Number.isFinite(item[2]),
    )
  )
    return false;
  view.time = s.time;
  view.wave = Math.min(3, Math.floor(s.time / WAVE));
  view.done = !!s.done;
  view.players = s.players;
  for (const o of view.objects) o.gone = false;
  for (const [id, eater, at] of s.gone) Object.assign(view.objects[id], { gone: true, eater, at });
  return true;
}
