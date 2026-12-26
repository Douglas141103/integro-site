import { growthGuide } from './guide.mjs?v=20261226-v2';
import { WORLD, COLORS } from './core.mjs?v=20261226-v2';

// Cache city sprites per theme. Draw moving characters and effects each frame.
const INK = '#24394f',
  TAU = Math.PI * 2;
const PALETTES = [
  ['#ffbd68', '#e77f52', '#ffe6a7'],
  ['#f58ca9', '#c45f90', '#ffd3df'],
  ['#78d8c1', '#3b9d9a', '#c3f7d4'],
  ['#a5a3ed', '#7068bd', '#dfd9ff'],
  ['#78c7ee', '#428dbb', '#c8eeff'],
];
function shapes(c) {
  const ellipse = (x, y, rx, ry, fill, stroke = null, line = 2) => {
    c.beginPath();
    c.ellipse(x, y, rx, ry, 0, 0, TAU);
    c.fillStyle = fill;
    c.fill();
    if (stroke) {
      c.strokeStyle = stroke;
      c.lineWidth = line;
      c.stroke();
    }
  };
  const box = (x, y, w, h, r, fill, stroke = INK, line = 2) => {
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fillStyle = fill;
    c.fill();
    if (stroke) {
      c.strokeStyle = stroke;
      c.lineWidth = line;
      c.stroke();
    }
  };
  const poly = (points, fill, stroke = INK, line = 2) => {
    c.beginPath();
    points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath();
    c.fillStyle = fill;
    c.fill();
    if (stroke) {
      c.strokeStyle = stroke;
      c.lineWidth = line;
      c.stroke();
    }
  };
  const line = (points, color = INK, w = 2) => {
    c.beginPath();
    points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.strokeStyle = color;
    c.lineWidth = w;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.stroke();
  };
  return { ellipse, box, poly, line };
}
function drawObject(c, o, zone) {
  const { ellipse, box, poly, line } = shapes(c),
    r = o.r,
    [base, shade, light] = PALETTES[o.color % 5];
  c.lineJoin = 'round';
  c.lineCap = 'round';
  ellipse(r * 0.22, r * 0.66, r * 1.1, r * 0.38, '#234b5530');
  if (o.kind === 'tree' && zone === 2) {
    box(-3, 0, 6, 11, 2, '#a27869');
    for (let i = 0; i < 3; i++) {
      const y = 6 - i * 8,
        w = 15 - i * 3;
      poly(
        [
          [-w, y],
          [0, y - 17],
          [w, y],
        ],
        '#4ea5af',
        INK,
        1.6,
      );
      poly(
        [
          [-w * 0.8, y - 4],
          [0, y - 17],
          [w * 0.8, y - 4],
          [2, y - 6],
          [-4, y - 3],
        ],
        '#f8ffff',
        null,
      );
    }
  } else if (o.kind === 'house') {
    // A pitched roof, striped canopy, glazed windows, doorstep and flower boxes.
    box(-r * 0.85, -r * 0.6, r * 1.45, r * 1.38, 4, light);
    poly(
      [
        [r * 0.6, -r * 0.6],
        [r, r * 0.02],
        [r, r * 0.78],
        [r * 0.6, r * 0.78],
      ],
      shade,
    );
    poly(
      [
        [-r * 1.02, -r * 0.5],
        [-r * 0.18, -r * 1.37],
        [r * 0.7, -r * 0.5],
      ],
      base,
      INK,
      3,
    );
    poly(
      [
        [-r * 0.18, -r * 1.37],
        [r * 0.22, -r * 1.34],
        [r * 1.08, -r * 0.52],
        [r * 0.7, -r * 0.5],
      ],
      shade,
    );
    line(
      [
        [-r * 0.82, -r * 0.51],
        [r * 0.62, -r * 0.51],
      ],
      '#fff0d6',
      3,
    );
    box(r * 0.43, -r * 1.3, r * 0.22, r * 0.45, 2, shade);
    box(r * 0.4, -r * 1.34, r * 0.28, r * 0.1, 2, base);
    box(-r * 0.14, r * 0.03, r * 0.38, r * 0.73, 3, shade);
    ellipse(r * 0.12, r * 0.43, 1.5, 1.5, '#fff1ad');
    for (const x of [-r * 0.66, r * 0.33]) {
      box(x, -r * 0.22, r * 0.27, r * 0.35, 3, '#81dbed');
      line(
        [
          [x + 2, -r * 0.16],
          [x + r * 0.2, -r * 0.16],
        ],
        '#fff',
        1.5,
      );
      box(x - 2, r * 0.17, r * 0.35, r * 0.12, 2, base);
      for (let i = 0; i < 3; i++) ellipse(x + i * r * 0.1, r * 0.14, 2, 3, '#49ad77');
    }
    box(-r * 0.22, r * 0.72, r * 0.55, r * 0.14, 2, '#f0e3bb');
  } else if (o.kind === 'tower') {
    const top = -r * 1.46,
      front = r * 0.68;
    box(-r * 0.73, top, r * 1.38, r * 2.15, 5, base, INK, 3);
    poly(
      [
        [r * 0.65, top],
        [r * 0.96, top + r * 0.24],
        [r * 0.96, front],
        [r * 0.65, front],
      ],
      shade,
      INK,
      2.5,
    );
    box(-r * 0.83, top - r * 0.07, r * 1.56, r * 0.22, 4, light, INK, 2.5);
    poly(
      [
        [r * 0.73, top - r * 0.07],
        [r * 1.02, top + r * 0.13],
        [r * 1.02, top + r * 0.31],
        [r * 0.73, top + r * 0.15],
      ],
      shade,
    );
    box(-r * 0.56, top + r * 0.28, r * 1.05, r * 0.14, 2, light, null);
    const step = r * 0.39;
    for (let y = top + r * 0.57; y < r * 0.2; y += step)
      for (let x = -r * 0.53; x < r * 0.5; x += r * 0.37) {
        box(x, y, r * 0.24, r * 0.27, 2, zone === 1 ? '#ffe555' : '#387ca4', INK, 1.3);
        poly(
          [
            [x + 1, y + 1],
            [x + r * 0.22, y + 1],
            [x + 1, y + r * 0.24],
          ],
          zone === 1 ? '#fff6bb' : '#b5f2fa',
          null,
        );
        line(
          [
            [x + 2, y + 2],
            [x + r * 0.2, y + 2],
          ],
          '#eaffff',
          1.5,
        );
      }
    box(-r * 0.17, r * 0.27, r * 0.41, r * 0.41, 3, '#377a94');
    line(
      [
        [r * 0.04, r * 0.3],
        [r * 0.04, r * 0.63],
      ],
      '#d6faff',
      1.5,
    );
    box(-r * 0.31, r * 0.21, r * 0.7, r * 0.12, 2, light);
    box(-r * 0.27, r * 0.66, r * 0.62, r * 0.1, 2, '#fff0cb');
    if (zone === 1) {
      line(
        [
          [-r * 0.72, top + r * 0.15],
          [-r * 0.72, r * 0.56],
        ],
        '#91fff4',
        3,
      );
      line(
        [
          [r * 0.72, top + r * 0.25],
          [r * 0.72, r * 0.56],
        ],
        '#ff8aed',
        3,
      );
    }
    // Rooftop ventilation and a small antenna give each skyline a silhouette.
    box(-r * 0.5, top - r * 0.32, r * 0.47, r * 0.25, 3, shade);
    line(
      [
        [-r * 0.42, top - r * 0.2],
        [-r * 0.12, top - r * 0.2],
      ],
      light,
      2,
    );
    line(
      [
        [r * 0.37, top - r * 0.07],
        [r * 0.37, top - r * 0.58],
      ],
      INK,
      2,
    );
    ellipse(r * 0.37, top - r * 0.6, 3, 3, '#ffda64', INK, 1.5);
  } else if (o.kind === 'tree') {
    box(-r * 0.18, -r * 0.25, r * 0.36, r * 1.05, 3, '#b97c54');
    line(
      [
        [0, r * 0.55],
        [0, -r * 0.35],
        [-r * 0.4, -r * 0.55],
      ],
      '#754e40',
      2,
    );
    ellipse(0, -r * 0.67, r * 1.02, r * 0.98, '#24856e', INK, 2.5);
    ellipse(-r * 0.4, -r * 0.85, r * 0.66, r * 0.7, ['#43b985', '#a347ce', '#4ac9ce'][zone], null);
    ellipse(r * 0.33, -r * 0.98, r * 0.67, r * 0.67, ['#62cf8b', '#f572ce', '#adebff'][zone], null);
    ellipse(-r * 0.1, -r * 1.28, r * 0.53, r * 0.46, ['#a3e58e', '#ffa2ef', '#fff'][zone], null);
    line(
      [
        [-r * 0.64, -r * 1.12],
        [-r * 0.42, -r * 1.35],
        [-r * 0.18, -r * 1.42],
      ],
      '#d0f7ab',
      2,
    );
    for (const [x, y] of [
      [0.36, -0.57],
      [-0.4, -0.67],
    ])
      ellipse(r * x, r * y, 2.1, 2.5, o.color % 2 ? '#ffcb67' : '#ff8e85', null);
  } else if (o.kind === 'car') {
    for (const x of [-r * 0.65, r * 0.6])
      for (const y of [-r * 0.56, r * 0.49]) {
        box(x - 3, y - 3, 6, 7, 2, INK);
        line(
          [
            [x - 1, y],
            [x + 1, y],
          ],
          '#9aaebc',
          1.5,
        );
      }
    box(-r, -r * 0.58, r * 2, r * 1.15, 6, shade, INK, 2.3);
    box(-r * 0.94, -r * 0.64, r * 1.85, r * 0.99, 5, base, INK, 1.5);
    box(-r * 0.35, -r * 0.55, r * 0.92, r * 0.85, 4, '#307192', INK, 1.5);
    poly(
      [
        [-r * 0.25, -r * 0.48],
        [r * 0.41, -r * 0.48],
        [-r * 0.25, r * 0.18],
      ],
      '#b2edf1',
      null,
    );
    line(
      [
        [r * 0.24, -r * 0.5],
        [r * 0.24, r * 0.25],
      ],
      light,
      2.4,
    );
    line(
      [
        [-r * 0.83, -r * 0.4],
        [-r * 0.53, -r * 0.4],
      ],
      light,
      2,
    );
    for (const y of [-r * 0.39, r * 0.16]) {
      box(r * 0.78, y, 3, 4, 1, '#fff3ad', INK, 1);
      box(-r * 0.98, y, 2, 4, 1, '#ff6e6c', null);
    }
    box(-r * 0.1, -r * 0.77, r * 0.26, r * 0.13, 1, base, INK, 1);
    line(
      [
        [-r * 0.2, r * 0.38],
        [r * 0.4, r * 0.38],
      ],
      light,
      1.5,
    );
  } else if (o.kind === 'cone') {
    box(-r * 1.2, r * 0.25, r * 2.4, r * 0.72, 2, '#e8793f', INK, 1.5);
    poly(
      [
        [0, -r * 1.65],
        [-r * 0.86, r * 0.5],
        [r * 0.86, r * 0.5],
      ],
      '#ffab56',
      INK,
      1.5,
    );
    poly(
      [
        [-r * 0.31, -r * 0.83],
        [r * 0.31, -r * 0.83],
        [r * 0.52, -r * 0.29],
        [-r * 0.52, -r * 0.29],
      ],
      '#fff5da',
      null,
    );
    line(
      [
        [-r * 0.3, r * 0.25],
        [0, -r * 0.6],
      ],
      '#ffd890',
      1,
    );
  } else {
    for (const x of [-r * 0.48, r * 0.43]) ellipse(x, r * 0.85, 2, 2.5, INK);
    box(-r * 0.77, -r * 0.85, r * 1.54, r * 1.67, 3, '#4fbaa9', INK, 1.7);
    box(-r * 0.92, -r * 1.05, r * 1.84, r * 0.37, 2, '#9ae4c5', INK, 1.5);
    box(-r * 0.32, -r * 1.25, r * 0.64, r * 0.23, 1, '#49a99e', INK, 1);
    line(
      [
        [-r * 0.43, -r * 0.45],
        [-r * 0.43, r * 0.49],
      ],
      '#b8f2d2',
      1.4,
    );
    ellipse(r * 0.13, 0, r * 0.35, r * 0.36, '#ddf9ce', null);
    line(
      [
        [r * 0.01, -r * 0.15],
        [r * 0.23, 0],
        [r * 0.01, r * 0.15],
      ],
      '#3b9b87',
      1,
    );
  }
}
const themes = [
  ['#687397', '#e3efe0', '#88d77b', '#6bc46c', '#fff0a2', '#19bad5'],
  ['#363769', '#956cff', '#5364a4', '#465193', '#52eafd', '#28205c'],
  ['#7f9fc1', '#cfefff', '#ecfaff', '#d2edff', '#fff', '#54bfdc'],
];
function ground(c, z, seed) {
  const { box, ellipse, line } = shapes(c),
    [road, curb, lawn, grass, paint] = themes[z];
  c.fillStyle = road;
  c.fillRect(0, 0, WORLD, WORLD);
  for (let bx = 0; bx < 5; bx++)
    for (let by = 0; by < 5; by++) {
      const x = bx * 320,
        y = by * 320;
      box(x + 85, y + 85, 235, 235, 23, '#17255450', null);
      box(x + 89, y + 89, 227, 227, 20, curb, '#18184370', 2);
      box(x + 97, y + 97, 211, 211, 15, lawn, grass, 2);
      for (let j = 0; j < 6; j++)
        for (let k = 0; k < 6; k++)
          if ((j + k) % 2) box(x + 101 + j * 34, y + 101 + k * 34, 34, 34, 4, '#fff1', null);
      for (let i = 0; i < 20; i++) {
        const px = x + 108 + ((i * 73 + by * 31) % 190),
          py = y + 111 + ((i * 41 + bx * 17) % 186);
        line(
          [
            [px - 3, py],
            [px, py - 4],
            [px + 3, py],
          ],
          grass,
          1.7,
        );
        if (i % 4 === 0) ellipse(px, py - 4, 2, 2, paint);
      }
      if ((bx + by * 3 + z + Math.abs(seed)) % 5 === 0) {
        for (const r of [75, 64, 43]) ellipse(x + 202, y + 202, r, r, r === 64 ? grass : curb, paint, 2);
        ellipse(x + 202, y + 202, 34, 34, lawn);
      }
      for (let i = 0; i < 2; i++) {
        c.save();
        c.translate(x, y);
        if (i) c.transform(0, 1, 1, 0, 0, 0);
        for (let t = 128; t < 300; t += 31) box(43, t, 3, 15, 1, paint, null);
        for (let k = 0; k < 5; k++) box(12 + k * 14, 98, 8, 16, 1, '#ffffffaa', null);
        line(
          [
            [6, 129],
            [6, 296],
          ],
          '#ffffff40',
          2,
        );
        line(
          [
            [81, 129],
            [81, 296],
          ],
          '#ffffff40',
          2,
        );
        c.restore();
      }
    }
  c.strokeStyle = curb;
  c.lineWidth = 9;
  c.strokeRect(4, 4, WORLD - 8, WORLD - 8);
}
function pickup(c, kind) {
  const { ellipse, line, poly } = shapes(c);
  ellipse(0, 3, 15, 15, '#192049');
  ellipse(
    0,
    0,
    15,
    15,
    kind === 'star' ? '#ff8617' : kind === 'magnet' ? '#cd237b' : '#2763e6',
    '#fff',
    2,
  );
  if (kind === 'star') {
    poly(
      Array.from({ length: 10 }, (_, i) => [
        Math.sin((i * Math.PI) / 5) * (i % 2 ? 6 : 12),
        -Math.cos((i * Math.PI) / 5) * (i % 2 ? 6 : 12),
      ]),
      '#ffef4f',
      '#fffdba',
      1,
    );
  } else if (kind === 'magnet') {
    line(
      [
        [-7, -6],
        [-7, 3],
        [-4, 7],
        [4, 7],
        [7, 3],
        [7, -6],
      ],
      '#fff',
      5,
    );
    for (const x of [-7, 7])
      line(
        [
          [x, -7],
          [x, -4],
        ],
        '#68edff',
        5,
      );
  } else
    poly(
      [
        [-9, -6],
        [0, -10],
        [9, -6],
        [7, 4],
        [0, 11],
        [-7, 4],
      ],
      '#55eeff',
      '#fff',
      2,
    );
}
export function renderer(canvas) {
  const c = canvas.getContext('2d'),
    S = shapes(c),
    sprites = new Map(),
    layer = document.createElement('canvas');
  layer.width = layer.height = WORLD;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let width = 0,
    height = 0,
    zoom = 1,
    cam,
    scene,
    ordered,
    zone = -1,
    poses = new Map();
  function resize() {
    const r = canvas.getBoundingClientRect();
    width = r.width || 800;
    height = r.height || 600;
    const d = Math.min(2, devicePixelRatio || 1, Math.sqrt(4000000 / (width * height)));
    canvas.width = Math.round(width * d);
    canvas.height = Math.round(height * d);
    c.setTransform(d, 0, 0, d, 0, 0);
  }
  function object(o, x, y, scale = 1) {
    const power = ['magnet', 'shield', 'star'].includes(o.kind),
      key = power ? o.kind : o.kind + o.r + '-' + o.color;
    let s = sprites.get(key);
    if (!s) {
      const size = Math.ceil(o.r * 4.8 + 16),
        art = document.createElement('canvas');
      art.width = art.height = size * 2;
      const ctx = art.getContext('2d');
      ctx.scale(2, 2);
      ctx.translate(size / 2, size / 2);
      if (power) pickup(ctx, o.kind);
      else {
        drawObject(ctx, o, zone);
        if (zone === 2 && o.kind === 'house')
          shapes(ctx).line(
            [
              [-24, -13],
              [-4, -34],
              [17, -13],
            ],
            '#fff',
            5,
          );
        if (zone === 2 && o.kind === 'tower')
          shapes(ctx).line(
            [
              [-0.8 * o.r, -1.51 * o.r],
              [0.7 * o.r, -1.51 * o.r],
            ],
            '#fff',
            6,
          );
      }
      s = { art, size };
      sprites.set(key, s);
    }
    const n = s.size * scale;
    c.drawImage(s.art, x - n / 2, y - n / 2, n, n);
  }
  function hole(p, time, mine) {
    const { ellipse, line } = S,
      r = p.r,
      color = COLORS[p.slot],
      pose = poses.get(p.slot);
    c.save();
    c.translate(pose.x, pose.y);
    c.scale(1, 0.88);
    if (p.boost)
      for (let j = 1; j <= 3; j++)
        ellipse(-pose.dx * j * 10, -pose.dy * j * 10, r * 0.96, r * 0.96, color + '5a');
    if (p.magnet) {
      c.setLineDash([5, 7]);
      c.lineDashOffset = -time * 25;
      ellipse(0, 0, r + 40, r + 40, '#ff42c51f', '#ff9cde', 3);
      c.setLineDash([]);
    }
    ellipse(2, 5, r + 4, r + 4, '#12163860');
    ellipse(0, 0, r + 2, r + 2, color, '#161033', 2.5);
    ellipse(0, 0, r - 1, r - 1, '#171342', '#ffffffaa', 1.5);
    const g = c.createRadialGradient(0, r * 0.15, 0, 0, 0, r);
    g.addColorStop(0, '#020319');
    g.addColorStop(0.46, '#1a0645');
    g.addColorStop(0.8, '#542581');
    g.addColorStop(1, '#0a0f36');
    ellipse(0, 0, r * 0.88, r * 0.88, g);
    for (let k = 0; k < 3; k++) {
      const a = time * 3 + (k * TAU) / 3;
      c.beginPath();
      for (let j = 0; j < 23; j++) {
        const q = a + j * 0.12,
          d = r * (0.2 + j * 0.026);
        c.lineTo(Math.cos(q) * d, Math.sin(q) * d);
      }
      c.lineWidth = r * 0.046;
      c.strokeStyle = k === 0 ? '#ff60e599' : color + '88';
      c.stroke();
    }
    const eye = Math.max(5, Math.min(20, r * 0.245)),
      ey = -r * 0.81;
    for (const sign of [-1, 1]) {
      const x = eye * 1.08 * sign;
      ellipse(x, ey, eye, eye * 1.22, '#fff', '#151239', 1.65);
      const u = x + pose.dx * eye * 0.33,
        v = ey + pose.dy * eye * 0.29 + eye * 0.12;
      ellipse(u, v, eye * 0.56, eye * 0.7, '#231549');
      ellipse(u - eye * 0.16, v - eye * 0.24, eye * 0.19, eye * 0.23, 'white');
      if (!mine)
        line(
          [
            [x - sign * eye * 0.75, ey - eye * 0.83],
            [x + sign * eye * 0.7, ey - eye * 1.4],
          ],
          '#1a1847',
          2,
        );
    }
    if (p.immune) {
      c.setLineDash([6, 4]);
      c.lineDashOffset = time * 13;
      ellipse(0, 0, r + 7, r + 7, '#66dfff16', 'white', 2);
      c.setLineDash([]);
    }
    c.restore();
  }
  function paint(w, id, dt = 0.016) {
    const me = w.players.find((p) => p.id === id) || w.players[0];
    if (!me) return;
    const first = w !== scene;
    if (first) {
      ordered = w.objects.slice().sort((a, b) => a.y + a.r * 0.7 - b.y - b.r * 0.7);
      scene = w;
      poses.clear();
      if (zone !== w.zone) sprites.clear();
      zone = w.zone;
      ground(layer.getContext('2d'), zone, w.seed);
    }
    const k = 1 - Math.exp(-dt * 14),
      time = still ? 0 : w.time;
    for (const p of w.players) {
      let v = poses.get(p.slot);
      if (!v || p.respawn || Math.hypot(v.x - p.x, v.y - p.y) > 225) {
        v = { x: p.x, y: p.y, dx: 0, dy: 0 };
        poses.set(p.slot, v);
      }
      const dx = p.x - v.x,
        dy = p.y - v.y,
        n = Math.hypot(dx, dy);
      if (n > 0.5) {
        v.dx = dx / n;
        v.dy = dy / n;
      }
      v.x += dx * (p.input ? 1 : k);
      v.y += dy * (p.input ? 1 : k);
    }
    const center = poses.get(me.slot),
      targetZoom = Math.min(width / 326, height / 310, 1.68) / (1 + Math.max(0, me.r - 24) / 116);
    if (first || me.respawn || still) {
      cam = { ...center };
      zoom = targetZoom;
    }
    zoom += (targetZoom - zoom) * (1 - Math.exp(-dt * 4));
    cam.x += (center.x - cam.x) * k;
    cam.y += (center.y - cam.y) * k;
    const X = width / 2,
      Y = height * 0.49;
    c.fillStyle = themes[zone][5];
    c.fillRect(0, 0, width, height);
    c.save();
    c.translate(X, Y);
    c.scale(zoom, zoom);
    c.translate(-cam.x, -cam.y);
    const hw = X / zoom + 160,
      hh = (height * 0.52) / zoom + 180;
    if (cam.x < hw || cam.y < hh || cam.x > WORLD - hw || cam.y > WORLD - hh) {
      for (let y = Math.floor((cam.y - hh) / 70) * 70; y < cam.y + hh; y += 70)
        for (let x = Math.floor((cam.x - hw) / 120) * 120; x < cam.x + hw; x += 120) {
          const a = x + Math.sin(time + y) * 10 + (y % 120);
          S.line(
            [
              [a, y],
              [a + 8, y + 3],
              [a + 16, y],
              [a + 24, y + 3],
              [a + 32, y],
            ],
            '#ffffff44',
            3,
          );
        }
    }
    S.box(-9, -8, WORLD + 18, WORLD + 24, 14, '#ffffff77', null);
    c.drawImage(layer, 0, 0);
    const flying = [];
    for (const o of ordered) {
      if (Math.abs(o.x - cam.x) > hw || Math.abs(o.y - cam.y) > hh) continue;
      if (o.gone) {
        if (w.time - o.at < 0.38 && !still) flying.push(o);
        continue;
      }
      const power = o.kind === 'magnet' || o.kind === 'shield' || o.kind === 'star';
      if (power)
        S.ellipse(
          o.x,
          o.y,
          19 + Math.sin(time * 5) * 2,
          19 + Math.sin(time * 5) * 2,
          '#ffef7644',
          '#ffffffa1',
          1.5,
        );
      object(o, o.x, o.y, power ? 1 + 0.1 * Math.sin(time * 4 + o.x) : 1);
    }
    for (const p of w.players) if (!p.respawn && p !== me) hole(p, time, false);
    if (!me.respawn) hole(me, time, true);
    for (const o of flying) {
      const p = poses.get(o.eater),
        a = (w.time - o.at) / 0.38;
      if (!p || a < 0 || Math.hypot(p.x - o.x, p.y - o.y) > 310) continue;
      c.save();
      c.translate(o.x + (p.x - o.x) * a, o.y + (p.y - o.y) * a - Math.sin(a * Math.PI) * 18);
      c.rotate(a * 2);
      object(o, 0, 0, (1 - a) ** 1.6);
      c.restore();
      for (let j = 0; j < 4; j++) {
        const b = (j * TAU) / 4 + o.id,
          d = a * 32 + 6,
          x = o.x + Math.cos(b) * d,
          y = o.y + Math.sin(b) * d,
          r = 4 * (1 - a);
        S.poly(
          [
            [x, y - r * 2],
            [x + r, y],
            [x, y + r * 2],
            [x - r, y],
          ],
          j % 2 ? '#fffbb5' : COLORS[o.eater],
          null,
        );
      }
    }
    const guide = growthGuide(w, me);
    if (guide.target && !me.respawn) {
      const o = guide.target;
      S.ellipse(o.x, o.y, o.r + 6, o.r + 6, '#ffe56322', '#ffe454', 2.7 / zoom);
      if (Math.hypot(o.x - me.x, o.y - me.y) > me.r + 36) {
        const a = Math.atan2(o.y - me.y, o.x - me.x);
        c.save();
        c.translate(center.x, center.y);
        c.rotate(a);
        c.translate(me.r + 18 / zoom, 0);
        c.scale(1 / zoom, 1 / zoom);
        S.poly(
          [
            [10, 0],
            [-6, -8],
            [-3, 0],
            [-6, 8],
          ],
          '#ffe25c',
          '#211846',
          2,
        );
        c.restore();
      }
    }
    c.restore();
    for (const p of w.players) {
      if (p.respawn) continue;
      const mine = p === me,
        v = poses.get(p.slot),
        x = X + (v.x - cam.x) * zoom,
        y = Y + (v.y - cam.y - p.r * 0.98) * zoom - 25;
      if (x < -55 || x > width + 55 || y < -30 || y > height || (mine && w.time > 4)) continue;
      const label = mine
        ? 'VOCÊ'
        : (p.r >= me.r * 1.4 ? '! ' : '') + (p.bot ? 'Bot ' + p.slot : 'J' + (p.slot + 1));
      c.font = '1000 12px EgNunito, sans-serif';
      c.textAlign = 'center';
      const tw = c.measureText(label).width;
      S.box(x - tw / 2 - 7, y, tw + 14, 19, 8, mine ? '#fff' : '#1b1645', '#1b1645', 1.5);
      c.fillStyle = mine ? '#171342' : COLORS[p.slot];
      c.fillText(label, x, y + 14);
    }
    return guide;
  }
  function radar(el, w, id) {
    const ctx = el.getContext('2d'),
      { ellipse } = shapes(ctx);
    ctx.drawImage(layer, 0, 0, 160, 160);
    ctx.fillStyle = '#0e164999';
    ctx.fillRect(0, 0, 160, 160);
    for (const o of w.objects)
      if (!o.gone && o.kind === 'star') ellipse(o.x / 10, o.y / 10, 4, 4, '#fff175');
    for (const p of w.players)
      if (!p.respawn) {
        const me = p.id === id;
        ellipse(
          p.x / 10,
          p.y / 10,
          me ? 9 : 7,
          me ? 9 : 7,
          COLORS[p.slot],
          me ? 'white' : INK,
          me ? 4 : 2,
        );
      }
  }
  return { paint, resize, radar };
}
