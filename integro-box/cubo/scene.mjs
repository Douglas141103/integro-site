import { paint, hasArt } from './art.mjs?v=3';
import { rollPose, roller } from './roll.mjs?v=3';
import { floorFX, overhead, marker } from './effects.mjs?v=4';
import { fill, grad, poly, halo, circle, spark } from './brush.mjs?v=2';
import { faces, mul, add, dot, tile, oriented } from './core.mjs?v=4';

const TAU = 2 * Math.PI,
  mix = (a, b, t) => a + (b - a) * t,
  lerp = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
export const palettes = [
  ['#45efff', '#287aff', '#344899', '#122057', '#091037'],
  ['#38ffd5', '#12bbd5', '#1e747e', '#06354c', '#031432'],
  ['#cc8eff', '#a535fc', '#623eb7', '#281766', '#110942'],
  ['#ffbc72', '#f15488', '#9c3e6b', '#491942', '#2e0c39'],
  ['#b6faff', '#5780fc', '#4b7bba', '#193069', '#0b1643'],
  ['#fb77ea', '#6357ff', '#613194', '#2c135f', '#18062e'],
];
export const skins = [
  ['#ffffff', '#87a2eb', '#21fff5', '#ff8930'],
  ['#fcffae', '#f69c18', '#fff869', '#fa4e2c'],
  ['#7affdf', '#0d95ad', '#72ffbd', '#36ecff'],
  ['#ffb7f9', '#ae56ed', '#ff7dca', '#ffeb7c'],
  ['#ffd3a8', '#ff4f37', '#ff8e46', '#ffdb54'],
  ['#7894ec', '#241567', '#a1eaff', '#e665f6'],
  ['#efffff', '#85d3ef', '#ffffff', '#ffbd1a'],
  ['#e2ffff', '#646beb', '#7bfaff', '#ffc7f9'],
];
function surface(l, face) {
  const size = 128,
    n = l.n,
    art = document.createElement('canvas');
  art.width = art.height = n * size;
  const c = art.getContext('2d'),
    [accent, trim, light, dark, deep] = l.colors ?? palettes[l.theme];
  c.fillStyle = deep;
  c.fillRect(0, 0, n * size, n * size);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const id = l.at(face, x, y);
      c.save();
      c.translate(x * size, y * size);
      fill(c, 1, 1, 126, 126, 12, trim + 'bd');
      fill(c, 2, 2, 124, 124, 11, grad(c, 0, 0, 25, 130, accent + 'cb', trim + '88', deep, trim));
      fill(c, 4, 4, 120, 120, 10, grad(c, 16, 0, 52, 116, light, dark, deep));
      fill(c, 7, 8, 114, 111, 9, grad(c, 0, 4, 100, 127, light, dark, dark));
      fill(c, 10, 11, 108, 105, 8, grad(c, 14, 0, 95, 120, '#ffffff0b', '#00000009'));
      fill(c, 22, 4, 85, 1, 1, '#ffffff91');
      for (let i = 0; i < 4; i++) {
        c.save();
        c.translate(64, 64);
        c.rotate((i * Math.PI) / 2);
        fill(c, -52, -52, 9, 2, 1, accent + '88');
        fill(c, -52, -52, 2, 8, 1, accent + '88');
        c.restore();
      }
      if (hasArt('wall')) {
        const wall = l.tiles[id] === 'wall';
        c.save();
        c.globalAlpha = wall ? 1 : 0.79;
        paint(c, wall ? 'wall' : 'floor' + (l.biome ?? l.theme), 64, 64, 122, 122);
        c.restore();
        if (!wall)
          fill(c, 8, 8, 112, 112, 8, grad(c, 0, 0, 45, 111, trim + '2d', trim + '06', deep + '29'));
      } else if (l.tiles[id] === 'wall') {
        fill(c, 7, 7, 114, 114, 10, '#04061b');
        fill(c, 14, 14, 100, 100, 8, '#161534');
        for (let j = 0; j < 4; j++) fill(c, 25, 26 + j * 22, 78, 13, 5, '#030518');
        fill(c, 48, 108, 32, 3, 1, '#7985bf');
      } else {
        circle(c, 64, 64, 3, '#d7f6ff42');
        if ((x + y + face) % 2 === 0) fill(c, 8, 8, 112, 112, 8, '#a6baff09');
      }
      if (y === 0) fill(c, 38, 1, 52, 3, 1, accent);
      if (y === n - 1) fill(c, 38, 124, 52, 3, 1, accent);
      if (x === 0) fill(c, 1, 38, 3, 52, 1, accent);
      if (x === n - 1) fill(c, 124, 38, 3, 52, 1, accent);
      c.restore();
    }
  return art;
}
// Orthographic camera. Rotate the physical cube by exactly a quarter turn at each edge.
function camera(l, state, dir, turn, zoom, cx, cy, tilt) {
  const f = faces[l.cells[state.id].face],
    right = f.axes[state.rot],
    down = f.axes[(state.rot + 1) % 4];
  const yaw = tilt,
    pitch = tilt * 0.86,
    C = Math.cos(yaw),
    S = Math.sin(yaw),
    P = Math.cos(pitch),
    Q = Math.sin(pitch);
  const a = turn * Math.PI * 0.5 * (dir < 2 ? 1 : -1),
    A = Math.cos(a),
    B = Math.sin(a);
  function vector(p) {
    let x = dot(p, right),
      y = dot(p, down),
      z = dot(p, f.n);
    if (turn) {
      if (dir % 2 === 0) [x, z] = [x * A - z * B, z * A + x * B];
      else [y, z] = [y * A - z * B, z * A + y * B];
    }
    const zz = x * S + z * C;
    return [(x * C - z * S) * zoom, (y * P + zz * Q) * zoom, zz * P - y * Q];
  }
  function point(p) {
    const v = vector(p);
    v[0] += cx;
    v[1] += cy;
    return v;
  }
  return { point, vector, zoom };
}
function surfaceSpace(c, cam, f, p) {
  const a = cam.vector(f.r),
    b = cam.vector(f.d),
    o = cam.point(p);
  c.transform(a[0], a[1], b[0], b[1], o[0], o[1]);
}
const plates = new Set(['exit', 'warp', 'gate', 'spike', 'hot', 'cool', 'spring']);
const plateColors = {
  exit: '#e960ff',
  warp: '#2bff8d',
  spring: '#6dfcff',
  hot: '#ff3621',
  spike: '#ff2b4e',
};
function tileEffect(c, type, t, open) {
  if (plates.has(type) && hasArt('floor0')) {
    const key = type === 'exit' && !open ? 'closed' : type;
    const color = plateColors[key];
    if (color) halo(c, 0, 0, 0.69, color, 0.45 + 0.14 * Math.sin(t * 4));
    paint(c, key, 0, 0, 0.95, 0.95);
    if (key === 'exit' || key === 'warp') {
      c.save();
      c.beginPath();
      c.arc(0, 0, 0.357, 0, TAU);
      c.clip();
      c.rotate(t * (key === 'exit' ? 1.6 : -1.45));
      paint(c, key, 0, 0, 0.95, 0.95);
      c.restore();
      spark(c, 0.36 * Math.cos(t * 3), 0.36 * Math.sin(t * 3), 0.12, '#fff');
    } else if (key === 'spring') {
      const q = (t * 1.25) % 1;
      c.save();
      c.globalAlpha *= Math.sin(Math.PI * q);
      circle(c, 0, 0, 0.21 + q * 0.25, '#c4ffff', 0.018);
      c.restore();
    } else if (key === 'hot' || key === 'cool') {
      const col = key === 'cool' ? '#86ffff' : '#ff4120';
      for (let j = 0; j < 4; j++)
        circle(c, 0, 0, 0.403, col, 0.03, t + (j * TAU) / 4, t + (j * TAU) / 4 + 0.88);
    }
    return;
  }
  if (type === 'exit' || type === 'warp') {
    const active = type === 'warp' || open,
      bright = type === 'warp' ? '#57ffac' : '#ff93ff',
      rim = type === 'warp' ? '#11dc92' : '#bd42ff';
    halo(c, 0, 0, 0.73, rim, active ? 0.88 : 0.32);
    circle(c, 0, 0, 0.43, '#050522');
    circle(c, 0, 0, 0.413, rim, 0.06);
    if (active) {
      for (let k = 0; k < 6; k++) {
        const a = t * 2 + k * 2.2;
        circle(c, 0, 0, 0.09 + 0.056 * k, k % 2 ? bright : rim, 0.032, a, a + 4.4);
      }
      circle(c, 0, 0, 0.422, '#fff', 0.024);
      spark(c, 0.42 * Math.cos(t * 3), 0.42 * Math.sin(t * 3), 0.14, '#fff');
    } else {
      circle(c, 0, -0.09, 0.115, bright, 0.047, Math.PI, TAU);
      fill(c, -0.17, -0.09, 0.34, 0.27, 0.055, bright);
      circle(c, 0, 0.024, 0.043, '#251443');
    }
  } else if (type === 'spring') {
    halo(c, 0, 0, 0.62, '#00ffff', 0.48);
    for (let i = 0; i < 3; i++)
      circle(
        c,
        0,
        0,
        0.16 + i * 0.107,
        i === 1 ? '#008bd9' : '#39f6ff',
        0.057,
        t * 2 + i,
        t * 2 + i + 5.46,
      );
    spark(c, 0, 0, 0.146, '#fff');
  } else if (type === 'gate') {
    fill(c, -0.43, -0.43, 0.86, 0.86, 0.1, '#142d40');
    for (let i = -1; i <= 1; i++) fill(c, i * 0.26 - 0.083, -0.4, 0.166, 0.8, 0.04, '#37b4ff');
    circle(c, 0, 0, 0.206, '#060e3e');
    circle(c, 0, -0.064, 0.089, '#bcfcff', 0.035, Math.PI, TAU);
    fill(c, -0.112, -0.061, 0.224, 0.193, 0.028, '#bcfcff');
  } else if (type === 'spike' || type === 'hot' || type === 'cool') {
    const safe = type === 'cool',
      pulse = type !== 'spike',
      color = safe ? '#38f4ff' : '#ff3258';
    fill(c, -0.445, -0.445, 0.89, 0.89, 0.12, safe ? '#462958' : '#6d1036');
    halo(c, 0, 0, 0.61, color, 0.57 + 0.12 * Math.sin(5 * t));
    if (pulse) {
      for (let k = 0; k < 8; k++)
        circle(c, 0, 0, 0.356, color, 0.066, (k * TAU) / 8 + t, (k * TAU) / 8 + t + 0.53);
      if (safe) {
        circle(c, 0, 0, 0.1, '#78eaff');
        circle(c, 0, 0, 0.21, '#87f9ff', 0.026);
      }
    } else {
      for (let i = 0; i < 4; i++) {
        c.rotate(Math.PI * 0.5);
        fill(c, -0.33, -0.4, 0.66, 0.048, 0.02, '#ff385d');
      }
    }
  } else if (type === 'gem' || type === 'key') {
    const color = type === 'gem' ? '#ffac15' : '#1adaff';
    halo(c, 0, 0, 0.57, color, 0.63);
    circle(c, 0, 0, 0.308, color, 0.022, 0, TAU);
  }
}
// Facets are projected from vertices on the local tangent plane.
function jewel(c, cam, cell, t, type) {
  const f = faces[cell.face],
    u = cam.zoom;
  const k = type === 'gem' ? 0.276 : 0.205,
    h = type === 'gem' ? 0.34 : 0.29;
  const center = add(cell.p, mul(f.n, 0.235 + Math.sin(t * 3 + cell.id) * 0.054)),
    a = cam.point(add(center, mul(f.n, h))),
    b = cam.point(add(center, mul(f.n, -h)));
  if (hasArt(type)) {
    const pos = cam.point(center);
    c.save();
    c.translate(pos[0], pos[1]);
    c.scale(u, u);
    const gold = type === 'gem';
    halo(c, 0, 0, 0.58, gold ? '#ff9f0b' : '#00dfff', 0.82);
    paint(c, type, 0, 0, gold ? 0.76 : 0.7);
    const blink = Math.max(0, Math.cos(t * 4.2 + cell.id));
    if (blink > 0) spark(c, gold ? -0.088 : 0.128, -0.19, blink * 0.145, '#fff');
    c.restore();
    return;
  }
  const ring = Array.from({ length: 5 }, (_, i) => {
    const phi = t * 1.85 + (i * TAU) / 5;
    return cam.point(add(center, add(mul(f.r, k * Math.cos(phi)), mul(f.d, k * Math.sin(phi)))));
  });
  const pos = cam.point(center);
  if (type === 'key') {
    c.save();
    c.translate(pos[0], pos[1]);
    c.scale(u, u);
    c.rotate(-0.7);
    halo(c, 0, 0, 0.63, '#27deff', 0.9);
    circle(c, 0, -0.165, 0.167, '#b8fbff', 0.084);
    fill(c, -0.052, -0.018, 0.104, 0.403, 0.025, '#71edff');
    fill(c, 0.032, 0.25, 0.18, 0.088, 0.02, '#71edff');
    c.restore();
    return;
  }
  halo(c, pos[0], pos[1], u * 0.59, '#ffa310', 0.86);
  const pieces = [];
  for (let i = 0; i < 5; i++) {
    const v = ring[i],
      w = ring[(i + 1) % 5],
      j = (i + Math.floor(t * 0.8)) % 5;
    for (const head of [a, b])
      pieces.push({
        p: [head, v, w],
        z: head[2] + v[2] + w[2],
        color: (head === a
          ? ['#fffda7', '#ffec38', '#fff9c0', '#ffcf17', '#ffad00']
          : ['#fb8300', '#ffe255', '#e06400', '#ffae00', '#ffbf26'])[j],
      });
  }
  for (const tri of pieces.sort((a, b) => a.z - b.z)) poly(c, tri.p, tri.color, '#fff499', u * 0.009);
  spark(c, pos[0] - 0.15 * u, pos[1] - 0.16 * u, u * (0.11 + 0.05 * Math.sin(t * 4 + cell.id)), '#fff');
}
function spikes(c, cam, cell) {
  if (hasArt('spikes')) {
    const n = faces[cell.face].n;
    const p = cam.point(add(cell.p, mul(n, 0.17)));
    const [x, y, z] = cam.vector(n);
    // At the rim, the cones point outward along the actual surface normal.
    c.save();
    c.translate(p[0], p[1]);
    if (z < 0.75) c.rotate(Math.atan2(x, -y) * Math.min(1, (0.75 - z) / 0.34));
    paint(c, 'spikes', 0, 0, cam.zoom * (0.54 + 0.22 * z));
    c.restore();
    return;
  }
  const f = faces[cell.face],
    pt = (x, y, h) => cam.point(add(cell.p, add(mul(f.n, h), add(mul(f.r, x), mul(f.d, y)))));
  for (const [x, y] of [
    [-0.16, -0.16],
    [0.16, -0.16],
    [-0.16, 0.16],
    [0.16, 0.16],
  ]) {
    const peak = pt(x, y, 0.246),
      base = [
        pt(x - 0.13, y - 0.13, 0),
        pt(x + 0.13, y - 0.13, 0),
        pt(x + 0.13, y + 0.13, 0),
        pt(x - 0.13, y + 0.13, 0),
      ];
    const p = base
      .map((a, i) => [a, base[(i + 1) % 4], peak])
      .sort((a, b) => a[0][2] + a[1][2] - b[0][2] - b[1][2]);
    p.forEach((v, i) => poly(c, v, ['#ac0c40', '#ff365e', '#ff7c70', '#ffded1'][i]));
  }
}
export function bot(c, x, y, size, t, skin = 0, tilt = 0.37) {
  roller(c, x, y, size, tilt, t, skins[skin], rollPose(4, 0), false, skin);
}
export function scene(canvas) {
  const c = canvas.getContext('2d'),
    reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let art = [],
    old = null,
    textured = false,
    w = 0,
    h = 0,
    dpr = 1,
    points = [],
    particles = [],
    hero = null;
  function resize() {
    const r = canvas.getBoundingClientRect();
    w = r.width;
    h = r.height;
    dpr = Math.min(2.4, devicePixelRatio || 1, Math.sqrt(2500000 / Math.max(1, w * h)));
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function burst(color, now) {
    if (!hero || reduce) return;
    for (let i = 0; i < 18; i++) {
      const a = (i * TAU) / 18,
        r = (0.46 + Math.random() * 0.92) * hero.u;
      particles.push({
        x: hero.x,
        y: hero.y,
        dx: Math.cos(a) * r,
        dy: Math.sin(a) * r,
        t: now,
        color: i % 4 ? color : '#fff',
        size: hero.u * (0.034 + Math.random() * 0.084),
      });
    }
  }
  function draw(l, s, anim, current, skin, hint, trail) {
    if (!w || !h) resize();
    if (!w || !h) return;
    if (old !== l || textured !== hasArt('floor0')) {
      textured = hasArt('floor0');
      art = faces.map((f) => surface(l, f.id));
      old = l;
      particles = [];
    }
    const from = anim?.from ?? s,
      a = anim?.action,
      d = anim?.d ?? 0,
      f = anim?.fraction ?? 1;
    const t = reduce ? 0.6 : current * 0.001,
      raw = f * f * (3 - 2 * f);
    const warp = !!a?.warp,
      progress = warp ? Math.min(1, raw * 1.65) : raw;
    const start = l.cells[from.id],
      end = l.cells[a?.land?.id ?? s.id];
    const crossing = start.face !== end.face,
      turn = crossing ? progress : 0,
      fade = warp ? Math.abs(1 - Math.min(1, raw / 0.62)) * 1 : 1;
    const arrived = warp && raw >= 0.62,
      spin = reduce ? 0 : Math.sin(turn * Math.PI);
    const tilt = 0.318 + (!reduce ? 0.023 * Math.sin(t * 0.71) : 0);
    const zoom = (Math.min(w * 0.657, h * 0.619) / l.n) * (1 - spin * 0.142);
    const shaking = !!anim?.shake && !reduce;
    const motion = { from: from.turn, to: s.turn, p: raw, shaking };
    const shake = shaking ? Math.sin(f * Math.PI) * Math.min(7, zoom * 0.088) : 0;
    const cx = w * 0.5 + shake * Math.sin(f * TAU * 5),
      cy = h * 0.493 + shake * Math.cos(f * TAU * 4) + (reduce ? 0 : Math.sin(t * 1.3) * 1.92);
    const cam = camera(l, arrived ? s : from, d, arrived ? 0 : turn, zoom, cx, cy, tilt);
    c.clearRect(0, 0, w, h);
    c.save();
    c.globalAlpha = warp ? (arrived ? 0.22 + (0.78 * (raw - 0.62)) / 0.38 : 0.22 + 0.78 * fade) : 1;
    const visible = faces
      .map((face) => ({ face, z: cam.vector(face.n)[2] }))
      .filter((o) => o.z > 0.001)
      .sort((a, b) => a.z - b.z);
    const active = l.cells[s.id].face;
    const showingFrom = anim && progress < 0.64;
    const display = showingFrom ? from : s;
    // Keep pickups under the moving robot until it reaches their cell.
    const visibleTile = (id) => {
      if (l.race && showingFrom && a.kind === 'gem') {
        if (id === a.land.id) return 'gem';
        if (l.tiles[id] === 'gem') return '';
      }
      return tile(l, id, display);
    };
    const accent = (l.colors ?? palettes[l.theme])[0],
      open = (display.bits & l.all) === l.all;
    halo(c, cx, cy, zoom * l.n * 0.82, (l.colors ?? palettes[l.theme])[1], 0.43);
    for (const { face, z } of visible) {
      c.save();
      surfaceSpace(c, cam, face, mul(face.n, l.n / 2));
      const u = l.n / 2;
      c.drawImage(art[face.id], -u, -u, l.n, l.n);
      floorFX(c, l, face.id, t, motion);
      c.fillStyle = 'rgba(2,3,31,' + Math.max(0, 0.61 - z * 0.67) + ')';
      c.fillRect(-u, -u, l.n, l.n);
      c.lineWidth = 0.025;
      c.strokeStyle = accent + '96';
      c.strokeRect(-u, -u, l.n, l.n);
      for (let y = 0; y < l.n; y++)
        for (let x = 0; x < l.n; x++) {
          const id = l.at(face.id, x, y),
            type = visibleTile(id);
          if (type && type !== 'wall') {
            c.save();
            c.translate(x - u + 0.5, y - u + 0.5);
            tileEffect(c, type, t, open);
            c.restore();
          }
        }
      c.restore();
    }
    points = [];
    for (let i = 0; i < 4; i++) {
      const next = oriented(l.cells[s.id], s.rot, i),
        dest = l.cells[next.id];
      if (dest.face === active) points.push({ p: cam.point(dest.p), d: i });
    }
    // Hovering pickups are in real space; only outward-facing cells are visible.
    for (const { face, z } of visible) {
      if (z < 0.075) continue;
      c.save();
      c.globalAlpha *= Math.min(1, z * 3.5);
      const startId = face.id * l.n * l.n;
      for (let i = startId; i < startId + l.n * l.n; i++) {
        const o = l.cells[i],
          type = visibleTile(i);
        if (type === 'gem' || type === 'key') jewel(c, cam, o, t, type);
        if (type === 'spike' || (type === 'hot' && !hasArt('hot') && i !== display.id))
          spikes(c, cam, o);
      }
      overhead(c, cam, l, face, t, motion, display.id);
      c.restore();
    }
    const va = faces[start.face].n,
      vb = faces[end.face].n;
    const off = a?.hit || a?.block;
    const rise = Math.sin(progress * Math.PI);

    const rolling = !!a?.land && !arrived;
    const pose = rollPose(rolling ? d : 4, rolling ? progress : 0, a?.jump);
    const q = rolling ? pose.along : 0;
    const vz = lerp(va, vb, q);
    let ground = lerp(start.p, end.p, q);
    if (off && d < 4) ground = add(ground, mul(faces[start.face].axes[(from.rot + d) % 4], rise * 0.18));
    if (arrived) ground = l.cells[s.id].p;
    const normal = arrived ? faces[active].n : mul(vz, 1 / Math.hypot(...vz));
    const depth = mix(l.beats[from.turn].water[from.id], l.beats[s.turn].water[s.id], raw);
    const side = 0.706;
    const lift =
      side * pose.lift + rise * (a?.jump ? 0.75 : crossing ? 0.47 : 0) + depth * 0.018 * Math.sin(t * 4);
    const o = cam.point(add(ground, mul(normal, lift)));
    const size = zoom * side * (arrived ? (raw - 0.62) / 0.38 : fade);
    if (off && !reduce) o[0] += Math.sin(f * TAU * 2) * 4;
    if (!crossing && !arrived) {
      c.save();
      surfaceSpace(c, cam, faces[start.face], ground);
      circle(c, 0, 0, 0.426, off ? '#ff4264' : '#40ffff', 0.034);
      circle(c, 0, 0, 0.37, '#02041a8c');
      if (depth > 0.02) {
        for (let j = 0; j < 3; j++) {
          const v = (t * 1.4 + j / 3) % 1;
          circle(c, 0, 0, 0.29 + 0.25 * v, 'rgba(190,255,255,' + 0.7 * (1 - v) + ')', 0.027);
        }
      }
      c.restore();
    }
    if (!anim) {
      const guide = hint ?? trail;
      if (guide >= 0 && guide < 4) {
        const F = faces[active],
          dv = cam.vector(F.axes[(s.rot + guide) % 4]);
        const dist = (0.635 + 0.043 * Math.sin(t * 5)) * zoom;
        c.save();
        c.translate(o[0], o[1]);
        c.rotate(Math.atan2(dv[1], dv[0]));
        c.translate(dist, 0);
        c.scale(zoom, zoom);
        poly(
          c,
          [
            [0.16, 0],
            [-0.082, -0.15],
            [-0.04, 0],
            [-0.082, 0.15],
          ],
          hint != null ? '#62f7fd' : '#ffda4d',
          '#050a32',
          0.034,
        );
        c.restore();
      }
    }
    roller(c, o[0], o[1], size, tilt, t, skins[skin], pose, a?.wait, skin);
    if (rolling && a?.jump) {
      c.save();
      c.globalAlpha *= rise;
      paint(c, 'jump', o[0], o[1] + size * 0.76, size * 0.58);
      c.restore();
    }
    if (warp && anim) {
      c.save();
      c.globalAlpha *= rise;
      paint(c, 'tunnel', o[0], o[1], zoom * 0.99);
      c.restore();
    }
    if (depth > 0.12 && rolling) {
      for (let i = 0; i < 9; i++) {
        const v = (progress + i / 9) % 1,
          dir = i % 2 ? 1 : -1;
        circle(
          c,
          o[0] + size * dir * (0.4 + 0.34 * v),
          o[1] + size * (0.49 - 0.39 * Math.sin(v * Math.PI)),
          size * 0.042 * (1 - v),
          '#b9f8ff',
        );
      }
    }
    hero = { x: o[0], y: o[1], u: zoom };
    c.restore();
    particles = particles.filter((p) => current - p.t < 490);
    for (const p of particles) {
      const q = Math.max(0, (current - p.t) / 490),
        u = 1 - (1 - q) ** 2;
      spark(c, p.x + p.dx * u, p.y + p.dy * u + q * q * 22, p.size * (1 - q), p.color);
    }
  }
  function tap(x, y) {
    if (!hero) return -1;
    if (Math.hypot(x - hero.x, y - hero.y) < hero.u * 0.39) return 4;
    const pt = points.find((v) => Math.hypot(x - v.p[0], y - v.p[1]) < hero.u * 0.56);
    if (pt) return pt.d;
    const a = Math.atan2(y - hero.y, x - hero.x);
    return (Math.round(a / (TAU / 4)) + 4) % 4;
  }
  return { resize, draw, tap, burst };
}

// Six local views, unfolded from the current camera like a paper net.
export function atlas(el, l, s, skin) {
  const ctx = el.getContext('2d'),
    side = 210,
    gap = 12,
    n = l.n,
    cell = side / n;
  el.width = 4 * (side + gap);
  el.height = 3 * (side + gap);
  const center = { id: s.id, rot: s.rot };
  function neighbor(face, d) {
    let v = face;
    while (l.cells[v.id].face === l.cells[face.id].face) v = oriented(l.cells[v.id], v.rot, d);
    return v;
  }
  const r = neighbor(center, 0),
    squares = [
      [center, 1, 1],
      [neighbor(center, 3), 1, 0],
      [r, 2, 1],
      [neighbor(center, 2), 0, 1],
      [neighbor(center, 1), 1, 2],
      [neighbor(r, 0), 3, 1],
    ];
  for (const [orient, col, row] of squares) {
    const f = faces[l.cells[orient.id].face],
      x = f.axes[orient.rot],
      y = f.axes[(orient.rot + 1) % 4];
    ctx.save();
    ctx.translate((side + gap) * (col + 0.5), (side + gap) * (row + 0.5));
    fill(
      ctx,
      -side / 2 - 4,
      -side / 2 - 4,
      side + 8,
      side + 8,
      8,
      orient === center ? '#40ffef' : '#6177ad',
    );
    for (const o of l.cells) {
      if (o.face !== f.id) continue;
      ctx.save();
      ctx.translate(dot(o.p, x) * cell, dot(o.p, y) * cell);
      ctx.scale(cell, cell);
      const a = tile(l, o.id, s);
      fill(ctx, -0.49, -0.49, 0.98, 0.98, 0.06, a === 'wall' ? '#04041a' : '#1b2a5c');
      if (a === 'wall') paint(ctx, 'wall', 0, 0, 0.97, 0.97);
      if (o.id !== s.id) marker(ctx, l, s, o.id);
      if (o.id === s.id) bot(ctx, 0, 0, 0.67, 1, skin);
      else if ((a === 'gem' || a === 'key' || a === 'spike' || a === 'hot') && hasArt(a)) {
        paint(ctx, a === 'spike' ? 'spikes' : a, 0, 0, 0.84);
      } else if (a === 'gem')
        poly(
          ctx,
          [
            [0, -0.42],
            [0.31, 0],
            [0, 0.42],
            [-0.31, 0],
          ],
          '#ffda36',
        );
      else if (a === 'key') {
        circle(ctx, 0, -0.17, 0.16, '#6feaff', 0.1);
        fill(ctx, -0.07, 0, 0.14, 0.4, 0, '#6feaff');
        fill(ctx, 0, 0.22, 0.23, 0.12, 0, '#6feaff');
      } else if (a === 'hot' || a === 'spike')
        poly(
          ctx,
          [
            [0, -0.37],
            [0.37, 0.37],
            [-0.37, 0.37],
          ],
          '#ff4465',
        );
      else tileEffect(ctx, a, 0, l.all === (s.bits & l.all));
      ctx.restore();
    }
    ctx.restore();
  }
}
