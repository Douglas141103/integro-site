import {mountNotebook} from './notebook-pages.mjs?v=20261209-pag1';
import {createClient} from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.95.3/+esm';
import {zipSync} from 'https://cdn.jsdelivr.net/npm/fflate@0.8.2/esm/browser.js';
import {DirectRoom,directView} from './direct-room.mjs?v=20261223-papel1';
import {mountBroadcast} from './transmissao.mjs?v=20261228-manaus1';
import {sceneAudio} from './sons-da-aula.mjs?v=20261228-manaus1';
import {mountInterpreter} from './interpreter.mjs?v=20261214-2';
import {mountCollaboration} from './collaboration.mjs?v=20261223-traco1';
import {requestBoardCard} from './board-card.mjs?v=20261209-box1';
import {recognizeRoomInk} from './ink-service.mjs?v=20261209-letras2';
import {mountRoomPanels} from './room-panels.mjs?v=20261223-papel1';
import {mountPaperCamera} from './camera-quadro.mjs?v=20261223-papel1';
import {mountLiveActivities} from './live-activities.mjs?v=20261209-aovivo1';
import {prepareBoardDocument} from './board-document.mjs?v=20261221-print1';
import {decorateRoom,mediaControls,mountParticipants} from './room-hud.mjs?v=20261223-papel1';
import {renderAgenda,nextAgendaChange} from './agenda.mjs?v=20261228-manaus1';

const $=id=>document.getElementById(id);
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const config=window.INTEGRO_SUPABASE;
const db=createClient(config.url,config.anonKey);
const local=['127.0.0.1','localhost'].includes(location.hostname);
const server=local?'http://127.0.0.1:8787':window.INTEGRO_ONLINE?.serverUrl?.replace(/\/$/,'');
const direct=window.INTEGRO_ONLINE?.mode==='direct';
const clientId=crypto.randomUUID();
const animations=sceneAudio(document);
let Room,RoomEvent,Track,VideoPresets;
async function callDirect(action,data={}){const {data:result,error}=await db.rpc('online_call',{p_action:action,p_data:{client_id:clientId,...data,protocol:7}}).abortSignal(AbortSignal.timeout(12000));if(error)throw error;return result;}
const labels={scheduled:'Agendada',live:'Sala aberta',ended:'Encerrada',cancelled:'Cancelada',received:'Recebida',reviewing:'Em correção',returned:'Devolvida'};
const state={classes:[],options:null,role:null,view:'agenda',delivery:null,room:null,roomLesson:null,teacher:false,online:false};
let activeRefresh,queuedRefresh;
let paperPreview;
let nextClockChange=Infinity;
let agendaFilter='';
const formDrafts=new Map();
const savingForms=new Set();
const expandedClasses=new Set();
const studentByLesson=new Map();
function roomFeedback(message,error=false){$('room-feedback').textContent=message;$('room-feedback').hidden=!message;$('room-feedback').className='room-feedback'+(error?' error':'');}
function notice(message,error=false){
 const el=$('notice');el.hidden=!message;el.textContent=message;el.className='notice'+(error?' error':'');
 delete el.dataset.health;
 if(state.room&&message)roomFeedback(message,error);
}
decorateRoom($('classroom'));
function updateMedia(){
 if(!state.room)return;
 mediaControls($('classroom'),state.room.localParticipant,Boolean(state.room.self?.micBlocked));
 if(state.room.mediaHeld)$('mic').disabled=true;
}
function showReentry(text){document.body.classList.remove('in-call');if(document.fullscreenElement===$('classroom'))document.exitFullscreen?.().catch(()=>{});$('rejoin').hidden=!state.reentry;$('rejoin-reason').textContent=text;}

const date=value=>new Date(value).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'});
const options=items=>items.map(s=>`<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('');
async function rpc(action,data={}){const {data:result,error}=await db.rpc('online_portal',{p_action:action,p_data:data});if(error)throw error;return result;}
async function api(action,data){
 if(direct)return callDirect(action,data);
 if(!server)throw Error('O acesso externo à sala está em preparação. O agendamento e as entregas já podem ser usados.');
 const {data:{session}}=await db.auth.getSession();if(!session)throw Error('Entre novamente no portal.');
 const response=await fetch(server+'/api/'+action,{method:'POST',headers:{Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'},body:JSON.stringify(data),signal:AbortSignal.timeout(20000)});
 const result=await response.json();if(!response.ok)throw Error(result.error||'Não foi possível abrir a sala.');return result;
}
async function health(){
 try{
  if(direct)return Boolean(window.RTCPeerConnection&&navigator.mediaDevices&&(await callDirect('health')).ok);
  if(server)return (await fetch(server+'/api/health',{signal:AbortSignal.timeout(4000)})).ok;
 }catch{/* The agenda and notebook also work when video is unavailable. */}
 return false;
}
function formKey(form){return form.closest('[data-class]').dataset.class+'/'+form.dataset.form;}
function rememberInputs(event){
 const field=event.target;
 if(field.matches('select[data-join-student]'))studentByLesson.set(field.dataset.joinStudent,field.value);
 const form=field.closest('form[data-form]');
 if(form)formDrafts.set(formKey(form),Object.fromEntries(new FormData(form)));
}
$('classes').addEventListener('input',rememberInputs);
$('classes').addEventListener('change',rememberInputs);
function applyValue(field,value){
 if(field && (field.tagName!=='SELECT'||Array.from(field.options).some(option=>option.value===value)))field.value=value;
}
function isStaff(){return state.role==='integro_admin'||state.role==='professor';}
function filteredClasses(){
 if(!agendaFilter)return state.classes;
 if(isStaff())return state.classes.filter(group=>group.id===agendaFilter);
 return state.classes.filter(group=>group.students.some(student=>student.id===agendaFilter))
  .map(group=>({...group,students:group.students.filter(student=>student.id===agendaFilter)}));
}
function updateFilters(){
 const staff=isStaff();
 const items=staff?state.classes.map(group=>({id:group.id,name:group.title}))
  :Array.from(new Map(state.classes.flatMap(group=>group.students.map(student=>[student.id,student]))).values());
 items.sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));
 $('class-filter-label').hidden=!staff||items.length<2;
 $('student-filter-label').hidden=staff||items.length<2;
 const select=$(staff?'class-filter':'student-filter');
 select.innerHTML='<option value="">'+(staff?'Todas as turmas':'Todos os alunos')+'</option>'+options(items);
 if(agendaFilter&&(items.length<2||!items.some(item=>item.id===agendaFilter))){
  agendaFilter='';closeDeliveries();
 }
 select.value=agendaFilter;
}
for(const id of ['class-filter','student-filter']){
 $(id).addEventListener('change',event=>{
  agendaFilter=event.target.value;$('deliveries').hidden=true;render();
 });
}
function render(){
 const host=$('classes'),active=document.activeElement;
 const activeForm=host.contains(active)?active.closest('form[data-form]'):null;
 const focusKey=activeForm?formKey(activeForm):null;
 const activeStudent=host.contains(active)?active.dataset.joinStudent:null;
 for(const tools of host.querySelectorAll('details[data-class-tools]')){
  const id=tools.closest('[data-class]').dataset.class;
  if(tools.open)expandedClasses.add(id);else expandedClasses.delete(id);
 }
 host.innerHTML=renderAgenda({...state,classes:filteredClasses()});
 animations.refresh();
 nextClockChange=nextAgendaChange(state.classes);
 for(const tools of host.querySelectorAll('details[data-class-tools]')){
  if(expandedClasses.has(tools.closest('[data-class]').dataset.class))tools.open=true;
 }
 for(const form of host.querySelectorAll('form[data-form]')){
  const key=formKey(form);
  for(const [name,value] of Object.entries(formDrafts.get(key)||{}))applyValue(form.elements.namedItem(name),value);
  const submit=form.querySelector('button');
  if(savingForms.has(key)&&submit&&!submit.disabled){submit.disabled=true;submit.dataset.pendingSave='';}
  if(key===focusKey&&active.name)form.elements.namedItem(active.name)?.focus({preventScroll:true});
 }
 for(const field of host.querySelectorAll('select[data-join-student]')){
  const id=field.dataset.joinStudent;
  if(studentByLesson.has(id))applyValue(field,studentByLesson.get(id));
  if(id===activeStudent)field.focus({preventScroll:true});
 }
}
function updateNavigation(){
 const staff=isStaff();
 $('agenda-title').textContent=staff?(state.role==='integro_admin'?'Gestão de aulas':'Painel do professor'):'Minhas aulas';
 for(const button of $('workspace').querySelectorAll('[data-agenda-view]')){
  button.setAttribute('aria-pressed',String(button.dataset.agendaView===state.view));
  if(button.dataset.agendaView==='classes')button.querySelector('span').textContent=staff?'Turmas':'Minhas turmas';
 }
 $('admin').hidden=!staff||state.view!=='classes'||!state.options;
}
function openView(view){
 if(!state.role||!['agenda','classes','history'].includes(view))return;
 if(state.view!==view){state.view=view;updateNavigation();render();}
}
$('workspace').addEventListener('click',event=>{
 const button=event.target.closest('[data-agenda-view],[data-open-view],[data-create-class]');
 if(!button)return;
 const create=button.hasAttribute('data-create-class');
 const view=create?'classes':button.dataset.agendaView||button.dataset.openView;
 openView(view);
 if(create&&!$('admin').hidden){
  $('admin').open=true;$('class-form').elements.title.focus();
 }else if(button.hasAttribute('data-open-view')){
  $('workspace').querySelector('[data-agenda-view="'+view+'"]')?.focus();
 }
});
function refresh(quiet=false){
 if(activeRefresh){
  if(quiet)return activeRefresh;
  // A change saved during a background request needs a fresh server snapshot.
  queuedRefresh??=activeRefresh.catch(()=>{}).then(()=>{queuedRefresh=null;return refresh();});
  return queuedRefresh;
 }
 activeRefresh=refreshAgenda(quiet).finally(()=>{activeRefresh=null;});
 return activeRefresh;
}
async function refreshAgenda(quiet){
  const data=await rpc('list');const changed=JSON.stringify(state.classes)!==JSON.stringify(data.classes);
  const roleChanged=data.role!==state.role;
  if(roleChanged){
   state.options=null;state.view='agenda';agendaFilter='';formDrafts.clear();studentByLesson.clear();expandedClasses.clear();
   closeDeliveries();
   $('class-form').elements.teacher_id.replaceChildren();
  }
  const portal={integro_admin:'/portal/dashboard.html',professor:'/portal-professor/dashboard.html'}[data.role]||'/portal-familia/dashboard.html';
  $('back').href=portal;document.querySelector('header .brand').href=portal;
  if(['integro_admin','professor'].includes(data.role)&&!state.options)state.options=await rpc('options');
  state.classes=data.classes;state.role=data.role;
  if(changed||roleChanged)updateFilters();
  updateNavigation();
  if(state.options&&!$('class-form').elements.teacher_id.options.length)$('class-form').elements.teacher_id.innerHTML=options(state.options.teachers);
  if(changed||roleChanged||!$('classes').firstElementChild||(state.view!=='classes'&&Date.now()>=nextClockChange))render();
  const previouslyOnline=state.online;state.online=await health();
  if(previouslyOnline!==state.online){
   for(const button of $('classes').querySelectorAll('[data-room-ready]'))button.disabled=!state.online;
  }
  if(!quiet||previouslyOnline!==state.online||roleChanged){
   if(!state.online){
    notice('Chamada indisponível no momento. A agenda e o Caderno estão disponíveis. Use Atualizar para tentar de novo.');
    $('notice').dataset.health='unavailable';
   }else if(!quiet||$('notice').dataset.health||roleChanged)notice('');
  }
}
async function act(button,fn,isCurrent=()=>true){
 if(button)button.disabled=true;
 try{await fn();}catch(error){if(isCurrent())notice(error.message||'Não foi possível concluir. Tente novamente.',true);}
 finally{if(button?.isConnected&&isCurrent())button.disabled=(['mic','camera','screen'].includes(button.id)&&!!state.room?.mediaHeld)||(button.id==='mic'&&Boolean(state.room?.self?.micBlocked));}
}
$('class-form').addEventListener('submit',event=>{event.preventDefault();act(event.submitter,async()=>{
 const form=event.currentTarget;await rpc('class_create',Object.fromEntries(new FormData(form)));form.reset();await refresh();notice('Turma criada. Matricule até quatro alunos e agende os encontros.');
});});
$('classes').addEventListener('submit',event=>{
 event.preventDefault();const form=event.target;const c=state.classes.find(c=>c.id===form.closest('[data-class]').dataset.class);
 const key=formKey(form),draft=formDrafts.get(key);
 if(savingForms.has(key))return;
 savingForms.add(key);
 act(event.submitter,async()=>{const data=Object.fromEntries(new FormData(form));data.class_id=c.id;
  if(form.dataset.form==='lesson'){
   const start=new Date(data.starts_at+'-04:00'),end=new Date(data.ends_at+'-04:00');
   if(end<=start||end-start>14400000)throw Error('O fim deve ser depois do início, com duração máxima de quatro horas.');
   data.starts_at=start.toISOString();data.ends_at=end.toISOString();
  }
  await rpc(form.dataset.form==='lesson'?'lesson_create':'enroll',data);
  if(formDrafts.get(key)===draft){
   formDrafts.delete(key);
   for(const visible of $('classes').querySelectorAll('form[data-form]'))if(formKey(visible)===key)visible.reset();
  }
  await refresh();notice(form.dataset.form==='lesson'?'Encontro agendado.':'Aluno matriculado na turma.');
 }).finally(()=>{
  savingForms.delete(key);
  for(const button of $('classes').querySelectorAll('button[data-pending-save]')){
   if(formKey(button.form)===key){delete button.dataset.pendingSave;button.disabled=false;}
  }
 });
});
$('classes').addEventListener('click',event=>{
 const button=event.target.closest('button[data-action]');if(!button)return;
 const c=state.classes.find(c=>c.id===button.closest('[data-class]').dataset.class);
 const l=c.lessons.find(l=>l.id===button.dataset.lesson);
 if(button.dataset.action==='deliveries'){act(null,()=>showDeliveries(c,l,button));return;}
 act(button,async()=>{
  if(button.dataset.action==='unenroll'){await rpc('unenroll',{class_id:c.id,student_id:button.dataset.student});await refresh();}
  if(button.dataset.action==='archive'){await rpc('class_archive',{class_id:c.id});await refresh();}
  if(button.dataset.action==='cancel'){await rpc('lesson_status',{lesson_id:l.id,status:'cancelled'});await refresh();}
  if(button.dataset.action==='end'){if(!confirm('Encerrar a aula para todos os participantes?'))return;state.reentry=null;await api('end',{lesson_id:l.id});if(state.roomLesson?.id===l.id)await state.room?.disconnect();await refresh();notice('Aula encerrada para todos.');}
  if(['start','join'].includes(button.dataset.action)){
   if(state.room&&state.roomLesson?.id===l.id){$('classroom').scrollIntoView({behavior:'smooth',block:'start'});return;}
   if(state.joining)throw Error('Aguarde a entrada na chamada.');
   state.joining=true;
   try{
    if(state.room)await state.room.disconnect();
    const student=button.closest('.lesson').querySelector('[data-join-student]')?.value;
    const result=await api(button.dataset.action,{lesson_id:l.id,student_id:student});
    state.reentry={lesson:l,student_id:student,teacher:result.isTeacher};$('rejoin').hidden=true;
    if(direct)await connectDirect(result,l);else await connectRoom(result,l);await refresh(true);
   }finally{state.joining=false;}
  }
 });
});
async function connectDirect(result,lesson){
 $('videos').replaceChildren();$('audio').replaceChildren();state.roomLesson=lesson;state.teacher=result.isTeacher;
 const extraDevice=result.extraDevice??Boolean(result.isTeacher&&result.coordinator_id&&result.coordinator_id!==result.member_id);
 const room=new DirectRoom({call:callDirect,admission:result,context:{lesson_id:lesson.id,client_id:clientId},view:directView({
  videos:$('videos'),audio:$('audio'),audioMuted:extraDevice,status:text=>{$('connection').textContent=text;if(text.includes('Ativar áudio'))$('classroom').querySelector('.room-settings').open=true;},
  controls:updateMedia,
  roster:(people,id)=>state.participants?.roster(people,id),
  moderation:blocked=>{updateMedia();roomFeedback(blocked?'Seu microfone foi silenciado pelo professor.':'Microfone liberado. Clique em Ligar microfone quando quiser falar.');},
  closed:text=>{
   if(state.room!==room)return;
   paperPreview?.abort();state.activitiesDispose?.();state.activitiesDispose=null;
   state.panelsDispose?.();state.panelsDispose=null;state.collabDispose?.();state.collabDispose=null;
   state.participants?.dispose();state.participants=null;state.room=null;updatePaperButtons();
   $('classroom').hidden=true;$('videos').replaceChildren();$('audio').replaceChildren();showReentry(text);notice(text);
  }
 })});
 state.room=room;document.body.classList.add('in-call');roomFeedback('');$('rejoin').hidden=true;state.participants=mountParticipants($('classroom'),{getRoom:()=>state.room,feedback:roomFeedback});$('room-title').textContent=lesson.title;$('classroom').hidden=false;$('screen').hidden=!result.isTeacher;$('end').hidden=!result.isTeacher;
 room.audioMuted=extraDevice;$('mute-sound').hidden=false;$('mute-sound').textContent=room.audioMuted?'Ligar som neste aparelho':'Silenciar som neste aparelho';
 $('device-help').hidden=false;
 $('device-help').textContent=(result.isTeacher
  ?'Você pode usar até três dispositivos com a mesma conta. Sair desconecta só este aparelho. Encerrar aula encerra para todos.'
  :'Você pode usar até dois dispositivos para o mesmo aluno. No celular, abra Caderno para enviar fotos sem sair da aula no notebook.')+
  ' Para evitar eco, use o som e o microfone em apenas um aparelho.'+
  (extraDevice?' O som deste aparelho começou desligado.':'');
 if(extraDevice)roomFeedback('Som desligado neste aparelho para evitar eco. Para ativar, abra Áudio e opções da sala.');
 $('screen').disabled=!navigator.mediaDevices.getDisplayMedia;
 $('screen-help').textContent=result.isTeacher?(navigator.mediaDevices.getDisplayMedia?'Compartilhar tela: escolha uma aba, janela ou tela e confirme no navegador.':'Este navegador não permite compartilhar tela. Use um navegador de computador compatível.'):'';
 try{
  state.collabDispose=mountCollaboration($('collaboration'),room,request=>recognizeRoomInk(db,room,request),request=>requestBoardCard(db,room,request),zipSync);
  state.panelsDispose=mountRoomPanels($('classroom'));
  room.paperCamera=mountPaperCamera($('classroom'),room);
  state.activitiesDispose=mountLiveActivities($('live-activities'),room);
  room.interpreter=mountInterpreter(room,db,$('classroom'),()=>state.delivery?.lesson?.id===lesson.id);
  updateMedia();updatePaperButtons();room.broadcast=mountBroadcast($('classroom'),room,animations);await room.start();
 }catch(error){await room.disconnect();throw error;}
 if(state.room===room)$('classroom').scrollIntoView({behavior:'smooth',block:'start'});
}
function participantTile(participant){
 const id='participant-'+participant.identity;
 let el=document.getElementById(id);
 if(!el){el=document.createElement('div');el.className='video-tile';el.id=id;const name=document.createElement('span');name.textContent=participant.name||'Participante';el.append(name);$('videos').append(el);}return el;
}
function attachTrack(track,participant){
 const media=track.attach();media.dataset.track=track.sid||track.mediaStreamTrack?.id||'';
 if(track.kind===Track.Kind.Video){const tile=participantTile(participant);tile.append(media);}else $('audio').append(media);
}
async function connectRoom(result,lesson){
 ({Room,RoomEvent,Track,VideoPresets}=await import('https://cdn.jsdelivr.net/npm/livekit-client@2.23.0/dist/livekit-client.esm.mjs'));
 if(state.room)await state.room.disconnect();$('videos').replaceChildren();$('audio').replaceChildren();
 const room=new Room({adaptiveStream:true,dynacast:true,videoCaptureDefaults:{resolution:VideoPresets.h360.resolution},publishDefaults:{videoCodec:'vp8',videoSimulcastLayers:[VideoPresets.h180,VideoPresets.h360]}});
 state.room=room;state.roomLesson=lesson;state.teacher=result.isTeacher;
 room.on(RoomEvent.ParticipantConnected,p=>participantTile(p));
 room.on(RoomEvent.ParticipantDisconnected,p=>document.getElementById('participant-'+p.identity)?.remove());
 room.on(RoomEvent.TrackSubscribed,(track,publication,p)=>attachTrack(track,p));
 room.on(RoomEvent.TrackUnsubscribed,track=>track.detach().forEach(el=>el.remove()));
 room.on(RoomEvent.LocalTrackPublished,publication=>{if(publication.track?.kind===Track.Kind.Video)attachTrack(publication.track,room.localParticipant);});
 room.on(RoomEvent.LocalTrackUnpublished,publication=>publication.track?.detach().forEach(el=>el.remove()));
 room.on(RoomEvent.Reconnecting,()=>{$('connection').textContent='Reconectando à aula...';});
 room.on(RoomEvent.Reconnected,()=>{$('connection').textContent='Conectado. Câmera e microfone são opcionais.';});
 room.on(RoomEvent.Disconnected,()=>{
  if(state.room!==room)return;state.room=null;$('classroom').hidden=true;$('videos').replaceChildren();$('audio').replaceChildren();showReentry('Você saiu da sala.');notice('Você saiu da sala. As atividades continuam disponíveis.');
 });
 try{await room.connect(result.url,result.token);}catch(error){await room.disconnect();state.room=null;throw Error('Não foi possível conectar o vídeo. Verifique a conexão e tente novamente.');}
 participantTile(room.localParticipant);room.remoteParticipants.forEach(p=>participantTile(p));
 document.body.classList.add('in-call');$('room-title').textContent=lesson.title;$('classroom').hidden=false;$('screen').hidden=!result.isTeacher;$('end').hidden=!result.isTeacher;
 updateMedia();
 $('connection').textContent='Conectado. Ligue sua câmera e seu microfone quando desejar.';$('classroom').scrollIntoView({behavior:'smooth',block:'start'});
}
$('leave').onclick=()=>state.room?.disconnect();
$('mic').onclick=event=>act(event.currentTarget,async()=>{if(!state.room)return;const p=state.room.localParticipant;await p.setMicrophoneEnabled(!p.isMicrophoneEnabled);updateMedia();});
$('camera').onclick=event=>act(event.currentTarget,async()=>{if(!state.room)return;const p=state.room.localParticipant;await p.setCameraEnabled(!p.isCameraEnabled);updateMedia();});
$('screen').onclick=event=>act(event.currentTarget,async()=>{if(!state.room||!state.teacher)return;const p=state.room.localParticipant;await p.setScreenShareEnabled(!p.isScreenShareEnabled);updateMedia();});
$('sound').onclick=event=>act(event.currentTarget,async()=>{if(state.room?.setAudioMuted){await state.room.setAudioMuted(false);animations.mute(false);$('mute-sound').textContent='Silenciar som neste aparelho';}await state.room?.startAudio();notice('Áudio da sala ativado.');});
$('mute-sound').onclick=event=>act(event.currentTarget,async()=>{if(!state.room?.setAudioMuted)return;await state.room.setAudioMuted(!state.room.audioMuted);animations.mute(state.room.audioMuted);$('mute-sound').textContent=state.room.audioMuted?'Ligar som neste aparelho':'Silenciar som neste aparelho';});
$('end').onclick=event=>act(event.currentTarget,async()=>{if(!state.roomLesson||!confirm('Encerrar esta aula para todos? Para retirar somente um aluno, use Pessoas.'))return;state.reentry=null;await api('end',{lesson_id:state.roomLesson.id});await state.room?.disconnect();await refresh();notice('Aula encerrada para todos os participantes.');});

document.addEventListener('fullscreenchange',()=>{const button=$('fullscreen'),active=document.fullscreenElement===$('classroom');button.querySelector('span').textContent=active?'Reduzir':'Expandir';button.setAttribute('aria-label',active?'Reduzir sala':'Expandir sala');button.setAttribute('aria-expanded',String(active));});
$('fullscreen').onclick=()=>act($('fullscreen'),async()=>{
 if(document.fullscreenElement===$('classroom'))await document.exitFullscreen();
 else if($('classroom').requestFullscreen)await $('classroom').requestFullscreen();
 else roomFeedback('Para ampliar a sala, vire o celular na horizontal.');
});
$('room-files').onclick=()=>act(null,async()=>{
 const c=state.classes.find(c=>c.lessons.some(l=>l.id===state.roomLesson?.id));
 if(!c||!state.roomLesson)return;
 if(document.fullscreenElement)await document.exitFullscreen();
 await showDeliveries(c,state.roomLesson,$('room-files'));
});
$('retry-room').onclick=event=>act(event.currentTarget,async()=>{
 if(!state.reentry||state.joining)return;
 state.joining=true;
 try{const entry=state.reentry;const result=await api(entry.teacher?'start':'join',{lesson_id:entry.lesson.id,student_id:entry.student_id});
  if(direct)await connectDirect(result,entry.lesson);else await connectRoom(result,entry.lesson);
 }finally{state.joining=false;}
});

const notebookPages=mountNotebook({doc:document,db,esc,reloadArchive:loadSubmissions});
function focusNotebook(){
 const title=$('delivery-title');
 title.tabIndex=-1;title.focus({preventScroll:true});
 $('deliveries').scrollIntoView({behavior:'smooth',block:'start'});
}
async function showDeliveries(c,l,opener){
 const form=$('submission-form');
 const studentId=!c.can_manage?agendaFilter:'';
 if(state.delivery?.lesson.id===l.id&&state.delivery.studentId===studentId){
  state.delivery.opener=opener;$('deliveries').hidden=false;focusNotebook();return;
 }
 paperPreview?.abort();
 state.delivery={lesson:l,studentId,canManage:c.can_manage,opener,submissions:[],read:0};
 form.reset();form.querySelector('button').disabled=false;
 form.elements.student_id.innerHTML=options(studentId?c.students.filter(student=>student.id===studentId):c.students);
 form.hidden=c.can_manage;
 $('delivery-title').textContent=l.title;$('deliveries').hidden=false;
 notebookPages.open(state.delivery);
 focusNotebook();
 await loadSubmissions(state.delivery);
}
function validateFiles(files){
 if(!files.length||files.length>10)throw Error('Selecione de 1 a 10 arquivos.');
 for(const f of files)if(f.size>10485760||!['image/jpeg','image/png','image/webp','application/pdf'].includes(f.type))throw Error('Envie fotos JPG, PNG, WEBP ou PDF com até 10 MB por arquivo.');
}
function safeName(name){return name.replace(/[^a-zA-Z0-9._-]/g,'_').slice(-110)||'arquivo';}
async function uploadFiles(id,kind,files){
 const uploaded=[];
 try{for(const file of files){const path=`${id}/${kind}/${crypto.randomUUID()}-${safeName(file.name)}`;
  const {error}=await db.storage.from('online-classwork').upload(path,file,{contentType:file.type,upsert:false});if(error)throw error;uploaded.push(path);
 }}catch(error){if(uploaded.length)await db.storage.from('online-classwork').remove(uploaded);throw error;}
}
async function fileList(id,kind){const {data,error}=await db.storage.from('online-classwork').list(`${id}/${kind}`,{limit:100});if(error)throw error;return (data||[]).filter(f=>f.id).map(f=>({name:f.name,path:`${id}/${kind}/${f.name}`}));}
function canSharePaper(view){
 return Boolean(view?.canManage&&state.room?.self?.isTeacher&&state.room.collaboration&&state.roomLesson?.id===view.lesson.id);
}
function updatePaperButtons(){
 for(const button of $('submissions').querySelectorAll('[data-share-paper]'))button.hidden=!canSharePaper(state.delivery);
}
function fileActions(file,view,correction=false){
 const path=esc(file.path),name=esc(file.name.slice(37));
 const share=view.canManage?`<button type="button" class="secondary" data-share-paper="${path}" aria-label="Levar ${name} ao quadro" ${canSharePaper(view)?'':'hidden'}>Levar ao quadro</button>`:'';
 return `<div class="notebook-file"><button class="secondary" data-download="${path}">${correction?'Correção:':'Ver/baixar'} ${name}</button>${share}</div>`;
}
async function loadSubmissions(view){
 const read=++view.read;
 const current=()=>state.delivery===view&&read===view.read;
 const list=$('submissions');
 view.submissions=[];
 list.setAttribute('aria-busy','true');
 list.textContent='Carregando atividades deste encontro…';
 let loaded;
 try{
  const query={lesson_id:view.lesson.id};
  if(view.studentId)query.student_id=view.studentId;
  const submissions=await rpc('submissions',query);
  if(!current())return;
  loaded=await Promise.all(submissions.map(async s=>({...s,original:await fileList(s.id,'original'),correction:(view.canManage||s.status==='returned')?await fileList(s.id,'correction'):[]})));
 }catch{
  if(current())list.innerHTML='<p role="status">Não foi possível carregar as atividades deste encontro.</p><button type="button" class="secondary" data-reload>Tentar novamente</button>';
  return;
 }finally{if(current())list.removeAttribute('aria-busy');}
 if(!current())return;
 $('submissions').innerHTML=loaded.length?loaded.map(s=>`<article class="submission" data-submission="${s.id}"><div class="section-title"><div><h3>${esc(s.title)}</h3><p class="muted">${esc(s.student_name)} · ${esc(date(s.created_at))}</p></div><span class="badge">${labels[s.status]}</span></div><p>${esc(s.message)}</p><div class="files">${s.original.map(f=>fileActions(f,view)).join('')}${view.canManage&&s.original.length?'<button class="secondary" data-zip>Baixar fotos em ZIP</button>':''}</div>
 ${s.status==='returned'?`<div class="feedback"><strong>Devolutiva do professor</strong><p>${esc(s.feedback||'Confira os arquivos devolvidos abaixo.')}</p></div>`:''}
 <div class="files">${s.correction.map(f=>fileActions(f,view,true)).join('')}</div>
 ${view.canManage?`<form data-review class="form-grid"><label class="wide">Correção e orientação<textarea name="feedback" rows="5" maxlength="30000">${esc(s.feedback)}</textarea></label><label class="wide">Anexar correção (opcional)<input name="files" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" multiple></label><button name="status" value="reviewing" class="secondary">Salvar em correção</button><button name="status" value="returned">Devolver ao aluno</button></form>`:''}</article>`).join(''):'<p class="muted">Nenhuma atividade enviada para este encontro.</p>';
 view.submissions=loaded;
}
function downloadBlob(blob,name){const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}
$('submissions').addEventListener('click',event=>{
 if(event.target.closest('[data-reload]')&&state.delivery){loadSubmissions(state.delivery);return;}
 const share=event.target.closest('[data-share-paper]');
 if(share){
  const view=state.delivery,room=state.room;
  if(!canSharePaper(view))return;
  paperPreview?.abort();
  const controller=new AbortController();paperPreview=controller;
  const current=()=>!controller.signal.aborted&&state.delivery===view&&state.room===room;
  act(share,async()=>{
   const {data,error}=await db.storage.from('online-classwork').download(share.dataset.sharePaper);
   if(!current())return;if(error)throw error;
   const paper=await prepareBoardDocument(data,{signal:controller.signal,host:document.fullscreenElement||document.body});
   if(!paper||!current()||!canSharePaper(view))return;
   room.collaboration.paper.replace(paper);
   $('deliveries').hidden=true;
   $('classroom').querySelector('[data-room-panel="board"]').click();
   $('board-title').scrollIntoView({block:'start'});roomFeedback('Material enviado ao quadro da aula.');
  },()=>state.room===room&&state.delivery===view).finally(()=>{if(paperPreview===controller)paperPreview=null;});
  return;
 }
 const button=event.target.closest('button[data-download],button[data-zip]');if(!button)return;
 const view=state.delivery;if(!view)return;
 act(button,async()=>{
  if(button.dataset.download){const {data,error}=await db.storage.from('online-classwork').download(button.dataset.download);if(error)throw error;downloadBlob(data,button.dataset.download.split('/').pop().slice(37));}
  else {const s=view.submissions.find(s=>s.id===button.closest('[data-submission]').dataset.submission);const files={};
   for(const [i,f] of s.original.entries()){const {data,error}=await db.storage.from('online-classwork').download(f.path);if(error)throw error;files[`${i+1}-${f.name.slice(37)}`]=new Uint8Array(await data.arrayBuffer());}
   downloadBlob(new Blob([zipSync(files,{level:0})],{type:'application/zip'}),safeName(s.student_name+'-'+s.title)+'.zip');
  }
 });
});
$('submissions').addEventListener('submit',event=>{
 if(!event.target.matches('[data-review]'))return;event.preventDefault();const form=event.target;const submit=event.submitter;
 const view=state.delivery;if(!view?.canManage||form.dataset.saving)return;
 const review={submission_id:form.closest('[data-submission]').dataset.submission,status:submit.value,feedback:form.elements.feedback.value};
 form.dataset.saving='true';
 act(submit,async()=>{const files=Array.from(form.elements.files.files);
  if(files.length){validateFiles(files);await uploadFiles(review.submission_id,'correction',files);}
  await rpc('submission_review',review);if(state.delivery!==view)return;
  await loadSubmissions(view);
  if(state.delivery===view)notice(review.status==='returned'?'Devolutiva enviada ao aluno.':'Correção salva. A família verá quando você devolver.');
 },()=>state.delivery===view).finally(()=>{delete form.dataset.saving;});
});
function closeDeliveries(){
 notebookPages.dispose();
 paperPreview?.abort();
 state.delivery=null;$('deliveries').hidden=true;$('submission-form').reset();$('submissions').replaceChildren();
 $('submissions').removeAttribute('aria-busy');
}
$('close-deliveries').onclick=()=>{
 const opener=state.delivery?.opener;
 closeDeliveries();
 const fallback=state.room?$('room-files'):$('workspace').querySelector('[data-agenda-view][aria-pressed="true"]');
 (opener?.isConnected?opener:fallback)?.focus();
};
$('refresh').onclick=event=>act(event.currentTarget,()=>refresh());
try{
 const {data:{user},error}=await db.auth.getUser();
 if(error||!user){$('login').hidden=false;notice('Entre com a conta que você já usa no portal.');}
 else{
  $('workspace').hidden=false;
  setInterval(()=>{if(!document.hidden)refresh(true).catch(()=>{});},30000);
  setInterval(()=>{
   if(!document.hidden&&!state.room&&$('classes').querySelector('.tx-preview[open]'))refresh(true).catch(()=>{});
  },5000);
  await refresh();
  const {data:profile}=await db.from('profiles').select('full_name').eq('id',user.id).single();$('user').textContent=profile?.full_name||'';
 }
}catch(error){notice(error.message||'Não foi possível carregar as aulas.',true);}
window.addEventListener('pagehide',()=>state.room?.disconnect());
