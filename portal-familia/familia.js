(() => {
  const $ = id => document.getElementById(id);
  if ($('login-form')) {
    const next = new URLSearchParams(location.search).get('next');
    const modes = [...document.querySelectorAll('[data-mode]')];
    const display = mode => {
      modes.forEach(b => b.setAttribute('aria-pressed',String(b.dataset.mode === mode)));
      $('login-button').querySelector('span').textContent = mode === 'aulas-online' ? 'Entrar nas aulas' :
        mode === 'integro-box' ? 'Entrar no Integro Box' : 'Entrar no portal';
    };
    modes.forEach(button => button.addEventListener('click', () => {
      const url = new URL(location.href);
      if (button.dataset.mode === 'portal') url.searchParams.delete('next');
      else url.searchParams.set('next',button.dataset.mode);
      history.replaceState(history.state,'',url);
      display(button.dataset.mode);
    }));
    if (next === 'integro-box') document.querySelector('.login-modes').hidden = true;
    display(['integro-box','aulas-online'].includes(next) ? next : 'portal');
    return;
  }

  const account = $('family-account');
  $('account-trigger').addEventListener('click', () => account.showModal());
  account.addEventListener('click', event => {
    const r = account.getBoundingClientRect();
    if (event.target === account && (event.clientX < r.left || event.clientX > r.right ||
        event.clientY < r.top || event.clientY > r.bottom)) account.close();
  });
  const nav = document.querySelector('.portal-nav');
  if (nav) {
    const classes = document.createElement('a');
    classes.className = 'portal-nav-link family-classes';
    classes.href = '/aulas-online/';
    classes.append(document.querySelector('.class-link .fi-camera').cloneNode(true),'Aulas online');
    const games = document.createElement('a');
    games.className = 'portal-nav-link';
    games.href = '/integro-box/jogar.html';
    games.append(document.querySelector('.icon-7').cloneNode(true),'Integro Box');
    nav.append(classes,games);
  }

  const tabs = [...document.querySelectorAll('[data-family-tab]')];
  const view = document.querySelector('.family-single-view');
  const context = document.querySelector('.portal-context');
  if (context) {
    function decorate() {
      const icons = new Map(tabs.map(t=>[t.querySelector('strong').textContent,t.querySelector('.family-nav-icon')]));
      for (const link of context.querySelectorAll('.portal-context-link')) {
        const art = icons.get(link.textContent.trim());
        if (art) link.querySelector('svg')?.replaceWith(art.cloneNode(true));
      }
    }
    new MutationObserver(decorate).observe(context,{childList:true});
    decorate();
  }
  const panels = [...view.querySelectorAll('.family-section-panel')];
  function show(section, scroll) {
    const target = panels.find(p => p.id === section);
    view.hidden = !target;
    for (const panel of panels) {
      panel.hidden = panel !== target;
      panel.classList.toggle('active',panel === target);
    }
    for (const tab of tabs) {
      const active = tab.dataset.familyTab === target?.id;
      tab.classList.toggle('active',active);
      tab.setAttribute('aria-expanded', String(active));
    }
    if (target?.id === 'courses-online') document.dispatchEvent(new Event('family-courses'));
    if (scroll) requestAnimationFrame(() => {
      if (target && !target.hidden) {
        view.scrollIntoView({block:'start'});
        target.focus({preventScroll:true});
      } else if (!target && view.hidden) {
        window.scrollTo(0,0);
        document.querySelector('.family-menu h2').focus({preventScroll:true});
      }
    });
  }
  $('menu-title').tabIndex = -1;
  function open(section) {
    const hash = section ? '#'+section : '';
    if (location.hash !== hash) history.pushState(null,'',location.pathname + location.search + hash);
    show(section,true);
  }
  tabs.forEach(tab => tab.addEventListener('click',()=>open(tab.dataset.familyTab)));
  $('back-menu').addEventListener('click',()=>open(''));
  const restore = () => show(location.hash.slice(1),true);
  window.addEventListener('popstate',restore);
  show(location.hash.slice(1),panels.some(panel => location.hash === '#'+panel.id));
})();
