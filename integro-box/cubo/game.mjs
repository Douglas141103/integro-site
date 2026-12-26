import { loadArt } from './art.mjs?v=3';
import { decorate, locations } from './worlds.mjs?v=3';
import { phaseOf, travel, untilQuake } from './cycle.mjs?v=2';
import {
  campaign,
  campaignGoals,
  daily,
  dateCode,
  sprint,
  place,
  random,
  move,
  spawn,
  won,
  stars,
  collected,
  solve,
  compass,
  chase,
  arrows,
} from './core.mjs?v=4';
import { scene, atlas, bot, skins } from './scene.mjs?v=4';
import { icon, music } from './design.mjs?v=5';

let storage,
  lang = 'pt';
try {
  storage = parent.BoxStorage;
  lang = parent.BoxI18n?.language || 'pt';
} catch {}
const tr = (p, e, g) => (lang === 'en' ? e : lang === 'de' ? g : p);
document.documentElement.lang = tr('pt-BR', 'en', 'de');
const $ = (x) => document.querySelector(x),
  $$ = (x) => document.querySelectorAll(x),
  act = (x) => $('[data-do="' + x + '"]');
const text = (sel, x) => {
  const e = $(sel);
  if (e.textContent !== String(x)) e.textContent = x;
};
const dialog = $('#dialog'),
  field = $('#world'),
  view = scene(field),
  audio = music(),
  key = 'o-cubo-1';
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
function read() {
  try {
    return JSON.parse((storage || localStorage).getItem(key) || '{}') || {};
  } catch {
    return {};
  }
}
const raw = read(),
  scores = Array.from({ length: 60 }, (_, i) =>
    Number.isInteger(raw.best?.[i]) && raw.best[i] > 0 ? raw.best[i] : 0,
  );
const stats = {
  best: scores,
  muted: !!raw.muted,
  skin: skins[raw.skin] ? +raw.skin : 0,
  record: Number(raw.record) || 0,
  date: String(raw.date || ''),
  daily: Number(raw.daily) || 0,
};
function save() {
  try {
    (storage || localStorage).setItem(key, JSON.stringify(stats));
  } catch {}
}
const chapter = [
  tr('Órbita azul', 'Blue orbit', 'Blaue Umlaufbahn'),
  tr('Maré de plasma', 'Plasma tide', 'Plasmaflut'),
  tr('Túneis de luz', 'Light tunnels', 'Lichttunnel'),
  tr('Estrela pulsante', 'Pulsar', 'Pulsar'),
  tr('Cofre de gelo', 'Ice vault', 'Eistresor'),
  tr('Singularidade', 'Singularity', 'Singularität'),
];
const robots = ['Nova', 'Sol', 'Pixel', 'Íris', 'Magma', 'Eclipse', 'Supernova', 'Prisma'],
  prices = [0, 5, 15, 35, 60, 100, 150, 180];
const labels = {
  menu: tr('Menu inicial', 'Main menu', 'Hauptmenü'),
  close: tr('Fechar', 'Close', 'Schließen'),
  levels: tr('Fases', 'Levels', 'Level'),
  level: tr('Fase', 'Level', 'Level'),
  retry: tr('Reiniciar', 'Restart', 'Neustart'),
  again: tr('Jogar de novo', 'Play again', 'Noch einmal'),
  steps: tr('Passos', 'Moves', 'Züge'),
  daily: tr('Desafio diário', 'Daily puzzle', 'Tagesrätsel'),
  rush: tr('Pulso', 'Pulse', 'Puls'),
  map: tr('Mapa do cubo', 'Cube map', 'Würfelkarte'),
  resume: tr('Continuar', 'Resume', 'Weiter'),
  help: tr('Como jogar', 'How to play', 'Spielregeln'),
  powers: tr('Poderes', 'Powers', 'Kräfte'),
  skins: tr('Robôs', 'Robots', 'Roboter'),
  undo: tr('Desfazer', 'Undo', 'Zurück'),
  hint: tr('Dica', 'Hint', 'Tipp'),
  wait: tr('Esperar', 'Wait', 'Warten'),
  record: tr('Recorde', 'Best', 'Rekord'),
  goal: tr('Meta 3★', 'Goal 3★', 'Ziel 3★'),
  pause: tr('Pausar', 'Pause', 'Pause'),
  gems: tr('Cristais', 'Crystals', 'Kristalle'),
};
const number = (x) => String(x).padStart(2, '0');
const rating = (i) => (stats.best[i - 1] ? stars(stats.best[i - 1], campaignGoals[i - 1]) : 0);
let earned = 0,
  levelNo = 1;
function totals() {
  earned = stats.best.reduce((sum, x, i) => sum + (x ? rating(i + 1) : 0), 0);
  const pending = stats.best.findIndex((v) => v === 0);
  levelNo = pending < 0 ? 60 : pending + 1;
}
totals();
let l,
  s,
  mode = 'home',
  anim = null,
  stack = [],
  trail = -1,
  hint = null,
  raf = 0,
  message = '',
  effect = '',
  expiry = 0,
  now = 0,
  press = null,
  queued = [],
  pointer = null,
  held = null,
  nextRepeat = 0;
let seconds = 60,
  count = 0,
  rng,
  started = false,
  previous = 0,
  record = false,
  finished = false,
  page = 0;
function btn(a, ic, label, cls = '') {
  return '<button data-do="' + a + '" class="' + cls + '">' + (ic ? icon(ic) : '') + label + '</button>';
}
function badge(e, k, label) {
  e.innerHTML = icon(k);
  e.setAttribute('aria-label', label);
  e.title = label;
}
function updateSound() {
  for (const b of $$('[data-do="sound"]'))
    badge(
      b,
      stats.muted ? 'mute' : 'sound',
      stats.muted ? tr('Ativar som', 'Enable sound', 'Ton an') : tr('Silenciar', 'Mute', 'Ton aus'),
    );
  audio.mute(stats.muted);
}
function fx(k, v) {
  if (!stats.muted) audio.fx(k, v);
}
const themes = ['orbita', 'plasma', 'tuneis', 'estrela', 'gelo', 'singularidade'];
function track() {
  if (stats.muted || document.hidden || finished) return audio.track(null);
  if (mode === 'home') return audio.track('menu');
  if (dialog.open) return audio.track(null);
  return audio.track(mode === 'race' ? 'corrida' : mode === 'daily' ? 'diario' : themes[Math.floor((l.number - 1) / 10)]);
}
function cancel() {
  held = pointer = press = null;
  queued.length = 0;
  for (const b of $$('.pressed')) b.classList.remove('pressed');
}
function stop() {
  cancelAnimationFrame(raf);
  cancel();
  audio.track(null);
  previous = 0;
}
function close() {
  if (dialog.open) dialog.close();
}
function openPanel(title, body, canClose = true, cls = '') {
  stop();
  dialog.className = cls;
  dialog.innerHTML =
    (canClose ? btn('close', 'close', '', 'square x') : '') +
    '<h2 id="heading">' +
    title +
    '</h2>' +
    body;
  if (canClose) dialog.querySelector('.x').setAttribute('aria-label', labels.close);
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  if (mode === 'home') track();
}
function resume() {
  close();
  cancel();
  if (mode === 'home') return track();
  if (anim) anim.start = performance.now() - anim.fraction * anim.duration;
  field.focus({ preventScroll: true });
  previous = performance.now();
  track();
  cancelAnimationFrame(raf);
  raf = requestAnimationFrame(frame);
}
function home() {
  stop();
  close();
  mode = 'home';
  finished = false;
  l = s = anim = null;
  $('#home').hidden = false;
  $('#arena').hidden = true;
  decorate(null);
  totals();
  $('#stars').innerHTML = icon('star') + ' ' + earned + '<small> / 180</small>';
  $('#back').innerHTML = icon('back') + tr('Catálogo', 'Catalog', 'Katalog');
  const all = stats.best.every(Boolean);
  const main = all
    ? tr('Jogar de novo', 'Play again', 'Noch einmal')
    : levelNo === 1
      ? tr('Jogar', 'Play', 'Spielen')
      : labels.resume;
  act('play').innerHTML =
    icon('play') +
    '<strong>' +
    main +
    '</strong><small>' +
    labels.level +
    ' ' +
    number(levelNo) +
    '</small>';
  act('sprint').innerHTML =
    icon('bolt') +
    '<span><b>' +
    labels.rush +
    '</b><small>' +
    (stats.record
      ? labels.record + ' · ' + stats.record
      : tr('Contra o tempo', 'Time attack', 'Zeitrennen')) +
    '</small></span>';
  act('daily').innerHTML =
    icon('day') +
    '<span><b>' +
    labels.daily +
    '</b><small>' +
    (stats.date === dateCode() && stats.daily
      ? stats.daily + ' ' + labels.steps.toLowerCase()
      : tr('Uma fase por dia', 'One a day', 'Täglich neu')) +
    '</small></span>';
  for (const [k, i] of [
    ['levels', 'levels'],
    ['help', 'help'],
    ['skins', 'bot'],
    ['powers', 'powers'],
  ])
    act(k).innerHTML = icon(i) + labels[k];
  updateSound();
  track();
}
// The field guide uses the same sprites as the live board. Opening it from
// pause keeps both the turn clock and the Pulse timer stopped.
function book(tab) {
  const sections = {
    powers: [
      labels.powers,
      [
        [
          'jump',
          tr('Salto de mola', 'Spring jump', 'Federsprung'),
          tr(
            'Pise nas setas azuis. No próximo movimento, salte duas casas e passe por cima de um obstáculo.',
            'Land on blue arrows. Your next roll jumps two squares, clearing the first one.',
            'Auf den blauen Pfeilen springst du beim nächsten Zug zwei Felder weit.',
          ),
        ],
        [
          'tunnel',
          tr('Teletransporte', 'Teleport', 'Teleport'),
          tr(
            'Entre no anel verde para sair pelo outro, em outra face. Confira a saída no mapa.',
            'Enter a green ring to exit through its twin. Find its partner on the map.',
            'Im grünen Ring gelangst du zum zweiten Ring. Die Karte zeigt dir den Ausgang.',
          ),
        ],
        [
          'shield',
          tr('Espera protegida', 'Safe wait', 'Sicher warten'),
          tr(
            'Toque no relógio central para ficar parado por um turno. Custa um passo e evita o ataque.',
            'Tap the central clock to stay safe in place for one turn. It costs one move.',
            'Die Uhr in der Mitte schützt dich beim Warten für einen Zug. Das kostet einen Schritt.',
          ),
        ],
        [
          'key',
          tr('Chave azul', 'Blue key', 'Blauer Schlüssel'),
          tr(
            'Pegue uma única chave para abrir todas as grades azuis da fase.',
            'One key opens every blue gate in the level.',
            'Ein Schlüssel öffnet alle blauen Tore im Level.',
          ),
        ],
        [
          'bonus',
          tr('Tempo extra', 'Extra time', 'Extrazeit'),
          tr(
            'No modo Pulso, cada cinco cristais acrescentam quatro segundos ao relógio.',
            'In Pulse, every five crystals add four seconds to the clock.',
            'Je fünf Kristalle bringen im Puls-Modus vier zusätzliche Sekunden.',
          ),
        ],
      ],
    ],
    items: [
      tr('Objetos', 'Items', 'Objekte'),
      [
        [
          'gem',
          labels.gems,
          tr(
            'Recolha todos os cristais dourados, inclusive os que estão nas outras faces.',
            'Collect all gold crystals, including those on other faces.',
            'Sammle alle goldenen Kristalle, auch auf den anderen Seiten.',
          ),
        ],
        [
          'portal',
          tr('Portal de saída', 'Exit portal', 'Ausgang'),
          tr(
            'Quando o cadeado sumir, entre no portal roxo para concluir a fase.',
            'Enter the purple portal once the padlock disappears.',
            'Betritt das violette Portal, sobald das Schloss verschwindet.',
          ),
        ],
        [
          'star',
          tr('Estrelas', 'Stars', 'Sterne'),
          tr(
            'Termine dentro da meta para ganhar três estrelas. Com 180, você libera o robô Prisma.',
            'Finish within the move goal for three stars. All 180 unlock Prisma.',
            'Bleibe für drei Sterne im Zuglimit. Alle 180 schalten Prisma frei.',
          ),
        ],
        [
          'map',
          labels.map,
          tr(
            'Veja as seis faces de uma vez. A borda turquesa indica onde você está.',
            'See all six faces. The turquoise border marks your face.',
            'Sieh alle sechs Seiten auf einmal. Der türkise Rahmen markiert deine Seite.',
          ),
        ],
        [
          'hint',
          labels.hint,
          tr(
            'A seta iluminada mostra o próximo passo da rota mais curta. Toque em Desfazer para voltar uma jogada.',
            'The lit button shows the next move on the shortest path. Undo takes you back one move.',
            'Die leuchtende Taste zeigt den kürzesten Weg. Zurück nimmt einen Zug zurück.',
          ),
        ],
      ],
    ],
    risks: [
      tr('Perigos', 'Hazards', 'Gefahren'),
      [
        [
          'guard',
          tr('Vigias', 'Sentries', 'Wächter'),
          tr(
            'Evite a casa do vigia e a que tem a marca de exclamação. Um ataque custa dois passos.',
            'Avoid the sentry and the exclamation mark. A hit costs two moves.',
            'Meide die Wache und das Ausrufezeichen. Ein Treffer kostet zwei Züge.',
          ),
        ],
        [
          'cannon',
          tr('Canhões', 'Cannons', 'Kanonen'),
          tr(
            'Saia da mira vermelha. A bola de fogo deixa uma chama que encolhe e se apaga em dois turnos.',
            'Dodge the red target. Fire shrinks and goes out after two turns.',
            'Meide das rote Ziel. Nach zwei Zügen erlischt die Flamme.',
          ),
        ],
        [
          'swirl',
          tr('Alagamento', 'Flood', 'Flut'),
          tr(
            'A água desacelera o robô e apaga o fogo. Espere que ela escoe pelo ralo para recuperar a velocidade.',
            'Water slows your roll and puts fires out. Speed returns as the floor drains.',
            'Wasser bremst dich und löscht Feuer. Nach dem Abfluss rollst du wieder schnell.',
          ),
        ],
        [
          'quake',
          tr('Tremor', 'Quake', 'Beben'),
          tr(
            'O tremor interrompe a rolagem contínua. Aproveite o turno em que os vigias ficam atordoados.',
            'Quakes stop auto-roll. Cross while the sentries are stunned for one turn.',
            'Beben stoppen das Rollen. Nutze den Zug, in dem die Wächter betäubt sind.',
          ),
        ],
        [
          'spikes',
          tr('Espinhos', 'Spikes', 'Spitzen'),
          tr(
            'Contorne os espinhos ou salte por cima com uma mola. Um choque custa dois passos ou dois segundos no Pulso.',
            'Dodge spikes or jump over them. Hits cost two moves or two seconds in Pulse.',
            'Weiche aus oder überspringe sie. Treffer kosten zwei Züge oder im Puls-Modus zwei Sekunden.',
          ),
        ],
        [
          'hot',
          tr('Piso elétrico', 'Electric floor', 'Stromfeld'),
          tr(
            'Avance quando o raio estiver azul. Se estiver laranja, toque no relógio para esperar.',
            'Cross on blue. When the bolt is orange, use the clock to wait.',
            'Gehe bei Blau. Warte bei Orange mit der Uhr.',
          ),
        ],
      ],
    ],
  };
  const tabs = Object.entries(sections)
    .map(
      ([k, [title]]) =>
        '<button data-do="' + k + '" aria-pressed="' + (tab === k) + '">' + title + '</button>',
    )
    .join('');
  const rows = sections[tab][1]
    .map(
      ([art, title, detail]) =>
        '<article>' + icon(art) + '<div><b>' + title + '</b><p>' + detail + '</p></div></article>',
    )
    .join('');
  const changing = dialog.open && dialog.classList.contains('book');
  openPanel(
    tr('Guia do cubo', 'Cube guide', 'Würfelhandbuch'),
    '<div class="guideTabs">' +
      tabs +
      '</div><div class="entries">' +
      rows +
      '</div>' +
      btn('close', 'check', tr('Entendi', 'Got it', 'Verstanden'), 'big'),
    true,
    'book',
  );
  if (changing) dialog.querySelector('[aria-pressed="true"]').focus({ preventScroll: true });
}

function info() {
  openPanel(
    labels.help,
    `<div class="guide">
 <p>${tr('Deslize ou toque nas setas para rolar. Segure para continuar e mova o dedo para mudar de direção. No teclado, use as setas ou WASD. Setas vermelhas indicam perigo. Cada movimento vale um passo. Ao cruzar uma borda, o cubo gira com você.', 'Swipe, use the arrows or WASD. Hold to keep rolling. Red arrows mean danger. Each move takes one step. Cross an edge to turn the cube.', 'Wische oder nutze die Pfeile oder WASD. Halte gedrückt zum Rollen. Rote Pfeile warnen vor Gefahr. Jeder Zug kostet einen Schritt. An den Kanten dreht sich der Würfel.')}</p>
 <p>${tr('Pegue todos os cristais e entre no portal roxo. A seta amarela aponta para um objetivo em outra face. Abra o mapa para planejar o caminho.', 'Collect all crystals and reach the purple portal. A yellow arrow guides you to another face. Open the map to plan your route.', 'Sammle alle Kristalle und erreiche das lila Portal. Der gelbe Pfeil führt dich zu einer anderen Seite. Plane mit der Karte.')}</p>
 <p>${tr('Termine com o número de passos da meta ou menos para ganhar três estrelas. Veja na pausa até onde pode ir para ganhar duas. Concluir a fase sempre vale pelo menos uma estrela e libera a próxima. Dicas e desfazer são grátis.', 'Finish at or below the target for three stars. Pause to see the two-star limit. Any finish earns at least one star and unlocks the next level. Hints and undo are free.', 'Erreiche das Ziel in höchstens so vielen Zügen wie angegeben für drei Sterne. Das Limit für zwei Sterne steht im Pausenmenü. Jeder Abschluss bringt mindestens einen Stern und schaltet das nächste Level frei. Tipps und Rückgängig sind kostenlos.')}</p>
 <p>${tr('Em Pulso, pegue o máximo de cristais em 60 segundos. Cada cinco cristais rendem mais quatro segundos. O relógio começa no primeiro movimento.', 'In Pulse, collect as many crystals as possible in 60 seconds. Every five add four seconds. The timer starts on your first move.', 'Sammle im Puls-Modus in 60 Sekunden Kristalle. Je fünf bringen vier Sekunden extra. Die Uhr startet beim ersten Zug.')}</p>
 ${hazards()}${legend(5)}
 </div>${btn('close', 'check', tr('Entendi', 'Got it', 'Verstanden'), 'big')}`,
  );
}
function legend(tier) {
  const lines = [
    tr(
      'Grades bloqueiam. Espinhos custam dois passos ou dois segundos.',
      'Grates block the path. Spikes cost two moves or seconds.',
      'Gitter blockieren den Weg. Spitzen kosten zwei Züge oder Sekunden.',
    ),
    tr(
      'Mola azul · seu próximo movimento pula uma casa.',
      'Blue spring · jump over the next tile.',
      'Blaue Feder · überspringe das nächste Feld.',
    ),
    tr(
      'Anéis verdes · transporte entre duas faces.',
      'Green rings · travel between faces.',
      'Grüne Ringe · Teleport zwischen zwei Seiten.',
    ),
    tr(
      'Raio azul · avance. Raio laranja · espere no botão central ou aperte espaço.',
      'Blue bolt · enter now. Orange bolt · wait with the middle button or space.',
      'Blauer Blitz · jetzt betreten. Orange · mit Mitte oder Leertaste warten.',
    ),
    tr(
      'Chave azul · libera todas as grades azuis.',
      'Blue key · opens all blue gates.',
      'Blauer Schlüssel · öffnet blaue Tore.',
    ),
  ];
  return lines
    .slice(0, tier + 1)
    .map(
      (v, i) =>
        '<p class="legend rule">' + icon(['spikes', 'spring', 'warp', 'cool', 'key'][i]) + v + '</p>',
    )
    .join('');
}
function starsUI(n) {
  return (
    '<span class="rating" role="img" aria-label="' +
    n +
    tr(' de 3 estrelas', ' of 3 stars', ' von 3 Sternen') +
    '">' +
    [1, 2, 3].map((i) => '<i class="' + (i <= n ? 'lit' : '') + '">' + icon('star') + '</i>').join('') +
    '</span>'
  );
}
function levels(i) {
  page = Math.max(0, Math.min(5, i));
  let inside = '';
  for (let id = page * 10 + 1; id <= page * 10 + 10; id++) {
    inside +=
      '<button class="' +
      (id === levelNo ? 'selected' : '') +
      '" data-level="' +
      id +
      '" ' +
      (id > levelNo ? 'disabled' : '') +
      ' aria-label="' +
      labels.level +
      ' ' +
      id +
      '">' +
      number(id) +
      (id > levelNo ? icon('lock') : starsUI(rating(id))) +
      '</button>';
  }
  openPanel(
    labels.levels + ' · ' + earned + ' / 180',
    `<div class="page">${btn('prev', 'back', '', 'square')}<div><small>${number(page + 1)} / 06</small><strong>${chapter[page]}</strong></div>${btn('next', 'next', '', 'square')}</div><div class="levels">${inside}</div><p>${tr('Conclua uma fase para abrir a próxima.', 'Complete a level to unlock the next.', 'Schließe ein Level ab, um das nächste freizuschalten.')}</p>`,
  );
  act('prev').disabled = !page;
  act('next').disabled = page === 5;
  act('prev').setAttribute('aria-label', tr('Anterior', 'Previous', 'Zurück'));
  act('next').setAttribute('aria-label', tr('Próximo', 'Next', 'Weiter'));
}
function paintGarage() {
  document.querySelectorAll('.skins canvas').forEach((e, i) => {
    const ctx = e.getContext('2d');
    ctx.clearRect(0, 0, e.width, e.height);
    bot(ctx, 75, 62, 84, 1, i);
  });
  const screen = $('#model');
  if (!screen) return;
  cancelAnimationFrame(raf);
  let last = -1000;
  function preview(time) {
    if (!dialog.open || !screen.isConnected) return;
    if (time - last >= 40) {
      const c = screen.getContext('2d');
      c.clearRect(0, 0, screen.width, screen.height);
      const t = reduced ? 0 : time / 1000;
      bot(c, 162, 144 + 5 * Math.sin(t * 2.1), 183, t, stats.skin, 0.34 + 0.24 * Math.sin(t * 1.7));
      last = time;
    }
    if (!reduced) raf = requestAnimationFrame(preview);
  }
  preview(performance.now());
}
function wardrobe() {
  let inside = '';
  for (let i = 0; i < skins.length; i++) {
    const blocked = prices[i] > earned;
    inside +=
      '<button aria-pressed="' +
      (i === stats.skin) +
      '" class="' +
      (i === stats.skin ? 'selected' : '') +
      '" data-skin="' +
      i +
      '" ' +
      (blocked ? 'disabled' : '') +
      '><canvas width="150" height="122"></canvas><b>' +
      robots[i] +
      '</b><small>' +
      (blocked
        ? icon('star') + ' ' + prices[i]
        : i === stats.skin
          ? icon('check')
          : tr('Usar', 'Use', 'Wählen')) +
      '</small></button>';
  }
  openPanel(
    labels.skins + ' · ' + earned + ' ★',
    '<div class="showroom" style="--glow:' +
      skins[stats.skin][2] +
      '"><canvas id="model" aria-hidden="true" width="324" height="296"></canvas><div><small>' +
      tr('EM USO', 'EQUIPPED', 'AKTIV') +
      '</small><b>' +
      robots[stats.skin] +
      '</b></div></div><div class="skins">' +
      inside +
      '</div><p>' +
      tr(
        'Ganhe estrelas nas fases para liberar robôs. Elas ficam com você.',
        'Earn stars in the campaign to unlock robots. You keep your stars.',
        'Sammle Sterne in den Leveln und schalte Roboter frei. Du behältst deine Sterne.',
      ) +
      '</p>',
  );
  paintGarage();
}
function status(msg, ms = 1750, art = '') {
  effect = art;
  message = msg;
  expiry = performance.now() + ms;
}
function clearHint() {
  hint = null;
  for (const b of $$('[data-dir]')) b.classList.remove('guided');
}
function hazards(level) {
  const rows = [
    [
      'water',
      level?.pools.length,
      tr(
        'A água atrasa a rolagem. Ela apaga o fogo e depois escoa pelo ralo.',
        'Water slows your roll. Wait for it to drain. A flooded square puts fire out.',
        'Wasser bremst dich und löscht Feuer. Warte, bis es abfließt.',
      ),
    ],
    [
      'guard',
      level?.guards.length,
      tr(
        'Os vigias patrulham três casas. O círculo com ! indica o próximo ataque. Evite o vigia e a marca.',
        'Sentries patrol three squares. Avoid the sentry and its next target marked !.',
        'Wächter patrouillieren über drei Felder. Meide sie und das Ziel mit dem !.',
      ),
    ],
    [
      'fire',
      level?.guns.length,
      tr(
        'O canhão atira na mira vermelha. A chama encolhe e apaga em dois turnos. Uma mira azul indica água.',
        'Cannons shoot at red targets. Flames shrink and expire after two turns. Blue targets will be flooded.',
        'Kanonen schießen auf rote Ziele. Flammen erlöschen nach zwei Zügen. Blau bedeutet Wasser.',
      ),
    ],
    [
      'quake',
      level?.quake >= 0,
      tr(
        'O tremor interrompe o movimento contínuo e atordoa os vigias por um turno. Aproveite a passagem.',
        'Quakes stop auto-roll and stun guards for one turn. Cross while they are dazed.',
        'Beben stoppen das Rollen und betäuben die Wächter für einen Zug.',
      ),
    ],
  ];
  const lines = rows
    .filter(([, active]) => !level || active)
    .map(
      ([ic, , line]) =>
        '<p class="legend rule">' + icon(ic === 'fire' ? 'cannon' : ic, ic) + line + '</p>',
    );
  if (!lines.length) return '';
  if (!level || level.canWait)
    lines.unshift(
      '<p>' +
        tr(
          'Os perigos avançam a cada jogada. Toque no relógio central ou pressione a barra de espaço para esperar em segurança. Fogo e vigias custam dois passos.',
          'Hazards advance each turn. Tap the clock to wait safely. Fire and sentries cost two moves.',
          'Die Gefahren ändern sich pro Zug. Die Uhr lässt dich sicher warten. Feuer und Wächter kosten zwei Züge.',
        ) +
        '</p>',
    );
  return lines.join('');
}
function conditions() {
  const box = $('#weather'),
    beat = l.beats[s.turn],
    face = l.cells[s.id].face;
  const parts = [];
  function tag(ic, title) {
    parts.push('<span>' + icon(ic) + title + '</span>');
  }
  const pool = l.pools.find((p) => l.cells[p.id].face === face);
  if (pool) {
    const stage = (s.turn + pool.offset) % 6;
    tag(
      'water',
      stage === 0
        ? tr('Seco', 'Dry', 'Trocken')
        : stage >= 4
          ? tr('Escoando', 'Draining', 'Abfluss')
          : tr('Alagado', 'Flooded', 'Wasser'),
    );
  }
  const guard = l.guards.find((p) => l.cells[p[0]].face === face);
  if (guard)
    tag('guard', beat.quake ? tr('Atordoado', 'Stunned', 'Betäubt') : tr('Vigia', 'Sentry', 'Wache'));
  const gun = l.guns.find((g) => l.cells[g[0]].face === face);
  if (gun) {
    const age = phaseOf(gun, s.turn);
    tag(
      'fire',
      beat.fire[gun[1]]
        ? tr('Fogo', 'Fire', 'Feuer')
        : age === 0
          ? tr('Disparo', 'Firing', 'Schuss')
          : tr('Tiro', 'Shot', 'Schuss') + ' · ' + (6 - age),
    );
  }
  if (l.quake >= 0)
    tag(
      'quake',
      beat.quake
        ? tr('Tremor!', 'Quake!', 'Beben!')
        : tr('Tremor', 'Quake', 'Beben') + ' · ' + untilQuake(l, s.turn),
    );
  box.hidden = !parts.length;
  box.innerHTML = parts.join('');
  for (const b of $$('[data-dir]')) {
    const d = +b.dataset.dir;
    if (d === 4) continue;
    const next = move(l, s, d);
    b.classList.toggle('unsafe', !!next.hit);
    b.classList.toggle('blocked', !!next.block);
    b.classList.toggle('damp', !!next.land && !!beat.water[next.land.id]);
  }
}

function guide() {
  conditions();
  clearHint();
  trail = mode === 'race' ? chase(l, s) : compass(l, s);
}
function getHint() {
  if (anim || finished) return;
  const route = solve(l, s);
  if (!route?.length) {
    status(
      tr(
        'Desfaça um passo para tentar outro caminho.',
        'Undo and try a new route.',
        'Gehe einen Schritt zurück.',
      ),
    );
    return;
  }
  hint = route[0];
  $('[data-dir="' + hint + '"]').classList.add('guided');
  status(
    tr('Próximo passo', 'Next move', 'Nächster Zug') + '  ' + (hint === 4 ? labels.wait : arrows[hint]),
    2400,
  );
}
function map() {
  openPanel(
    labels.map,
    `<p>${tr('Você está no quadro com borda turquesa.', 'You are in the turquoise frame.', 'Du bist im türkisfarbenen Rahmen.')}</p><canvas id="atlas"></canvas><div class="guide">${hazards(l)}${legend(mode === 'race' ? 0 : l.theme)}</div>${btn('close', 'play', labels.resume, 'big')}`,
    true,
    'map',
  );
  atlas($('#atlas'), l, s, stats.skin);
}
function targetPanel(level, steps) {
  const { three, two } = level.goals;
  const row = (n, limit) =>
    '<div><b>' +
    '★'.repeat(n) +
    '</b><span>' +
    tr('Até ' + limit + ' passos', 'Up to ' + limit + ' moves', 'Bis zu ' + limit + ' Züge') +
    '</span></div>';
  let detail;
  if (steps === undefined)
    detail = tr(
      'Uma estrela ao concluir a fase.',
      'One star for finishing.',
      'Ein Stern für den Abschluss.',
    );
  else if (steps === level.par) detail = tr('Rota perfeita!', 'Perfect route!', 'Perfekter Weg!');
  else if (steps <= three)
    detail = tr(
      'Tente a rota perfeita em ' + level.par + ' passos.',
      'Try the perfect route in ' + level.par + ' moves.',
      'Schaffe den perfekten Weg in ' + level.par + ' Zügen.',
    );
  else {
    const shortBy = steps - (steps > two ? two : three),
      reward = steps > two ? '★★' : '★★★';
    detail =
      tr(
        shortBy + (shortBy === 1 ? ' passo' : ' passos') + ' a menos para ',
        'Save ' + shortBy + (shortBy === 1 ? ' move' : ' moves') + ' for ',
        shortBy + (shortBy === 1 ? ' Zug' : ' Züge') + ' weniger für ',
      ) + reward;
  }
  return (
    '<section class="targets">' +
    row(3, three) +
    row(2, two) +
    '<p class="' +
    (steps === level.par ? 'perfect' : '') +
    '">' +
    detail +
    '</p></section>'
  );
}
function pause() {
  if (mode === 'home' || finished || dialog.open) return;
  openPanel(
    tr('Pausa', 'Paused', 'Pause'),
    (mode === 'race' ? '' : targetPanel(l)) +
      btn('close', 'play', labels.resume, 'big') +
      btn('retry', 'retry', labels.retry) +
      btn('home', 'home', labels.menu) +
      '<div class="row">' +
      btn('info', 'help', labels.help) +
      btn('powers', 'powers', labels.powers) +
      btn('sound', 'sound', '', 'square') +
      '</div>',
    true,
    'pause',
  );
  updateSound();
}
function hud() {
  const race = mode === 'race',
    left = Math.max(0, Math.ceil(seconds)),
    gems = collected(s);
  text('#gems', race ? count : gems + ' / ' + l.gems.length);
  text('#steps', race ? Math.floor(left / 60) + ':' + number(left % 60) : s.steps);
  $('#steps')
    .closest('#score > div')
    .classList.toggle('warn', race ? left <= 10 : s.steps > l.goals.three);
  if (!race) {
    const button = act('undo');
    if (button.disabled !== !stack.length) button.disabled = !stack.length;
  }
  const here = l.tiles[s.id];
  let line = tr(
    'Pegue os cristais dourados',
    'Collect the gold crystals',
    'Sammle die goldenen Kristalle',
  );
  if (race)
    line = !started
      ? tr('Mova para começar · 60 s', 'Move to start · 60s', 'Losgehen zum Start · 60 s')
      : tr('A cada 5 cristais, +4 s', 'Every 5 crystals adds 4s', 'Je 5 Kristalle +4 s');
  else if (!s.steps && l.number === 1)
    line = tr(
      'Deslize ou segure uma seta para rolar',
      'Swipe to the crystals or use arrows',
      'Wische zum Kristall oder nutze Pfeile',
    );
  else if (l.number === 2 && !s.steps)
    line = tr(
      'Vá à direita e atravesse a borda →',
      'Go right and cross the edge →',
      'Nach rechts über die Kante →',
    );
  else if (here === 'spring')
    line = tr('Mola ativa · salto de 2 casas', 'Spring · jump 2 tiles', 'Feder · springe 2 Felder');
  else if ((s.bits & l.all) === l.all)
    line = tr('Entre no portal roxo!', 'Reach the purple portal!', 'Erreiche das lila Portal!');
  else if (trail === 4)
    line = tr('Toque no relógio para esperar', 'Tap the clock to wait', 'Tippe zum Warten auf die Uhr');
  else if (trail >= 0)
    line = tr(
      'Siga a seta para a próxima face',
      'Follow the arrow to the next face',
      'Folge dem Pfeil zur nächsten Seite',
    );
  if (untilQuake(l, s.turn) === 1)
    line = tr('Tremor na próxima jogada', 'Quake on the next move', 'Beben beim nächsten Zug');
  else if (l.beats[s.turn].water[s.id] && !race)
    line = tr(
      'Na água, o cubo rola mais devagar',
      'Rolls are slower in water',
      'Im Wasser rollst du langsamer',
    );
  else if (trail === 4)
    line = tr('Toque no relógio para esperar', 'Tap the clock to wait', 'Tippe zum Warten auf die Uhr');
  if (performance.now() < expiry) line = message;
  const visual =
    performance.now() < expiry
      ? effect
      : here === 'spring' && line.startsWith(tr('Mola', 'Spring', 'Feder'))
        ? 'jump'
        : '';
  const tag = $('#status');
  if (tag.dataset.effect !== visual || tag.textContent !== line) {
    tag.dataset.effect = visual;
    tag.textContent = line;
    if (visual) tag.insertAdjacentHTML('afterbegin', icon(visual));
  }
}
function scoreBar() {
  const race = mode === 'race';
  const unit = (ic, id, title, v) =>
    '<div>' +
    icon(ic) +
    '<span><small>' +
    title +
    '</small><b id="' +
    id +
    '">' +
    v +
    '</b></span></div>';
  $('#score').innerHTML =
    unit('gem', 'gems', labels.gems, '0') +
    unit(race ? 'wait' : 'steps', 'steps', race ? tr('Tempo', 'Time', 'Zeit') : labels.steps, 0) +
    unit(
      race ? 'bolt' : 'star',
      'goal',
      race ? labels.record : labels.goal,
      race ? stats.record : l.goals.three,
    );
}
function start(type, n) {
  stop();
  close();
  mode = type;
  finished = false;
  l = mode === 'race' ? sprint() : mode === 'daily' ? daily(dateCode()) : campaign(n);
  s = spawn(l);
  stack = [];
  count = 0;
  seconds = 60;
  started = false;
  anim = null;
  expiry = 0;
  if (mode === 'race') {
    rng = random(Math.random() * 4294967296);
    place(l, s, rng, count);
  }
  $('#home').hidden = true;
  $('#arena').hidden = false;
  decorate(l);
  text(
    '#title',
    mode === 'race'
      ? labels.rush
      : mode === 'daily'
        ? labels.daily
        : labels.level + ' ' + number(l.number),
  );
  text(
    '#sector',
    mode === 'campaign' ? tr(locations[n - 1], chapter[l.theme], chapter[l.theme]) : chapter[l.theme],
  );
  const tools = [
    ['undo', 'undo', labels.undo],
    ['hint', 'hint', labels.hint],
  ];
  if (mode === 'race') {
    tools[0] = ['undo', 'retry', labels.retry];
    tools[1] = ['hint', 'sound', 'Som'];
  }
  act('undo').disabled = false;
  act('hint').removeAttribute('aria-pressed');
  for (const [id, ic, label] of tools) act(id).innerHTML = icon(ic) + '<small>' + label + '</small>';
  if (mode === 'race') raceSound();
  $('[data-dir="4"]').disabled = !l.canWait;
  $('[data-dir="4"]').innerHTML = icon(l.canWait ? 'wait' : 'face' + stats.skin, 'bot');
  scoreBar();
  guide();
  hud();
  view.resize();
  resume();
  if (type === 'campaign' && n >= 4 && n <= 7 && !stats.best[n - 1]) {
    const tutorial = [
      tr('Tremores', 'Quakes', 'Beben'),
      tr('Água e ralos', 'Water and drains', 'Wasser und Abflüsse'),
      tr('Vigias', 'Sentries', 'Wächter'),
      tr('Canhões', 'Cannons', 'Kanonen'),
    ];
    openPanel(
      tutorial[n - 4],
      '<div class="guide">' +
        hazards(l) +
        '</div>' +
        btn('close', 'play', tr('Vamos lá', 'Go', 'Los'), 'big'),
    );
  }
  if (type === 'campaign' && n % 10 === 1 && n > 1 && !stats.best[n - 1]) {
    const intro = [
      '',
      tr(
        'As molas azuis fazem você pular a próxima casa, até por cima de espinhos.',
        'Blue springs let you leap over the next tile, even spikes.',
        'Blaue Federn überspringen ein Feld, auch mit Spitzen.',
      ),
      tr(
        'Entre no anel verde para sair no outro.',
        'Step into one green ring to exit the other.',
        'Ein grüner Ring führt zum anderen.',
      ),
      tr(
        'O piso muda a cada passo. Avance no raio azul. No laranja, toque no relógio para esperar.',
        'Tiles switch each move. Step on blue bolts. Wait with the clock to avoid orange.',
        'Felder wechseln. Betritt blaue Blitze. Warte mit der Uhr, um Orange zu meiden.',
      ),
      tr(
        'A chave azul abre atalhos pelas grades azuis.',
        'Blue keys open shortcuts through blue gates.',
        'Der blaue Schlüssel öffnet Abkürzungen.',
      ),
      tr(
        'Último setor! Combine molas, chaves e anéis para encontrar a rota mais curta.',
        'Final sector! Combine springs, keys and rings for the shortest route.',
        'Letzter Sektor! Kombiniere Federn, Schlüssel und Ringe.',
      ),
    ];
    openPanel(
      chapter[l.theme],
      '<div class="powerIntro">' +
        icon(['gem', 'jump', 'tunnel', 'cool', 'key', 'trophy'][l.theme]) +
        '</div><p>' +
        intro[l.theme] +
        '</p>' +
        btn('close', 'play', tr('Vamos lá', 'Go', 'Los'), 'big'),
    );
  }
}
function raceSound() {
  const b = act('hint');
  b.innerHTML =
    icon(stats.muted ? 'mute' : 'sound') + '<small>' + tr('Som', 'Sound', 'Ton') + '</small>';
  b.setAttribute('aria-pressed', String(!stats.muted));
}
function finish() {
  if (finished) return;
  finished = true;
  stop();
  const race = mode === 'race',
    quest = mode === 'campaign',
    num = l.number;
  const prev = earned,
    prior = quest ? stats.best[num - 1] : stats.date === l.day ? stats.daily : 0;
  if (race) {
    record = count > stats.record;
    stats.record = Math.max(stats.record, count);
  } else if (quest) {
    stats.best[num - 1] = Math.min(s.steps, stats.best[num - 1] || Infinity);
    totals();
  } else {
    stats.daily = stats.date !== l.day ? s.steps : Math.min(s.steps, stats.daily || Infinity);
    stats.date = l.day;
  }
  save();
  const gained = prices.findIndex((x) => x > prev && x <= earned);
  const another = quest && num < 60;
  const head = race
    ? record
      ? tr('Novo recorde!', 'New best!', 'Neuer Rekord!')
      : tr('Tempo esgotado', 'Time up', 'Zeit vorbei')
    : quest && num === 60
      ? tr('Você dominou o cubo!', 'Cube mastered!', 'Würfel gemeistert!')
      : mode === 'daily'
        ? tr('Desafio completo!', 'Puzzle solved!', 'Rätsel gelöst!')
        : tr('Fase concluída!', 'Level complete!', 'Level geschafft!');
  const score = race
    ? '<div class="record">' +
      icon(record ? 'trophy' : 'gem') +
      count +
      '</div><p>' +
      labels.record +
      ' · ' +
      stats.record +
      '</p>'
    : starsUI(stars(s.steps, l.goals)) +
      '<p>' +
      labels.steps +
      ' · ' +
      s.steps +
      '</p>' +
      targetPanel(l, s.steps);
  const improvement =
    !race && prior && s.steps < prior
      ? '<p class="unlock">' +
        tr('Novo recorde', 'New best', 'Neuer Rekord') +
        ' · ' +
        prior +
        ' → ' +
        s.steps +
        '</p>'
      : '';
  openPanel(
    head,
    score +
      improvement +
      (gained > 0
        ? '<p class="unlock">' +
          icon('face' + gained, 'bot') +
          tr('Novo robô', 'New robot', 'Neuer Roboter') +
          ' · ' +
          robots[gained] +
          '</p>'
        : '') +
      (another ? btn('advance', 'play', tr('Próxima fase', 'Next level', 'Weiter'), 'big') : '') +
      btn('retry', 'retry', labels.again, another ? '' : 'big') +
      btn('home', 'home', labels.menu),
    false,
    'result',
  );
  const milestone = race ? record : gained > 0 || (quest && num === 60);
  if (!stats.muted) audio.track(milestone ? 'conquista' : race ? 'tempo' : 'vitoria');
}
function attempt(d) {
  if (dialog.open || mode === 'home' || finished || d < 0 || d > 4 || (d === 4 && !l.canWait)) return;
  if (anim) {
    if (queued.length < 2) queued.push(d);
    else queued[1] = d;
    return;
  }
  started = true;
  const from = s,
    action = move(l, s, d);
  if (!action.block && mode !== 'race') stack.push(from);
  s = action.state;
  expiry = 0;
  const { duration, shot, shake, depth } = travel(l, from, action);
  if (action.block || action.hit) {
    cancel();
    fx('hit');

    if (action.block)
      status(
        action.block === 'wall'
          ? tr('Grade bloqueada', 'Blocked', 'Gesperrt')
          : tr('Procure a chave azul', 'Find the blue key', 'Finde den blauen Schlüssel'),
      );
    else {
      if (mode === 'race') seconds = Math.max(0, seconds - 2);
      status(
        mode === 'race'
          ? '−2 s'
          : action.risk === 'guard'
            ? tr('Vigia! +2 passos', 'Sentry! +2 moves', 'Wache! +2 Züge')
            : action.risk
              ? tr('Fogo! +2 passos', 'Fire! +2 moves', 'Feuer! +2 Züge')
              : tr('Espinhos! +2 passos', 'Spikes! +2 moves', 'Spitzen! +2 Züge'),
        950,
      );
    }
  } else if (action.wait) {
    fx('click');
    status(tr('Você esperou um turno', 'Waited one turn', 'Einen Zug gewartet'), 700, 'shield');
  } else {
    const cross = l.cells[from.id].face !== l.cells[action.land.id].face;

    if (action.warp) {
      fx('warp');
      status(tr('Transporte', 'Warp', 'Teleport'), 850, 'tunnel');
    } else if (action.kind === 'gem' || action.kind === 'key')
      fx(action.kind, mode === 'race' ? count : collected(s));
    else if (cross || action.jump) fx('fold');
    else fx('step', d);
    if (action.kind === 'key')
      status(tr('Grades azuis abertas!', 'Blue gates open!', 'Blaue Tore offen!'), 1750, 'key');
    if (action.kind === 'exit' && !won(l, s))
      status(tr('Ainda faltam cristais', 'Crystals missing', 'Es fehlen Kristalle'));
    if (action.kind === 'gem' && mode !== 'race' && (s.bits & l.all) === l.all) {
      status(tr('Portal aberto!', 'Portal open!', 'Portal offen!'), 880, 'portal');
    }
    if (action.kind === 'gem' && mode === 'race') {
      count++;
      if (count % 5 === 0) {
        seconds += 4;
        status(tr('Bônus de tempo! +4 s', 'Bonus time! +4s', 'Bonuszeit! +4 s'), 975, 'bonus');
      }
      place(l, s, rng, count);
    }
  }
  if (shot) fx('blast');
  if (depth) fx('water');
  if (shake) {
    fx('quake');
    cancel();
    status(
      l.guards.length
        ? tr('Vigias atordoados por um turno!', 'Sentries stunned for a turn!', 'Wächter betäubt!')
        : tr('Tremor! Volte a rolar', 'Quake! Roll again', 'Beben! Rolle weiter'),
      1000,
    );
  }
  anim = {
    from,
    action,
    d,
    shake,
    start: performance.now(),
    duration: reduced ? Math.ceil(duration * (mode === 'race' ? 1 : 0.58)) : duration,
    fraction: 0,
  };
  guide();
  hud();
}
function undo() {
  if (!stack.length || mode === 'race' || finished) return;
  cancel();
  anim = null;
  s = stack.pop();
  expiry = 0;
  guide();
  hud();
  fx('click');
}
function frame(time) {
  if (dialog.open || mode === 'home' || finished) return;
  const elapsed = Math.max(0, (time - previous) / 1000);
  previous = time;
  if (mode === 'race' && started) {
    seconds = Math.max(0, seconds - elapsed);
    if (seconds <= 0) {
      hud();
      finish();
      return;
    }
  }
  if (anim) {
    anim.fraction = Math.min(1, Math.max(0, (time - anim.start) / anim.duration));
    if (anim.fraction === 1) {
      const kind = anim.action.kind;
      anim = null;
      if (kind === 'gem' || kind === 'key') {
        view.draw(l, s, null, time, stats.skin, hint, trail);
        view.burst(kind === 'gem' ? '#ffe141' : '#5dfaff', time);
      }
      if (won(l, s)) {
        view.draw(l, s, null, time, stats.skin, hint, trail);
        finish();
        return;
      }
    }
  }
  if (!anim && queued.length) {
    attempt(queued.shift());
  } else if (!anim && held !== null && time >= nextRepeat) {
    const next = move(l, s, held);
    if (next.hit || next.block) {
      cancel();
      if (next.hit)
        status(
          tr('Perigo! Escolha outra direção', 'Danger! Change direction', 'Gefahr! Richtung wechseln'),
          1300,
        );
    } else {
      nextRepeat = time + 162;
      attempt(held);
    }
  }
  now = time;
  view.draw(l, s, anim, time, stats.skin, hint, trail);
  hud();
  raf = requestAnimationFrame(frame);
}
function toggleSound() {
  stats.muted = !stats.muted;
  audio.init();
  updateSound();
  if (mode === 'race') raceSound();
  track();
  save();
  fx('click');
}
function trigger(a) {
  if (!stats.muted) audio.init();
  if (!['sound', 'undo', 'hint'].includes(a)) fx('click');
  switch (a) {
    case 'back':
      if (parent !== window) parent.postMessage({ type: 'integro-cubo-exit' }, location.origin);
      else location.href = '../jogar.html';
      break;
    case 'play':
      start('campaign', levelNo);
      break;
    case 'daily':
      start('daily');
      break;
    case 'sprint':
      start('race');
      break;
    case 'sound':
      toggleSound();
      break;
    case 'powers':
    case 'items':
    case 'risks':
      book(a);
      break;
    case 'info':
    case 'help':
      info();
      break;
    case 'pause':
      pause();
      break;
    case 'map':
      map();
      break;
    case 'undo':
      if (mode === 'race') start('race');
      else undo();
      break;
    case 'hint':
      if (mode === 'race') toggleSound();
      else getHint();
      break;
    case 'close':
      resume();
      break;
    case 'advance':
      start('campaign', l.number + 1);
      break;
    case 'retry':
      start(mode, l?.number);
      break;
    case 'home':
      home();
      break;
    case 'levels':
      levels(Math.floor((levelNo - 1) / 10));
      break;
    case 'prev':
      levels(page - 1);
      break;
    case 'next':
      levels(page + 1);
      break;
    case 'skins':
      wardrobe();
      break;
  }
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b || b.disabled) return;
  if (b.dataset.do) trigger(b.dataset.do);
  else if (b.dataset.level) start('campaign', +b.dataset.level);
  else if (b.dataset.skin) {
    stats.skin = +b.dataset.skin;
    save();
    wardrobe();
    fx('gem', stats.skin);
  } else if (b.dataset.dir != null && !e.detail) attempt(+b.dataset.dir);
});
function end(key) {
  if (press !== key) return;
  held = press = null;
  for (const b of $$('.pressed')) b.classList.remove('pressed');
}
function begin(d, key) {
  if (dialog.open || mode === 'home' || finished || d < 0 || d > 4) return;
  if (press !== null) end(press);
  held = d === 4 ? null : d;
  press = key;
  nextRepeat = performance.now() + 365;
  $('[data-dir="' + d + '"]').classList.add('pressed');
  attempt(d);
}
const direction = (dx, dy) => (Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 0 : 2) : dy > 0 ? 1 : 3);
for (const b of $$('[data-dir]')) {
  const d = +b.dataset.dir;
  badge(
    b,
    d === 4 ? 'wait' : 'arrow',
    [
      tr('Direita', 'Right', 'Rechts'),
      tr('Baixo', 'Down', 'Unten'),
      tr('Esquerda', 'Left', 'Links'),
      tr('Cima', 'Up', 'Oben'),
      labels.wait,
    ][d],
  );
  b.addEventListener('pointerdown', (e) => {
    if (e.button || b.disabled || pointer) return;
    e.preventDefault();
    b.setPointerCapture(e.pointerId);
    begin(d, e.pointerId);
  });
  // Slide one thumb from one key to another without letting go.
  b.addEventListener('pointermove', (e) => {
    if (e.pointerId !== press || d === 4) return;
    const over = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-dir]');
    if (over && +over.dataset.dir < 4) {
      const next = +over.dataset.dir;
      if (next !== held) begin(next, e.pointerId);
    } else if (held !== null) {
      held = null;
      for (const node of $$('.pressed')) node.classList.remove('pressed');
    }
  });
  for (const k of ['pointerup', 'pointercancel', 'lostpointercapture'])
    b.addEventListener(k, (e) => end(e.pointerId));
}
field.addEventListener('pointerdown', (e) => {
  if (pointer || e.button !== 0 || !e.isPrimary) return;
  field.setPointerCapture(e.pointerId);
  pointer = { id: e.pointerId, x: e.clientX, y: e.clientY, dir: -1 };
});
field.addEventListener('pointermove', (e) => {
  if (!pointer || pointer.id !== e.pointerId) return;
  const dx = e.clientX - pointer.x,
    dy = e.clientY - pointer.y;
  if (Math.hypot(dx, dy) < (pointer.dir < 0 ? 16 : 28)) return;
  const dir = direction(dx, dy);
  pointer.x = e.clientX;
  pointer.y = e.clientY;
  if (dir !== pointer.dir) {
    pointer.dir = dir;
    begin(dir, e.pointerId);
  }
});
field.addEventListener('pointerup', (e) => {
  if (!pointer || pointer.id !== e.pointerId) return;
  const { dir, x, y } = pointer;
  pointer = null;
  end(e.pointerId);
  if (dir !== -1) return;
  const r = field.getBoundingClientRect(),
    dx = e.clientX - x,
    dy = e.clientY - y;
  attempt(Math.hypot(dx, dy) < 16 ? view.tap(e.clientX - r.left, e.clientY - r.top) : direction(dx, dy));
});
for (const k of ['lostpointercapture', 'pointercancel'])
  field.addEventListener(k, (e) => {
    if (pointer?.id === e.pointerId) {
      pointer = null;
      end(e.pointerId);
    }
  });
const keys = { arrowright: 0, d: 0, arrowdown: 1, s: 1, arrowleft: 2, a: 2, arrowup: 3, w: 3 };
document.addEventListener('keydown', (e) => {
  if (e.repeat || e.ctrlKey || e.altKey || e.metaKey || dialog.open || mode === 'home') return;
  const k = e.key.toLowerCase();
  if (Object.hasOwn(keys, k)) {
    e.preventDefault();
    begin(keys[k], k);
    return;
  }
  if ((k === ' ' || k === 'e') && l.canWait && (k === 'e' || e.target.tagName !== 'BUTTON')) {
    e.preventDefault();
    attempt(4);
  }
  if (k === 'escape' || k === 'p') pause();
  if (k === 'm') map();
  if (k === 'z') undo();
  if (k === 'h' && mode !== 'race') getHint();
});
document.addEventListener('keyup', (e) => end(e.key.toLowerCase()));
dialog.addEventListener('cancel', (e) => {
  e.preventDefault();
  if (finished) home();
  else resume();
});
window.addEventListener('blur', pause);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    pause();
    audio.track(null);
  } else if (!finished) track();
});
// Some browsers need a gesture inside the game frame before sound can start.
function unlockSound() {
  if (!stats.muted) audio.init();
}
document.addEventListener('pointerdown', unlockSound, {capture:true, passive:true});
document.addEventListener('keydown', unlockSound, true);
window.addEventListener('pagehide', stop);
window.addEventListener('pageshow', e => { if (e.persisted && !finished && !dialog.open) resume(); });
new ResizeObserver(() => {
  if (mode !== 'home') {
    view.resize();
    view.draw(l, s, anim, now, stats.skin, hint, trail);
  }
}).observe(field);
badge(act('pause'), 'pause', labels.pause);
badge(act('map'), 'map', labels.map);
field.setAttribute(
  'aria-label',
  tr(
    'O Cubo · deslize ou use as setas para mover',
    'O Cubo · swipe or use arrows to move',
    'O Cubo · Wischen oder Pfeiltasten zum Bewegen',
  ),
);
loadArt((name) => {
  if (!dialog.open) return;
  if (name === 'robos' && $('#model')) paintGarage();
  if ($('#atlas') && l) atlas($('#atlas'), l, s, stats.skin);
});
home();
$('#connecting').remove();
