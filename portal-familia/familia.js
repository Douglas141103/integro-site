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
    nav.insertBefore(classes,nav.querySelector('[data-family-page]'));
    nav.append(games);
  }

  const tabs = [...document.querySelectorAll('[data-family-tab]')];
  const view = document.querySelector('.family-single-view');
  const panels = [...view.querySelectorAll('.family-section-panel')];
  const home = document.querySelector('.student-card');
  const hero = document.querySelector('.class-hero');
  const homeTitle = document.title;
  const overview = nav?.querySelector('a');
  const select = $('switch-student');
  const courseTabs = ['notas','componentes','online'];
  const courseNames = ['Notas','Matérias','Atividades'];
  const valid = area => tabs.some(t => t.dataset.familyTab === area);
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  $('menu-title').tabIndex = -1;

  function renderPage(focus) {
    const url = new URL(location.href);
    const legacy = url.hash.slice(1);
    const area = valid(legacy) ? legacy : url.searchParams.get('area');
    const link = tabs.find(t => t.dataset.familyTab === area);
    const target = link && $(area);
    const course = area === 'courses-online';
    const pageTab = url.searchParams.get('aba');
    const sub = course && courseTabs.includes(pageTab) ? pageTab : 'notas';
    if (valid(legacy)) {
      url.searchParams.set('area',legacy);
      url.hash = '';
      history.replaceState(history.state,'',url);
    }
    home.hidden = hero.hidden = $('atalhos').hidden = !!target;
    view.hidden = !target;
    document.body.classList.toggle('inside-family',!!target);
    for (const panel of panels) {
      panel.hidden = panel !== target;
      panel.classList.toggle('active',panel === target);
    }
    for (const tab of tabs) tab.classList.toggle('active',tab === link);
    for (const item of [overview,...document.querySelectorAll('[data-family-page]')]) {
      if (!item) continue;
      if (item === overview ? !target : item.dataset.familyPage === area) item.setAttribute('aria-current','page');
      else item.removeAttribute('aria-current');
    }
    if (target) {
      const name = link.querySelector('strong').textContent;
      $('section-title').textContent = name;
      $('section-icon').className = link.querySelector('.family-nav-icon').className;
      document.title = (course ? courseNames[courseTabs.indexOf(sub)]+' · ' : '') + name + ' | ' + homeTitle;
      $('student-slot').append(select);
      if (course) {
        view.dataset.course = sub;
        document.dispatchEvent(new CustomEvent('family-courses',{detail:sub}));
      }
    } else {
      document.title = homeTitle;
      home.append(select);
    }
    if (focus || target) {
      window.scrollTo({top:0,left:0,behavior:'instant'});
      if (focus) (target ? $('section-title') : $('menu-title')).focus({preventScroll:true});
    }
  }
  document.addEventListener('click', event => {
    const link = event.target.closest('a[data-family-tab],a[data-family-page],a[data-curso-subtab],#back-menu,.portal-nav a:first-child');
    if (!link || event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    const url = new URL(link.href);
    if (link !== overview && url.pathname !== location.pathname) return;
    event.preventDefault();
    if (link === overview) url.pathname = location.pathname;
    const drawer = $('portal-shell-nav');
    if (drawer?.open && drawer.contains(link) && window.matchMedia('(max-width: 900px)').matches) drawer.querySelector('[aria-label="Fechar menu"]').click();
    if (url.href !== location.href) history.pushState(null,'',url);
    renderPage(true);
  });
  window.addEventListener('popstate',()=>renderPage(true));
  renderPage(false);
  document.documentElement.classList.remove('family-starting');
})();
