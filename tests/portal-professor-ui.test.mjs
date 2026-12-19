import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';
const read=path=>readFileSync(new URL('../portal-professor/'+path,import.meta.url),'utf8');
const turn=()=>new Promise(resolve=>setImmediate(resolve));
function setup(t,file='dashboard',suffix=''){
 const {window:w}=new JSDOM(read(file+'.html'),{url:'https://example.invalid/portal-professor/'+file+'.html'+suffix,runScripts:'outside-only'});
 t.after(()=>w.close());
 const d=w.document, $=id=>d.getElementById(id);
 w.matchMedia=()=>({matches:true,addEventListener(){}});
 w.scrollTo=({top})=>assert.equal(top,0);
 w.HTMLDialogElement.prototype.close=function(){this.open=false};
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true};
 for(const s of d.scripts)if(!s.src)new w.Function(s.textContent);
 assert.equal(d.querySelectorAll('main').length,1);
 w.eval(read('professor.js'));
 w.eval(read('../assets/portal-ui.js'));
 return {w,d,$,api:w.teacherPortal};
}
test('teacher pages keep drafts, selected student and browser history',async t=>{
 const {w,d,$,api}=setup(t);
 $('studentSelect').add(new w.Option('Aluno de teste','abc',true,true));
 api.ready();
 const field=$('planForm').elements.title;field.value='Atividade';
 const actions=d.querySelectorAll('.action-trigger');assert.equal(actions.length,10);
 const urls=new Set();
 for(const action of actions){
   action.click();
   assert.equal(d.querySelectorAll('.action-section.active').length,1);
   assert.equal(d.querySelector('.action-section.active').id,action.dataset.sectionTarget);
   assert.equal(d.activeElement,$('teacherTitle'));
   assert($('teacherHome').hidden && $('studentStats').hidden && $('actionHome').hasAttribute('data-partner-offstage'));
   assert.match(w.location.search,/^\?area=[a-z]+$/);urls.add(w.location.href);
   d.querySelector('.teacher-back').click();
   assert(!$('teacherHome').hidden);assert.equal(w.location.search,'');
 }
 assert.equal(urls.size,10);
 await new Promise(resolve=>{w.addEventListener('popstate',resolve,{once:true});w.history.back()});
 assert($('recordsSection').classList.contains('active'));
 assert.equal(field.value,'Atividade');assert.equal($('studentSelect').value,'abc');
});
test('login accepts only teacher pages and lessons, restores chosen section',t=>{
 const {w,d,api}=setup(t,'index','?area=frequencia');
 assert.equal(api.target(),'./dashboard.html?area=frequencia');
 d.querySelector('[data-mode="aulas-online"]').click();assert.equal(api.target(),'/aulas-online/');
 d.querySelector('[data-mode=portal]').click();assert.equal(api.target(),'./dashboard.html?area=frequencia');
 w.history.replaceState(null,'','?area=__proto__&next=//example.org');assert.equal(api.target(),'./dashboard.html');
 assert.equal(setup(t,'index','?next=/aulas-online/').api.target(),'/aulas-online/');
});
test('legacy URLs, delayed student data and disabled fields during a student switch',t=>{
 const {w,d,$,api}=setup(t,'dashboard','#savedPlansSection');
 assert.equal(w.location.search,'?area=planos');assert.equal(api.signIn(),'./index.html?area=planos');
 let opens=0;d.addEventListener('teacher-open',e=>{assert.equal(e.detail,'savedPlansSection');opens++});
 assert($('savedPlansSection').inert);
 $('studentSelect').add(new w.Option('Aluno de teste','a',true,true));api.ready();
 assert.equal(opens,1);assert(!$('savedPlansSection').inert);
 api.loading(true);assert($('savedPlansSection').inert);
 api.loading(false,true);assert($('savedPlansSection').inert);
 api.ready();assert.equal(opens,2);
});
test('drawer, planner and search reach the same ten tasks without administrative menus',async t=>{
 const {d,$,w}=setup(t,'dashboard','?area=materiais');
 const planner=setup(t,'planejador-ia');
 const links=[...planner.d.querySelectorAll('.portal-nav a[href*="?area="]')];
 assert.equal(links.length,10);
 for(const {d:doc} of [{d},planner]){
   assert(!doc.querySelector('.portal-sidebar a[href*="financeiro"]'));
   assert(doc.querySelector('.drawer-lessons img'));assert(doc.querySelector('.portal-nav .p-5'));
 }
 for(const link of links) {
   const button=[...d.querySelectorAll('.portal-context-link')].find(b=>b.textContent===link.textContent);
   assert(button);d.querySelector('[aria-controls=portal-shell-nav]').click();
   button.click();await turn();
   assert.equal(w.location.search,link.search);
   assert(!$('portal-shell-nav').open);
 }
 d.querySelector('.portal-search-trigger').click();
 const input=d.querySelector('.portal-command-input');input.value='frequencia';input.dispatchEvent(new w.Event('input'));
 d.querySelector('.portal-command-result').click();assert.equal(w.location.search,'?area=frequencia');
 d.querySelector('.portal-nav .p-home').click();assert(!$('teacherHome').hidden);
});
test('teacher dashboard loads with a simulated profile and renders a labeled attendance calendar',async t=>{
 const {w,d,$}=setup(t,'dashboard','?area=frequencia');
 w.INTEGRO_SUPABASE={url:'offline',anonKey:'test'};
 w.supabase={createClient:()=>({
   auth:{getSession:async()=>({data:{session:{user:{id:'1'}}}})},
   from(name){
     const q={data:name==='students'?[{id:'a',full_name:'Aluno A'},{id:'b',full_name:'Aluno B'}]:[]};
     for(const m of ['select','eq','order','limit','lte','gte'])q[m]=()=>q;
     q.single=()=>({data:{id:'1',full_name:'Professor Teste',role:'professor'}});
     return q;
   }
 })};
 w.eval(read('app.js'));
 await turn();
 assert.equal($('initials').textContent,'PT');
 assert(!$('attendanceSection').inert);
 assert(d.querySelectorAll('.calendar-day[aria-label]').length>=28);
 $('studentSelect').value='b';$('studentSelect').dispatchEvent(new w.Event('change'));
 assert($('attendanceSection').inert);await turn();
 assert.equal($('summaryStudent').textContent,'Aluno B');
 assert(!$('attendanceSection').inert);
});
