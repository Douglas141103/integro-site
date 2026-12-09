const pdfBase='https://cdn.jsdelivr.net/npm/pdfjs-dist@5.6.205/';
export function paperFrame(w,h){
 const width=Math.min(w*.90,h*.88*.72),height=width/.72;
 return {x:(w-width)/2,y:(h-height)/2,width,height};
}
async function jpeg(source,rect){
 const scale=Math.min(1,2400/Math.max(rect.width,rect.height));
 const c=document.createElement('canvas');c.width=Math.max(1,Math.round(rect.width*scale));c.height=Math.max(1,Math.round(rect.height*scale));
 try{
  const ctx=c.getContext('2d',{alpha:false});ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);
  ctx.drawImage(source,rect.x,rect.y,rect.width,rect.height,0,0,c.width,c.height);
  for(const quality of [.9,.78,.62]){
   const blob=await new Promise(resolve=>c.toBlob(resolve,'image/jpeg',quality));
   if(blob?.size&&blob.size<3*1024*1024)return blob;
  }
  throw Error('A página ficou grande demais. Fotografe com mais luz.');
 }finally{c.width=c.height=1;}
}
export async function* filePages(file){
 if(file.size>10*1024*1024)throw Error('Escolha arquivos de até 10 MB.');
 if(file.type==='application/pdf'||/\.pdf$/i.test(file.name)){
  const pdfjs=await import(pdfBase+'legacy/build/pdf.min.mjs');pdfjs.GlobalWorkerOptions.workerSrc=pdfBase+'legacy/build/pdf.worker.min.mjs';
  const loading=pdfjs.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false,enableXfa:false,standardFontDataUrl:pdfBase+'standard_fonts/',cMapUrl:pdfBase+'cmaps/',cMapPacked:true,wasmUrl:pdfBase+'wasm/'});
  try{const pdf=await loading.promise;if(pdf.numPages>30)throw Error('O PDF ultrapassa 30 páginas. Selecione um arquivo menor.');
   for(let i=1;i<=pdf.numPages;i++){const page=await pdf.getPage(i),natural=page.getViewport({scale:1});
    const viewport=page.getViewport({scale:2200/Math.max(natural.width,natural.height)});
    const c=document.createElement('canvas');c.width=Math.ceil(viewport.width);c.height=Math.ceil(viewport.height);
    try{await page.render({canvasContext:c.getContext('2d'),canvas:c,viewport}).promise;
     yield await jpeg(c,{x:0,y:0,width:c.width,height:c.height});
    }finally{c.width=c.height=1;page.cleanup();}
   }
  }finally{await loading.destroy();}
 }else{
  const img=new Image(),url=URL.createObjectURL(file);
  try{img.src=url;await img.decode();yield await jpeg(img,{x:0,y:0,width:img.naturalWidth,height:img.naturalHeight});}
  finally{URL.revokeObjectURL(url);}
 }
}
export function capturePage({signal}){
 const dialog=document.createElement('dialog');dialog.className='notebook-camera';
 dialog.innerHTML='<div class="section-title"><h2>Fotografar página</h2><button class="secondary" data-close>Fechar</button></div><p>Encaixe uma página por vez nos quatro cantos. Confira se as últimas linhas estão dentro da moldura.</p><div class="notebook-camera-stage"><video playsinline autoplay muted></video><div class="paper-target" aria-hidden="true"></div><img hidden alt="Página enquadrada"></div><p role="status">Abrindo a câmera…</p><div class="notebook-actions"><button disabled data-take>Fotografar</button><button hidden data-use>Usar esta foto</button><button hidden class="secondary" data-retake>Tirar outra</button><button class="secondary" data-file>Escolher arquivo</button></div>';
 document.body.append(dialog);const get=s=>dialog.querySelector(s),video=get('video'),img=get('img'),frame=get('.paper-target'),stage=get('.notebook-camera-stage'),status=get('[role=status]');
 let stream,blob,url,closed=false,resolve;const result=new Promise(r=>resolve=r);
 function close(value=null){if(closed)return;closed=true;signal.removeEventListener('abort',abort);stream?.getTracks().forEach(t=>t.stop());if(url)URL.revokeObjectURL(url);dialog.close();dialog.remove();resolve(value);}
 const abort=()=>close();signal.addEventListener('abort',abort,{once:true});
 get('[data-close]').onclick=abort;dialog.oncancel=e=>{e.preventDefault();close();};get('[data-file]').onclick=()=>close('file');
 const layout=()=>{const w=video.videoWidth,h=video.videoHeight;if(!w||!h||blob)return;
  const r=paperFrame(w,h);stage.style.aspectRatio=w+'/'+h;stage.style.width='min(100%, '+(w/h*55)+'dvh)';
  Object.assign(frame.style,{left:r.x/w*100+'%',top:r.y/h*100+'%',width:r.width/w*100+'%',height:r.height/h*100+'%'});
  get('[data-take]').disabled=false;status.textContent='Câmera pronta.';};
 video.onloadeddata=layout;video.onresize=layout;
 get('[data-take]').onclick=async()=>{try{
  get('[data-take]').disabled=true;blob=await jpeg(video,paperFrame(video.videoWidth,video.videoHeight));if(closed)return;
  url=URL.createObjectURL(blob);img.src=url;video.hidden=true;frame.hidden=true;img.hidden=false;stage.style.aspectRatio='0.72';stage.style.width='min(100%, 40dvh)';
  get('[data-take]').hidden=true;get('[data-use]').hidden=false;get('[data-retake]').hidden=false;status.textContent='Confira a foto antes de usar.';
 }catch{status.textContent='Não foi possível capturar. Tente novamente ou escolha um arquivo.';get('[data-take]').disabled=false;}};
 get('[data-use]').onclick=()=>close(blob);get('[data-retake]').onclick=()=>{URL.revokeObjectURL(url);url=null;blob=null;img.hidden=true;video.hidden=false;frame.hidden=false;get('[data-use]').hidden=true;get('[data-retake]').hidden=true;get('[data-take]').hidden=false;layout();};
 dialog.showModal();
 (async()=>{try{stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:2560},height:{ideal:1920}}});
  if(closed){stream.getTracks().forEach(t=>t.stop());return;}video.srcObject=stream;await video.play();layout();
 }catch{if(!closed)status.textContent='Câmera indisponível. Libere a câmera no navegador ou escolha uma foto da galeria.';}})();
 return result;
}
