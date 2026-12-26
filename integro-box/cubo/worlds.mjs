// The six panoramas are painted together to keep loading to a single request.
const order = [0, 4, 2, 5, 1, 0, 3, 4, 5, 2];
const primary = [217, 178, 270, 7, 199, 313];
const shifts = [0, 27, -38, 52, -18, 38, 10, -53, 66, -34];
function hex(h, s, l) {
  const a = s * Math.min(l, 1 - l),
    channel = (n) => {
      const k = (n + h / 30) % 12;
      return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))))
        .toString(16)
        .padStart(2, '0');
    };
  return '#' + channel(0) + channel(8) + channel(4);
}
export function worldFor(l) {
  const stage = l.number ?? (l.day ? Number(l.day.replaceAll('-', '')) : 13);
  const n = (stage - 1) % 60,
    sector = Math.floor(n / 10),
    i = n % 10;
  const scene = (order[i] + sector) % 6;
  const shift = shifts[i] + sector * 3 + (n === 23 ? 9 : 0);
  const hue = (primary[scene] + shift + 360) % 360,
    accent = (hue + (i % 2 ? 25 : 325)) % 360;
  return {
    scene,
    shift,
    n,
    flip: (i + sector) % 2,
    colors: [
      hex(accent, 0.99, 0.72),
      hex(hue, 0.92, 0.6),
      hex(hue, 0.57, 0.42),
      hex(hue, 0.69, 0.205),
      hex(hue, 0.72, 0.102),
    ],
  };
}
export function decorate(l) {
  const b = document.body,
    sky = document.getElementById('sky');
  b.classList.toggle('playing', !!l);
  if (!l) {
    sky.replaceChildren();
    b.style.removeProperty('--accent');
    return;
  }
  const { scene, shift, n, flip, colors } = worldFor(l);
  l.colors = colors;
  l.biome = scene;
  b.style.setProperty('--accent', colors[0]);
  b.style.setProperty('--trim', colors[1]);
  sky.style.setProperty('--filter', 'hue-rotate(' + shift + 'deg) saturate(1.12)');
  sky.style.setProperty('--mirror', flip ? -1 : 1);
  sky.className = 'zone-' + scene;
  const particles = document.createDocumentFragment();
  for (let j = 0; j < 23; j++) {
    const node = document.createElement('i');
    node.style.cssText =
      'left:' +
      ((j * 41 + n * 73) % 100) +
      '%;top:' +
      ((j * 23 + n * 11) % 100) +
      '%;--r:' +
      (2 + ((j * n + 7 * j) % 5)) +
      'px;animation-duration:' +
      (4.5 + ((j * 19 + n) % 14)) +
      's;animation-delay:-' +
      (j * 0.64 + n * 0.21) +
      's;';
    particles.append(node);
  }
  sky.replaceChildren(particles);
  panorama(sky, scene);
}

// Keep the moons and the horizon circular on narrow phones and ultrawide screens.
// Only stretch the quiet part of the sky behind the board.
let art, canvas, selected;
function panorama(sky, scene) {
  selected = scene;
  if (!art) {
    art = new Image();
    art.onload = fit;
    art.src = './mundos.webp';
    canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    window.addEventListener('resize', fit);
  }
  sky.prepend(canvas);
  fit();
}
function fit() {
  if (!canvas.isConnected || !art.naturalWidth) return;
  const w = innerWidth,
    h = innerHeight,
    scale = Math.min(1.5, 1350 / Math.max(w, h));
  const W = (canvas.width = Math.ceil(w * scale)),
    H = (canvas.height = Math.ceil(h * scale));
  const ctx = canvas.getContext('2d');
  const tile = art.naturalWidth / 3,
    cut = tile - 10;
  const left = tile * (selected % 3) + 5,
    top = tile * (selected > 2 ? 1 : 0) + 5;
  const corner = Math.floor(Math.min(W, H) * 0.285),
    slice = Math.round(cut * 0.285);
  const X = [0, corner, W - corner, W],
    Y = [0, corner, H - corner, H],
    uv = [0, slice, cut - slice, cut];
  for (let x = 0; x < 3; x++)
    for (let y = 0; y < 3; y++)
      ctx.drawImage(
        art,
        left + uv[x],
        top + uv[y],
        uv[x + 1] - uv[x],
        uv[y + 1] - uv[y],
        X[x],
        Y[y],
        X[x + 1] - X[x],
        Y[y + 1] - Y[y],
      );
}

export const locations = [
  'Ilha Lunar',
  'Aurora Polar',
  'Gruta de Ametista',
  'Torre Sísmica',
  'Recife Escondido',
  'Lua dos Vigias',
  'Vulcão de Ferro',
  'Lago Glacial',
  'Cerco Neon',
  'Cofre de Cristal',
  'Ruínas Submersas',
  'Porto de Fogo',
  'Cratera Viva',
  'Mar da Lua',
  'Poço de Vapor',
  'Forte Abissal',
  'Degelo',
  'Canais de Neon',
  'Base Orbital',
  'Caldeira Rubra',
  'Salão dos Ecos',
  'Cascata Lunar',
  'Fenda Polar',
  'Recife dos Piratas',
  'Fontes Termais',
  'Mina das Marés',
  'Cidade Partida',
  'Ilhas Suspensas',
  'Mar de Cinzas',
  'Muralha de Gelo',
  'Chuva de Brasas',
  'Templo das Águas',
  'Distrito Zero',
  'Câmara Instável',
  'Fiorde de Fogo',
  'Pico do Trovão',
  'Lua Fraturada',
  'Farol Submerso',
  'Lago de Quartzo',
  'Última Torre',
  'Cume dos Vigias',
  'Gruta de Vapor',
  'Eclipse',
  'Rio de Magma',
  'Cidade em Alerta',
  'Neve e Brasas',
  'Mar Revolto',
  'Minas do Norte',
  'Rocha Fundida',
  'Órbita em Chamas',
  'Bastião Neon',
  'Forja Sísmica',
  'Abismo Azul',
  'Vale Congelado',
  'Lua de Aço',
  'Cais dos Vigias',
  'Cristal Partido',
  'Coração de Lava',
  'Aurora Final',
  'Olho do Abismo',
];
