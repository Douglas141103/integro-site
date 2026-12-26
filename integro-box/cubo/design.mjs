import { artIcon } from './art.mjs?v=3';
const paths = {
  quake: 'M2 12h3l3-7 4 15 4-17 3 9h3',
  water: 'M2 7q3-4 7 0t7 0q3-4 6 0M2 13q3-4 7 0t7 0q3-4 6 0M2 19q3-4 7 0t7 0q3-4 6 0',
  guard: 'M5 8 3 3l6 3h6l6-3-2 5q3 2 3 6 0 6-10 6T2 14q0-4 3-6Zm2 4 2 2m8-2-2 2',
  fire: 'M12 2q6 6 5 10l3-4q5 12-8 14Q0 21 4 9l3 3q0-6 5-10Z',
  back: 'M21 12H3m8-8-8 8 8 8',
  next: 'M3 12h18m-8-8 8 8-8 8',
  play: 'M5 3Q5 1 7 2L22 11Q23 12 22 13L7 22Q5 23 5 21Z',
  pause: 'M6 4h3v16H6ZM15 4h3v16h-3Z',
  sound: 'M2 9h4l6-5v16l-6-5H2ZM16 8q5 4 0 8m3-12q8 8 0 16',
  mute: 'M2 9h4l6-5v16l-6-5H2ZM16 9l6 6m-6 0 6-6',
  star: 'M12 1 15 8 23 9 17 15 19 23 12 19 5 23 7 15 1 9 9 8Z',
  gem: 'M12 1 21 12 12 23 3 12Z M3 12h18L12 1v22',
  bolt: 'M14 1 3 14h8l-1 9 11-13h-8Z',
  day: 'M3 5h18v16H3ZM7 2v5m10-5v5M3 10h18m-13 5 3 3 5-5',
  bot: 'M6 6h12q4 0 4 4v6q0 4-4 4H6q-4 0-4-4v-6q0-4 4-4ZM9 12v3m6-3v3M12 6V2m-2 0h4',
  levels: 'M3 3h7v7H3ZM14 3h7v7h-7ZM3 14h7v7H3ZM14 14h7v7h-7Z',
  help: 'M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0M9 9a3 3 0 1 1 4.5 2.6Q12 12.3 12 14m0 3v.1',
  map: 'M2 5l7-3 6 3 7-3v17l-7 3-6-3-7 3ZM9 2v17m6-14v17',
  steps: 'M4 13Q1 3 7 2q4 1 2 11Zm.5 4h5q0 6-5 4ZM15 16q-2-11 2-11 6 1 3 11Zm-.5 4h5q0 4-5 2Z',
  undo: 'M8 4 2 10l6 6M2 10h12q7 0 7 6 0 5-6 5h-3',
  hint: 'M9 17c0-4-4-4-4-9a7 7 0 1 1 14 0c0 5-4 5-4 9ZM10 21h4',
  arrow: 'M3 12h17M12 4l8 8-8 8',
  wait: 'M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0M12 6v6l4 2',
  close: 'M5 5l14 14m0-14L5 19',
  lock: 'M5 10h14v11H5ZM8 10V7a4 4 0 1 1 8 0v3m-4 4v3',
  retry: 'M3 4v7h7M3 11a9 9 0 1 1 2 7',
  home: 'M2 11 12 2l10 9m-18-2v12h6v-7h4v7h6V9',
  check: 'M3 12l6 6L21 5',
};
export function icon(k, fallback = k) {
  const color = ['star', 'bolt', 'play', 'pause'].includes(k) ? 'currentColor' : 'none';
  return artIcon(
    k,
    '<path stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" fill="' +
      color +
      '" d="' +
      (paths[fallback] || paths.star) +
      '"/>',
  );
}
// Beyond the Rim. Loop lengths exclude the 200 ms of matching audio on each
// side, keeping the repeat points away from MP3 encoder delay and padding.
const frames = {
  "menu": 672000,
  "orbita": 634284,
  "plasma": 672000,
  "tuneis": 672000,
  "estrela": 672000,
  "gelo": 754294,
  "singularidade": 1008000,
  "diario": 672000,
  "corrida": 898026
};
export function music() {
  let ctx, bus, active, requested, bookmark, serial = 0, muted = false;
  const cache = new Map();
  function init() {
    if (muted || document.hidden) return;
    try {
      if (!ctx) {
        ctx = new AudioContext();
        bus = ctx.createGain();
        bus.gain.value = .27;
        bus.connect(ctx.destination);
      }
      if (ctx.state !== 'running') ctx.resume().catch(() => {});
    } catch {}
  }
  function load(name) {
    if (!cache.has(name)) {
      // Keep only the last two decoded themes and the short result cues.
      const themes = [...cache.keys()].filter(k => frames[k]);
      if (frames[name] && themes.length >= 2) cache.delete(themes[0]);
      const url = new URL('./musica/' + name + '.mp3', import.meta.url);
      const item = fetch(url).then(r => {
        if (!r.ok) throw new Error('Audio ' + r.status);
        return r.arrayBuffer();
      }).then(data => ctx.decodeAudioData(data)).catch(() => {
        if (cache.get(name) === item) cache.delete(name);
        return null;
      });
      cache.set(name, item);
    }
    return cache.get(name);
  }
  function release() {
    if (!active) return;
    const {source, level, name, start, offset} = active;
    const now = ctx.currentTime;
    if (source.loop) bookmark = {name, offset: (offset + now - start) % (frames[name] / 44100)};
    level.gain.cancelScheduledValues(now);
    level.gain.setTargetAtTime(0, now, .024);
    source.stop(now + .13);
    active = null;
  }
  async function track(name) {
    name = muted || document.hidden ? null : name;
    if (name === requested) return;
    requested = name;
    const token = ++serial;
    release();
    if (!name) return;
    init();
    if (!ctx) { requested = null; return; }
    const buffer = await load(name);
    if (token !== serial || document.hidden) return;
    if (!buffer) { requested = null; return; }
    const source = ctx.createBufferSource(), level = ctx.createGain(), start = ctx.currentTime;
    source.buffer = buffer;
    source.loop = !!frames[name];
    const offset = source.loop && bookmark?.name === name ? bookmark.offset : 0;
    bookmark = null;
    if (source.loop) {
      source.loopStart = .2;
      source.loopEnd = .2 + frames[name] / 44100;
    }
    level.gain.setValueAtTime(0, start);
    level.gain.linearRampToValueAtTime(.83, start + (source.loop ? .16 : .012));
    source.connect(level).connect(bus);
    active = {source, level, name, start, offset};
    source.onended = () => {
      source.disconnect();
      level.disconnect();
      if (active?.source === source) { active = null; requested = null; }
    };
    source.start(start, source.loopStart + offset);
    if (source.loop && name !== 'menu') {
      load(name === 'corrida' ? 'tempo' : 'vitoria');
      load('conquista');
    }
  }
  function note(hz, at = 0, length = 0.15, amp = 0.22, type = 'sine', to = hz) {
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime + at,
      osc = ctx.createOscillator(),
      vol = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(hz, now);
    osc.frequency.exponentialRampToValueAtTime(to, now + length);
    vol.gain.setValueAtTime(0.0001, now);
    vol.gain.exponentialRampToValueAtTime(amp, now + 0.012);
    vol.gain.exponentialRampToValueAtTime(0.0001, now + length);
    osc.connect(vol).connect(bus);
    osc.start(now);
    osc.stop(now + length + 0.02);
  }
  function fx(k, v = 0) {
    if (k === 'blast') {
      note(176, 0, 0.24, 0.28, 'triangle', 34);
      note(730, 0.04, 0.32, 0.065, 'sine', 79);
    }
    if (k === 'water') {
      note(445, 0, 0.1, 0.09, 'sine', 878);
      note(677, 0.08, 0.095, 0.053, 'sine', 1122);
    }
    if (k === 'quake') {
      for (let i = 0; i < 4; i++) note(92 + i * 9, i * 0.08, 0.26, 0.23, 'triangle', 36);
    }
    if (k === 'step') note(290 + v * 23, 0, 0.09, 0.19, 'sine', 123);
    if (k === 'hit') {
      note(144, 0, 0.26, 0.34, 'triangle', 40);
      note(104, 0.08, 0.21, 0.25, 'triangle', 33);
    }
    if (k === 'fold') {
      note(198, 0, 0.27, 0.19, 'sine', 720);
      note(392, 0.08, 0.27, 0.11, 'sine', 890);
    }
    if (k === 'gem' || k === 'key') {
      const hz = [524, 659, 784, 988, 1048][v % 5];
      note(hz, 0, 0.3, 0.34);
      note(hz * 1.5, 0.071, 0.4, 0.28);
    }
    if (k === 'warp') note(1046, 0, 0.45, 0.28, 'triangle', 135);
    if (k === 'win') [392, 523, 659, 784, 1046, 1318].forEach((h, i) => note(h, i * 0.078, 0.58, 0.3));
    if (k === 'click') note(554, 0, 0.16, 0.21, 'sine', 740);
  }
  function mute(value) {
    muted = value;
    if (value) track(null);
    if (ctx) bus.gain.setTargetAtTime(value ? 0 : 0.27, ctx.currentTime, 0.01);
  }
  return { init, fx, track, mute };
}
