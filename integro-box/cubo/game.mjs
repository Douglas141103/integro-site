import {
  campaign,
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
  tile,
} from './core.mjs?v=1';
import { scene, atlas, bot, palettes, skins } from './scene.mjs?v=1';
import { icon, music } from './design.mjs?v=1';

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
const robots = ['Nova', 'Sol', 'Pixel', 'Íris', 'Magma', 'Eclipse', 'Supernova'],
  prices = [0, 5, 15, 35, 60, 100, 150];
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
  skins: tr('Robôs', 'Robots', 'Roboter'),
  undo: tr('Desfazer', 'Undo', 'Zurück'),
  hint: tr('Dica', 'Hint', 'Tipp'),
  wait: tr('Esperar', 'Wait', 'Warten'),
  record: tr('Recorde', 'Best', 'Rekord'),
  goal: tr('Meta', 'Goal', 'Ziel'),
  pause: tr('Pausar', 'Pause', 'Pause'),
  gems: tr('Cristais', 'Crystals', 'Kristalle'),
};
const number = (x) => String(x).padStart(2, '0');
const rating = (i) => (stats.best[i - 1] ? stars(stats.best[i - 1], campaign(i).par) : 0);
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
  expiry = 0,
  now = 0,
  press = null,
  queued = -1,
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
function track() {
  audio.track(mode !== 'home' && !stats.muted && !dialog.open && !finished, mode === 'race');
}
function cancel() {
  held = pointer = press = null;
  queued = -1;
  for (const b of $$('.pressed')) b.classList.remove('pressed');
}
function stop() {
  cancelAnimationFrame(raf);
  cancel();
  audio.track(false);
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
}
function resume() {
  close();
  cancel();
  if (mode === 'home') return;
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
  document.body.style.removeProperty('--accent');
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
  ])
    act(k).innerHTML = icon(i) + labels[k];
  updateSound();
}
function info() {
  openPanel(
    labels.help,
    `<div class="guide">
 <p>${tr('Deslize, toque nas setas ou use WASD. Cada movimento vale um passo. Ao cruzar uma borda, o cubo gira com você.', 'Swipe, tap the arrows or use WASD. Each move takes one step. Cross an edge to turn the cube.', 'Wische oder nutze die Pfeile oder WASD. Jeder Zug kostet einen Schritt. An den Kanten dreht sich der Würfel.')}</p>
 <p>${tr('Pegue todos os cristais e entre no portal roxo. A seta amarela aponta para um objetivo em outra face. Abra o mapa para planejar o caminho.', 'Collect all crystals and reach the purple portal. A yellow arrow guides you to another face. Open the map to plan your route.', 'Sammle alle Kristalle und erreiche das lila Portal. Der gelbe Pfeil führt dich zu einer anderen Seite. Plane mit der Karte.')}</p>
 <p>${tr('A meta é o menor número de passos. Ganhe três estrelas ao igualá-la, duas se gastar até 50% a mais ou uma ao concluir. Use as dicas e desfaça passos à vontade.', 'Match the optimal route for three stars. Up to 50% extra earns two. Any finish earns one. Hints and undo are free.', 'Der kürzeste Weg bringt drei Sterne. Bis zu 50 % mehr Züge bringen zwei. Jedes Ziel bringt einen. Tipps und Rückgängig sind kostenlos.')}</p>
 <p>${tr('Em Pulso, pegue o máximo de cristais em 60 segundos. Cada cinco cristais rendem mais quatro segundos. O relógio começa no primeiro movimento.', 'In Pulse, collect as many crystals as possible in 60 seconds. Every five add four seconds. The timer starts on your first move.', 'Sammle im Puls-Modus in 60 Sekunden Kristalle. Je fünf bringen vier Sekunden extra. Die Uhr startet beim ersten Zug.')}</p>
 ${legend(5)}
 </div>${btn('close', 'check', tr('Entendi', 'Got it', 'Verstanden'), 'big')}`,
  );
}
function legend(tier) {
  const lines = [
    tr(
      'Grades bloqueiam. Espinhos vermelhos custam dois passos ou dois segundos.',
      'Grates block the path. Red spikes cost two moves or seconds.',
      'Gitter blockieren den Weg. Rote Spitzen kosten zwei Züge oder Sekunden.',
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
      'Pulso laranja · entre agora. Vermelho · espere no botão central ou aperte espaço.',
      'Orange pulse · enter now. Red · wait with the middle button or space.',
      'Orange · jetzt betreten. Rot · mit Mitte oder Leertaste warten.',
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
        '<p class="legend"><i style="background:' +
        ['#ff4567', '#4dfbff', '#38ff9c', '#ff932d', '#6cbaff'][i] +
        '"></i>' +
        v +
        '</p>',
    )
    .join('');
}
function starsUI(n) {
  return (
    '<span class="rating">' +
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
function wardrobe() {
  let inside = '';
  for (let i = 0; i < skins.length; i++) {
    const blocked = prices[i] > earned;
    inside +=
      '<button class="' +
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
    '<div class="skins">' +
      inside +
      '</div><p>' +
      tr(
        'Ganhe estrelas nas fases para liberar robôs. Elas ficam com você.',
        'Earn stars in the campaign to unlock robots. You keep your stars.',
        'Sammle Sterne in den Leveln und schalte Roboter frei. Du behältst deine Sterne.',
      ) +
      '</p>',
  );
  $$('.skins canvas').forEach((e, i) => bot(e.getContext('2d'), 75, 62, 84, 1, i));
}
function status(msg, ms = 1750) {
  message = msg;
  expiry = performance.now() + ms;
}
function clearHint() {
  hint = null;
  for (const b of $$('[data-dir]')) b.classList.remove('guided');
}
function guide() {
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
    `<p>${tr('Você está no quadro com borda turquesa.', 'You are in the turquoise frame.', 'Du bist im türkisfarbenen Rahmen.')}</p><canvas id="atlas"></canvas><div class="guide">${legend(mode === 'race' ? 0 : l.theme)}</div>${btn('close', 'play', labels.resume, 'big')}`,
    true,
    'map',
  );
  atlas($('#atlas'), l, s, stats.skin);
}
function pause() {
  if (mode === 'home' || finished || dialog.open) return;
  openPanel(
    tr('Pausa', 'Paused', 'Pause'),
    btn('close', 'play', labels.resume, 'big') +
      btn('retry', 'retry', labels.retry) +
      btn('home', 'home', labels.menu) +
      '<div class="row">' +
      btn('info', 'help', labels.help) +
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
  $('#steps').parentElement.classList.toggle('warn', race ? left <= 10 : s.steps > l.par);
  if (!race) act('undo').disabled = !stack.length;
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
      'Deslize até os cristais ou use as setas',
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
  if (performance.now() < expiry) line = message;
  text('#status', line);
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
      race ? stats.record : l.par,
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
  document.body.style.setProperty('--accent', palettes[l.theme][0]);
  text(
    '#title',
    mode === 'race'
      ? labels.rush
      : mode === 'daily'
        ? labels.daily
        : labels.level + ' ' + number(l.number),
  );
  text('#sector', chapter[l.theme]);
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
  $('[data-dir="4"]').disabled = !l.pulses;
  $('[data-dir="4"]').innerHTML = icon(l.pulses ? 'wait' : 'bot');
  scoreBar();
  guide();
  hud();
  view.resize();
  resume();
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
        'O piso muda a cada passo. Pise no laranja. Espere com o botão central para evitar o vermelho.',
        'Tiles switch each move. Step on orange. Wait with the middle button to avoid red.',
        'Felder wechseln. Betritt Orange. Warte mit der Mitte, um Rot zu meiden.',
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
      '<p>' + intro[l.theme] + '</p>' + btn('close', 'play', tr('Vamos lá', 'Go', 'Los'), 'big'),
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
  fx('win');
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
      icon('gem') +
      count +
      '</div><p>' +
      labels.record +
      ' · ' +
      stats.record +
      '</p>'
    : starsUI(stars(s.steps, l.par)) +
      '<p>' +
      labels.steps +
      ' · ' +
      s.steps +
      ' &nbsp; ' +
      labels.goal +
      ' · ' +
      l.par +
      '</p>';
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
}
function attempt(d) {
  if (dialog.open || mode === 'home' || finished || d < 0 || d > 4 || (d === 4 && !l.pulses)) return;
  if (anim) {
    queued = d;
    return;
  }
  started = true;
  const from = s,
    action = move(l, s, d);
  if (!action.block && mode !== 'race') stack.push(from);
  s = action.state;
  expiry = 0;
  let duration = 155;
  if (action.block || action.hit) {
    cancel();
    fx('hit');
    duration = 190;
    if (action.block)
      status(
        action.block === 'wall'
          ? tr('Grade bloqueada', 'Blocked', 'Gesperrt')
          : tr('Procure a chave azul', 'Find the blue key', 'Finde den blauen Schlüssel'),
      );
    else {
      if (mode === 'race') seconds = Math.max(0, seconds - 2);
      status(
        mode === 'race' ? '−2 s' : tr('Espinhos! +2 passos', 'Spikes! +2 moves', 'Spitzen! +2 Züge'),
        950,
      );
    }
  } else if (action.wait) {
    fx('click');
    status(tr('O piso mudou', 'Tiles switched', 'Felder gewechselt'), 700);
  } else {
    const cross = l.cells[from.id].face !== l.cells[action.land.id].face;
    duration = action.warp ? 465 : cross ? 342 : action.jump ? 239 : 152;
    if (action.warp) {
      fx('warp');
      status(tr('Transporte', 'Warp', 'Teleport'), 850);
    } else if (action.kind === 'gem' || action.kind === 'key')
      fx(action.kind, mode === 'race' ? count : collected(s));
    else if (cross || action.jump) fx('fold');
    else fx('step', d);
    if (action.kind === 'key')
      status(tr('Grades azuis abertas!', 'Blue gates open!', 'Blaue Tore offen!'));
    if (action.kind === 'exit' && !won(l, s))
      status(tr('Ainda faltam cristais', 'Crystals missing', 'Es fehlen Kristalle'));
    if (action.kind === 'gem' && mode !== 'race' && (s.bits & l.all) === l.all) {
      status(tr('Portal aberto!', 'Portal open!', 'Portal offen!'), 880);
    }
    if (action.kind === 'gem' && mode === 'race') {
      count++;
      if (count % 5 === 0) {
        seconds += 4;
        status(tr('Bônus de tempo! +4 s', 'Bonus time! +4s', 'Bonuszeit! +4 s'), 975);
      }
      place(l, s, rng, count);
    }
  }
  anim = { from, action, d, start: performance.now(), duration: reduced ? 62 : duration, fraction: 0 };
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
  if (!anim && queued >= 0) {
    const d = queued;
    queued = -1;
    attempt(d);
  } else if (!anim && held !== null && time >= nextRepeat) {
    nextRepeat = time + 175;
    attempt(held);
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
function begin(d, key) {
  if (held !== null || dialog.open || mode === 'home') return;
  if (d !== 4) {
    held = d;
    press = key;
    nextRepeat = performance.now() + 320;
  } else {
    press = key;
  }
  $('[data-dir="' + d + '"]').classList.add('pressed');
  attempt(d);
}
function end(key) {
  if (press !== key) return;
  held = press = null;
  for (const b of $$('.pressed')) b.classList.remove('pressed');
}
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
    if (e.button || b.disabled) return;
    e.preventDefault();
    b.setPointerCapture(e.pointerId);
    begin(d, e.pointerId);
  });
  for (const k of ['pointerup', 'pointercancel', 'lostpointercapture'])
    b.addEventListener(k, (e) => {
      end(e.pointerId);
      b.classList.remove('pressed');
    });
}
field.addEventListener('pointerdown', (e) => {
  if (pointer || e.button !== 0) return;
  field.setPointerCapture(e.pointerId);
  pointer = { id: e.pointerId, x: e.clientX, y: e.clientY };
});
field.addEventListener('pointerup', (e) => {
  if (!pointer || pointer.id !== e.pointerId) return;
  const dx = e.clientX - pointer.x,
    dy = e.clientY - pointer.y;
  const r = field.getBoundingClientRect();
  pointer = null;
  const d =
    Math.hypot(dx, dy) < 17
      ? view.tap(e.clientX - r.left, e.clientY - r.top)
      : Math.abs(dx) > Math.abs(dy)
        ? dx > 0
          ? 0
          : 2
        : dy > 0
          ? 1
          : 3;
  attempt(d);
});
field.addEventListener('lostpointercapture', () => (pointer = null));
const keys = { arrowright: 0, d: 0, arrowdown: 1, s: 1, arrowleft: 2, a: 2, arrowup: 3, w: 3 };
document.addEventListener('keydown', (e) => {
  if (e.repeat || e.ctrlKey || e.altKey || e.metaKey || dialog.open || mode === 'home') return;
  const k = e.key.toLowerCase();
  if (Object.hasOwn(keys, k)) {
    e.preventDefault();
    begin(keys[k], k);
    return;
  }
  if (k === ' ' && l.pulses && e.target.tagName !== 'BUTTON') {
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
  if (document.hidden) pause();
});
window.addEventListener('pagehide', stop);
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
home();

$('#connecting').remove();
