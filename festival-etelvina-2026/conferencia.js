'use strict';
const conferencia = (()=>{
 const slot='festivalEPB2026.leituraPendente';
 const issued=/^(?:[A-F0-9]{14}-\d{3}|R26-[A-Z0-9]{2}-\d{3}-[A-Z0-9]{5})$/;
 let reader=null, video=null, generation=0, starting=false, sending=false, pending=null;
 let previous='', lastSeen=0, tone='idle', title='Leitor desligado', detail='Use a câmera frontal para conferir uma ficha por vez.';
 let history=null, historyRun=0;
 const here=()=>page==='retirada'&&Boolean(key);
 function html(){
  return '<section class="pane inside lookup qr-panel"><h2>Leitura de fichas</h2><div id="qrStatus" role="status" aria-live="polite" aria-atomic="true"><span class="qr-symbol" aria-hidden="true"><i></i><i></i><i></i><i></i></span><div><strong id="qrTitle"></strong><p id="qrDetail"></p></div></div><div class="actions"><button id="qrPower" class="primary" type="button"></button><button id="qrRetry" class="secondary" type="button" hidden>Conferir leitura pendente</button></div><details id="qrHistory" class="qr-history"><summary>Histórico de retiradas</summary><div id="qrEntries"></div></details></section>';
 }
 function paint(){
  const box=document.getElementById('qrStatus');if(!box||!here())return;
  box.dataset.state=tone;
  $('#qrTitle').textContent=title;$('#qrDetail').textContent=detail;
  const btn=$('#qrPower');btn.textContent=starting?'Abrindo câmera…':reader?'Desligar câmera':'Ativar câmera frontal';btn.disabled=starting;
  $('#qrRetry').hidden=!pending||sending;
 }
 function status(state,heading,text){tone=state;title=heading;detail=text;paint();}
 function entries(){
  const list=$('#qrEntries');if(!list||history===null)return;
  list.innerHTML=history.length?history.map(x=>'<div class="row"><div><strong>'+esc(x.produto)+'</strong><small>'+esc(x.codigo)+'</small></div><small>'+esc(localDate(x.data))+'</small></div>').join(''):'<p class="small">Nenhuma retirada registrada.</p>';
 }
 async function loadHistory(){
  const seq=++historyRun;
  try{const data=await rpc('historico',{},key,true);if(seq!==historyRun||!here())return;history=data;entries();}
  catch(e){if(seq===historyRun&&here()&&$('#qrEntries'))$('#qrEntries').textContent=e.message;}
 }
 function mount(){
  pending=read(sessionStorage,slot,null);
  if(pending&&!sending)status('wait','Leitura pendente','Confira o registro antes de entregar o produto.');
  paint();
  $('#qrPower').onclick=()=>reader?stop():start();
  $('#qrRetry').onclick=()=>submit();
  $('#qrHistory').ontoggle=e=>{if(e.target.open){if(!history)$('#qrEntries').textContent='Carregando…';loadHistory();}};
 }
 function stop(){
  generation++;starting=false;
  if(reader){reader.destroy();reader=null;}
  if(video){video.remove();video=null;}
  previous='';
  if(!pending&&!sending)status('idle','Leitor desligado','Ative a câmera para ler a próxima ficha.');
  else paint();
 }
 function leave(){stop();historyRun++;history=null;}
 async function start(){
  if(starting||reader||!here())return;
  const seq=++generation;starting=true;paint();
  try{
   if(!navigator.mediaDevices?.getUserMedia)throw Error('camera');
   const {default:QrScanner}=await import('./leitor/qr-scanner.min.js');
   if(seq!==generation||!here())return;
   video=document.createElement('video');video.className='qr-capture';video.setAttribute('aria-hidden','true');video.tabIndex=-1;document.body.append(video);
   reader=new QrScanner(video,decoded=>{if(seq===generation)scan(decoded.data);},{
    preferredCamera:'user',maxScansPerSecond:20,returnDetailedScanResult:true,
    calculateScanRegion:v=>{const w=v.videoWidth||640,h=v.videoHeight||480,scale=Math.min(1,800/Math.max(w,h));return {x:0,y:0,width:w,height:h,downScaledWidth:Math.round(w*scale),downScaledHeight:Math.round(h*scale)};}
   });
   await reader.start();
   if(seq!==generation)return;
   starting=false;
   const track=video.srcObject?.getVideoTracks()[0];
   if(track?.getCapabilities?.().focusMode?.includes('continuous'))track.applyConstraints({advanced:[{focusMode:'continuous'}]}).catch(()=>{});
   if(pending){paint();await submit();}
   else if(!sending&&!previous)status('ready','Aguardando ficha','Apresente um único QR à câmera frontal e aguarde o verde.');
   else paint();
  }catch(e){
   if(seq!==generation)return;stop();
   status('error','Câmera indisponível','Permita o uso da câmera. Se estiver no aplicativo antigo, abra a conferência no Chrome ou instale a versão 1.1.');
  }
 }
 function scan(value,manual=false){
  if(!here())return;
  const code=String(value).trim().toUpperCase(),now=Date.now();
  if(sending||pending){if(previous===code)lastSeen=now;return;}
  const held=previous===code&&now-lastSeen<1400;
  previous=code;lastSeen=now;
  if(held&&!manual)return;
  if(!issued.test(code)){status('error','QR inválido','Use o QR de uma unidade do festival.');return;}
  pending={codigo:code,tentativa:uniqueId()};
  try{sessionStorage.setItem(slot,JSON.stringify(pending));}catch{pending=null;status('error','Leitura indisponível','Permita o armazenamento do navegador e tente novamente.');return;}
  return submit();
 }
 async function submit(){
  if(sending||!pending||!here())return;
  const req=pending,access=key;sending=true;status('wait','Conferindo ficha…','Aguarde a confirmação para entregar.');
  try{
   const result=await rpc('ler',req,access,true);
   if(!['confirmada','utilizada','invalida'].includes(result?.estado))throw Error('Resposta incompleta.');
   sessionStorage.removeItem(slot);pending=null;
   if(access!==key||!here())return;
   if(result.estado==='confirmada'){
    status('success','Retirada confirmada','Entregue 1 × '+result.produto+' · '+result.codigo);
   }else if(result.estado==='utilizada'){
    status('error','Ficha já utilizada',result.produto+' · Retirada em '+localDate(result.data)+'.');
   }else status('error','Ficha inválida','O código não corresponde a uma ficha emitida.');
   if($('#qrHistory')?.open)loadHistory();
   // A consulta manual também deve refletir a baixa efetuada pela câmera.
   if(lookup&&req.codigo.startsWith(lookup.codigo+'-')&&result.estado!=='invalida'){
    lookup.retiradas=Array.from(new Set([...(lookup.retiradas||[]),Number(req.codigo.slice(-3))]));
    const unit=document.querySelector('[data-redeem="'+Number(req.codigo.slice(-3))+'"]');
    if(unit){const label=document.createElement('small');label.textContent='Retirada';unit.replaceWith(label);}
   }
  }catch(e){
   if(access===key&&here())status('wait','Baixa sem confirmação','Aguarde a conexão e toque em “Conferir leitura pendente” antes de entregar.');
  }finally{sending=false;paint();}
 }
 window.addEventListener('pagehide',leave);
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&(starting||reader))stop();});
 window.addEventListener('online',()=>{if(here()&&pending)submit();});
 return {html,mount,leave,scan,loadHistory};
})();
