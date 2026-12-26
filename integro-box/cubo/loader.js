(() => {
  'use strict';
  const lobby = document.getElementById('lobby'),
    home = document.getElementById('brandHome');
  if (!lobby || !home || !window.BoxStorage || window.BoxCubo) return;
  window.BoxCatalogAssets = { ...window.BoxCatalogAssets, 'o-cubo': './cubo/capa.webp' };
  const card = document.createElement('article');
  card.className = 'card';
  card.innerHTML =
    '<div class="card-body"><h3>O Cubo</h3><p>Cruze as seis faces de um cubo 3D, pegue os cristais e encontre o portal. São 60 fases, um desafio diário e uma corrida contra o tempo.</p><button id="playCubo" class="btn">Jogar O Cubo</button></div>';
  const desc = {
    en: 'Cross the six faces of a 3D cube, collect crystals and reach the portal. Play 60 levels, a daily puzzle and a race against time.',
    de: 'Erkunde die sechs Seiten eines Würfels, sammle Kristalle und erreiche das Portal. Spiele 60 Level, ein Tagesrätsel und ein Zeitrennen.',
  }[window.BoxI18n?.language];
  if (desc) card.querySelector('p').textContent = desc;
  lobby.querySelector('.cards').prepend(card);
  const app = document.createElement('section');
  app.id = 'cuboApp';
  app.hidden = true;
  app.setAttribute('aria-label', 'O Cubo');
  app.style.cssText = 'position:fixed;inset:0;z-index:20000;background:#031221';
  document.body.append(app);
  const css = document.createElement('style');
  css.textContent = 'body.cubo-playing #boxChat,body.cubo-playing #boxOnline{display:none!important}';
  document.head.append(css);
  let frame = null,
    opening = false,
    closed = false,
    previousOverflow = '';
  function hide() {
    if (app.hidden) return;
    app.hidden = true;
    frame?.remove();
    frame = null;
    document.body.style.overflow = previousOverflow;
    document.body.classList.remove('cubo-playing');
  }
  function exit() {
    hide();
    home.click();
    document.getElementById('playCubo')?.focus();
  }
  async function open() {
    if (opening || closed || !app.hidden) return;
    opening = true;
    try {
      await window.BoxMultiplayer?.disconnect();
      if (closed) return;
      home.click();
      for (const id of ['lobby', 'play', 'posterView', 'footer'])
        document.getElementById(id)?.classList.add('hidden');
      previousOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      app.hidden = false;
      document.body.classList.add('cubo-playing');
      frame = document.createElement('iframe');
      frame.title = 'O Cubo';
      frame.allow = 'fullscreen; autoplay';
      frame.allowFullscreen = true;
      frame.style.cssText = 'width:100%;height:100%;border:0;display:block';
      frame.src = './cubo/index.html?v=20261226-cubo5';
      app.replaceChildren(frame);
    } catch {
      exit();
    } finally {
      opening = false;
    }
  }
  function receive(event) {
    if (
      event.origin === location.origin &&
      frame &&
      event.source === frame.contentWindow &&
      event.data?.type === 'integro-cubo-exit'
    )
      exit();
  }
  window.addEventListener('message', receive);
  home.addEventListener('click', hide, { capture: true });
  card.querySelector('button').onclick = open;
  window.BoxCubo = {
    open,
    hide,
    stop() {
      closed = true;
      hide();
      window.removeEventListener('message', receive);
      home.removeEventListener('click', hide, true);
    },
  };
})();
