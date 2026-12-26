// The whole board runs on a six-beat clock, not wall time.
// A player can always spend a move to wait in place. Water changes travel time only.
const WATER = [0, 0.45, 1, 1, 0.62, 0.25];
const WALK = [0, 1, 2, 2, 1, 0];
export const patrolCell = (p, t) => p[WALK[(t + p[3]) % 6]];
export const phaseOf = (thing, t) => (t + thing.at(-1)) % 6;
export const untilQuake = (l, t) => (l.quake < 0 ? Infinity : (l.quake - t + 6) % 6);
export const danger = (l, id, s) => l.beats[s.turn].danger[id];
export function install(l, [pools = [], guns = [], guards = [], quake = -1] = []) {
  for (const [id] of guns) l.tiles[id] = 'wall';
  l.quake = quake;
  l.guns = guns;
  l.guards = guards;
  l.pools = pools.map(([id, offset]) => {
    const origin = l.cells[id],
      tiles = [id];
    for (const edge of origin.edges) {
      const c = l.cells[edge.id];
      if (c.face === origin.face && ['', 'gem', 'key'].includes(l.tiles[c.id])) tiles.push(c.id);
    }
    return { id, offset, tiles };
  });
  const n = l.cells.length;
  l.period = guns.length || guards.length || pools.length || quake >= 0 ? 6 : l.pulses ? 2 : 1;
  l.canWait = l.period > 1 && !l.race;
  l.beats = Array.from({ length: l.period }, (_, t) => {
    const water = new Float32Array(n),
      danger = Array(n).fill(''),
      fire = new Float32Array(n);
    for (const { offset, tiles } of l.pools) {
      const depth = WATER[(offset + t) % 6];
      for (const id of tiles) water[id] = Math.max(water[id], depth);
    }
    return { water, danger, fire, shots: [], quake: t === quake };
  });
  for (const [t, b] of l.beats.entries()) {
    for (const gun of guns) {
      const target = gun[1],
        age = phaseOf(gun, t);
      if (age === 0) b.shots.push(gun);
      // A soaked target steams instead of igniting. Once extinguished,
      // the same projectile can never reappear as the puddle drains.
      if (age > 2) continue;
      const wet = (delta) => l.beats[(t + 6 - delta) % 6].water[target] > 0.1;
      if (age === 0) {
        if (!wet(-1)) b.danger[target] = 'aim';
        continue;
      }
      if (wet(0) || (age === 2 && wet(1))) continue;
      b.fire[target] = age === 1 ? 1 : 0.49;
      b.danger[target] = 'fire';
    }
    // Mark both ends of each dangerous patrol step. A tremor stuns the sentries.
    if (!b.quake)
      for (const p of guards) {
        b.danger[patrolCell(p, t)] = 'guard';
        b.danger[patrolCell(p, t + 1)] = 'guard';
      }
  }
  return l;
}
export function travel(l, s, action) {
  const { state: v } = action,
    old = l.beats[s.turn],
    next = l.beats[v.turn];
  const advances = v.turn !== s.turn;
  const depth = action.land ? Math.max(old.water[s.id], old.water[action.land.id]) : 0;
  const cross = action.land && l.cells[s.id].face !== l.cells[action.land.id].face;
  let ms = action.wait
    ? 235
    : !action.land
      ? 196
      : action.warp
        ? 468
        : cross
          ? 355
          : action.jump
            ? 315
            : 202;
  const visible = l.cells[s.id].face;
  const shot = advances && old.shots.some((g) => l.cells[g[0]].face === visible);
  const shake = advances && next.quake;
  if (depth) ms *= 1 + depth * 1.05;
  if (shot) ms = Math.max(ms, 415);
  if (shake) ms = Math.max(ms, 430);
  return { duration: Math.round(ms), shot, shake, depth };
}
