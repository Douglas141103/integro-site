// Source rectangles measured on the original four sheets. Scale once to the mobile
// textures. Share the decoded pixels between the rolling model, the HUD and the map.
export const sprites = new Map();
const textures = new Map();
function sheet(name, width, height, names, boxes) {
  const w = Math.round((width * 768) / height),
    h = 768;
  names.split(' ').forEach((key, i) => {
    const [x, y, sw, sh] = boxes[i];
    sprites.set(key, {
      name,
      x: (x * w) / width,
      y: (y * h) / height,
      w: (sw * w) / width,
      h: (sh * h) / height,
    });
  });
  textures.set(name, { w, h, url: new URL('./' + name + '.webp', import.meta.url).href });
}
function grid(cols, rows) {
  return rows.flatMap(([y, h]) => cols.map(([x, w]) => [x, y, w, h]));
}
sheet(
  'robos',
  1254,
  1254,
  'face0 face1 face2 face3 face4 face5 face6 face7 case0 case1 case2 case3 case4 case5 case6 case7',
  grid(
    [
      [16, 288],
      [327, 287],
      [639, 287],
      [948, 289],
    ],
    [
      [19, 283],
      [330, 280],
      [642, 280],
      [952, 280],
    ],
  ),
);
sheet(
  'estruturas',
  1254,
  1254,
  'floor0 floor1 floor2 floor3 floor4 floor5 wall gate exit closed warp spring drain spike hot cool',
  grid(
    [
      [31, 275],
      [338, 274],
      [643, 274],
      [949, 274],
    ],
    [
      [31, 274],
      [336, 273],
      [641, 271],
      [942, 276],
    ],
  ),
);
sheet(
  'objetos',
  1241,
  1267,
  'gem key star shield guard sentry cannon shot fire ember water swirl quake spikes jump tunnel',
  [
    [82, 14, 180, 302],
    [328, 13, 271, 299],
    [629, 28, 290, 276],
    [951, 15, 268, 301],
    [1, 352, 309, 242],
    [315, 352, 309, 242],
    [638, 366, 285, 228],
    [932, 381, 308, 185],
    [30, 629, 268, 285],
    [318, 644, 284, 252],
    [611, 630, 301, 276],
    [920, 617, 317, 290],
    [4, 958, 303, 268],
    [314, 928, 299, 281],
    [620, 955, 297, 256],
    [922, 919, 318, 324],
  ],
);
sheet(
  'poderes',
  1254,
  1254,
  'bubble hint undo bonus bolt day map trophy levels bot powers help wait lock check portal',
  [
    [20, 24, 303, 299],
    [329, 12, 293, 299],
    [635, 54, 270, 247],
    [963, 25, 229, 287],
    [76, 336, 202, 275],
    [323, 332, 278, 274],
    [620, 339, 303, 248],
    [933, 333, 290, 270],
    [25, 638, 290, 269],
    [324, 634, 286, 263],
    [621, 625, 314, 268],
    [966, 621, 225, 287],
    [41, 926, 257, 310],
    [335, 925, 252, 298],
    [620, 969, 287, 243],
    [915, 920, 324, 307],
  ],
);

// No network dependency for the move engine. The old vector art remains available
// on a slow connection or if a particular sheet fails to load.
export function hasArt(key) {
  return !!textures.get(sprites.get(key)?.name)?.image;
}
export function paint(c, key, cx, cy, w, h) {
  const r = sprites.get(key);
  const img = textures.get(r?.name)?.image;
  if (!img) return false;
  if (h === undefined) {
    const k = w / Math.max(r.w, r.h);
    w = r.w * k;
    h = r.h * k;
  }
  c.drawImage(img, r.x, r.y, r.w, r.h, cx - w / 2, cy - h / 2, w, h);
  return true;
}
export function artIcon(key, fallback) {
  const r = sprites.get(key);
  if (!r)
    return '<svg viewBox="0 0 24 24" aria-hidden="true" class="i-' + key + '">' + fallback + '</svg>';
  const k = 24 / Math.max(r.w, r.h),
    w = r.w * k,
    h = r.h * k;
  return (
    '<svg viewBox="0 0 24 24" class="i-' +
    key +
    ' art-' +
    r.name +
    '" aria-hidden="true">' +
    '<g class="substitute">' +
    fallback +
    '</g><use href="#art-' +
    key +
    '" width="' +
    w +
    '" height="' +
    h +
    '" x="' +
    (12 - w / 2) +
    '" y="' +
    (12 - h / 2) +
    '"/></svg>'
  );
}
export function loadArt(redraw) {
  const defs = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  defs.style.cssText = 'position:absolute;width:0;height:0;pointer-events:none';
  defs.setAttribute('aria-hidden', 'true');
  document.body.append(defs);
  for (const [name, src] of textures) {
    const image = new Image();
    image.onload = () => {
      const parts = [];
      for (const [key, r] of sprites) {
        if (r.name !== name) continue;
        parts.push(
          '<symbol id="art-' +
            key +
            '" overflow="hidden" viewBox="' +
            [r.x, r.y, r.w, r.h].join(' ') +
            '"><image href="' +
            src.url +
            '" width="' +
            src.w +
            '" height="' +
            src.h +
            '"/></symbol>',
        );
      }
      defs.insertAdjacentHTML('beforeend', parts.join(''));
      src.image = image;
      document.documentElement.classList.add('ready-' + name);
      redraw(name);
    };
    image.src = src.url;
  }
}
