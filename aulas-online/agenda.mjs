import {hasFilm} from './fracao.mjs?v=20261228-mmc1';
import {waitingArt} from './transmissao.mjs?v=20261228-manaus1';
import {soundButton} from './sons-da-aula.mjs?v=20261228-manaus1';
const escapeHtml=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const fullDate=new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Manaus',weekday:'short',day:'numeric',month:'long',year:'numeric'});
const compactDate=new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Manaus',day:'2-digit',month:'2-digit',year:'numeric'});
const shortMonth=new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Manaus',month:'short'});
const clock=new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Manaus',hourCycle:'h23',hour:'2-digit',minute:'2-digit'});
const roomGrace=30*60*1000;
const staffRoles=new Set(['integro_admin','professor']);

function localInput(time){
 // datetime-local is a wall time. Manaus observes UTC−04 year-round.
 return new Date(time-4*3600000).toISOString().slice(0,16);
}
function studentOptions(students){
 return students.map(s=>`<option value="${escapeHtml(s.id)}">${escapeHtml(s.name)}</option>`).join('');
}
function classify(group,lesson,now){
 if(lesson.status==='cancelled')return 'cancelled';
 if(lesson.status==='ended')return 'ended';
 if(!group.active)return 'archived';
 if(now>Date.parse(lesson.ends_at)+roomGrace)return 'past';
 return lesson.status==='live'?'live':'scheduled';
}
export function nextAgendaChange(classes,now=Date.now()){
 let next=Date.parse(localInput(now).slice(0,10)+'T00:00:00-04:00')+86400000;
 for(const group of classes){
  if(!group.active)continue;
  for(const lesson of group.lessons){
   if(!['scheduled','live'].includes(lesson.status))continue;
   for(const time of [Date.parse(lesson.starts_at)-15*60000,Date.parse(lesson.starts_at),Date.parse(lesson.ends_at)+roomGrace+1]){
    if(time>now&&time<next)next=time;
   }
  }
 }
 return next;
}
const statusNames={scheduled:'Agendada',live:'Sala aberta',ended:'Encerrada',cancelled:'Cancelada',archived:'Turma arquivada',past:'Horário encerrado'};
function pill(kind){
 const tone=kind==='live'?' is-live':kind==='scheduled'?'':' is-ended';
 return `<span class="agenda-pill${tone}">${statusNames[kind]}</span>`;
}
function dateText(lesson){
 const start=new Date(lesson.starts_at),end=new Date(lesson.ends_at);
 const ending=compactDate.format(start)===compactDate.format(end)?'às '+clock.format(end):'a '+compactDate.format(end)+' às '+clock.format(end);
 return `${fullDate.format(start)} · ${clock.format(start)} ${ending} (Manaus)`;
}
function classText(group){
 const parts=[group.title,group.teacher_name&&'Prof. '+group.teacher_name];
 if(!group.can_manage&&group.students.length===1)parts.push(group.students[0].name);
 return parts.filter(Boolean).map(escapeHtml).join(' · ');
}
function entryControl({group,lesson,kind},online){
 const id=escapeHtml(lesson.id);
 if(kind!=='live'&&kind!=='scheduled')return '';
 if(group.can_manage){
  return `<button type="button" data-action="start" data-room-ready data-lesson="${id}" ${online?'':'disabled'}>${kind==='live'?'Entrar na sala':'Abrir sala'}</button>`;
 }
 const students=group.students;
 if(!students.length)return '';
 const picker=students.length===1
  ?`<input type="hidden" data-join-student="${id}" value="${escapeHtml(students[0].id)}">`
  :`<label>Aluno<select data-join-student="${id}" aria-label="Aluno que entrará na aula ${escapeHtml(lesson.title)}">${studentOptions(students)}</select></label>`;
 const live=kind==='live';
 return `${picker}<button type="button" data-action="join" ${live?'data-room-ready':''} data-lesson="${id}" ${online&&live?'':'disabled'}>${live?'Entrar na aula':'Aguardando professor'}</button>`;
}
function notebook(entry,label,style='secondary'){
 return `<button type="button" class="${style}" data-action="deliveries" data-lesson="${escapeHtml(entry.lesson.id)}">${label}</button>`;
}
function lessonActions(entry,online){
 const {group,lesson}=entry;
 let more='';
 if(group.can_manage&&['live','scheduled'].includes(lesson.status)){
  const live=lesson.status==='live',id=escapeHtml(lesson.id);
  more=`<details class="lesson-options"><summary>Opções</summary><button type="button" class="secondary" data-action="${live?'end':'cancel'}" data-lesson="${id}">${live?'Encerrar aula':'Cancelar encontro'}</button></details>`;
 }
 return entryControl(entry,online)+notebook(entry,'Caderno')+more;
}
function featured(entry,online,now){
 const {group,lesson,kind}=entry;
 const label=kind==='live'?'Sala aberta':Date.parse(lesson.starts_at)<=now?'Aula deste horário':'Próxima aula';
 return `<article class="lesson featured-lesson ${kind==='live'?'is-live':'is-upcoming'}" data-class="${escapeHtml(group.id)}">
  <p class="featured-kicker">${label}</p><h3 class="featured-title">${escapeHtml(lesson.title)}</h3>
  <p class="featured-meta">${classText(group)}</p><p class="featured-meta"><time datetime="${escapeHtml(lesson.starts_at)}">${dateText(lesson)}</time></p>
  ${((!group.can_manage&&kind==='scheduled')||(hasFilm(lesson.id)&&['scheduled','live'].includes(kind)&&Date.parse(lesson.starts_at)-now<=15*60000&&now<=Date.parse(lesson.starts_at)+30*60000))?`<details class="tx-preview" ${Date.parse(lesson.starts_at)-now<=15*60000?'open':''}><summary>Tela de espera</summary><div class="tx-lobby"${hasFilm(lesson.id)?' data-mmc="1"':''}>${waitingArt()}${soundButton()}</div></details>`:''}
  <div class="featured-actions actions">${lessonActions(entry,online)}</div>
  <p class="featured-meta">${group.can_manage
   ?'Use a mesma conta em até três dispositivos. Mantenha o áudio em apenas um.'
   :'Cada aluno pode usar até dois dispositivos. Para enviar fotos pelo celular, abra Caderno sem sair da aula no notebook.'}</p></article>`;
}
function lessonRow(entry,online){
 const {group,lesson,kind}=entry,start=new Date(lesson.starts_at);
 return `<article class="lesson agenda-row" data-class="${escapeHtml(group.id)}">
  <div class="agenda-date" aria-hidden="true"><span class="agenda-day">${Number(localInput(start.getTime()).slice(8,10))}</span><span class="agenda-month">${shortMonth.format(start).replace('.','')}</span></div>
  <div class="agenda-row-body">${pill(kind)}<h4>${escapeHtml(lesson.title)}</h4><p class="agenda-meta">${classText(group)}</p>
  <p class="agenda-meta"><time datetime="${escapeHtml(lesson.starts_at)}">${dateText(lesson)}</time></p></div>
  <div class="agenda-row-actions actions">${lessonActions(entry,online)}</div></article>`;
}
function lessonList(title,entries,online){
 if(!entries.length)return '';
 return `<section class="agenda-card"><div class="agenda-card-head"><h3>${title}</h3></div>
  <div class="agenda-list">${entries.map(e=>lessonRow(e,online)).join('')}</div></section>`;
}
const viewLink=(view,label)=>`<button type="button" class="agenda-link" data-open-view="${view}">${label}</button>`;
function empty(title,message,action=''){
 return `<section class="agenda-card agenda-empty"><h3>${title}</h3><p>${message}</p>${action}</section>`;
}
function classTools(group,options,now){
 const full=group.enrolled_count>=4;
 const enrolled=new Set(group.students.map(s=>s.id));
 const candidates=(options?.students??[]).filter(s=>!enrolled.has(s.id));
 return `<details data-class-tools><summary>Organizar turma e agendar aula</summary>
  <form class="form-grid" data-form="enroll"><label>Matricular aluno<select name="student_id" required ${full||!candidates.length?'disabled':''}>
  <option value="">${full?'Turma completa':candidates.length?'Selecione o aluno':'Nenhum aluno disponível'}</option>${studentOptions(candidates)}</select></label>
  <button ${full||!candidates.length?'disabled':''}>Matricular na turma</button></form>
  <form class="form-grid" data-form="lesson"><label class="wide">Tema do encontro<input name="title" maxlength="160" required></label>
  <label>Início (Manaus)<input name="starts_at" type="datetime-local" value="${localInput(now+600000)}" required></label>
  <label>Fim (Manaus)<input name="ends_at" type="datetime-local" value="${localInput(now+600000+5400000)}" required></label><button>Agendar encontro</button></form>
  <button type="button" class="secondary" data-action="archive">Arquivar turma</button></details>`;
}
function classCard(group,options,now){
 const manage=group.can_manage&&group.active;
 const roster=group.students.map(student=>`<span>${escapeHtml(student.name)}${manage?` <button type="button" aria-label="Retirar ${escapeHtml(student.name)} da turma" data-action="unenroll" data-student="${escapeHtml(student.id)}">×</button>`:''}</span>`).join('');
 return `<article class="card class-card" data-class="${escapeHtml(group.id)}"><div class="class-head"><div><h3>${escapeHtml(group.title)}</h3>
 <p class="muted">Professor(a) · ${escapeHtml(group.teacher_name)}</p></div>${group.can_manage?`<span class="agenda-pill">${Number(group.enrolled_count)||0}/4 alunos</span>`:''}</div>
 <div class="roster">${roster||'<p class="agenda-meta">Nenhum aluno matriculado.</p>'}</div>
 ${manage?classTools(group,options,now):''}</article>`;
}
function classesView(classes,options,staff,now){
 if(!classes.length)return empty(staff?'Nenhuma turma cadastrada':'Nenhuma turma vinculada',
  staff?'Crie uma turma para matricular alunos e agendar o primeiro encontro.':'As turmas aparecem aqui quando o Instituto matricula um aluno vinculado à sua conta.');
 return [true,false].map(active=>{
  const groups=classes.filter(c=>Boolean(c.active)===active);
  if(!groups.length)return '';
  return `<section class="agenda-class-group"><h3 class="agenda-group-title">${active?'Turmas ativas':'Turmas arquivadas'}</h3>
   ${groups.map(c=>classCard(c,options,now)).join('')}</section>`;
 }).join('');
}
function recentNotebooks(entries,staff,now){
 const recent=entries.filter(e=>e.kind!=='cancelled'&&Date.parse(e.lesson.starts_at)<=now).slice(0,3);
 if(!recent.length)return '';
 return `<section class="agenda-card"><div class="agenda-card-head"><h3>Cadernos recentes</h3></div>
 ${recent.map(entry=>`<div class="agenda-notebook" data-class="${escapeHtml(entry.group.id)}"><strong>${escapeHtml(entry.lesson.title)}</strong>
 <p class="agenda-meta">${escapeHtml(entry.group.title)} · ${compactDate.format(new Date(entry.lesson.starts_at))}</p>
 ${notebook(entry,staff?'Ver atividades':'Abrir caderno','agenda-link')}</div>`).join('')}</section>`;
}
export function renderAgenda({classes,options,role,online,view='agenda',now=Date.now()}){
 const staff=staffRoles.has(role);
 if(view==='classes')return classesView(classes,options,staff,now);
 const entries=classes.flatMap(group=>group.lessons.map(lesson=>({group,lesson,kind:classify(group,lesson,now)})));
 entries.sort((a,b)=>Date.parse(a.lesson.starts_at)-Date.parse(b.lesson.starts_at));
 const live=entries.filter(e=>e.kind==='live'),scheduled=entries.filter(e=>e.kind==='scheduled');
 const history=entries.filter(e=>e.kind!=='live'&&e.kind!=='scheduled').reverse();
 if(view==='history'){
  if(!history.length)return empty('Nenhum encontro no histórico','Os encontros encerrados, cancelados ou com horário finalizado aparecerão aqui.');
  const months=new Map();
  for(const entry of history){
   const label=new Date(entry.lesson.starts_at).toLocaleDateString('pt-BR',{timeZone:'America/Manaus',month:'long',year:'numeric'});
   if(!months.has(label))months.set(label,[]);
   months.get(label).push(entry);
  }
  return Array.from(months,([label,events])=>lessonList(label.charAt(0).toUpperCase()+label.slice(1),events,online)).join('');
 }
 const current=scheduled.filter(e=>Date.parse(e.lesson.starts_at)<=now);
 const upcoming=scheduled.filter(e=>Date.parse(e.lesson.starts_at)>now);
 const first=live.shift()||current.shift()||upcoming.shift();
 const main=first?featured(first,online,now)+lessonList('Outras salas abertas',live,online)+lessonList('Neste horário',current,online)+lessonList('Próximos encontros',upcoming,online)
  :empty('Nenhuma aula agendada',staff?'Agende um encontro na aba Turmas.':'Quando o professor agendar uma aula, você verá o dia e o horário aqui.');
 const links=[];
 if(classes.length||staff)links.push(viewLink('classes',staff?'Organizar turmas e agendar':'Ver minhas turmas'));
 if(history.length)links.push(viewLink('history','Consultar histórico'));
 if(staff&&!classes.length)links.push('<button type="button" class="agenda-link" data-create-class>Criar turma</button>');
 const shortcuts=links.length?`<section class="agenda-card"><div class="agenda-card-head"><h3>Atalhos</h3></div>${links.join('')}</section>`:'';
 const aside=recentNotebooks(history,staff,now)+shortcuts;
 if(!aside)return main;
 return `<div class="agenda-dashboard"><div class="agenda-main">${main}</div><aside class="agenda-aside" aria-label="Cadernos e atalhos">${aside}</aside></div>`;
}
