'use strict';
function festivalCameraOptions(){
 return {preferredCamera:'user',maxScansPerSecond:20,returnDetailedScanResult:true,
  calculateScanRegion:v=>{const w=v.videoWidth||640,h=v.videoHeight||480,scale=Math.min(1,800/Math.max(w,h));return {x:0,y:0,width:w,height:h,downScaledWidth:Math.round(w*scale),downScaledHeight:Math.round(h*scale)};}};
}
const conferencia = (()=>{
 const slot='festivalEPB2026.leituraPendente';
 const issued=/^(?:[A-F0-9]{14}-\d{3}|R26-[A-Z0-9]{2}-\d{3}-[A-Z0-9]{5})$/;
 let reader=null, video=null, generation=0, starting=false, sending=false, pending=null;
 let previous='', lastSeen=0, tone='idle', title='Leitor desligado', detail='Use a câmera frontal para conferir uma ficha por vez.';
 let history=null, historyRun=0, product='';
 const here=()=>page==='retirada'&&Boolean(key);
 function html(){
  return `<section class="pane inside lookup qr-panel"><h2>Leitura de fichas</h2>
   <div id="qrStage"><div id="qrStatus" role="status" aria-live="polite" aria-atomic="true">
    <svg class="qr-symbol" aria-hidden="true" viewBox="0 0 13 13" fill="currentColor" shape-rendering="crispEdges">
     <path fill-rule="evenodd" d="M0 0h5v5H0z M1 1v3h3V1z M8 0h5v5H8z M9 1v3h3V1z M0 8h5v5H0z M1 9v3h3V9z"/>
     <path d="M2 2h1v1H2z M10 2h1v1h-1z M2 10h1v1H2z M6 0h1v3H6z M6 4h1v3H3V6h3z M0 6h2v1H0z M6 8h2v2H7v3H6z M9 6h2v1H9z M12 6h1v3h-2V8h1z M9 8h1v3H8v-1h1z M11 10h2v3h-1v-2h-1z M8 12h2v1H8z"/>
    </svg>
    <div class="qr-copy"><strong id="qrTitle"></strong><p id="qrProduct"></p><p id="qrDetail"></p></div></div>
    <div class="actions"><button id="qrPower" class="primary" type="button"></button><button id="qrRetry" class="secondary" type="button" hidden>Conferir leitura pendente</button></div>
   </div><details id="qrHistory" class="qr-history"><summary>Histórico de retiradas</summary><div id="qrEntries"></div></details></section>`;
 }
 function paint(){
  const box=document.getElementById('qrStatus');if(!box||!here())return;
  box.dataset.state=tone;
  const stage=$('#qrStage');stage.dataset.state=tone;stage.dataset.active=String(Boolean(reader)||starting);
  $('#qrProduct').textContent=product;
  $('#qrTitle').textContent=title;$('#qrDetail').textContent=detail;
  const btn=$('#qrPower');btn.textContent=starting?'Abrindo câmera…':reader?'Desligar câmera':'Ativar câmera frontal';btn.disabled=starting;
  $('#qrRetry').hidden=!pending||sending;
 }
 function status(state,heading,text,item=''){tone=state;title=heading;detail=text;product=item;paint();}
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
  const seq=++generation;starting=true;status('ready','Abrindo câmera…','Aguarde para apresentar a ficha.');
  try{
   if(!navigator.mediaDevices?.getUserMedia)throw Error('camera');
   const {default:QrScanner}=await import('./leitor/qr-scanner.min.js');
   if(seq!==generation||!here())return;
   video=document.createElement('video');video.className='qr-capture';video.setAttribute('aria-hidden','true');video.tabIndex=-1;document.body.append(video);
   reader=new QrScanner(video,decoded=>{if(seq===generation)scan(decoded.data);},festivalCameraOptions());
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
  if(!issued.test(code)){status('error','Não entregue','QR inválido. Use o QR de uma unidade do festival.');return;}
  pending={codigo:code,tentativa:uniqueId()};
  try{sessionStorage.setItem(slot,JSON.stringify(pending));}catch{pending=null;status('error','Leitura indisponível','Permita o armazenamento do navegador e tente novamente.');return;}
  return submit();
 }
 async function submit(){
  if(sending||!pending||!here())return;
  const req=pending,access=key;sending=true;status('wait','Conferindo ficha…','Aguarde a confirmação para entregar.');
  try{
   const result=await rpc('ler',req,access,true);
   if(!['confirmada','utilizada','invalida','devolvida'].includes(result?.estado))throw Error('Resposta incompleta.');
   sessionStorage.removeItem(slot);pending=null;
   if(access!==key||!here())return;
   if(result.estado==='confirmada'){
    status('success','Pode entregar','Retirada confirmada · '+result.codigo,'1 × '+result.produto);
   }else if(result.estado==='utilizada'){
    status('error','Não entregue','Ficha já utilizada · '+localDate(result.data),result.produto);
   }else if(result.estado==='devolvida')status('error','Não entregue','Ficha já devolvida no caixa.');
   else status('error','Não entregue','Ficha inválida. O código não corresponde a uma ficha emitida.');
   if($('#qrHistory')?.open)loadHistory();
   // A consulta manual também deve refletir a baixa efetuada pela câmera.
   if(lookup&&req.codigo.startsWith(lookup.codigo+'-')&&['confirmada','utilizada'].includes(result.estado)){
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
