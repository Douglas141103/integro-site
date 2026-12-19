import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';

const read = file => readFileSync(new URL('../portal-familia/'+file,import.meta.url),'utf8');
const settle = () => new Promise(resolve=>setImmediate(resolve));
function fixture(t,path='dashboard.html'){
  const page=path.split(/[?#]/)[0];
  const dom=new JSDOM(read(page),{url:'https://example.invalid/portal-familia/'+path,runScripts:'outside-only'});
  const w=dom.window,d=w.document,$=id=>d.getElementById(id);
  t.after(()=>w.close());
  w.scrollTo=()=>{};
  w.matchMedia=()=>({matches:true,addEventListener(){}});
  w.HTMLElement.prototype.scrollIntoView=function(){this.dataset.scrolled='true'};
  w.HTMLDialogElement.prototype.close=function(){this.open=false};
  w.HTMLDialogElement.prototype.showModal=function(){this.open=true};
  w.requestAnimationFrame=fn=>fn();
  w.eval(read('../assets/portal-ui.js'));
  w.eval(read('familia.js'));
  w.eval(read('cursos-familia-aviso.js').replace('const mod = await import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm");','const mod={createClient:window.createClient};'));
  const script=read('app.js').replace(/^import .*;$/gm,'').split("if (page === 'index.html'")[0];
  w.INTEGRO_SUPABASE={url:'https://example.invalid',anonKey:'mock'};
  let resolve;
  const agenda=new Promise(r=>resolve=r);
  const rows={profiles:{id:'parent',role:'responsavel',full_name:'Conta teste'},student_guardians:[{student_id:'s1'},{student_id:'s2'}],
    students:[{id:'s1',full_name:'Aluno A',active:true},{id:'s2',full_name:'Aluno B',active:false}]};
  w.createClient=()=>({
    auth:{getSession:async()=>({data:{session:{user:{id:'parent'}}}})},
    from(table){
      const result={data:rows[table]||[],error:null};
      for(const method of ['select','ilike','eq','gte','lte','in','order','or','single','limit'])result[method]=()=>result;
      return result;
    },
    rpc:()=>agenda
  });
  const app=w.eval('(function(){'+script+';return {handleDashboardPage, familyLoginDestination,updateClassSummary,state,supabase}})()');
  return {w,d,$,app,resolve};
}
test('featured class, eight visual shortcuts and no forced panel on first visit',async t=>{
  const {w,d,$,app}=fixture(t);
  await app.handleDashboardPage();
  assert.equal(d.querySelector('.class-link').pathname,'/aulas-online/');
  assert.equal(d.querySelectorAll('.family-section-buttons .family-nav-icon').length,8);
  assert.equal(d.querySelectorAll('[data-family-tab]').length,7);
  assert(!d.querySelector('.family-section-panel.active'));
  assert.equal(w.location.hash,'');
  assert.equal($('initials').textContent,'CT');
  $('account-trigger').click();assert($('family-account').open);$('family-account').close();
  for(const tab of d.querySelectorAll('[data-family-tab]')){
    tab.click();await settle();if(tab.dataset.familyTab==='courses-online')assert.match($("cursoNotasDados").textContent,/Nenhum curso/);
    assert.equal(d.querySelectorAll('.family-section-panel.active').length,1);
    assert.equal(d.querySelector('.family-section-panel.active').id,tab.dataset.familyTab);
    assert.equal(w.location.hash,'#'+tab.dataset.familyTab);
    $('back-menu').click();
    assert.equal(w.location.hash,'');
  }
  assert.equal(d.querySelectorAll('#courses-online').length,1);
  assert.equal(d.querySelectorAll('[data-curso-subtab]').length,3);
});
test('login destination is restricted and direct links to sections work',t=>{
  const {d,app}=fixture(t,'index.html?next=https://example.org');
  assert.equal(app.familyLoginDestination(),'./dashboard.html');
  d.querySelector('[data-mode="aulas-online"]').click();
  assert.equal(app.familyLoginDestination(),'/aulas-online/');
  assert.match(d.getElementById('login-button').textContent,/Entrar nas aulas/);
  assert.equal(fixture(t,'index.html?next=integro-box').app.familyLoginDestination(),'/integro-box/jogar.html');
  assert.equal(fixture(t,'dashboard.html#attendance').d.querySelector('.family-section-panel.active').id,'attendance');
});
test('online agenda only reports the current student and prefers open rooms',async t=>{
  const {app,$,resolve}=fixture(t);
  await app.handleDashboardPage();
  const future=new Date(Date.now()+3600000).toISOString(),past=new Date(Date.now()-7200000).toISOString();
  const group=(id,title,status='live',ends_at=future)=>({students:[{id}],active:true,lessons:[{title,status,starts_at:future,ends_at}]});
  resolve({data:{classes:[group('s2','Outra turma'),group('s1','Aula passada','live',past),group('s1','Cancelada','cancelled'),group('s1','Próxima','scheduled'),group('s1','Ciências')]}});
  await settle();
  assert.equal($('class-summary').textContent,'Sala aberta · Ciências');
  app.supabase.rpc=async()=>({data:{classes:[group('s1','Ciências','scheduled')]}});
  await app.updateClassSummary();assert.match($('class-summary').textContent,/Próxima aula/);
  app.supabase.rpc=async()=>({error:new Error('offline')});
  await app.updateClassSummary();assert.match($('class-summary').textContent,/Confira os horários/);
});
test('rapid student switches cannot mix room notices, panel labels or message drafts',async t=>{
  const {w,$,app,resolve}=fixture(t);
  await app.handleDashboardPage();
  const select=$('student-selector');
  const change=async value=>{select.value=value;select.dispatchEvent(new w.Event('change',{bubbles:true}));await settle()};
  $('message-text').value='rascunho para A';
  app.supabase.rpc=async()=>({data:{classes:[]}});
  await change('s2');
  assert.equal($('message-text').value,'');
  assert.equal($('panel-student').textContent,'Aluno B');
  resolve({data:{classes:[{active:true,students:[{id:'s1'}],lessons:[{title:'Antiga',status:'live',ends_at:new Date(Date.now()+10000).toISOString()}]}]}});
  await settle();
  assert(!/Antiga/.test($('class-summary').textContent));
  await change('s1');
  assert.equal($('message-text').value,'rascunho para A');
  assert.equal($('attendance-count').textContent,'0');
});
