const icons = {
  play: 'M6 3 21 12 6 21Z',
  back: 'M20 12H4m7-7-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  prev: 'M15 5l-7 7 7 7',
  sound: 'M3 9h4l5-4v14l-5-4H3ZM16 8q4 4 0 8M19 5q7 7 0 14',
  mute: 'M3 9h4l5-4v14l-5-4H3ZM16 9l6 6m0-6-6 6',
  help: 'M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0M9 9a3 3 0 1 1 4.5 2.6Q12 12.3 12 14m0 3v.2',
  pause: 'M6 4h3v16H6ZM15 4h3v16h-3Z',
  trophy: 'M6 4h12v5a6 6 0 0 1-12 0ZM6 6H2q0 6 5 6m11-6h4q0 6-5 6m-5 3v5m-4 0h8',
  boost: 'M14 2 4 14h7l-1 8 10-12h-7Z',
  people: 'M14 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM2 20a8 6 0 0 1 16 0M17 5a3 3 0 0 1 0 6m2 4q3 1 3 5',
  key: 'M12 10a5 5 0 1 1-3-3l5-5h6v4h-3v3h-3ZM6 13v.2',
  watch: 'M21 14a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 9v5l3 1M10 2h4m5 5 2-2',
  map: 'm2 5 7-3 6 3 7-3v17l-7 3-6-3-7 3Zm7-3v17m6-14v17',
  cross: 'M5 5l14 14m0-14L5 19',
  copy: 'M9 9h12v12H9ZM5 15H3V3h12v2',
};
export const icon = (k) =>
  '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="' +
  (['play', 'boost', 'pause'].includes(k) ? 'currentColor' : 'none') +
  '" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round"><path d="' +
  icons[k] +
  '"/></svg>';
const btn = (k, label, shape = k) =>
  '<button type="button" data-action="' +
  k +
  '" aria-label="' +
  label +
  '" title="' +
  label +
  '">' +
  icon(shape) +
  '</button>';
export const ui = `
<div class="eg-bar">
 <button data-action="exit">${icon('back')} Catálogo</button><span class="eg-best">${icon('trophy')} <span>Recorde</span> <b>0</b></span>
 ${btn('help', 'Como jogar')}${btn('sound', 'Som')}
</div>
<div class="eg-message" role="status"></div>
<div class="eg-shell">
 <main class="eg-menu">
  <div class="eg-hero"><img src="./engole/capa-v1.webp" alt="Engole Engole"><div class="eg-ribbon">${icon('watch')} 2 MIN <i></i> ${icon('people')} 1 A 8 JOGADORES</div></div>
  <div class="eg-panel">
   <h1>Escolha sua cidade</h1>
   <div class="eg-switch">
    ${btn('prev', 'Cidade anterior')}
    <div class="eg-sky"><strong></strong><span class="eg-dots"></span></div>
    ${btn('next', 'Próxima cidade')}
   </div>
   <button class="eg-main" data-action="solo">${icon('play')} Jogar solo</button>
   <div class="eg-divider">Jogue com amigos</div>
   <div class="eg-pair"><button data-action="create">${icon('people')} Criar sala</button><button data-action="invite">${icon('key')} Entrar</button></div>
   <button class="eg-link" data-action="help">${icon('help')} Como jogar</button>
  </div>
 </main>
 <section class="eg-room eg-box" hidden>
  <b class="eg-eyebrow">SALA POR CONVITE</b><h2>Chame sua turma</h2>
  <p>Compartilhe o código com quem tem acesso ao Integro Box.</p>
  <div class="eg-code"></div>
  <button data-action="copy">${icon('copy')} Copiar código</button>
  <p class="eg-room-status" role="status"></p><ul class="eg-roster"></ul>
  <p>O anfitrião deve manter a sala aberta. O convite vale por 30 minutos.</p>
  <button class="eg-main" data-action="start">Iniciar partida</button>
  <button class="eg-link" data-action="leave">Sair da sala</button>
 </section>
</div>
<section class="eg-stage" hidden>
 <canvas class="eg-field" tabindex="0" aria-label="Cidade do Engole Engole. Arraste para andar ou use as setas e WASD. Espaço ativa o turbo."></canvas>
 <div class="eg-hud">
  <button data-action="rank" aria-label="Classificação" aria-expanded="false">${icon('trophy')} <b></b></button>
  <div class="eg-pts"><small>PONTOS</small><b class="eg-score">0</b></div>
  <div class="eg-clock">2:00</div>
  ${btn('sound', 'Som')}${btn('pause', 'Pausar')}${btn('confirm', 'Sair da sala', 'cross')}
 </div>
 <div class="eg-rank" hidden></div>
 <div class="eg-buffs"><span class="eg-alert" role="status"></span><strong class="eg-combo"></strong></div>
 <div class="eg-gain" aria-hidden="true"></div>
 <div class="eg-bottom">
  <canvas class="eg-radar" width="160" height="160" aria-label="Minimapa"></canvas>
  <div class="eg-growth"><strong></strong><progress max="100" value="0" aria-label="Crescimento"></progress><small></small></div>
  <button data-action="boost" aria-label="Turbo">${icon('boost')} <b>Turbo</b></button>
 </div>
 <div class="eg-stick" hidden><span></span></div>
</section>
<div class="eg-overlay" hidden><div role="dialog" aria-modal="true" tabindex="-1" class="eg-modal eg-box"></div></div>`;
export const help = `<h2>Como jogar</h2>
<p>Faça mais pontos em dois minutos. No solo, você enfrenta cinco robôs. Nas salas, a cidade é sorteada para todos.</p>
<div class="eg-help">
 <p><b>Movimento</b> · Arraste em qualquer lugar da cidade ou use WASD e as setas. O círculo amarelo marca um alvo que cabe na boca.</p>
 <p><b>Turbo</b> · Toque no raio ou aperte espaço para acelerar. Recarrega em 5 segundos.</p>
 <p><b>Combo</b> · Engula em sequência, com até 1,5 s de intervalo. A cada quatro itens, ganhe mais um ponto por objeto, até +5.</p>
 <p><b>Poderes</b> · O ímã rosa puxa objetos e o escudo azul protege você por 6 s. Cada estrela dourada vale 28 pontos.</p>
 <p><b>Duelo</b> · Com 40% a mais de tamanho, engula o rival sem escudo. Se perder, você volta protegido e mantém 90% dos pontos.</p>
</div><button data-action="close" class="eg-main">Entendi</button>`;
export const invitation = `<h2>Entrar na sala</h2><form class="eg-join-form">
<label for="eg-code-input">Digite os 12 caracteres do convite</label>
<input id="eg-code-input" name="code" maxlength="16" autocomplete="off" placeholder="ABCD 1234 EFGH" required>
<button class="eg-main" type="submit">Entrar</button>
<button type="button" class="eg-link" data-action="close">Voltar</button></form>`;
export function audio() {
  let ctx;
  function unlock() {
    try {
      ctx ??= new AudioContext();
      if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
    } catch {}
  }
  function play(notes, seconds = 0.12) {
    if (!ctx || ctx.state !== 'running') return;
    for (const [i, hz] of notes.entries()) {
      const o = ctx.createOscillator(),
        g = ctx.createGain(),
        start = ctx.currentTime + i * 0.082;
      o.type = 'sine';
      o.frequency.setValueAtTime(hz, start);
      o.frequency.exponentialRampToValueAtTime(hz * 1.25, start + seconds);
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(0.075, start + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, start + seconds);
      o.connect(g).connect(ctx.destination);
      o.start(start);
      o.stop(start + seconds + 0.01);
    }
  }
  return { unlock, play };
}
