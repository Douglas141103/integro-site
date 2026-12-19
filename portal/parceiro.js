// Partner presentation and page navigation. Forms, permissions and data stay with each module.
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const body = document.body;
  const kind = body.dataset.partner;
  if (!kind) return;
  if (kind === 'login') {
    const buttons = document.querySelectorAll('.login-modes button');
    const url = new URL(location.href);
    const initial = url.searchParams.get('next');
    function choose(online) {
      buttons.forEach(btn=>btn.setAttribute('aria-pressed', String((btn.dataset.mode==='aulas-online')===online)));
      $('login-button').querySelector('span').textContent=online?'Entrar nas aulas':'Entrar no portal';
    }
    choose(initial==='/aulas-online/');
    buttons.forEach(button=>button.addEventListener('click',()=>{
      const online = button.dataset.mode==='aulas-online';
      if (online) url.searchParams.set('next','/aulas-online/');
      else if (initial && initial!=='/aulas-online/') url.searchParams.set('next',initial);
      else url.searchParams.delete('next');
      history.replaceState(history.state,'',url);
      choose(online);
    }));
    return;
  }

  const account = $('family-account');
  $('account-trigger').addEventListener('click',()=>account.showModal());
  account.addEventListener('click',e=>{
    const r=account.getBoundingClientRect();
    if(e.target===account && (e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)) account.close();
  });
  const user = $('userName') || $('userBadge') || $('managerName');
  function profile() {
    const name = user?.textContent.trim();
    if ($('user-chip')) $('user-chip').textContent=name;
    if ($('userRole')) $('profile-role').textContent=$('userRole').textContent;
    if (!name || /^(Carregando|Aguardando|Erro|Perfil)/.test(name)) return;
    const words = name.split(/\s+/);
    $('initials').textContent = (words[0][0] + (words.length>1?words.at(-1)[0]:'')).toUpperCase();
  }
  const watcher = new MutationObserver(profile);
  for(const el of [user,$('userRole')]) if (el) watcher.observe(el,{childList:true,subtree:true,characterData:true});
  profile();
  if(kind==='dashboard') return;

  const main=document.querySelector('main');
  const names={'gestao-escolar':'Gestão escolar',cursos:'Cursos e turmas',financeiro:'Financeiro','presenca-facial':'Presença e NFC','integro-box':'Integro Box'};
  const icons={'gestao-escolar':0,cursos:2,financeiro:3,'presenca-facial':1,'integro-box':'box',
    'painel-professor':5,'painel-aluno':4,'painel-vinculo':6,'painel-professores':9,'painel-alunos':4,
    'painel-vinculos':6,'painel-empresa':10,'painel-diagnosticos':7,'painel-uso-api':'chart','painel-pesquisa':7,
    modulos:'book',turmas:9,matriculas:4,aulas:'calendar',avaliacoes:7,documentos:8,
    caixa:3,mensalidades:'calendar',adiantamentos:'coins',reservas:4,recolho:'wallet',entradas:'in',
    saidas:'out',relatorios:'chart',pacotes:'package',descontos:'percent','calculadora-mensalidades':'calc',
    terminal:1,nfc:11,cadastro:9,gestao:7,privacidade:'lock'};
  const paths={
    coins:'M3 6a8 3 0 1 0 16 0 8 3 0 1 0-16 0m0 0v11c0 3 7 4 11 3M3 11c0 3 7 4 10 3m6-8v3m-2 3 5 5-5 5m-4-5h9',
    wallet:'M20 7H5a2 2 0 0 1 0-4h13M3 5v14a2 2 0 0 0 2 2h15v-5m0-9v4m2 0h-6a2.5 2.5 0 0 0 0 5h6z',
    in:'M4 5v14h16M6 14l5-5 3 3 7-8m-6 0h6v6',
    out:'M4 5v14h16M6 6l5 5 3-3 7 7m-6 0h6V9',
    package:'M12 2 2 7v10l10 5 10-5V7L12 2M2 7l10 5 10-5m-10 5v10M7 5l10 5',
    percent:'M5 19 19 5M4 7a3 3 0 1 0 6 0 3 3 0 1 0-6 0m10 10a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
    calc:'M5 2h14v20H5zM8 6h8M9 11h.1m3 0h.1m3 0h.1M9 15h.1m3 0h.1m3 0v3M9 18h.1m3 0h.1',
    lock:'M5 10h14v12H5zM8 10V6a4 4 0 1 1 8 0v4m-4 4v3',
    back:'M20 12H4m7-7-7 7 7 7',video:'M3 5h12v14H3zM15 10l7-4v12l-7-4'
  };
  const svg = key=>`<svg class="fi" viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[key]}"/></svg>`;
  function art(key) {
    const span=document.createElement('span');
    const id=icons[key] ?? 0;
    span.className='p-art p-'+id;
    span.setAttribute('aria-hidden','true');
    if (paths[id]) span.innerHTML=svg(id);
    return span;
  }
  const nav=document.createElement('nav');
  nav.className='partner-tools';
  nav.setAttribute('aria-label','Navegação do parceiro');
  nav.innerHTML=`<a href="./dashboard.html">${svg('back')}<span>Voltar ao portal</span></a><a href="/aulas-online/">${svg('video')}Aulas online</a>`;
  const back=nav.firstElementChild;
  const banner=document.createElement('div');
  banner.className='partner-banner';
  banner.innerHTML='<div><small></small><h1 tabindex="-1"></h1></div>';
  const title=banner.querySelector('h1');
  const school=$('schoolName');
  function heading(key,label) {
    banner.querySelector('.p-art')?.remove();
    banner.prepend(art(key));
    title.textContent=label;
    document.title=label+' | Portal do Parceiro';
    banner.querySelector('small').textContent=key===kind && label===names[kind] ? (school?.textContent || 'Instituto Integro') : names[kind];
  }
  main.prepend(nav,banner);
  heading(kind,names[kind]);
  if (kind==='integro-box') return;
  const schoolPage=kind==='gestao-escolar', presence=kind==='presenca-facial';
  const menu=main.querySelector(schoolPage?'.gestao-menu-card':presence?'.tab-bar':'.tabs');
  const grid=schoolPage?menu.querySelector('.gestao-buttons'):menu;
  const keyOf=btn=>btn.dataset.gestaoTab || btn.dataset.tab;
  const entries=()=>[...grid.querySelectorAll('[data-tab],[data-gestao-tab]')];
  const panels=()=>[...main.querySelectorAll(schoolPage?'.gestao-panel':presence?':scope > .tab-panel':':scope > .panel')];
  const panelFor=key=>$(presence?'panel-'+key:key);
  const aliases={alunos:'painel-aluno',professores:'painel-professor',vinculos:'painel-vinculo','frente-caixa':'caixa'};
  function requested(){
    const url=new URL(location.href);
    const key=url.searchParams.get('area') || url.hash.slice(1);
    return Object.hasOwn(aliases,key)?aliases[key]:key;
  }
  function decorate(){
    for (const btn of [...entries(),...grid.querySelectorAll('a.gestao-nav-link')]) {
      if (btn.querySelector('.p-art')) continue;
      const key=keyOf(btn)||'nfc';
      let label=btn.querySelector('strong');
      if (!label) {
        label=document.createElement('strong');
        label.textContent=btn.textContent.trim();
        btn.replaceChildren(label);
      }
      btn.querySelector('.gestao-nav-icon')?.remove();
      btn.prepend(art(key));
    }
  }
  const subs=main.querySelectorAll(':scope > .kpis,:scope > .hero,:scope > .intro-card');
  let active='',restoring=false;
  if ('scrollRestoration' in history) history.scrollRestoration='manual';
  function valid(btn){
    const panel=btn && panelFor(keyOf(btn));
    return !!panel && !btn.disabled && !btn.hidden && !btn.classList.contains('hidden') && !panel.hidden && btn.style.display!=='none';
  }
  const locate=key=>entries().find(btn=>keyOf(btn)===key && valid(btn));
  function display(btn,focus){
    const key=btn?keyOf(btn):'';
    if (presence && active && active!==key) document.dispatchEvent(new Event('partner-leave-terminal'));
    active=key;
    body.classList.toggle('partner-detail',!!key);
    menu.toggleAttribute('data-partner-offstage',!!key);
    menu.inert=!!key;
    subs.forEach(el=>el.hidden=!!key);
    for(const tab of entries()) {
      tab.classList.toggle('active',tab===btn);
      if(tab===btn)tab.setAttribute('aria-current','page');else tab.removeAttribute('aria-current');
    }
    const panel=btn && panelFor(key);
    for(const item of panels())item.classList.toggle('active',item===panel);
    back.href=key?location.pathname:'./dashboard.html';
    back.querySelector('span').textContent=key?'Voltar ao menu':'Voltar ao portal';
    heading(key||kind,btn?btn.querySelector('strong').textContent:names[kind]);
    if (kind==='cursos' && key==='avaliacoes') document.dispatchEvent(new Event('partner-assessments'));
    if(focus){
      window.scrollTo({top:0,left:0,behavior:'instant'});
      title.focus({preventScroll:true});
    }
  }
  function visit(btn) {
    const url=new URL(location.href);
    url.hash='';
    url.searchParams.delete('aba');
    if(btn)url.searchParams.set('area',keyOf(btn));else url.searchParams.delete('area');
    if(url.href!==location.href) history.pushState(null,'',url);
    display(btn,true);
  }
  function restore(focus=true){
    const key=requested(),btn=locate(key);
    if(btn && location.hash){
      const url=new URL(location.href);
      url.hash='';url.searchParams.set('area',key);history.replaceState(history.state,'',url);
    }
    // Run the existing module's own selection handlers on direct and history visits.
    if(btn && active!==key) {
      restoring=true;
      try { btn.click(); } finally { restoring=false; }
    }
    display(btn,focus);
  }
  grid.addEventListener('click',event=>{
    const btn=event.target.closest('[data-tab],[data-gestao-tab]');
    if(!restoring && valid(btn)) visit(btn);
  });
  back.addEventListener('click',event=>{
    if(!active || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();visit(null);
  });
  window.addEventListener('popstate',()=>{
    if(body.classList.contains('pdv-open') && requested()!=='caixa'){
      $('pdvClose')?.click();
      if(body.classList.contains('pdv-open')){visit(locate('caixa'));return;}
    }
    restore();
  });
  // Additional tabs and restricted areas can become available after the profile loads.
  const refresh=()=>{
    decorate();
    const desired=locate(requested());
    if((desired?keyOf(desired):'')!==active) restore(false);
  };
  const availability=new MutationObserver(refresh);
  availability.observe(grid,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden','disabled']});
  for(const panel of panels())availability.observe(panel,{attributes:true,attributeFilter:['hidden']});
  if(school)new MutationObserver(()=>{if(!active)heading(kind,names[kind]);}).observe(school,{childList:true,subtree:true});
  decorate();
  restore(false);

  if (kind==='cursos') {
    document.addEventListener('partner-course-view',e=>{
      if(!['activities','new','grades'].includes(e.detail) || restoring || active!=='avaliacoes')return;
      const url=new URL(location.href);
      url.searchParams.set('aba',e.detail);
      if(url.href!==location.href)history.pushState(null,'',url);
      window.scrollTo({top:0,left:0,behavior:'instant'});
    });
  }
  if(schoolPage) {
    for(const id of ['studentsTable','teachersTable','linksTable']){
      const table=$(id)?.closest('table');
      if(!table)continue;
      table.classList.add('partner-records');
      const labelCells=()=>{
        const labels=[...table.querySelectorAll('thead th')].map(cell=>cell.textContent.trim());
        for(const row of table.tBodies[0].rows){
          [...row.cells].forEach((cell,i)=>cell.dataset.label=cell.colSpan===1?labels[i]||'':'');
        }
      };
      new MutationObserver(labelCells).observe(table,{subtree:true,childList:true});
      labelCells();
    }
  }
})();
