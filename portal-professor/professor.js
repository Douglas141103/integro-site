// Presentation and history only. The dashboard retains its own access and student checks.
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const routes = {
    frequencia:'attendanceSection', materiais:'materialSection', comunicados:'announcementSection',
    recados:'messageSection', semanal:'aiWeeklyPlanSection', plano:'planSection', planos:'savedPlansSection',
    perfil:'profileSection', evolucao:'progressSection', registros:'recordsSection'
  };
  const slug = id => Object.keys(routes).find(key => routes[key] === id);
  const valid = key => Object.hasOwn(routes, key) ? key : slug(key);
  const current = () => valid(new URLSearchParams(location.search).get('area') || location.hash.slice(1));
  const online = '/aulas-online/';
  const dashboard = key => './dashboard.html' + (key ? '?area=' + key : '');

  if ($('login-form')) {
    const params = new URLSearchParams(location.search);
    let lessons = [online,'aulas-online'].includes(params.get('next'));
    const buttons = document.querySelectorAll('.login-modes button');
    const loginLabel = () => lessons ? 'Entrar nas aulas' : 'Entrar no portal';
    function update() {
      for (const b of buttons) b.setAttribute('aria-pressed',String((b.dataset.mode==='aulas-online')===lessons));
      $('login-button').querySelector('span').textContent=loginLabel();
    }
    for(const b of buttons) b.addEventListener('click',()=>{
      lessons = b.dataset.mode === 'aulas-online';
      const url = new URL(location.href);
      if (lessons) url.searchParams.set('next',online); else url.searchParams.delete('next');
      history.replaceState(history.state,'',url);
      update();
    });
    update();
    window.teacherPortal = {loginLabel,target:()=>lessons ? online : dashboard(current())};
    return;
  }

  const account = $('family-account');
  $('account-trigger').addEventListener('click',()=>account.showModal());
  account.addEventListener('click',e=>{
    if(e.target!==account)return;
    const box=account.getBoundingClientRect();
    if(e.clientX<box.left || e.clientX>box.right || e.clientY<box.top || e.clientY>box.bottom) account.close();
  });
  const user = $('welcomeName');
  if(!user){
    $('user-chip').textContent='Portal do Professor';
    // The standalone planner has no student forms to trigger. Link back to the same pages.
    const shortcuts = [
      ['frequencia','Frequência','calendar'],['materiais','Materiais','folder'],
      ['comunicados','Comunicados','notice'],['recados','Recados','message'],
      ['semanal','Plano semanal com IA',7],['plano','Plano de estudo','book'],
      ['planos','Planos salvos',8],['perfil','Perfil pedagógico',4],
      ['evolucao','Evolução','chart'],['registros','Registros',2]
    ];
    window.teacherPortal={links:shortcuts.map(([key,label,art])=>[dashboard(key),label,'teacher-'+art])};
    return;
  }
  function profile() {
    const name=user.textContent.trim();
    $('user-chip').textContent=name;
    const parts=name.split(/\s+/);
    if(name && !/^(Carregando|Erro)/.test(name)) $('initials').textContent=(parts[0][0]+(parts.length>1?parts.at(-1)[0]:'')).toUpperCase();
  }
  new MutationObserver(profile).observe(user,{childList:true,subtree:true,characterData:true});
  profile();

  const menu=$('actionHome'), panels=document.querySelectorAll('.action-section');
  const actions=[...menu.querySelectorAll('[data-section-target]')];
  const title=$('teacherTitle');
  const notify = id => document.dispatchEvent(new CustomEvent('teacher-open',{detail:id}));
  let ready=false;
  function loading(busy, error=false){
    const usable=!busy && !error && !!$('studentSelect').value;
    for(const panel of panels)if(panel!==menu)panel.inert=!usable;
    const status=$('studentLoading');
    status.textContent=busy?'Carregando dados do aluno…':error?'Não foi possível carregar os dados. Recarregue a página.':usable?'':'Nenhum aluno disponível para esta tarefa.';
    status.hidden=usable;
    ready=usable;
  }
  loading(true);
  function display(id,focus){
    const trigger=actions.find(a=>a.dataset.sectionTarget===id);
    const detail=!!trigger;
    if(!detail)id='actionHome';
    menu.toggleAttribute('data-partner-offstage',detail);
    $('teacherHome').hidden=$('studentStats').hidden=detail;
    $('teacherTask').hidden=!detail;
    for(const panel of panels)panel.classList.toggle('active',panel.id===id);
    for(const btn of actions)btn.classList.toggle('active',btn===trigger);
    if(detail){
      title.textContent=trigger.querySelector('strong').textContent;
      $('teacherTask').querySelector('.p-art').className=trigger.querySelector('.p-art').className;
    }
    document.title=(detail?title.textContent+' | ':'')+'Portal do Professor | INTEGRO';
    if(ready && detail)notify(id);
    if(focus){
      window.scrollTo({top:0,left:0,behavior:'instant'});
      (detail?title:user).focus({preventScroll:true});
    }
  }
  function open(id){
    const key=slug(id),url=new URL(location.href);
    url.hash='';
    if(key)url.searchParams.set('area',key);else url.searchParams.delete('area');
    if(url.href!==location.href)history.pushState(null,'',url);
    display(id,true);
  }
  function restore(focus){
    const key=current();
    if(key && location.hash){
      const url=new URL(location.href);
      url.hash='';url.searchParams.set('area',key);history.replaceState(history.state,'',url);
    }
    display(routes[key],focus);
  }
  user.tabIndex=-1;
  if('scrollRestoration' in history)history.scrollRestoration='manual';
  for (const btn of actions) btn.addEventListener('click',()=>open(btn.dataset.sectionTarget));
  document.querySelector('.teacher-back').addEventListener('click',e=>{
    if(e.ctrlKey || e.shiftKey || e.altKey || e.metaKey)return;
    e.preventDefault();open('actionHome');
  });
  window.addEventListener('popstate',()=>restore(true));
  window.teacherPortal={
    open,
    signIn:()=> './index.html'+(current()?'?area='+current():''),
    loading,
    ready(){
      loading(false);
      const panel=document.querySelector('.action-section.active');
      if(panel && panel!==menu)notify(panel.id);
    }
  };
  restore(false);
})();
