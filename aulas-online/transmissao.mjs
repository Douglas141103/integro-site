import {hasFilm} from './fracao.mjs?v=20261228-mmc1';
// Only the current teacher coordinator may publish a scene. Media never travels
// through this channel. Each browser draws the same scene using local assets.
import {timeLabel,soundButton} from './sons-da-aula.mjs?v=20261228-manaus1';
import {openCamera} from './camera-view.mjs?v=20261221-cam1';
const kind='integro-scene-v1';
const logo='<img src="/assets/integro-logo-oficial.png" width="277" height="116" alt="Instituto Integro">';
const preference='integro:espera:v1';
function automatic(){
 try{return localStorage.getItem(preference)!=='off';}catch{return true;}
}
const coffee=`<svg class="tx-cup" viewBox="0 0 200 160" aria-hidden="true">
 <ellipse cx="100" cy="143" rx="89" ry="10" fill="#092b2b" opacity=".26"/>
 <path d="M152 67C215 48 188 123 145 114" stroke="#d6efe5" stroke-width="12" fill="none"/>
 <path d="M27 60H159Q155 140 97 140H88Q31 140 27 60" fill="#fbfff7"/>
 <ellipse cx="93" cy="60" rx="66" ry="15" fill="#ddf1d6"/>
 <ellipse cx="93" cy="62" rx="59" ry="11" fill="#66391c"/>
 <path d="M50 62Q68 53 104 57" stroke="#dba373" stroke-width="3" stroke-linecap="round" fill="none"/>
 <path d="M86 121Q76 93 111 87Q116 114 86 121" fill="#86ad22"/>
 <path d="M85 122L101 100" fill="none" stroke="#135138" stroke-width="3"/>
 <path d="M14 136H177L163 144H29Z" fill="#deff8c"/>
 <g fill="none" stroke="#eefff0" stroke-width="5" stroke-linecap="round">
 <path d="M67 44C77 31 55 28 66 13"/><path d="M95 41C107 25 80 20 94 5"/><path d="M121 44C134 30 107 27 120 13"/>
 </g></svg>`;
export function waitingArt(){
 return `${timeLabel()}<div class="tx-wait"><div class="tx-flip">${logo}</div><div class="tx-copy"><strong>Em breve começaremos.</strong><span>Fique atento!</span></div></div>`;
}
export function mountBroadcast(root,room,animations){
 const doc=root.ownerDocument,me=room.self.member_id,teacher=!!room.self.isTeacher;
 const $=s=>root.querySelector(s);
 const controls=doc.createElement('div'),banner=doc.createElement('div');
 controls.className='tx-controls';
 controls.innerHTML=`<div class="tx-actions" role="group" aria-label="Transmissão da aula">
 <button type="button" data-tx="wait" class="secondary">Ativar espera</button>
 <button type="button" data-tx="count">Iniciar vídeo em 10 s</button>
 <button type="button" data-tx="pause" class="secondary">☕ Pausa</button>
 <button type="button" data-tx="live" class="secondary">Voltar sem vídeo</button></div>
 <div class="tx-help"><label><input type="checkbox"> Espera automática ao abrir a sala</label><span role="status"></span></div>`;
 if(hasFilm(room.context?.lesson_id))banner.dataset.mmc='1';
 banner.className='tx-scene';banner.hidden=true;
 banner.innerHTML=`${waitingArt()}${soundButton()}<div class="tx-break">${coffee}<strong>Estamos em pausa.</strong><span>Voltamos em breve!</span></div>
 <div class="tx-count"><div class="tx-clock"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="54" pathLength="10"/></svg><b role="timer">10</b></div><strong>A aula vai começar!</strong></div>
 <div class="tx-dots" aria-hidden="true"><i></i><i></i><i></i></div>`;
 $('#room-shortcuts').before(controls);$('#room-stage').prepend(banner);
 const btn=k=>controls.querySelector('[data-tx="'+k+'"]');
 const note=controls.querySelector('[role=status]'),pref=controls.querySelector('input');
 pref.checked=automatic();pref.onchange=()=>{try{localStorage.setItem(preference,pref.checked?'on':'off');}catch{note.textContent='A preferência vale apenas nesta sala.';}};
 let source,mode='',back='wait',left=10,pending=false,disposed=false,stream=null,version=0,clock,legacyTimer;
 const main=()=>teacher&&source===me;
 const send=id=>room.sendData(id,{kind,mode,left});
 const broadcast=()=>{if(main())for(const id of room.peers.keys())send(id);};
 function render(){
  controls.hidden=!main();
  const hold=mode!=='live';
  root.dataset.broadcast=mode;banner.dataset.mode=mode;banner.hidden=!hold;
  btn('wait').textContent=mode==='wait'?'Desativar espera':'Ativar espera';
  btn('wait').setAttribute('aria-pressed',String(mode==='wait'));
  btn('wait').hidden=pending||mode==='count'||mode==='pause';
  btn('count').textContent=pending||mode==='count'?'Cancelar início':'Iniciar vídeo em 10 s';
  btn('pause').hidden=mode==='pause'||pending||mode==='count';
  btn('live').hidden=mode!=='pause'||pending;
  note.textContent=pending?'Autorize a câmera para iniciar a contagem.':mode==='count'?'A câmera só será transmitida após o zero.':hold?'Câmera, microfone e compartilhamento desligados.':room.tracks.camera?'A pausa desliga câmera, microfone e compartilhamento.':'Ligue o microfone quando quiser falar. A pausa desliga a câmera, o microfone e a tela.';
  for(const id of ['mic','camera','screen'])$('#'+id).disabled=hold||(id==='mic'&&!!room.self.micBlocked);
  if(mode==='count'){
   const number=banner.querySelector('b');number.textContent=String(left);
   banner.querySelector('circle').style.strokeDashoffset=10-left;
   number.getAnimations?.().forEach(a=>a.cancel());
   if(!doc.defaultView.matchMedia('(prefers-reduced-motion: reduce)').matches)number.animate?.([{transform:'scale(.74)',opacity:.35},{transform:'scale(1.05)',offset:.6},{transform:'scale(1)',opacity:1}],{duration:350});
  }
 }
 function change(next,n=10){
  if(disposed||room.closed)return;
  const changed=mode!==next;
  if(!changed&&left===n)return;
  mode=next;left=n;
  if(changed){
   room.holdMedia(mode!=='live');
   if(mode!=='live'&&$('#room-stage').dataset.panel!=='call')$('[data-room-panel="call"]').click();
  }
  render();animations?.scene(mode,left,room.audioMuted);broadcast();
 }
 function cancel(){
  version++;clearTimeout(clock);pending=false;
  stream?.getTracks().forEach(t=>t.stop());stream=null;
 }
 async function countdown(){
  back=mode==='pause'?'pause':'wait';
  cancel();const token=version;
  pending=true;change(back);render();
  const current=()=>!disposed&&!room.closed&&main()&&version===token;
  try{
   // This stream is private until the coordinator releases it at zero.
   const local=await openCamera(room.mediaDevices);
   if(!current()){local.getTracks().forEach(t=>t.stop());return;}
   stream=local;const camera=stream.getVideoTracks()[0];
   if(!camera||camera.readyState!=='live')throw Error();
   camera.enabled=false;pending=false;
   const start=performance.now();
   function failed(message){
    if(!current())return;
    cancel();change(back);render();note.textContent=message;
   }
   camera.onended=()=>failed('Câmera desconectada. Conecte-a e tente novamente.');
   const tick=()=>{
    if(!current())return;
    const elapsed=performance.now()-start;
    if(doc.hidden||elapsed>12000||camera.readyState!=='live'){
     failed('Início cancelado. Mantenha a sala visível e tente novamente.');return;
    }
    const remaining=Math.max(0,10-Math.floor(elapsed/1000));
    if(elapsed<10500){
     change('count',remaining);
     const due=remaining?(11-remaining)*1000:10500;
     clock=setTimeout(tick,Math.max(10,due-elapsed));return;
    }
    stream=null;camera.onended=null;change('live');camera.enabled=true;
    room.setMedia('camera',true,camera).catch(()=>{camera.stop();failed('Não foi possível iniciar o vídeo. Tente novamente.');});
   };
   tick();
  }catch{
   if(!current())return;
   cancel();change(back);render();note.textContent='Não foi possível abrir a câmera. Confira a permissão e tente novamente.';
  }
 }
 controls.onclick=e=>{
  const action=e.target.closest('button')?.dataset.tx;
  if(!main()||!action||disposed||room.closed)return;
  if(action==='count'&&!pending&&mode!=='count'){countdown();return;}
  cancel();
  if(action==='count')change(back);
  else if(action==='wait')change(mode==='wait'?'live':'wait');
  else if(action==='pause'||action==='live')change(action);
  render();
 };
 function ask(id){
  if(!id||id!==source||main())return;
  room.sendData(id,{kind:'integro-scene-request'});
  // Older teachers do not implement the scene protocol.
  clearTimeout(legacyTimer);
  legacyTimer=setTimeout(()=>{if(source===id&&!main())change('live');},3500);
 }
 function coordinator(id){
  if(disposed||id===source)return;
  cancel();clearTimeout(legacyTimer);source=id;
  change(main()&&!pref.checked?'live':'wait');render();
  if(main())broadcast();else if(room.peers.get(source)?.channel.readyState==='open')ask(source);
 }
 coordinator(room.self.coordinator_id||(teacher?me:room.self.peers?.find(p=>p.isTeacher)?.id)||null);
 const off=room.onData({
  open(p){if(main())send(p.id);else if(p.isTeacher&&p.id===source)ask(p.id);},
  message(p,m){
   if(disposed||!m)return;
   if(main()){if(m.kind==='integro-scene-request')send(p.id);return;}
   if(!p.isTeacher||p.id!==source||m.kind!==kind||!['live','wait','count','pause'].includes(m.mode))return;
   if(!Number.isInteger(m.left)||m.left<0||m.left>10)return;
   clearTimeout(legacyTimer);change(m.mode,m.left);
  },
  close(p){if(!main()&&p.id===source){clearTimeout(legacyTimer);change('wait');}}
 });
 const hide=()=>{if(main()&&mode==='count'&&doc.hidden){cancel();change(back);note.textContent='Contagem cancelada porque a sala ficou em segundo plano.';}};
 doc.addEventListener('visibilitychange',hide);
 return {coordinator,dispose(){
  disposed=true;cancel();clearTimeout(legacyTimer);off();doc.removeEventListener('visibilitychange',hide);
  controls.remove();banner.remove();animations?.scene(null,10,false);delete root.dataset.broadcast;
  for(const id of ['mic','camera','screen'])$('#'+id).disabled=false;
 }};
}
