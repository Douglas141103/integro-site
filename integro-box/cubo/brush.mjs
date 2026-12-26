export const TAU = 2 * Math.PI;
export function fill(c, x, y, w, h, r, color) {
  c.fillStyle = color;
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fill();
}
export function grad(c, x, y, w, h, ...stops) {
  const g = c.createLinearGradient(x, y, w, h);
  stops.forEach((color, i) => g.addColorStop(i / (stops.length - 1), color));
  return g;
}
export function poly(c, p, color, edge, width = 1) {
  c.beginPath();
  c.moveTo(p[0][0], p[0][1]);
  for (let i = 1; i < p.length; i++) c.lineTo(p[i][0], p[i][1]);
  c.closePath();
  c.fillStyle = color;
  c.fill();
  if (edge) {
    c.strokeStyle = edge;
    c.lineWidth = width;
    c.stroke();
  }
}
export function halo(c, x, y, r, color, alpha = 1) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, color.slice(0, 7) + '00');
  c.save();
  c.globalAlpha *= alpha;
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
  c.restore();
}
export function circle(c, x, y, r, color, line = 0, a = 0, b = TAU) {
  c.beginPath();
  c.arc(x, y, r, a, b);
  if (line) {
    c.lineWidth = line;
    c.strokeStyle = color;
    c.stroke();
  } else {
    c.fillStyle = color;
    c.fill();
  }
}
export function spark(c, x, y, r, color) {
  c.save();
  c.translate(x, y);
  c.scale(r, r);
  c.beginPath();
  c.moveTo(0, -1);
  for (let i = 0; i < 4; i++) {
    c.quadraticCurveTo(0.08, -0.1, 0.72, 0);
    c.rotate(Math.PI / 2);
    c.lineTo(0, -0.72);
  }
  c.fillStyle = color;
  c.fill();
  c.restore();
}
export function frame(c, a, b, o) {
  c.transform(a[0], a[1], b[0], b[1], o[0], o[1]);
}
