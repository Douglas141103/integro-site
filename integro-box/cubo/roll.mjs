import { paint } from './art.mjs?v=3';
import { circle, fill, grad, frame, halo } from './brush.mjs?v=2';

// For a 90° roll the centre follows an arc about the leading edge.
// Split a spring jump into two rolls. The board camera transports these
// tangent axes through each fold, so the roll always follows screen input.
export function rollPose(direction, fraction, jump = false) {
  const moving = direction >= 0 && direction < 4;
  const turns = jump ? 2 : 1;
  const stage = moving ? Math.max(0, Math.min(1, fraction)) * turns : 0;
  const step = stage > 1 ? 1 : 0,
    angle = ((stage - step) * Math.PI) / 2;
  const co = Math.cos(angle),
    si = Math.sin(angle);
  const dx = [1, 0, -1, 0, 0][direction] || 0,
    dy = [0, 1, 0, -1, 0][direction] || 0;
  const right = [dx ? co : 1, 0, -dx * si],
    down = [0, dy ? co : 1, -dy * si],
    normal = [dx * si, dy * si, co];
  const along = (step + 0.5 + 0.5 * (si - co)) / turns;
  return { right, down, normal, along, lift: (co + si) / 2, dx, dy, co, si };
}
const neg = (v) => [-v[0], -v[1], -v[2]];
function screen(c, t, eyes, weight) {
  const y = 0.37 * weight;
  fill(c, -0.427, -y, 0.854, 2 * y, 0.14, grad(c, 0, -0.4, 0, 0.4, '#17214b', '#060523', '#15153b'));
  fill(c, -0.385, -y * 0.83, 0.77, 1.66 * y, 0.122, grad(c, 0, -0.37, 0, 0.08, '#49548a', '#030725'));
  for (const side of [-1, 1]) {
    const x = side * 0.17 + 0.019 * Math.sin(t * 2),
      h = (t % 4.8 > 4.65 ? 0.045 : 0.32) * weight;
    halo(c, x, 0, 0.219, eyes, 0.53);
    fill(c, x - 0.064, -h / 2, 0.128, h, 0.072, eyes);
    if (h > 0.1) fill(c, x - 0.038, -h / 2 + 0.02, 0.034, 0.123, 0.02, '#ffffffc0');
  }
}
function casing(c, eyes, trim) {
  fill(c, -0.25, -0.455, 0.105, 0.91, 0.046, eyes);
  fill(c, -0.21, -0.44, 0.033, 0.84, 0.015, '#ffffffa3');
  circle(c, 0.122, 0, 0.201, '#111c46');
  circle(c, 0.122, 0, 0.159, '#344075');
  circle(c, 0.122, 0, 0.103, trim);
  circle(c, 0.086, -0.03, 0.035, '#fff8');
  fill(c, 0.306, 0.25, 0.048, 0.13, 0.02, '#142559');
}
export function roller(c, x, y, size, tilt, t, skin, pose, shield = false, id = 0) {
  if (size < 0.01) return;
  const [top, base, eyes, trim] = skin;
  const { right: r, down: d, normal: n, co, si, dx, dy } = pose;
  const C = Math.cos(tilt),
    S = Math.sin(tilt),
    P = Math.cos(tilt * 0.86),
    Q = Math.sin(tilt * 0.86);
  const proj = ([u, v, w]) => [C * u - S * w, P * v + Q * (u * S + w * C), P * (u * S + w * C) - Q * v];
  const panels = [
    [r, d, n, co >= si ? co : 0],
    [neg(n), d, r, dx === -1 && si > co ? si : 0],
    [n, d, neg(r), dx === 1 && si > co ? si : 0],
    [r, neg(n), d, dy === -1 && si > co ? si : 0],
    [r, n, neg(d), dy === 1 && si > co ? si : 0],
  ]
    .map(([a, b, z, screen]) => ({ a: proj(a), b: proj(b), z: proj(z), screen }))
    .filter((p) => p.z[2] > 0.001)
    .sort((a, b) => a.z[2] - b.z[2]);
  c.save();
  c.translate(x, y);
  c.scale(size, size);
  c.imageSmoothingQuality = 'high';
  halo(c, 0, 0, 1, eyes, 0.37);
  c.lineJoin = 'round';
  for (const p of panels) {
    c.save();
    frame(c, p.a, p.b, [p.z[0] / 2, p.z[1] / 2]);
    fill(c, -0.505, -0.505, 1.01, 1.01, 0.062, base);
    c.strokeStyle = '#0b1647';
    c.lineWidth = 0.028;
    c.stroke();
    fill(c, -0.49, -0.49, 0.98, 0.98, 0.115, grad(c, -0.26, -0.5, 0.22, 0.52, top, top, base));
    fill(c, -0.345, -0.469, 0.69, 0.026, 0.012, '#ffffffa8');
    if (paint(c, (p.screen > 0 ? 'face' : 'case') + id, 0, 0, 1.015, 1.015)) {
      // Glancing light along the bevels varies with the projected face normal.
      const gleam = Math.max(0, 1 - Math.abs(p.z[2] - 0.78) * 6);
      if (gleam > 0) {
        c.save();
        c.globalAlpha *= gleam * 0.27;
        fill(
          c,
          -0.48,
          -0.48,
          0.96,
          0.96,
          0.15,
          grad(c, -0.38, -0.12, 0.12, 0.4, '#fff0', '#fff', '#fff0', '#fff0'),
        );
        c.restore();
      }
    } else if (p.screen > 0) {
      screen(c, t, eyes, Math.min(1, (p.screen - 0.67) * 4.7));
      fill(c, -0.16, 0.412, 0.32, 0.038, 0.018, eyes);
    } else casing(c, eyes, trim);
    if (p.z[2] < 0.64)
      fill(c, -0.499, -0.499, 0.998, 0.998, 0.089, 'rgba(11,17,83,' + (0.64 - p.z[2]) * 0.44 + ')');
    c.restore();
  }
  if (shield) {
    if (!paint(c, 'bubble', 0, 0, 1.95)) {
      circle(c, 0, 0, 0.89, '#52eaff2e');
      circle(c, 0, 0, 0.89, '#afffff', 0.028);
    }
    paint(c, 'shield', 0.52, 0.53, 0.59);
  }
  c.restore();
}
