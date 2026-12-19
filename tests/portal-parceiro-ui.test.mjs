import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';
const read=path=>readFileSync(new URL('../portal/'+path,import.meta.url),'utf8');
const tick=()=>new Promise(done=>setImmediate(done));
function page(t,kind,suffix=''){
  const {window:w}=new JSDOM(read(kind+'.html'),{url:'https://example.invalid/portal/'+kind+'.html'+suffix,runScripts:'outside-only'});
  const d=w.document;
  t.after(()=>w.close());
  w.matchMedia=()=>({matches:true,addEventListener(){}});
  w.scrollTo=({top})=>{assert.equal(top,0)};
  w.HTMLDialogElement.prototype.close=function(){this.open=false};
  w.HTMLDialogElement.prototype.showModal=function(){this.open=true};
  const controls=[...d.querySelectorAll('input,select,textarea,form')];
  w.eval(read('../assets/portal-ui.js'));
  w.eval(read('parceiro.js'));
  assert(controls.every(el=>el.isConnected));
  return {w,d,$:id=>d.getElementById(id)};
}
for(const kind of ['financeiro','cursos','gestao-escolar','presenca-facial']){
  test(kind+' opens each available task on its own page, keeps forms and restores browser history',async t=>{
    const {w,d}=page(t,kind);
    const selector='main>.panel.active,main>.tab-panel.active,.gestao-panel.active';
    const nav=d.querySelector('.partner-tools a');
    const controls=[...d.querySelectorAll('main [data-gestao-tab], main [data-tab]')].filter(t=>!t.hidden);
    assert(controls.length>=5);assert(!d.querySelector(selector));
    const field=d.querySelector('main input:not([type]),main input[type=text],main textarea');
    if(field)field.value='Texto de teste';
    for(const tab of controls){
      tab.querySelector('strong').click();
      assert.equal(d.querySelectorAll(selector).length,1);
      const key=tab.dataset.tab||tab.dataset.gestaoTab;
      assert.equal(d.querySelector(selector).id,(kind==='presenca-facial'?'panel-':'')+key);
      assert.equal(w.location.search,'?area='+key);
      assert(d.querySelector('[data-partner-offstage]'));
      assert.equal(nav.textContent,'Voltar ao menu');
      nav.click();
      assert.equal(w.location.search,'');
      assert(!d.querySelector(selector));assert(!d.querySelector('[data-partner-offstage]'));
    }
    await new Promise(done=>{w.addEventListener('popstate',done,{once:true});w.history.back()});
    assert(d.querySelector(selector));
    if(field)assert.equal(field.value,'Texto de teste');
  });
}
test('private area stays closed until controls are authorized and closes if revoked',async t=>{
  const {d,$}=page(t,'gestao-escolar','?area=painel-uso-api');
  assert(!d.querySelector('.partner-detail'));
  $('apiUsageLink').hidden=false;await tick();assert(!d.querySelector('.partner-detail'));
  $('painel-uso-api').hidden=false;await tick();assert(d.querySelector('.partner-detail'));
  $('apiUsageLink').hidden=true;await tick();assert(!d.querySelector('.partner-detail'));
});
test('legacy shortcuts reach the right forms, including grades and NFC',t=>{
  for(const [kind,anchor,id] of [['gestao-escolar','alunos','painel-aluno'],['financeiro','frente-caixa','caixa'],['cursos','avaliacoes','avaliacoes'],['presenca-facial','nfc','panel-nfc']]){
    const {w,$}=page(t,kind,'#'+anchor);
    assert($(id).classList.contains('active'));assert.equal(w.location.hash,'');
  }
});
test('dashboard links preserve role gates, shortcuts and school navigation',t=>{
  const {d,$}=page(t,'dashboard');
  assert($('boxManagementCard').hidden);
  assert([...d.querySelectorAll('[data-etelvina-survey]')].every(el=>el.hidden));
  assert(d.querySelector('.class-link').pathname==='/aulas-online/');
  assert(d.querySelector('a[href*="area=painel-aluno"]'));
  assert(d.querySelector('a[href*="area=matriculas"]'));
  $('account-trigger').click();assert($('family-account').open);
});
test('login restores partner page after toggling lessons and only permits allowed destinations',t=>{
  const {w,d}=page(t,'index','?next=%2Fportal%2Fcursos.html%3Farea%3Davaliacoes%26aba%3Dgrades');
  const target=w.eval('('+read('app.js').split('function safePostLoginTarget()')[1].split('function translateRole')[0].replace(/^\s*\{/,'function(){')+')');
  assert.equal(target(),'/portal/cursos.html?area=avaliacoes&aba=grades');
  d.querySelector('[data-mode="aulas-online"]').click();
  assert.equal(target(),'/aulas-online/');
  d.querySelector('[data-mode="portal"]').click();
  assert.equal(target(),'/portal/cursos.html?area=avaliacoes&aba=grades');
  w.history.replaceState(null,'','?next=https://example.org');
  assert.equal(target(),'./dashboard.html');
});
test('dynamically loaded monthly calculator gets its own route and decorative icon',async t=>{
  const {w,d}=page(t,'financeiro','?area=calculadora-mensalidades');
  const tab=d.createElement('button');tab.dataset.tab='calculadora-mensalidades';tab.textContent='Calculadora';
  const panel=d.createElement('section');panel.className='panel';panel.id=tab.dataset.tab;
  d.querySelector('.tabs').append(tab);d.querySelector('main').append(panel);await tick();
  assert(tab.querySelector('.p-art'));assert(panel.classList.contains('active'));
  assert.equal(w.location.search,'?area=calculadora-mensalidades');
});
test('grade pages keep the selected assessment view through back navigation',async t=>{
  const {w,d}=page(t,'cursos','?area=avaliacoes');
  d.dispatchEvent(new w.CustomEvent('partner-course-view',{detail:'grades'}));
  assert.equal(w.location.search,'?area=avaliacoes&aba=grades');
  d.querySelector('main [data-tab="matriculas"]').click();
  assert.equal(w.location.search,'?area=matriculas');
  await new Promise(done=>{w.addEventListener('popstate',done,{once:true});w.history.back()});
  assert.equal(w.location.search,'?area=avaliacoes&aba=grades');
  assert(d.querySelector('#avaliacoes.active'));
});
test('mobile partner drawer highlights lessons, keeps the active page, and avoids duplicated search destinations',t=>{
  const {d}=page(t,'dashboard');
  d.querySelector('[aria-controls="portal-shell-nav"]').click();
  const drawer=d.querySelector('.portal-sidebar');
  assert(drawer.open);
  assert.equal(drawer.querySelector('.portal-nav a').pathname,'/aulas-online/');
  assert(drawer.querySelector('.drawer-lessons img'));
  assert(drawer.querySelector('[aria-current="page"] .p-home'));
  for(const id of [0,1,2,3])assert(drawer.querySelector('.portal-nav .p-'+id));
  drawer.querySelector('.portal-search-trigger').click();
  assert(!drawer.open);
  assert(d.querySelector('.portal-command-dialog').open);
  assert.equal(d.querySelectorAll('.portal-command-result .p-1').length,2); // presence and terminal
  assert.equal(d.querySelectorAll('.portal-command-result .drawer-thumb').length,1);
});
test('restricted drawer links mirror the dashboard cards only while authorized',async t=>{
  const {d}=page(t,'dashboard');
  for (const id of ['#boxManagementCard','a[href*="pesquisa-satisfacao/resultados"]']){
    const card=d.querySelector('main '+id);
    const count=()=>[...d.querySelectorAll('.portal-nav a')].filter(a=>a.href===card.href).length;
    assert.equal(count(),0);
    card.hidden=false;await tick();assert.equal(count(),1);
    card.hidden=true;await tick();assert.equal(count(),0);
  }
});
test('partner drawer opens a task, closes on mobile, and updates selected task and art',async t=>{
  const {w,d}=page(t,'gestao-escolar','?area=painel-aluno');
  await tick();
  d.querySelector('[aria-controls="portal-shell-nav"]').click();
  const task=d.querySelector('.portal-context-link .p-5');
  assert(task);
  task.click();await tick();
  assert(!d.querySelector('.portal-sidebar').open);
  assert.equal(w.location.search,'?area=painel-professor');
  assert(d.querySelector('.portal-context-link[aria-pressed="true"] .p-5'));
  assert.equal(d.activeElement,d.querySelector('.partner-banner h1'));
});
