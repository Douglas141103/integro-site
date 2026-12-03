'use strict';
function criarMovimentos(){
 const api=(action,data)=>rpc(action,data,key,'devolucao');
 const draftKey=base+'rascunhoDevolucao', requestPrefix=base+'estorno.';
 let draft=read(session,draftKey,{fichas:[],forma:'Original'}), working=false, checked=null;
 let reader=null,video=null,opening=false,epoch=0,lastCode='',lastTime=0;
 const hand=()=>page==='caixa'&&handoff&&$('#modal').open;
 const active=()=>key&&(page==='devolucao'||hand());
 const save=()=>session.setItem(draftKey,JSON.stringify(draft));
 const outcome=(msg,error=false)=>{const box=$('#movAviso');if(box){box.textContent=msg;box.className=error?'formerr':'statusline';}};
 const pendingRequest=()=>Object.keys(localStorage).filter(k=>k.startsWith(requestPrefix)).map(k=>read(localStorage,k,null)).find(Boolean);
 const total=()=>draft.fichas.reduce((n,x)=>n+x.valor,0);
 const forms=['Original','Dinheiro','Pix','Cartão'];
 function captureControls(){
  return '<div class="mov-capture"><button type="button" class="secondary" id="movCamera">Ativar câmera frontal</button><form id="movForm"><label class="field">QR da ficha<input name="qr" id="movCode" placeholder="Ler ou digitar o código" maxlength="22" autocomplete="off" autocapitalize="characters"></label><button class="secondary">Validar</button></form><p id="movAviso" role="status" aria-live="polite"></p></div>';
 }
 function stop(){
  epoch++;opening=false;lastCode='';if(reader){reader.destroy();reader=null;}if(video){video.remove();video=null;}
  if($('#movCamera'))$('#movCamera').textContent='Ativar câmera frontal';
 }
 async function camera(){
  if(reader||opening){stop();return;}
  const current=++epoch;opening=true;$('#movCamera').textContent='Abrindo câmera…';
  try{
   const {default:Scanner}=await import('./leitor/qr-scanner.min.js');
   if(current!==epoch||!active())return;
   video=document.createElement('video');video.className='qr-capture';video.setAttribute('aria-hidden','true');video.tabIndex=-1;document.body.append(video);
   reader=new Scanner(video,r=>{
    if(current!==epoch||working)return;
    const now=Date.now(),held=lastCode===r.data&&now-lastTime<1400;lastTime=now;lastCode=r.data;
    if(!held)scan(r.data);
   },festivalCameraOptions());
   await reader.start();
   if(current===epoch){opening=false;$('#movCamera').textContent='Desligar câmera';}
  }catch{if(current===epoch){stop();outcome('Permita o acesso à câmera ou digite o código da ficha.',true);}}
 }
 function bindControls(){
  $('#movCamera').onclick=camera;
  $('#movForm').onsubmit=e=>{e.preventDefault();scan($('#movCode').value);};
 }
 function paintHandoff(){
  if(!hand())return;
  const validated=checked?.validadas||[];
  const list=$('.handoff-list');
  list.innerHTML=handoff.fichas.map(x=>{
   const codes=validated.filter(f=>f.nome===x.nome);
   return handoffRow(x,codes);
  }).join('');
  $('#movRemaining').innerHTML=handoffQuantity(checked?.faltam??handoff.fichas.reduce((n,x)=>n+x.qtd,0));
  $('#dialogBody [data-action="entregue"]').disabled=working||!checked||checked.faltam!==0;
 }
 async function mountHandoff(){
  checked=null;bindControls();paintHandoff();
  const sale=handoff.codigo;
  try{const result=await api('entrega',{venda:sale});if(hand()&&handoff.codigo===sale&&!working&&!checked){checked=result;paintHandoff();if(result.faltam>0&&!reader&&!opening)camera();}}
  catch(e){if(hand()&&!checked)outcome(e.message,true);}
 }
 function done(){return !working&&checked?.faltam===0;}
 function list(){
  return draft.fichas.map((x,i)=>'<div class="row"><div><strong>'+esc(x.nome)+'</strong><small>'+esc(x.qr)+'</small></div><b>'+brl(x.valor)+'</b><button class="secondary" data-remove-refund="'+i+'" aria-label="Remover '+esc(x.nome)+'">Remover</button></div>').join('');
 }
 function paintRefund(){
  if(page!=='devolucao'||!$('#refundRows'))return;
  const pending=pendingRequest();
  $('#refundRows').innerHTML=list();$('#refundAmount').textContent=brl(total());
  $('#refundCount').textContent=draft.fichas.length+' ficha(s)';
  $('#refundConfirm').disabled=working||!!pending||!draft.fichas.length;
  $('#refundMethod').disabled=working||!!pending;$('#refundRecover').hidden=!pending;$('#refundRecover').disabled=working;
  $('#refundControls').disabled=working||!!pending;
  const remove=$('#refundRows').querySelectorAll('button');for(const b of remove)b.disabled=working||!!pending;
 }
 function html(){
  if(!key)return gate();
  return '<section class="pane inside lookup"><h2>Devolver fichas</h2><p class="small">Leia as fichas do cliente. O valor de cada unidade vem da venda original.</p><fieldset id="refundControls">'+captureControls()+'<label class="field" id="originalLabel" hidden>Código da venda original de reserva<input id="refundSale" maxlength="14" autocapitalize="characters" autocomplete="off"></label></fieldset><div id="refundRows"></div><div class="row"><strong>Total a devolver <small id="refundCount"></small></strong><b id="refundAmount"></b></div><label class="field">Forma de devolução<select id="refundMethod">'+forms.map(x=>'<option '+(draft.forma===x?'selected':'')+'>'+x+'</option>').join('')+'</select></label><p class="small">O botão registra a saída no caixa. Entregue o dinheiro ou faça o estorno no meio de pagamento escolhido.</p><button class="primary wide" id="refundConfirm">Devolver</button><button class="secondary wide" id="refundRecover" hidden>Conferir registro pendente</button><p id="refundResult" role="status"></p></section>';
 }
 let confirmCode='';
 function mount(){
  if(!key)return;bindControls();paintRefund();
  $('#refundRows').onclick=e=>{const b=e.target.closest('[data-remove-refund]');if(!b||working||pendingRequest())return;draft.fichas.splice(Number(b.dataset.removeRefund),1);save();paintRefund();};
  $('#refundMethod').onchange=e=>{draft.forma=e.target.value;save();};
  $('#refundConfirm').onclick=()=>finalize(false);
  $('#refundRecover').onclick=()=>finalize(true);
  if(pendingRequest())outcome('Há um registro pendente neste navegador. Confira o resultado antes de pagar.');
 }
 async function scan(raw){
  const q=String(raw).trim().toUpperCase();if(!q||working||!active())return;
  const delivery=Boolean(hand()),sale=delivery?handoff.codigo:null;
  if(delivery&&!/^R26-/.test(q)){outcome('Leia o QR de uma ficha de reserva.',true);return;}
  if(!delivery&&pendingRequest()){outcome('Confira primeiro o registro pendente.',true);return;}
  if(!delivery&&draft.fichas.some(x=>x.qr===q)){outcome('Esta ficha já está na lista.');return;}
  working=true;delivery?paintHandoff():paintRefund();
  if(!delivery&&$('#refundResult'))$('#refundResult').textContent='';
  try{
   if(delivery){
    const result=await api('vincular',{itens:[{qr:q,venda:sale}]});
    if(!hand()||handoff.codigo!==sale)return;
    checked=result;outcome(result.repetida?'Esta ficha já foi validada.':result.faltam?'Ficha validada.':'Todas as fichas foram validadas.');
    if(!result.faltam)stop();
   }else{
    const reference=confirmCode===q?$('#refundSale').value.trim().toUpperCase():'';
    const input={qr:q};if(reference)input.venda=reference;
    const result=await api('cotar',{itens:[...draft.fichas.map(x=>x.entrada),input]});
    if(page!=='devolucao')return;
    const row=result.itens[result.itens.length-1];draft.fichas.push({qr:q,nome:row.nome,valor:row.valor,entrada:input});save();
    confirmCode='';$('#originalLabel').hidden=true;$('#refundSale').value='';outcome('Ficha adicionada · '+row.nome);
   }
   if($('#movCode'))$('#movCode').value='';
  }catch(e){
   if(active()){outcome(e.message,true);if(!delivery&&/Informe o código da venda original/.test(e.message)){
    confirmCode=q;$('#originalLabel').hidden=false;$('#movCode').value=q;$('#refundSale').focus();}}
  }finally{working=false;if(delivery)paintHandoff();else paintRefund();}
 }
 async function finalize(retry){
  if(working||page!=='devolucao')return;
  let req=pendingRequest();
  if(retry&&!req||!retry&&(req||!draft.fichas.length))return;
  working=true;stop();paintRefund();const slot=req?requestPrefix+req.id:null;
  try{
   if(!req){
    const terminal=await identifyTerminal();
    await rpc('catalogo',{terminal});
    req={id:uniqueId(),terminal,forma:draft.forma,total:total(),itens:draft.fichas.map(x=>x.entrada)};
    localStorage.setItem(requestPrefix+req.id,JSON.stringify(req));
   }
   const r=await api('devolver',req);
   localStorage.removeItem(requestPrefix+req.id);
   draft={fichas:[],forma:'Original'};save();$('#refundMethod').value='Original';
   $('#refundResult').textContent='Devolução registrada · '+brl(r.total)+' · '+localDate(r.data);
   outcome('Registro confirmado no caixa.');await refresh();
  }catch(e){
   if(e.definitive&&req)localStorage.removeItem(requestPrefix+req.id);
   outcome(e.message+(!e.definitive&&req&&localStorage.getItem(slot||requestPrefix+req.id)?' Confira o registro pendente antes de pagar.':''),true);
  }finally{working=false;paintRefund();}
 }
 function leave(){stop();checked=null;confirmCode='';}
 window.addEventListener('pagehide',stop);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
 return {html,mount,mountHandoff,captureControls,done,leave,working:()=>working};
}
