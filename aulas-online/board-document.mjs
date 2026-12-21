const pdfBase='https://cdn.jsdelivr.net/npm/pdfjs-dist@5.6.205/';
const maxFile=10*1024*1024;
const maxBytes=192*1024;
const full=()=>({x:0,y:0,w:1,h:1});
const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
const activeDialogs=new WeakMap();

export function detectBoardFile(bytes){
 const prefix=String.fromCharCode(...bytes.subarray(0,1024));
 if(prefix.slice(0,8)==='\x89PNG\r\n\x1a\n')return 'photo';
 if(bytes[0]===255&&bytes[1]===216&&bytes[2]===255)return 'photo';
 if(prefix.startsWith('RIFF')&&prefix.slice(8,12)==='WEBP')return 'photo';
 if(prefix.includes('%PDF-'))return 'pdf';
 throw Error('Escolha uma foto JPG, PNG ou WEBP, ou um PDF.');
}

export function cropPixels(crop,width,height){
 const x=clamp(Math.floor(crop.x*width),0,width-1),y=clamp(Math.floor(crop.y*height),0,height-1);
 const right=clamp(Math.ceil((crop.x+crop.w)*width),x+1,width);
 const bottom=clamp(Math.ceil((crop.y+crop.h)*height),y+1,height);
 return {x,y,w:right-x,h:bottom-y};
}
const fit=(w,h,side)=>{
 const scale=Math.min(1,side/Math.max(w,h));
 return {width:Math.max(1,Math.round(w*scale)),height:Math.max(1,Math.round(h*scale))};
};
function sizeCanvas(doc,w,h){
 const canvas=doc.createElement('canvas');canvas.width=w;canvas.height=h;
 const ctx=canvas.getContext('2d',{alpha:false});
 if(!ctx)throw Error('Não foi possível abrir a imagem neste navegador.');
 ctx.fillStyle='white';ctx.fillRect(0,0,w,h);
 return {canvas,ctx};
}
function readDataUrl(blob){
 return new Promise((resolve,reject)=>{
  const reader=new FileReader();reader.onload=()=>resolve(reader.result);
  reader.onerror=()=>reject(Error('Não foi possível preparar a prévia.'));reader.readAsDataURL(blob);
 });
}
async function encodeCrop(source,crop,alive){
 const rect=cropPixels(crop,source.width,source.height);
 for(const [side,quality] of [[1280,.87],[1280,.72],[1000,.72],[800,.66],[560,.62]]){
  if(!alive())return null;
  const {width,height}=fit(rect.w,rect.h,side);
  const {canvas,ctx}=sizeCanvas(source.ownerDocument,width,height);
  ctx.drawImage(source,rect.x,rect.y,rect.w,rect.h,0,0,width,height);
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',quality));
  canvas.width=canvas.height=1;
  if(!blob||blob.type!=='image/jpeg')throw Error('Este navegador não conseguiu gerar a imagem.');
  if(blob.size<=maxBytes)return {dataUrl:await readDataUrl(blob),width,height};
 }
 throw Error('O trecho é muito detalhado. Selecione uma área menor.');
}
const markup=`
 <header><h2 data-title>Levar atividade ao quadro</h2><button type="button" class="secondary" data-cancel aria-label="Fechar prévia">Fechar</button></header>
 <p class="board-doc-note">Confira se o trecho mostra nomes ou dados pessoais. Recorte essas partes antes de compartilhar com a turma.</p>
 <p role="status" aria-live="polite" data-message></p>
 <section data-edit hidden>
  <div data-pages hidden class="board-doc-pages"><button type="button" data-prev class="secondary" aria-label="Página anterior">Anterior</button>
   <label>Página <input data-page type="number" inputmode="numeric" step="1" min="1"></label><span data-total></span>
   <button type="button" data-next class="secondary" aria-label="Próxima página">Próxima</button></div>
  <div class="board-doc-page"><div class="board-doc-stage" data-stage><div data-selection class="board-doc-selection" aria-hidden="true"></div></div></div>
  <p class="board-doc-instruction">Arraste sobre a página para marcar o trecho ou ajuste as margens abaixo.</p>
  <details><summary>Ajustar margens do recorte</summary><div class="board-doc-margins">
   <label>Esquerda (%)<input data-margin="left" type="number" inputmode="numeric" min="0" max="99" value="0"></label>
   <label>Direita (%)<input data-margin="right" type="number" inputmode="numeric" min="0" max="99" value="0"></label>
   <label>Superior (%)<input data-margin="top" type="number" inputmode="numeric" min="0" max="99" value="0"></label>
   <label>Inferior (%)<input data-margin="bottom" type="number" inputmode="numeric" min="0" max="99" value="0"></label></div></details>
  <div class="board-doc-actions"><button type="button" data-reset class="secondary">Usar página inteira</button><button type="button" data-preview>Conferir trecho</button></div>
 </section>
 <section data-confirm hidden><p>Esta é a imagem que a turma verá no quadro.</p><img data-output alt="Trecho selecionado para o quadro">
  <div class="board-doc-actions"><button type="button" data-back class="secondary">Ajustar recorte</button><button type="button" data-share>Compartilhar no quadro</button></div></section>`;

export function prepareBoardDocument(blob,{signal,purpose='board',host=document.fullscreenElement||document.body}={}){
 if(signal?.aborted)return Promise.resolve(null);
 const doc=host.ownerDocument;
 activeDialogs.get(doc)?.();
 const focusBefore=doc.activeElement,dialog=doc.createElement('dialog');
 dialog.className='board-doc-dialog';dialog.setAttribute('aria-label','Levar atividade ao quadro');dialog.innerHTML=markup;
 const el=key=>dialog.querySelector('[data-'+key+']');
 if(purpose==='ai'){
  dialog.setAttribute('aria-label','Recortar imagem para a IA');
  el('title').textContent='Recortar imagem para a IA';
  dialog.querySelector('.board-doc-note').textContent='Selecione apenas o exercício. Deixe nomes e dados pessoais fora do recorte.';
  el('reset').textContent='Usar imagem inteira';
  el('confirm').querySelector('p').textContent='Este trecho ficará na prévia do professor. Confira se os números e os sinais estão legíveis.';
  el('output').alt='Recorte para a IA';
  el('share').textContent='Usar recorte';
 }
 let finish,closed=false,loadingTask,renderTask,photoUrl,photo,pdf,pageNo=1,sequence=0;
 let source,crop=full(),pointer=null,result;
 const completed=new Promise(resolve=>{finish=resolve;});
 const isCurrent=id=>!closed&&sequence===id;
 const close=value=>{
  if(closed)return;closed=true;sequence++;
  signal?.removeEventListener('abort',cancel);activeDialogs.delete(doc);
  renderTask?.cancel();loadingTask?.destroy().catch(()=>{});
  if(photoUrl)URL.revokeObjectURL(photoUrl);
  if(source)source.width=source.height=1;
  dialog.remove();if(focusBefore?.isConnected)focusBefore.focus({preventScroll:true});
  finish(value);
 };
 const cancel=()=>close(null);
 function message(text){el('message').textContent=text;}
 function fail(error){
  const password=error?.name==='PasswordException';
  message(password?'O PDF tem senha. Use uma cópia sem senha ou uma foto da página.':'Não foi possível abrir este conteúdo. Tente outra página, uma foto ou abra a prévia novamente.');
 }
 function setCrop(next){
  crop=next;
  const mark=el('selection');mark.style.left=100*crop.x+'%';mark.style.top=100*crop.y+'%';
  mark.style.width=100*crop.w+'%';mark.style.height=100*crop.h+'%';
  const margins={left:crop.x,top:crop.y,right:1-crop.x-crop.w,bottom:1-crop.y-crop.h};
  for(const input of dialog.querySelectorAll('[data-margin]'))input.value=String(Math.round(100*margins[input.dataset.margin]));
 }
 function updatePages(){
  el('pages').hidden=!pdf||pdf.numPages===1;
  el('page').value=String(pageNo);el('page').max=String(pdf?.numPages||1);
  el('total').textContent='de '+(pdf?.numPages||1);
  el('prev').disabled=pageNo===1;el('next').disabled=!pdf||pageNo===pdf.numPages;
 }
 async function showPage(number){
  const id=++sequence;renderTask?.cancel();renderTask=null;pointer=null;result=null;
  pageNo=number;updatePages();message('Preparando a página…');
  el('edit').hidden=false;el('stage').hidden=true;el('preview').disabled=true;
  if(source){source.remove();source.width=source.height=1;source=null;}
  try{
   let canvas;
   if(pdf){
    const page=await pdf.getPage(number);if(!isCurrent(id))return;
    const unit=page.getViewport({scale:1});
    const viewport=page.getViewport({scale:1800/Math.max(unit.width,unit.height)});
    const target=sizeCanvas(doc,Math.max(1,Math.ceil(viewport.width)),Math.max(1,Math.ceil(viewport.height)));
    canvas=target.canvas;
    renderTask=page.render({canvas,canvasContext:target.ctx,viewport,background:'white'});
    await renderTask.promise;if(!isCurrent(id))return;renderTask=null;page.cleanup();
   }else{
    const size=fit(photo.naturalWidth,photo.naturalHeight,1800);
    const target=sizeCanvas(doc,size.width,size.height);canvas=target.canvas;target.ctx.drawImage(photo,0,0,canvas.width,canvas.height);
   }
   if(!isCurrent(id))return;
   source=canvas;source.setAttribute('aria-label','Página para selecionar o trecho');el('stage').prepend(canvas);
   setCrop(full());el('stage').hidden=false;el('preview').disabled=false;message('');
  }catch(error){if(isCurrent(id))fail(error);}
 }
 function point(event){
  const rect=source.getBoundingClientRect();
  return {x:clamp((event.clientX-rect.left)/rect.width,0,1),y:clamp((event.clientY-rect.top)/rect.height,0,1)};
 }
 function selectPoint(event){
  if(!source||pointer?.id!==event.pointerId)return;
  const p=point(event),a=pointer.start,w=Math.abs(a.x-p.x),h=Math.abs(a.y-p.y);
  if(w>=.01&&h>=.01)setCrop({x:Math.min(a.x,p.x),y:Math.min(a.y,p.y),w,h});
 }
 el('stage').onpointerdown=event=>{
  if(!source||event.button!==0||pointer)return;
  event.preventDefault();pointer={id:event.pointerId,start:point(event)};el('stage').setPointerCapture(event.pointerId);
 };
 el('stage').onpointermove=selectPoint;
 el('stage').onpointerup=event=>{if(pointer?.id===event.pointerId){selectPoint(event);pointer=null;}};
 el('stage').onlostpointercapture=el('stage').onpointercancel=()=>{pointer=null;};
 for(const input of dialog.querySelectorAll('[data-margin]'))input.onchange=()=>{
  const margin={left:crop.x,right:1-crop.x-crop.w,top:crop.y,bottom:1-crop.y-crop.h};
  const opposite={left:'right',right:'left',top:'bottom',bottom:'top'}[input.dataset.margin];
  margin[input.dataset.margin]=clamp((Number(input.value)||0)/100,0,Math.max(0,.99-margin[opposite]));
  setCrop({x:margin.left,y:margin.top,w:1-margin.left-margin.right,h:1-margin.top-margin.bottom});
 };
 el('prev').onclick=()=>showPage(pageNo-1);el('next').onclick=()=>showPage(pageNo+1);
 el('page').onchange=()=>showPage(clamp(Math.round(Number(el('page').value)||1),1,pdf.numPages));
 el('reset').onclick=()=>setCrop(full());
 el('preview').onclick=async()=>{
  if(!source)return;const id=++sequence;el('preview').disabled=true;message('Preparando o trecho…');
  try{
   const prepared=await encodeCrop(source,{...crop},()=>isCurrent(id));if(!isCurrent(id))return;
   result=prepared;el('output').src=result.dataUrl;el('edit').hidden=true;el('confirm').hidden=false;
   message('');el('share').focus();
  }catch(error){if(isCurrent(id))message(error.message);}
  finally{if(isCurrent(id))el('preview').disabled=false;}
 };
 el('back').onclick=()=>{result=null;el('output').removeAttribute('src');el('confirm').hidden=true;el('edit').hidden=false;el('preview').focus();};
 el('share').onclick=()=>{if(result)close(result);};el('cancel').onclick=cancel;
 dialog.oncancel=event=>{event.preventDefault();cancel();};dialog.onclose=cancel;
 activeDialogs.set(doc,cancel);signal?.addEventListener('abort',cancel,{once:true});
 host.append(dialog);if(dialog.showModal)dialog.showModal();else dialog.open=true;
 el('cancel').focus();message('Abrindo o arquivo neste aparelho…');
 (async()=>{
  if(!blob||!blob.size||blob.size>maxFile){message('Escolha um arquivo de até 10 MB.');return;}
  let kind;
  try{kind=detectBoardFile(new Uint8Array(await blob.slice(0,1024).arrayBuffer()));}
  catch(error){if(!closed)message(error.message);return;}
  if(closed)return;
  if(kind==='pdf'){
   const lib=await import(pdfBase+'legacy/build/pdf.min.mjs');if(closed)return;
   lib.GlobalWorkerOptions.workerSrc=pdfBase+'legacy/build/pdf.worker.min.mjs';
   const bytes=new Uint8Array(await blob.arrayBuffer());if(closed)return;
   loadingTask=lib.getDocument({data:bytes,isEvalSupported:false,enableXfa:false,useWorkerFetch:true,
    cMapUrl:pdfBase+'cmaps/',standardFontDataUrl:pdfBase+'standard_fonts/',wasmUrl:pdfBase+'wasm/',iccUrl:pdfBase+'iccs/'});
   pdf=await loadingTask.promise;
  }else{
   photo=new Image();photoUrl=URL.createObjectURL(blob);photo.src=photoUrl;
   await photo.decode();
  }
  if(!closed)await showPage(1);
 })().catch(error=>{if(!closed)fail(error);});
 return completed;
}
