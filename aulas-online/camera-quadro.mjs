// Only the teacher starts capture. The classroom channel carries state and
// viewing requests, never pixels. Each viewer gets an independent video track.
const stateKind='integro-paper-v1',watchKind='integro-paper-watch-v1';
export async function openPaperCamera(devices){
 if(!devices?.getUserMedia)throw Error('Abra a aula no navegador do celular para usar a câmera.');
 const stream=await devices.getUserMedia({
  audio:false,video:{facingMode:{exact:'environment'},width:{ideal:1920},height:{ideal:1080},frameRate:{ideal:15}}
 });
 const track=stream.getVideoTracks()[0];
 const facing=track?.getSettings?.().facingMode;
 if(!track||track.readyState!=='live'||(facing&&facing!=='environment')){
  stream.getTracks().forEach(t=>t.stop());
  throw Error('Câmera traseira indisponível. Abra a mesma aula no celular com a conta do professor.');
 }
 try{track.contentHint='detail';}catch{/* Optional encoder hint. */}
 return track;
}

function cameraError(error){
 switch(error.name){
  case 'NotAllowedError':case 'SecurityError':return 'Permita o acesso à câmera nas opções do site e tente novamente.';
  case 'NotFoundError':case 'OverconstrainedError':return 'Câmera traseira não encontrada. Abra a mesma aula no celular com a conta do professor.';
  case 'NotReadableError':case 'AbortError':return 'Câmera ocupada. Feche outros aplicativos que usam a câmera e tente novamente.';
  default:return error.message||'Não foi possível abrir a câmera traseira. Tente novamente.';
 }
}

export function mountPaperCamera(root,room){
 const doc=root.ownerDocument,win=doc.defaultView;
 const tab=root.querySelector('[data-room-panel="paper"]'),stage=root.querySelector('#room-stage');
 const panel=root.querySelector('#paper-panel'),find=q=>panel.querySelector(q);
 const button=name=>find('[data-paper="'+name+'"]');
 const reminder=root.querySelector('#paper-reminder');
 const scroll=find('.paper-scroll'),sheet=find('.paper-sheet'),video=find('video');
 const empty=find('.paper-empty'),note=find('.paper-note'),live=find('.paper-live');
 const teacher=!!room.self.isTeacher,me=room.self.member_id;
 const states=new Map(),tracks=new Map(),watchers=new Set();
 let local=null,angle=0,zoom=1,watching=null,displayed=null;
 let revision=0,pending=false,disposed=false,warning='',drag=null;
 const visible=()=>!panel.hidden&&!room.mediaHeld;
 const source=()=>room.mediaHeld?null:local?me:[...states.keys()].sort()[0]||null;
 const capable=p=>room.peers.get(p.id)?.slots.includes('paper');
 const announce=id=>room.sendData(id,{kind:stateKind,active:!!local,angle});
 function broadcast(){
  if(teacher)for(const [id,peer] of room.peers)if(peer.slots.includes('paper'))announce(id);
 }
 function sendVideo(id,track){
  const peer=room.peers.get(id);
  if(!peer?.slots.includes('paper'))return;
  const sender=peer.senders[peer.slots.indexOf('paper')];
  if(!sender||!teacher)return;
  sender.replaceTrack(track).catch(()=>{
   if(!disposed&&track&&track===local&&room.peers.get(id)===peer){
    warning='Um aparelho não recebeu a imagem. Peça para fechar e reabrir a aba Câmera Quadro.';render();
   }
  });
 }
 function subscribe(id){
  if(id===watching)return;
  if(watching)room.sendData(watching,{kind:watchKind,watch:false});
  watching=id;
  if(id)room.sendData(id,{kind:watchKind,watch:true});
 }
 function expand(value){
  stage.classList.toggle('paper-wide',value);
  button('expand').textContent=value?'Reduzir':'Ampliar';
  button('expand').setAttribute('aria-expanded',String(value));
 }
 function resize(next){
  const x=(scroll.scrollLeft+scroll.clientWidth/2)/zoom,y=(scroll.scrollTop+scroll.clientHeight/2)/zoom;
  zoom=Math.max(1,Math.min(3,next));
  sheet.style.width=sheet.style.height=zoom*100+'%';
  scroll.scrollLeft=x*zoom-scroll.clientWidth/2;scroll.scrollTop=y*zoom-scroll.clientHeight/2;
  scroll.classList.toggle('can-pan',zoom>1);
  find('output').textContent=zoom*100+'%';
  button('minus').disabled=button('fit').disabled=zoom===1;
  button('plus').disabled=zoom===3;
 }
 function showTrack(track){
  if(displayed===track)return;
  displayed=track;
  video.srcObject=track?new win.MediaStream([track]):null;
  if(track)video.play().catch(()=>{
   if(track===displayed&&!disposed){
    warning='Toque na imagem para retomar o vídeo.';render();
   }
  });
  resize(1);
 }
 function render(){
  if(disposed)return;
  const id=source(),mine=!!local,active=!!id;
  const remote=visible()&&id!==me?id:null;
  subscribe(remote);
  const track=visible()?(local||tracks.get(remote)||null):null;
  showTrack(track);
  const rotation=mine?angle:(states.get(id)||0);
  sheet.classList.toggle('quarter-turn',rotation%180!==0);
  video.style.transform='translate(-50%,-50%) rotate('+rotation+'deg)';
  const ready=!!track&&!track.muted&&track.readyState==='live';
  // The device filming the page has no simultaneous call camera.
  for(const tile of root.querySelectorAll('.camera-strip>.video-tile')){
   tile.classList.toggle('paper-source',tile.dataset.peer===id);
  }
  reminder.hidden=!mine||!panel.hidden;
  tab.classList.toggle('paper-on',active);
  tab.setAttribute('aria-label',active?'Câmera Quadro, ao vivo':'Câmera Quadro');
  live.hidden=!active;
  button('stop').hidden=!mine&&!pending;
  button('stop').textContent=pending?'Cancelar':'Parar';
  button('start').hidden=!teacher||active||pending||!!room.mediaHeld;
  button('rotate').hidden=!mine;
  find('.paper-tools').hidden=!active;
  empty.hidden=ready;scroll.hidden=!ready;
  if(!active||panel.hidden)expand(false);
  let title='',help='';
  if(room.mediaHeld){
   title='Aula em espera';help='A Câmera Quadro fica disponível quando a aula é retomada.';
  }else if(pending){
   title='Abrindo a câmera traseira';help='Autorize o uso da câmera no celular.';
  }else if(active){
   title='Aguardando a imagem';help='Mantenha a aula aberta no celular do professor.';
  }else if(teacher){
   title='Mostre a folha para a turma';
   help='No celular, abra esta aula com a mesma conta e aponte a câmera para o papel. Ao ativar, a turma já poderá ver a imagem.';
  }else{
   title='Aguardando o professor';help='Quando o professor ligar a câmera, você verá a folha aqui. Pode deixar esta aba aberta.';
  }
  empty.querySelector('strong').textContent=title;empty.querySelector('p').textContent=help;
  const legacy=mine&&[...room.peers.values()].some(p=>!p.slots.includes('paper'));
  note.textContent=warning||(legacy?'Há aparelhos com uma versão anterior. Peça para atualizarem a página e entrarem novamente.':'');
  note.hidden=!note.textContent;
 }
 function stop(message=''){
  revision++;pending=false;warning=message;
  if(local){
   local.onended=local.onmute=local.onunmute=null;
   local.stop();local=null;angle=0;
   for(const id of watchers)sendVideo(id,null);
   watchers.clear();broadcast();
  }
  render();
 }
 async function start(){
  if(!teacher||pending||source()||room.closed||disposed||!visible())return;
  if(room.tracks.camera){
   warning='Desligue a câmera da chamada só neste aparelho. A câmera do computador pode continuar ligada.';render();return;
  }
  const token=++revision;
  warning='';pending=true;render();
  try{
   const track=await openPaperCamera(room.mediaDevices);
   if(token!==revision||room.closed||disposed||!visible()||source()||room.tracks.camera){
    track.stop();if(token===revision)stop();return;
   }
   local=track;pending=false;
   track.onended=()=>{if(local===track)stop('A câmera foi desconectada. Ative-a novamente.');};
   track.onmute=track.onunmute=render;
   render();broadcast();
  }catch(error){if(token===revision)stop(cameraError(error));}
 }
 function receive(person,track){
  if(disposed||!person.isTeacher||!capable(person))return;
  forgetTrack(person.id);tracks.set(person.id,track);
  track.onmute=track.onunmute=render;
  track.onended=()=>forget(person.id);
  render();
 }
 function forgetTrack(id){
  const track=tracks.get(id);
  if(track)track.onended=track.onmute=track.onunmute=null;
  tracks.delete(id);
 }
 function forget(id){
  states.delete(id);forgetTrack(id);
  if(watchers.delete(id))sendVideo(id,null);
  render();
 }
 const off=room.onData({
  open(person){if(teacher&&capable(person))announce(person.id);render();},
  close(person){forget(person.id);},
  message(person,msg){
   if(disposed||!msg||!capable(person))return;
   const id=person.id;
   if(msg.kind===watchKind&&teacher&&typeof msg.watch==='boolean'){
    if(msg.watch&&local&&!room.mediaHeld){
     if(!watchers.has(id)){watchers.add(id);sendVideo(id,local);}
    }else if(watchers.delete(id))sendVideo(id,null);
    return;
   }
   if(msg.kind!==stateKind||!person.isTeacher||typeof msg.active!=='boolean'||![0,90,180,270].includes(msg.angle))return;
   if(msg.active){
    states.set(id,msg.angle);
    // A simultaneous start on two teacher devices converges on one publisher.
    if(pending||(local&&id<me)){stop();return;}
    if(!local)warning='';
   }else states.delete(id);
   render();
  }
 });
 function onAction(event){
  const action=event.target.closest('[data-paper]')?.dataset.paper;
  switch(action){
   case 'start':start();break;
   case 'stop':stop();break;
   case 'rotate':if(local){angle=(angle+90)%360;resize(1);render();broadcast();}break;
   case 'plus':resize(zoom+.5);break;
   case 'minus':resize(zoom-.5);break;
   case 'fit':resize(1);break;
   case 'expand':expand(!stage.classList.contains('paper-wide'));break;
   default:if(event.target===video&&video.paused)video.play().then(()=>{warning='';render();}).catch(()=>{});
  }
 }
 function stopFromReminder(){stop();tab.focus();}
 function onVisibility(){if(panel.hidden&&pending)stop();else render();}
 function escape(event){if(event.key==='Escape'&&stage.classList.contains('paper-wide'))expand(false);}
 function dragStart(e){
  if(e.pointerType!=='mouse'||zoom===1||e.button!==0)return;
  scroll.setPointerCapture(e.pointerId);drag={x:e.clientX+scroll.scrollLeft,y:e.clientY+scroll.scrollTop};
 }
 function dragMove(e){if(drag){scroll.scrollLeft=drag.x-e.clientX;scroll.scrollTop=drag.y-e.clientY;}}
 function dragEnd(){drag=null;}
 const handlers=[[reminder.querySelector('button'),'click',stopFromReminder],[doc,'keydown',escape],[panel,'paper-visibility',onVisibility],[panel,'click',onAction],
  [scroll,'pointerdown',dragStart],[scroll,'pointermove',dragMove],[scroll,'lostpointercapture',dragEnd]];
 for(const [el,type,fn] of handlers)el.addEventListener(type,fn);
 resize(1);render();
 return {
  receive,get capturing(){return pending||!!local;},
  hold(held){
   if(held){states.clear();stop();}
   else render();
  },
  dispose(){
   disposed=true;off();stop();expand(false);showTrack(null);
   for(const id of tracks.keys())forgetTrack(id);
   for(const [el,type,fn] of handlers)el.removeEventListener(type,fn);
   reminder.hidden=true;
   for(const tile of root.querySelectorAll('.camera-strip>.paper-source'))tile.classList.remove('paper-source');
   tab.classList.remove('paper-on');tab.removeAttribute('aria-label');
  }
 };
}
