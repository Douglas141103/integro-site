import { Match, COLORS, MAPS, DURATION, applySnapshot } from './core.mjs?v=20261226-v2';
import { renderer } from './render.mjs?v=20261226-v2';
import { Rooms, message } from './network.mjs?v=20261226-v2';
import { ui, icon, help, invitation, audio } from './ui.mjs?v=20261226-v2';
export function createGame(app, { client, user, exit, storage }) {
  app.innerHTML = ui;
  const $ = (s) => app.querySelector(s),
    menu = $('.eg-menu'),
    roomPanel = $('.eg-room'),
    stage = $('.eg-stage'),
    canvas = $('.eg-field'),
    overlay = $('.eg-overlay'),
    modal = $('.eg-modal'),
    pad = $('.eg-stick'),
    rank = $('.eg-rank'),
    boost = $('[data-action=boost]');
  const draw = renderer(canvas),
    sfx = audio(),
    keys = new Set();
  const read = (k) => {
    try {
      return Number(storage?.getItem('engole-' + k)) || 0;
    } catch {
      return 0;
    }
  };
  const save = (k, v) => {
    try {
      storage?.setItem('engole-' + k, String(v));
    } catch {}
  };
  let mode = 'menu',
    world = null,
    online = false,
    visible = false,
    raf = 0,
    timer = 0,
    last = 0,
    clock = 0,
    lastSend = 0,
    lastState = 0,
    ending = false,
    busy = false,
    pointer = null,
    stick = { x: 0, y: 0 },
    epoch = 0,
    activeRoom = null,
    previousScore = 0,
    gainUntil = 0;
  let zone = read('zone') | 0,
    muted = !!read('mute'),
    queued = 0,
    notice = '',
    until = 0,
    lastHud = 0,
    lastWave = 0,
    tip = false,
    previousKO = 0,
    previousLevel = '',
    returnFocus = null;
  const rooms = new Rooms(client, user, {
    room: roomChanged,
    state: receive,
    input: (id, v) => {
      if (online && rooms.isHost && world && mode === 'play') world.input(id, v);
    },
    error: fail,
  });
  let toast;
  function say(s = '') {
    clearTimeout(toast);
    $('.eg-message').textContent = s;
    if (s && !busy) toast = setTimeout(() => say(), 4100);
  }
  function name(p) {
    return p.id === user.id ? 'Você' : p.bot ? 'Bot ' + p.slot : 'Jogador ' + (p.slot + 1);
  }
  function notify() {
    window.dispatchEvent(new Event('box-room-change'));
  }
  function sound(...notes) {
    if (!muted) sfx.play(notes);
  }
  function soundIcon() {
    for (const b of app.querySelectorAll('[data-action=sound]')) {
      b.innerHTML = icon(muted ? 'mute' : 'sound');
      b.setAttribute('aria-pressed', String(!muted));
    }
  }
  function choose(i) {
    zone = ((i % 3) + 3) % 3;
    save('zone', zone);
    $('.eg-sky').dataset.zone = zone;
    $('.eg-sky strong').textContent = MAPS[zone];
    $('.eg-dots').innerHTML = MAPS.map((_, i) => (i === zone ? '<b></b>' : '<i></i>')).join('');
  }
  function state(m) {
    mode = m;
    menu.hidden = m !== 'menu';
    roomPanel.hidden = m !== 'room';
    stage.hidden = !['play', 'countdown', 'pause', 'result'].includes(m);
    $('.eg-shell').hidden = $('.eg-bar').hidden = !stage.hidden;
    app.classList.toggle('eg-playing', !stage.hidden);
    $('[data-action=pause]').hidden = online;
    $('[data-action=confirm]').hidden = !online;
    if (m === 'menu') {
      $('.eg-best b').textContent = read('best');
      choose(zone);
    }
    if (m !== 'play') toggleRank(false);
    notify();
  }
  function resetInput() {
    keys.clear();
    pointer = null;
    stick = { x: 0, y: 0 };
    pad.hidden = true;
    queued = 0;
  }
  function vector() {
    let x = 0,
      y = 0;
    if (keys.size) {
      x =
        Number(keys.has('arrowright') || keys.has('d')) - Number(keys.has('arrowleft') || keys.has('a'));
      y = Number(keys.has('arrowdown') || keys.has('s')) - Number(keys.has('arrowup') || keys.has('w'));
    } else ({ x, y } = stick);
    const n = Math.max(1, Math.hypot(x, y));
    return { x: x / n, y: y / n, boost: performance.now() < queued };
  }
  function stopLoop() {
    cancelAnimationFrame(raf);
    clearInterval(timer);
    resetInput();
  }
  function dialog(content) {
    resetInput();
    if (overlay.hidden) returnFocus = document.activeElement;
    modal.innerHTML = content;
    overlay.hidden = false;
    $('.eg-shell').inert = stage.inert = $('.eg-bar').inert = true;
    modal.scrollTop = 0;
    (modal.querySelector('input') || modal).focus({ preventScroll: true });
  }
  function close() {
    overlay.hidden = true;
    $('.eg-shell').inert = stage.inert = $('.eg-bar').inert = false;
    if (visible && !stage.hidden) canvas.focus({ preventScroll: true });
    else if (visible && app.contains(returnFocus)) returnFocus.focus({ preventScroll: true });
    returnFocus = null;
    say();
  }
  const t = (s) => window.BoxI18n?.t(String(s)) ?? String(s);
  function hud(selector, source) {
    const el = $(selector),
      value = t(source);
    if (!el.hasAttribute('translate')) el.setAttribute('translate', 'no');
    if (el.textContent !== value) el.textContent = value;
  }
  function toggleRank(show) {
    rank.hidden = !show;
    $('[data-action=rank]').setAttribute('aria-expanded', String(show));
  }
  const sorted = () => [...world.players].sort((a, b) => b.score - a.score || a.slot - b.slot);
  function rows(list) {
    return list.map((p, i) => {
      const row = document.createElement('li'),
        player = document.createElement('span'),
        score = document.createElement('b');
      player.textContent = i + 1 + '. ' + t(name(p));
      player.setAttribute('translate', 'no');
      player.style.color = COLORS[p.slot];
      score.textContent = p.score;
      row.append(player, score);
      return row;
    });
  }
  function flash(s, d = 1.45) {
    notice = s;
    until = world.time + d;
  }
  function scoreboard(guide) {
    const list = sorted(),
      me = list.find((p) => p.id === user.id);
    if (!me || !guide) return;
    hud('[data-action=rank] b', list.indexOf(me) + 1 + 'º');
    if (!rank.hidden) rank.replaceChildren(...rows(list));
    hud('.eg-score', me.score);
    const left = Math.max(0, Math.ceil(DURATION - world.time));
    hud('.eg-clock', Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0'));
    $('.eg-clock').classList.toggle('urgent', left <= 15);
    hud('.eg-growth strong', guide.next ? 'Até ' + guide.available : 'Até torres');
    $('.eg-growth progress').value = Math.round(guide.progress * 100);
    hud('.eg-growth small', guide.next ? 'Depois: ' + guide.next : 'Engula tudo!');
    if (previousLevel && previousLevel !== guide.available && !me.respawn && me.score > previousScore) {
      flash('Liberou ' + guide.available + '!');
      sound(440, 660, 880);
    }
    previousLevel = guide.available;
    if (world.wave !== lastWave) {
      flash('A cidade se renovou!');
      lastWave = world.wave;
    }
    if (me.kos > previousKO) {
      flash('Rival engolido!');
      sound(540, 720, 960);
    }
    previousKO = me.kos;
    const effects = [
      me.immune ? 'Escudo ' + Math.ceil(me.immune) + 's' : '',
      me.magnet ? 'Ímã ' + Math.ceil(me.magnet) + 's' : '',
    ]
      .filter(Boolean)
      .join(' · ');
    const move = tip && !keys.size && !pointer && world.time < 5;
    hud(
      '.eg-alert',
      me.respawn
        ? 'Voltando em ' + Math.ceil(me.respawn) + '…'
        : guide.danger && !me.immune
          ? 'Fuja do rival maior!'
          : world.time < until
            ? notice
            : move
              ? 'Arraste ou use as setas'
              : effects,
    );
    hud('.eg-combo', me.combo >= 4 ? 'Combo ×' + me.combo : '');
    hud('[data-action=boost] b', me.boost ? 'VAI!' : me.cool ? Math.ceil(me.cool) + 's' : 'Turbo');
    boost.classList.toggle('eg-charging', !!me.cool && !me.boost);
    boost.style.setProperty('--charge', Math.round(360 * (1 - me.cool / 5)) + 'deg');
    if (me.score > previousScore) {
      hud('.eg-gain', '+' + (me.score - previousScore));
      gainUntil = world.time + 0.68;
      sound(245 + Math.min(18, me.combo) * 24);
    }
    $('.eg-gain').hidden = world.time >= gainUntil || me.respawn > 0;
    previousScore = me.score;
    draw.radar($('.eg-radar'), world, user.id);
  }
  function frame(now) {
    if (!visible || !world || mode === 'pause' || mode === 'result') return;
    const dt = Math.max(0, Math.min(0.25, (now - last) / 1000));
    last = now;
    if (mode === 'play') {
      if (!online) {
        world.input(user.id, vector());
        for (let d = 0; d < dt; d += 0.025) world.step(Math.min(0.025, dt - d));
      } else if (!rooms.isHost) {
        if (now - lastSend > 65) {
          rooms.send('input', vector());
          lastSend = now;
        }
        if (Date.now() - lastState > 12000) {
          void fail(Error('connection_lost'));
          return;
        }
      }
    }
    const guide = draw.paint(world, user.id, dt);
    if (now - lastHud >= 70 || world.done) {
      scoreboard(guide);
      lastHud = now;
    }
    if (world.done) {
      finish();
      return;
    }
    raf = requestAnimationFrame(frame);
  }
  function loop() {
    app.scrollTop = 0;
    previousScore = previousKO = gainUntil = until = lastHud = lastWave = queued = 0;
    previousLevel = '';
    tip = true;
    draw.resize();
    cancelAnimationFrame(raf);
    last = performance.now();
    raf = requestAnimationFrame(frame);
    if (overlay.hidden) canvas.focus({ preventScroll: true });
  }
  function solo() {
    stopLoop();
    void rooms.leave();
    online = false;
    activeRoom = null;
    ending = false;
    world = new Match(
      Math.floor(Math.random() * 2147483646),
      [
        { id: user.id, slot: 0 },
        ...Array.from({ length: 5 }, (_, i) => ({ id: 'bot-' + i, slot: i + 1, bot: true })),
      ],
      zone,
    );
    close();
    state('play');
    loop();
    sound(330, 495, 660);
  }
  function roomChanged(r) {
    if (!visible || !online || ending) return;
    activeRoom = r;
    if (world && rooms.isHost)
      world.players = world.players.filter((p) => r.players.some((q) => q.id === p.id));
    $('.eg-code').textContent = r.code.match(/.{1,4}/g).join(' ');
    const start = $('[data-action="start"]');
    start.hidden = !rooms.isHost;
    start.disabled = r.players.length < 2;
    $('.eg-room-status').textContent =
      r.players.length +
      '/8 jogadores • ' +
      (rooms.isHost ? 'Você é o anfitrião.' : 'Aguardando o anfitrião iniciar.');
    $('.eg-roster').replaceChildren(
      ...Array.from({ length: 8 }, (_, i) => {
        const p = r.players.find((p) => p.slot === i),
          li = document.createElement('li');
        li.style.setProperty('--player', COLORS[i]);
        li.textContent = p ? name(p) + (p.id === r.owner ? ' • Anfitrião' : '') : 'Vaga disponível';
        return li;
      }),
    );
    if (r.phase === 'playing' && !world) beginRoom(r);
    if (r.phase === 'ended' && world && world.done) finish();
    notify();
  }
  function beginRoom(r) {
    ending = false;
    world = new Match(r.seed, r.players);
    clock = Date.parse(r.startedAt) - rooms.offset;
    lastState = Date.now();
    state('countdown');
    dialog('<h2>' + MAPS[world.zone] + '</h2><div class="eg-num"></div>');
    loop();
    let sent = 0;
    timer = setInterval(() => {
      if (!visible || !world) return;
      const now = Date.now(),
        remaining = Math.ceil((clock - now) / 1000);
      if (remaining > 0) {
        hud('.eg-num', remaining);
        return;
      }
      if (mode === 'countdown') {
        close();
        state('play');
        last = performance.now();
      }
      if (rooms.isHost && mode === 'play') {
        const elapsed = Math.min(DURATION, (now - clock) / 1000),
          delta = Math.min(0.25, elapsed - world.time);
        world.input(user.id, vector());
        for (let d = 0; d < delta; d += 0.025) world.step(Math.min(0.025, delta - d));
        world.time = Math.max(world.time, elapsed);
        if (world.time >= DURATION) world.done = true;
        if (now - sent >= 100) {
          rooms.send('state', world.snapshot());
          sent = now;
        }
        if (world.done) finish();
      }
    }, 32);
  }
  function receive(s) {
    if (!world || rooms.isHost || !online || !activeRoom || ending) return;
    const roster = new Map(activeRoom.players.map((p) => [p.id, p.slot]));
    if (!Array.isArray(s?.players) || s.players.some((p) => !p || roster.get(p.id) !== p.slot)) return;
    if (applySnapshot(world, s)) {
      lastState = Date.now();
      if (world.done) finish();
    }
  }
  function finish() {
    if (ending) return;
    ending = true;
    stopLoop();
    state('result');
    const list = sorted(),
      me = list.find((p) => p.id === user.id);
    if (!me) {
      void leave();
      return;
    }
    const place = list.indexOf(me) + 1,
      record = !online && me.score > read('best');
    if (record) save('best', me.score);
    sound(...(place === 1 ? [440, 550, 660, 880, 1100] : [330, 392, 494]));
    dialog(`<b class="eg-eyebrow">${record ? 'NOVO RECORDE SOLO' : MAPS[world.zone]}</b>
  <h2>${place === 1 ? 'Você venceu!' : place + 'º lugar'}</h2>
  <div class="eg-summary"><strong>${me.score}<small>Pontos</small></strong><strong>${me.eaten}<small>Itens</small></strong><strong>${me.maxCombo}<small>Combo</small></strong><strong>${me.kos}<small>Rivais</small></strong></div>
  <ol></ol><button data-action="${online ? 'leave' : 'solo'}" class="eg-main">${online ? 'Voltar ao menu' : 'Jogar novamente'}</button>
  ${online ? '' : '<button class="eg-link" data-action="leave">Trocar de cidade</button>'}`);
    $('.eg-modal ol').replaceChildren(...rows(list));
    if (online && rooms.isHost) {
      rooms.send('state', world.snapshot());
      let attempts = 0;
      timer = setInterval(() => {
        if (++attempts >= 4) clearInterval(timer);
        rooms.send('state', world.snapshot());
      }, 420);
      void rooms.rpc('end').catch(() => {});
    }
  }
  async function leave() {
    epoch++;
    stopLoop();
    world = null;
    activeRoom = null;
    online = ending = false;
    state('menu');
    close();
    await rooms.leave();
  }
  async function fail(e) {
    if (!visible || ending || !online) return;
    const text = message(e);
    void leave();
    say(text);
  }
  async function enter(action, code) {
    if (busy) return;
    busy = true;
    const token = ++epoch;
    ending = false;
    online = true;
    world = null;
    stopLoop();
    close();
    say('Conectando à sala…');
    menu.inert = true;
    try {
      await rooms.enter(action, code);
      if (!visible || token !== epoch) return;
      say();
      if (!world) state('room');
      roomChanged(rooms.room);
    } catch (e) {
      if (visible && token === epoch) {
        busy = false;
        online = false;
        state('menu');
        say(message(e));
      }
    } finally {
      busy = false;
      menu.inert = false;
    }
  }
  function pause() {
    if (online || !world) return;
    if (mode === 'pause') {
      close();
      state('play');
      last = performance.now();
      raf = requestAnimationFrame(frame);
      return;
    }
    if (mode !== 'play') return;
    cancelAnimationFrame(raf);
    state('pause');
    dialog(
      '<b class="eg-eyebrow">' +
        MAPS[zone] +
        '</b><h2>Jogo pausado</h2><button class="eg-main" data-action="resume">' +
        icon('play') +
        ' Continuar</button><button data-action="solo">Reiniciar</button><button class="eg-link" data-action="leave">Voltar ao menu</button>',
    );
  }
  function turbo() {
    if (mode !== 'play' || !overlay.hidden) return;
    const me = world.players.find((p) => p.id === user.id);
    if (!me || me.cool || me.respawn) return;
    queued = performance.now() + 320;
    sound(150, 300, 600);
  }
  boost.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    turbo();
  });
  app.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-action]'),
      a = b?.dataset.action;
    if (!a) return;
    if (!muted || a === 'sound') sfx.unlock();
    if (mode === 'play' && overlay.hidden) canvas.focus({ preventScroll: true });
    say();
    switch (a) {
      case 'exit':
        exit();
        break;
      case 'sound':
        muted = !muted;
        save('mute', +muted);
        soundIcon();
        sound(494);
        break;
      case 'prev':
      case 'next':
        choose(zone + (a === 'next' ? 1 : -1));
        sound(392);
        break;
      case 'help':
        dialog(help);
        break;
      case 'invite':
        dialog(invitation);
        break;
      case 'close':
        close();
        break;
      case 'solo':
        solo();
        break;
      case 'create':
        void enter('create');
        break;
      case 'leave':
        void leave();
        break;
      case 'confirm':
        dialog(
          '<h2>Sair da sala?</h2><p>' +
            (rooms.isHost ? 'Todos serão desconectados.' : 'Você vai deixar esta partida.') +
            '</p><button data-action="close" class="eg-main">Continuar</button><button data-action="leave">Sair da sala</button>',
        );
        break;
      case 'resume':
      case 'pause':
        pause();
        break;
      case 'rank':
        toggleRank(rank.hidden);
        break;
      case 'boost':
        if (!e.detail) turbo();
        break;
      case 'copy':
        try {
          await navigator.clipboard.writeText(activeRoom.code);
          say('Código copiado!');
        } catch {
          say('Selecione o código e copie para compartilhar.');
        }
        break;
      case 'start':
        b.disabled = true;
        try {
          await rooms.start();
        } catch (err) {
          if (online) say(message(err));
        } finally {
          b.disabled = false;
        }
        break;
    }
  });
  app.addEventListener('submit', (e) => {
    e.preventDefault();
    const code = $('#eg-code-input')
      .value.replace(/[^a-zA-Z0-9]/g, '')
      .toUpperCase();
    if (code.length !== 12) {
      say('Digite os 12 caracteres do convite.');
      return;
    }
    void enter('join', code);
  });
  document.addEventListener('keydown', (e) => {
    if (!visible) return;
    const k = e.key.toLowerCase();
    if (k === 'escape' && !e.repeat) {
      if (!overlay.hidden && $('.eg-modal [data-action=close]')) close();
      else if (!rank.hidden) toggleRank(false);
      else pause();
      return;
    }
    if (mode !== 'play' || !overlay.hidden || e.target.matches('input,textarea')) return;
    if (k === ' ' && !e.target.matches('button')) {
      e.preventDefault();
      if (!e.repeat) turbo();
    }
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
      e.preventDefault();
      keys.add(k);
      tip = false;
    }
  });
  document.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  function blur() {
    resetInput();
    if (!online && mode === 'play') pause();
  }
  window.addEventListener('blur', blur);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) blur();
  });
  function anchor() {
    pad.style.left = pointer.x + 'px';
    pad.style.top = pointer.y + 'px';
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (mode !== 'play' || pointer || e.button !== 0) return;
    pointer = { id: e.pointerId, x: e.clientX, y: e.clientY };
    canvas.setPointerCapture(e.pointerId);
    canvas.focus({ preventScroll: true });
    anchor();
    pad.hidden = false;
    pad.firstElementChild.style.transform = '';
    toggleRank(false);
    tip = false;
  });
  canvas.addEventListener('pointermove', (e) => {
    if (pointer?.id !== e.pointerId) return;
    const x = e.clientX - pointer.x,
      y = e.clientY - pointer.y,
      d = Math.hypot(x, y);
    if (d > 49) {
      pointer.x = e.clientX - (49 * x) / d;
      pointer.y = e.clientY - (49 * y) / d;
      anchor();
    }
    const strength = Math.max(0, Math.min(1, (d - 4) / 29)) / (d || 1);
    stick = { x: x * strength, y: y * strength };
    pad.firstElementChild.style.transform = 'translate(' + stick.x * 26 + 'px,' + stick.y * 26 + 'px)';
  });
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'])
    canvas.addEventListener(event, (e) => {
      if (pointer?.id === e.pointerId) {
        pointer = null;
        pad.hidden = true;
        stick = { x: 0, y: 0 };
      }
    });
  function fit() {
    if (visible && !stage.hidden) {
      draw.resize();
      if (mode === 'pause' || mode === 'result') draw.paint(world, user.id);
    }
  }
  window.addEventListener('resize', fit);
  new ResizeObserver(fit).observe(canvas);
  window.addEventListener('pagehide', () => void rooms.leave());
  return {
    open() {
      visible = true;
      state('menu');
      soundIcon();
      close();
    },
    hide() {
      visible = false;
      epoch++;
      stopLoop();
      world = null;
      activeRoom = null;
      online = false;
      mode = 'menu';
      void rooms.leave();
    },
    get mode() {
      return mode;
    },
    get room() {
      return activeRoom;
    },
  };
}
