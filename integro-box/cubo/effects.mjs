import { paint, hasArt } from './art.mjs?v=3';
import { TAU, fill, circle, halo, grad, poly, spark } from './brush.mjs?v=2';
import { patrolCell, phaseOf, untilQuake } from './cycle.mjs?v=2';
import { faces, mul, add } from './core.mjs?v=4';
const mix = (a, b, f) => a + (b - a) * f;
const blend = (a, b, f) => a.map((x, i) => mix(x, b[i], f));
function line(c, x1, y1, x2, y2, color, width) {
  c.beginPath();
  c.moveTo(x1, y1);
  c.lineTo(x2, y2);
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke();
}
function grate(c, x, y) {
  if (paint(c, 'drain', x, y, 0.78, 0.78)) return;
  circle(c, x, y, 0.31, '#00132e');
  circle(c, x, y, 0.287, '#86dbff', 0.047);
  circle(c, x, y, 0.221, '#274688', 0.036);
  for (let i = -2; i <= 2; i++) {
    const len = Math.sqrt(0.038 - (0.075 * i) ** 2);
    line(c, x - len, y + i * 0.075, x + len, y + i * 0.075, '#4385af', 0.036);
  }
}
function basin(c, l, pool, o, t) {
  const { id, tiles, offset } = pool,
    drain = l.cells[id];
  const dx = drain.x + 0.5,
    dy = drain.y + 0.5;
  const prev = l.beats[o.from].water[id],
    next = l.beats[o.to].water[id];
  const depth = mix(prev, next, o.p);
  const draining = prev > next || (prev === next && (o.to + offset) % 6 >= 4);
  grate(c, dx, dy);
  if (depth < 0.006) return;
  // One continuous sheet, clipped to the connected floor, retracts to the grille.
  c.save();
  c.beginPath();
  for (const i of tiles) {
    const { x, y } = l.cells[i];
    c.roundRect(x + 0.036, y + 0.036, 0.928, 0.928, 0.145);
    c.rect(
      Math.min(x + 0.14, dx - 0.36),
      Math.min(y + 0.14, dy - 0.36),
      0.72 + Math.abs(x - drain.x),
      0.72 + Math.abs(y - drain.y),
    );
  }
  c.clip();
  const radius = Math.min(1.92, 0.18 + depth * 2.9);
  c.beginPath();
  c.arc(dx, dy, radius, 0, TAU);
  c.clip();
  c.globalAlpha *= 0.36 + depth * 0.59;
  fill(
    c,
    dx - 2,
    dy - 2,
    4,
    4,
    0,
    grad(c, dx - 1, dy - 1.2, dx + 1, dy + 1.3, '#40ffe1cf', '#0aaffcde', '#0157c8e8', '#11e5efca'),
  );
  for (let j = 0; j < 12; j++) {
    const y = dy + j * 0.25 - 1.45;
    c.beginPath();
    for (let k = 0; k <= 32; k++) {
      const x = dx + k * 0.104 - 1.65;
      const dy0 = Math.sin(6 * x + t * 3 + j) * 0.042 + Math.cos(11 * x - t * 2) * 0.04;
      if (!k) c.moveTo(x, y + dy0);
      else c.lineTo(x, y + dy0);
    }
    c.strokeStyle = j % 3 === 0 ? '#b4fff8a6' : '#5cdeff86';
    c.lineWidth = 0.022;
    c.stroke();
  }
  for (let i = 0; i < 16; i++) {
    const a = i * 2.4 + t * (draining ? 2.4 : 0.35),
      r = (((((draining ? -1 : 1) * t * 0.42 + i * 0.371) % 1) + 1) % 1) * 1.47;
    circle(c, dx + Math.cos(a) * r, dy + Math.sin(a) * r, 0.015 + (i % 4) * 0.007, '#d7ffffcc', 0.013);
  }
  c.restore();
  if (!draining && depth > 0.55) {
    circle(c, dx, dy, 0.38 + 0.045 * Math.sin(5 * t), '#c0ffffab', 0.028);
    return;
  }
  // Spiral ribbons and bright foam converge all the way down inside the drain.
  grate(c, dx, dy);
  if (!draining) return;
  c.save();
  c.translate(dx, dy);
  c.save();
  c.rotate(t * 3);
  c.globalAlpha *= Math.min(0.81, depth * 2);
  paint(c, 'swirl', 0, 0, Math.min(0.99, depth * 1.5 + 0.16));
  c.restore();
  for (let j = 0; j < 3; j++) {
    c.beginPath();
    c.rotate(TAU / 3);
    for (let i = 0; i < 25; i++) {
      const a = t * 5 - i * 0.19,
        r = (i / 24) * Math.min(0.57, radius);
      const X = Math.cos(a) * r,
        Y = Math.sin(a) * r;
      if (i) c.lineTo(X, Y);
      else c.moveTo(X, Y);
    }
    c.strokeStyle = j === 0 ? '#fff' : '#62f9ff';
    c.lineWidth = 0.032;
    c.stroke();
  }
  c.restore();
}
function target(c, x, y, t, color) {
  c.save();
  c.translate(x, y);
  c.rotate(t * 0.45);
  circle(c, 0, 0, 0.32, '#ff390d45');
  circle(c, 0, 0, 0.32, color, 0.04);
  for (let j = 0; j < 4; j++) {
    c.rotate(Math.PI * 0.5);
    line(c, 0.22, 0, 0.435, 0, color, 0.063);
  }
  circle(c, 0, 0, 0.056, '#fff');
  c.restore();
}
export function floorFX(c, l, face, t, o) {
  c.save();
  c.translate(-l.n / 2, -l.n / 2);
  const at = (id) => l.cells[id].face === face;
  for (const pool of l.pools) if (at(pool.id)) basin(c, l, pool, o, t);
  const turn = o.p < 0.77 ? o.from : o.to,
    beat = l.beats[turn];
  for (const g of l.guns)
    if (at(g[0])) {
      const a = l.cells[g[0]],
        b = l.cells[g[1]],
        hot = phaseOf(g, turn) === 0;
      circle(c, a.x + 0.5, a.y + 0.5, 0.41, '#32192d');
      circle(c, a.x + 0.5, a.y + 0.5, 0.388, '#ffad4b', 0.037);
      if (hot) {
        const col = beat.danger[b.id] === 'aim' ? '#ff633b' : '#69faff';
        c.save();
        c.setLineDash([0.1, 0.09]);
        c.lineDashOffset = -t * 0.45;
        line(c, a.x + 0.5, a.y + 0.5, b.x + 0.5, b.y + 0.5, col, 0.055);
        c.restore();
        target(c, b.x + 0.5, b.y + 0.5, t, col);
      }
    }
  for (const p of l.guards)
    if (at(p[0])) {
      const i = patrolCell(p, turn),
        next = patrolCell(p, turn + 1),
        v = l.cells[next],
        a = l.cells[i];
      circle(c, a.x + 0.5, a.y + 0.5, 0.37, beat.quake ? '#bceeff' : '#ff4478', 0.035);
      if (i !== next && !beat.quake) {
        line(c, a.x + 0.5, a.y + 0.5, v.x + 0.5, v.y + 0.5, '#ff6e9f94', 0.038);
        circle(c, v.x + 0.5, v.y + 0.5, 0.32, '#ff17502e');
        for (let k = 0; k < 4; k++)
          circle(c, v.x + 0.5, v.y + 0.5, 0.34, '#ff3d6c', 0.052, (k * TAU) / 4, (k * TAU) / 4 + 1.01);
        line(c, v.x + 0.5, v.y + 0.36, v.x + 0.5, v.y + 0.54, '#ffb3c8', 0.07);
        circle(c, v.x + 0.5, v.y + 0.645, 0.042, '#ffb3c8');
      }
    }
  if (o.shaking || untilQuake(l, turn) === 1) {
    c.save();
    c.globalAlpha *= o.shaking ? 0.38 + 0.62 * Math.sin(o.p * Math.PI) : 0.3 + 0.19 * Math.sin(t * 8);
    c.strokeStyle = '#ffcc64';
    c.lineWidth = 0.033;
    c.beginPath();
    for (let i = 0; i < 4; i++) {
      c.moveTo(0.025, 0.026);
      for (let j = 0; j < l.n * 6; j++) c.lineTo(j / 6, 0.026 + ((j * 73 + face * 11) % 9) * 0.015);
      c.translate(l.n, 0);
      c.rotate(Math.PI / 2);
    }
    c.stroke();
    c.restore();
  }
  c.restore();
}
function flame(c, x, y, u, t, size) {
  if (size < 0.02) return;
  c.save();
  c.translate(x, y);
  c.scale(u * size, u * size);
  halo(c, 0, -0.17, 0.82, '#ff5415', 0.76);
  if (hasArt('fire')) {
    paint(c, Math.sin(t * 12) > 0.4 ? 'ember' : 'fire', 0, -0.205, 0.92);
  } else {
    circle(c, 0, 0.05, 0.283, '#ff390b');
    for (let i = 0; i < 3; i++) {
      const s = [1, 0.71, 0.47][i],
        f = Math.sin(t * 10 + i) * 0.1;
      c.save();
      c.scale(s, s);
      c.beginPath();
      c.moveTo(-0.31, 0.02);
      c.bezierCurveTo(-0.41, -0.21, -0.23, -0.34, -0.26, -0.49);
      c.lineTo(-0.13, -0.35);
      c.bezierCurveTo(-0.18, -0.57, 0.09 + f, -0.64, f, -0.87 + f);
      c.bezierCurveTo(0.24 + f, -0.63, 0.12, -0.42, 0.2, -0.34);
      c.lineTo(0.31, -0.48 + f);
      c.bezierCurveTo(0.31, -0.29, 0.41, -0.03, 0.22, 0.1);
      c.quadraticCurveTo(0, 0.25, -0.31, 0.02);
      c.fillStyle = ['#ff3312', '#ffae12', '#fff49b'][i];
      c.fill();
      c.restore();
    }
  }
  for (let i = 0; i < 6; i++) {
    const z = (t * 1.45 + i * 0.36) % 1;
    circle(c, 0.32 * Math.sin(i * 1.8 + z), -0.35 - z * 0.71, 0.043 * (1 - z), '#ffdf5e');
  }
  c.restore();
}
function barrel(c, root, tip, u, armed, recoil) {
  const a = Math.atan2(tip[1] - root[1], tip[0] - root[0]),
    len = Math.hypot(tip[0] - root[0], tip[1] - root[1]) / u;
  c.save();
  c.translate(...root.slice(0, 2));
  c.scale(u, u);
  halo(c, 0, 0, 0.54, '#ff7922', armed ? 0.8 : 0.25);
  if (hasArt('cannon')) {
    // Keep the base below the barrel for targets to the left.
    const mirrored = Math.cos(a) < 0;
    if (mirrored) c.scale(-1, 1);
    c.rotate((mirrored ? Math.PI - a : a) + 0.175);
    c.translate(-0.085 * recoil, 0);
    paint(c, 'cannon', 0.046, 0.012, 0.87);
    if (armed) {
      halo(c, 0.36, -0.111, 0.35, '#ff5114', 0.94);
      circle(c, 0.36, -0.109, 0.074, '#ffec7c');
    }
    c.restore();
    return;
  }
  circle(c, 0, 0, 0.316, '#140c2d');
  circle(c, 0, 0, 0.276, '#ff7041');
  circle(c, 0, 0, 0.227, '#482846');
  circle(c, 0, 0, 0.158, '#ffbb3b');
  c.rotate(a);
  c.translate(-0.09 * recoil, 0);
  const r = Math.max(0.26, len);
  fill(
    c,
    -0.118,
    -0.166,
    r + 0.145,
    0.332,
    0.092,
    grad(c, 0, -0.166, 0, 0.166, '#232242', '#9daecc', '#3b446f', '#191837'),
  );
  for (let k of [0.02, r - 0.14]) fill(c, k, -0.177, 0.065, 0.354, 0.023, '#ffab39');
  c.translate(r, 0);
  c.scale(0.65, 1);
  circle(c, 0, 0, 0.211, '#ffd175');
  circle(c, 0, 0, 0.163, '#21172e');
  circle(c, 0, 0, 0.115, armed ? '#ff5517' : '#050b24');
  if (armed) {
    halo(c, 0, 0, 0.42, '#ff5d16', 0.9);
    circle(c, 0, 0, 0.066, '#fffac1');
  }
  c.restore();
}
function sentry(c, o, u, t, stun, variant) {
  c.save();
  c.translate(o[0], o[1]);
  c.scale(u, u);
  const shell = variant ? '#da5dff' : '#ff4969',
    eye = stun ? '#b6eeff' : '#ff334d';
  halo(c, 0, 0, 0.64, eye, 0.5);
  if (hasArt('guard')) {
    c.save();
    if (stun) {
      c.rotate(-0.51);
      c.globalAlpha *= 0.58;
    }
    paint(c, variant ? 'sentry' : 'guard', 0, 0, 1.03);
    c.restore();
  } else {
    for (const d of [-1, 1]) {
      c.save();
      c.scale(d, 1);
      poly(
        c,
        [
          [0.19, -0.16],
          [0.34, -0.4],
          [0.39, -0.05],
        ],
        '#ffa954',
        '#311335',
        0.025,
      );
      c.rotate(0.14 * Math.sin(t * 6));
      poly(
        c,
        [
          [0.24, -0.07],
          [0.525, -0.206],
          [0.46, 0.085],
          [0.257, 0.146],
        ],
        shell,
        '#270e37',
        0.038,
      );
      fill(c, 0.305, 0.008, 0.106, 0.047, 0.012, '#fff398');
      c.restore();
    }
    fill(c, -0.335, -0.278, 0.67, 0.57, 0.2, grad(c, 0, -0.26, 0.1, 0.33, shell, '#542059', '#27133b'));
    fill(c, -0.294, -0.156, 0.588, 0.344, 0.14, '#0c0826');
    for (const d of [-1, 1]) {
      c.save();
      c.scale(d, 1);
      halo(c, 0.132, 0, 0.19, eye, 0.62);
      if (stun) {
        line(c, 0.07, -0.067, 0.194, 0.065, eye, 0.033);
        line(c, 0.194, -0.067, 0.07, 0.065, eye, 0.033);
      } else {
        poly(
          c,
          [
            [0.037, 0.017],
            [0.224, -0.079],
            [0.19, 0.075],
            [0.068, 0.084],
          ],
          '#ffded8',
          eye,
          0.023,
        );
      }
      c.restore();
    }
  }
  if (stun)
    for (let i = 0; i < 3; i++)
      spark(
        c,
        0.36 * Math.cos(t * 5 + i * 2.1),
        -0.34 + 0.1 * Math.sin(t * 5 + i * 2.1),
        0.105,
        '#ffeb86',
      );
  else if (!hasArt('guard')) circle(c, 0, -0.211, 0.042, '#ffcf5d');
  c.restore();
}

export function overhead(c, cam, l, face, t, o, occupied) {
  const at = (id) => l.cells[id].face === face.id;
  const point = (p, h) => cam.point(add(p, mul(face.n, h)));
  const u = cam.zoom,
    one = l.beats[o.from],
    two = l.beats[o.to];
  for (const g of l.guns)
    if (at(g[0])) {
      const a = l.cells[g[0]],
        b = l.cells[g[1]];
      const len = Math.hypot(a.x - b.x, a.y - b.y);
      const source = blend(a.p, b.p, 0.41 / len);
      const shooting = o.from !== o.to && phaseOf(g, o.from) === 0;
      const f = Math.max(0, Math.min(1, o.p * 1.28));
      barrel(
        c,
        point(a.p, 0.165),
        point(source, 0.32),
        u,
        phaseOf(g, o.from) === 0,
        shooting ? Math.sin(f * Math.PI) : 0,
      );
      const ground = point(b.p, 0.08);
      if (shooting && f < 1) {
        for (let j = 7; j >= 0; j--) {
          const v = Math.max(0, f - j * 0.027);
          const [x, y] = point(blend(source, b.p, v), 0.32 - 0.22 * v + Math.sin(v * Math.PI) * 0.59);
          if (j === 0) {
            halo(c, x, y, 0.41 * u, '#ff7315', 1);
            if (hasArt('shot')) {
              const prev = Math.max(f - 0.034, 0);
              const last = point(
                blend(source, b.p, prev),
                0.32 - 0.22 * prev + Math.sin(prev * Math.PI) * 0.59,
              );
              c.save();
              c.translate(x, y);
              c.rotate(Math.atan2(y - last[1], x - last[0]));
              paint(c, 'shot', -u * 0.126, 0, u * 0.65);
              c.restore();
              continue;
            }
          }
          circle(c, x, y, (0.149 - 0.015 * j) * u, j === 0 ? '#fff5ad' : j < 3 ? '#ffb020' : '#ff4a12');
        }
      }
      const heat = mix(
        one.fire[b.id],
        two.fire[b.id],
        shooting ? Math.max(0, (o.p - 0.71) / 0.29) : o.p,
      );
      if (occupied !== b.id) flame(c, ground[0], ground[1], u, t, heat);
      if (
        (shooting && !two.fire[b.id] && f > 0.73) ||
        (one.fire[b.id] && !two.fire[b.id] && o.p > 0.3)
      ) {
        c.save();
        c.globalAlpha *= Math.sin(o.p * Math.PI) * 0.85;
        for (let i = 0; i < 6; i++)
          circle(
            c,
            ground[0] + Math.sin(i * 3.41 + o.p) * u * 0.25,
            ground[1] - u * (o.p * 0.55 + 0.08 * i),
            u * 0.12,
            '#f2fbffad',
          );
        c.restore();
      }
    }
  for (const p of l.guards)
    if (at(p[0])) {
      const prev = patrolCell(p, o.from),
        next = patrolCell(p, o.to);
      const grounded = o.p < 0.51 ? prev : next;
      const pos = blend(l.cells[prev].p, l.cells[next].p, o.p);
      const stun = (o.p < 0.51 ? one : two).quake || grounded === occupied;
      const v = point(pos, 0.24 + 0.064 * Math.sin(t * 3 + p[0]));
      if (grounded === occupied) {
        v[0] += 0.32 * u;
        v[1] -= 0.4 * u;
      }
      sentry(c, v, u * (grounded === occupied ? 0.6 : 0.92), t, stun, p[0] % 2);
    }
}
export function marker(c, l, s, id) {
  const b = l.beats[s.turn],
    danger = b.danger[id];
  if (b.water[id]) fill(c, -0.46, -0.46, 0.92, 0.92, 0.06, '#00bbd8b0');
  if (l.pools.some((p) => p.id === id)) grate(c, 0, 0);
  if (l.guns.some((g) => g[0] === id)) barrel(c, [-0.1, 0], [0.32, -0.22], 1, true, 0);
  const sentryHere = l.guards.find((p) => patrolCell(p, s.turn) === id);
  if (sentryHere) sentry(c, [0, 0], 0.98, 0, b.quake, sentryHere[0] % 2);
  else if (danger === 'guard') target(c, 0, 0, 0, '#ff4478');
  if (danger === 'aim') target(c, 0, 0, 0, '#ff6b32');
  if (b.fire[id]) flame(c, 0, 0.245, 0.88, 0, 1);
}
