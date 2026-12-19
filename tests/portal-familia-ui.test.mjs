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
  const app=w.eval('(function(){'+script+';return {handleDashboardPage, familyLoginDestination,updateClassSummary,state,supabase,renderMaterials,renderAttendance}})()');
  return {w,d,$,app,resolve,rows};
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
    assert.equal(w.location.search,'?area='+tab.dataset.familyTab);
    assert($('atalhos').hidden && d.querySelector('.class-hero').hidden && d.querySelector('.student-card').hidden);
    assert.equal($('section-title').textContent,tab.querySelector('strong').textContent);
    assert(!d.querySelector('.family-single-view').dataset.scrolled);
    $('back-menu').click();
    assert(!$('atalhos').hidden && d.querySelector('.family-single-view').hidden);
    assert.equal(w.location.search,'');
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

test('standalone course pages support browser back, direct links, drawer and login redirect',async t=>{
  const path='?area=courses-online&aba=online';
  const {d,w,$,app,rows}=fixture(t,'dashboard.html'+path);
  rows.course_enrollments=[{id:'e',class_id:'c',course_id:'k'}];
  rows.courses=[{id:'k',name:'Leitura'}];
  rows.course_modules=[{id:'m',name:'Fábulas',course_id:'k'}];
  rows.course_assessments=[{class_id:'c',id:'exam',module_id:'m',title:'Teste'}];
  rows.course_grades=[{enrollment_id:'e',assessment_id:'exam',score:0}];
  rows.course_lessons=[{class_id:'c',title:'Atividade especial'}];
  await app.handleDashboardPage();await settle();
  assert.match($('cursoOnlineDados').textContent,/Atividade especial/);
  assert.equal(fixture(t,'index.html'+path).app.familyLoginDestination(),'./dashboard.html'+path);
  for(const [key,expected] of [['componentes',/Fábulas/],['notas',/0,0/]]){
    d.querySelector('[data-curso-subtab="'+key+'"]').click();
    assert.equal(d.querySelectorAll('[data-curso-panel]:not([hidden])').length,1);
    assert.match(d.querySelector('[data-curso-panel]:not([hidden])').textContent,expected);
    assert(w.location.search.endsWith('aba='+key));
  }
  await new Promise(done=>{w.addEventListener('popstate',done,{once:true});w.history.back()});
  assert(w.location.search.endsWith('aba=componentes'));
  assert(!d.querySelector('[data-curso-panel=componentes]').hidden);
  d.querySelector('[data-family-page=materials]').click();
  assert.equal(w.location.search,'?area=materials');
  assert(!$('materials').hidden && $('courses-online').hidden && $('atalhos').hidden);
});
test('materials search, order, open and download use the matching file',async t=>{
  const {w,d,$,app}=fixture(t,'dashboard.html?area=materials');
  await app.handleDashboardPage();
  const calls=[];
  app.supabase.storage={from:()=>({createSignedUrl:async(...args)=>{calls.push(args);return {data:{signedUrl:'https://example.invalid/material'}}}})};
  w.open=()=>{};
  w.HTMLAnchorElement.prototype.click=function(){assert.equal(this.download,'abc.pdf')};
  app.renderMaterials([{title:'Zoologia',category:'PDF',file_path:'z.pdf'},{title:'Álgebra',category:'PDF',file_path:'abc.pdf'}]);
  $('file-order').value='name';$('file-order').dispatchEvent(new w.Event('change'));
  assert.equal(d.querySelector('.resource h3').textContent,'Álgebra');
  $('material-filter').value='algebra';$('material-filter').dispatchEvent(new w.Event('input'));
  assert.equal(d.querySelectorAll('.resource').length,1);
  d.querySelector('.open-material').click();d.querySelector('.download-material').click();await settle();
  assert.equal(calls[0][0],'abc.pdf');assert.equal(calls[1][2].download,'abc.pdf');
  assert(d.querySelector('.download-material svg'));
});
test('monthly records and notes are shown, missing data is not marked as an absence',async t=>{
 const {d,$,app}=fixture(t,'dashboard.html?area=attendance');await app.handleDashboardPage();
 const before=$('family-attendance-month').value;
 d.querySelector('[data-step="-1"]').click();await settle();assert.notEqual($('family-attendance-month').value,before);
 d.querySelector('[data-step="1"]').click();await settle();assert.equal($('family-attendance-month').value,before);
 app.renderAttendance([],[{attendance_date:before+'-01',status:'presente'},{attendance_date:before+'-02',status:'justificada',notes:'Prova'}]);
 assert.deepEqual([...d.querySelectorAll('#attendance-totals b')].map(b=>b.textContent),['1','0','1']);
 assert.match($('attendance-list').textContent,/Prova/);
});
