import {cardLabels,cardParagraphs,validCard} from './board-card.mjs?v=20261209-box1';

const modes={
  equation:{field:'Equação',hint:'Ex.: 2(x + 3) = 14',button:'Resolver passo a passo'},
  summary:{field:'Assunto',hint:'Ex.: Fotossíntese para o 7º ano',button:'Gerar resumo'},
  question:{field:'Enunciado da questão',hint:'Cole a questão e as alternativas, se houver.',button:'Resolver e comentar'}
};

async function preparePhoto(file,doc){
  if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>10*1024*1024)
    throw Error('Escolha uma foto JPG, PNG ou WebP de até 10 MB.');
  const image=new doc.defaultView.Image(),url=URL.createObjectURL(file);
  try{
    image.src=url;await image.decode();
    const canvas=doc.createElement('canvas');
    for(const side of [1440,1100,800]){
      const ratio=Math.min(1,side/Math.max(image.naturalWidth,image.naturalHeight));
      canvas.width=Math.max(1,Math.round(image.naturalWidth*ratio));canvas.height=Math.max(1,Math.round(image.naturalHeight*ratio));
      const ctx=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(image,0,0,canvas.width,canvas.height);
      const jpg=canvas.toDataURL('image/jpeg',.78);if(jpg.length<=300000)return jpg;
    }
    throw Error('Recorte a foto para mostrar somente a questão.');
  }finally{URL.revokeObjectURL(url);}
}
export function showCardText(host,card){
  const doc=host.ownerDocument;host.replaceChildren();
  for(const row of cardParagraphs(card)){
    const el=doc.createElement(row.style==='title'?'h4':'p');el.textContent=row.text;host.append(el);
  }
}
export function mountCardEditor(root,{tool,generate,publish,ready,drawMode}){
  const doc=root.ownerDocument,win=doc.defaultView,life=new win.AbortController(),ev={signal:life.signal};
  const options=Object.keys(modes).map(kind=>{
    const o=doc.createElement('option');o.value='ai-'+kind;o.textContent=cardLabels[kind];tool.append(o);return o;
  });
  const panel=doc.createElement('section');panel.className='board-card-editor';panel.setAttribute('aria-label','Preparar box didático');
  panel.innerHTML=`
    <label><span data-field></span><textarea data-prompt maxlength="3200" rows="3"></textarea></label>
    <div data-symbols class="card-symbols" role="group" aria-label="Símbolos para a equação"></div>
    <details data-hand><summary>Escrever equação à mão</summary>
      <canvas data-pad width="960" height="360" aria-label="Área para escrever a equação à mão"></canvas>
      <button type="button" class="secondary" data-wipe>Apagar escrita</button></details>
    <label data-photo>Foto da questão (opcional)<input data-file type="file" accept="image/jpeg,image/png,image/webp"></label>
    <img data-thumb hidden alt="Foto selecionada para a questão"><button type="button" class="secondary" data-remove hidden>Retirar foto</button>
    <div class="card-editor-actions"><button type="button" data-generate></button><button type="button" class="secondary" data-manual>Usar só a equação</button></div>
    <p class="card-message" data-status role="status"></p>
    <section data-result hidden><h4>Prévia do box</h4><div data-preview class="card-preview"></div>
    <div class="card-editor-actions"><button type="button" data-place>Posicionar na folha</button><button type="button" class="secondary" data-center>Inserir no centro</button></div></section>`;
  root.querySelector('.board-toolbar').after(panel);
  const el=k=>panel.querySelector('[data-'+k+']'),input=el('prompt'),pad=el('pad'),status=el('status');
  let kind=null,draft=null,controller=null,photo=null,loadingPhoto=false,hasInk=false,pen=null,version=0;
  const prompts=new Map();
  function refresh(){
    if(!kind)return;
    const busy=Boolean(controller)||loadingPhoto;
    const hasText=Boolean(input.value.trim());
    el('generate').disabled=busy||!ready()||!(hasText||kind==='equation'&&hasInk||kind==='question'&&photo);
    el('manual').disabled=!ready()||busy||!hasText||input.value.trim().length>240;
    el('center').disabled=el('place').disabled=!ready()||!draft;
  }
  function invalidate(){
    version++;controller?.abort();controller=null;draft=null;el('result').hidden=true;status.textContent='';refresh();
  }
  function wipe(){
    pen=null;hasInk=false;const ctx=pad.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,pad.width,pad.height);
  }
  function switchMode(){
    const next=Object.hasOwn(modes,tool.value.slice(3))&&tool.value.startsWith('ai-')?tool.value.slice(3):null;
    if(next===kind)return;
    if(kind)prompts.set(kind,input.value);
    photoVersion++;invalidate();kind=next;panel.hidden=!kind;photo=null;loadingPhoto=false;el('file').value='';
    el('remove').hidden=el('thumb').hidden=true;el('thumb').removeAttribute('src');el('hand').open=false;
    if(!kind)return;
    if(kind==='equation')wipe();
    input.value=prompts.get(kind)||'';input.placeholder=modes[kind].hint;el('field').textContent=modes[kind].field;
    el('generate').textContent=modes[kind].button;
    el('symbols').hidden=el('hand').hidden=el('manual').hidden=kind!=='equation';
    el('photo').hidden=kind!=='question';refresh();
  }
  for(const symbol of ['²','³','√(', '(',')','/','±','=']){
    const button=doc.createElement('button');button.type='button';button.className='secondary';button.textContent=symbol;
    button.addEventListener('click',()=>{input.setRangeText(symbol,input.selectionStart,input.selectionEnd,'end');invalidate();input.focus();},ev);el('symbols').append(button);
  }
  function point(e){const b=pad.getBoundingClientRect();return [(e.clientX-b.left)*pad.width/b.width,(e.clientY-b.top)*pad.height/b.height];}
  function stroke(p){
    const ctx=pad.getContext('2d');ctx.lineWidth=5;ctx.lineCap='round';ctx.strokeStyle='#152c24';
    ctx.beginPath();ctx.moveTo(...pen.last);ctx.lineTo(...p);ctx.stroke();pen.last=p;
  }
  pad.addEventListener('pointerdown',e=>{
    if(e.button!==0||pen)return;e.preventDefault();invalidate();const p=point(e);
    pen={id:e.pointerId,last:p};pad.setPointerCapture(e.pointerId);stroke([p[0]+.1,p[1]]);hasInk=true;refresh();
  },ev);
  pad.addEventListener('pointermove',e=>{if(pen?.id===e.pointerId)stroke(point(e));},ev);
  for(const type of ['pointerup','pointercancel','lostpointercapture'])pad.addEventListener(type,e=>{
    if(pen?.id===e.pointerId){if(type==='pointerup')stroke(point(e));pen=null;}
  },ev);
  el('wipe').addEventListener('click',()=>{wipe();invalidate();},ev);
  input.addEventListener('input',invalidate,ev);
  let photoVersion=0;
  el('file').addEventListener('change',async()=>{
    const file=el('file').files[0];if(!file)return;
    const selected=++photoVersion;invalidate();const current=kind;
    photo=null;el('thumb').hidden=el('remove').hidden=true;loadingPhoto=true;refresh();
    try{
      const jpg=await preparePhoto(file,doc);
      if(selected!==photoVersion||kind!==current||!panel.isConnected)return;
      photo=jpg;el('thumb').src=jpg;el('thumb').hidden=el('remove').hidden=false;
    }catch(error){if(selected===photoVersion&&kind===current)status.textContent=error.message;}
    finally{if(selected===photoVersion){loadingPhoto=false;el('file').value='';refresh();}}
  },ev);
  el('remove').addEventListener('click',()=>{photoVersion++;photo=null;el('thumb').hidden=el('remove').hidden=true;invalidate();},ev);
  function preview(card){draft=card;showCardText(el('preview'),card);el('result').hidden=false;status.textContent='Confira a prévia antes de inserir.';refresh();}
  el('manual').addEventListener('click',()=>{const lead=input.value.trim();if(!lead||lead.length>240)return;
    preview({kind:'expression',title:'Equação',lead,steps:[],answer:''});},ev);
  el('generate').addEventListener('click',async()=>{
    if(controller||!ready())return;invalidate();
    const serial=version,task=kind;
    controller=new win.AbortController();status.textContent='A IA está preparando o box…';refresh();
    try{
      const image=task==='equation'&&hasInk?pad.toDataURL('image/jpeg',.84):task==='question'?photo:null;
      const card=await generate({kind:task,prompt:input.value.trim(),image,signal:controller.signal});
      if(serial!==version)return;
      if(!validCard(card)||card.kind!==task)throw Error('Resposta incompleta. Tente de novo.');
      preview(card);
    }catch(error){if(serial===version)status.textContent=error.message||'Tente novamente.';}
    finally{if(serial===version){controller=null;refresh();}}
  },ev);
  function placeAt(position,centered=false){
    if(!kind)return false;
    if(draft&&ready()){
      const card=draft;
      const entry={type:'text',text:(card.kind==='expression'?card.lead:card.title+' · '+card.answer).slice(0,160),color:root.querySelector('#board-color').value,position,card,...(centered?{centered:true}:{})};
      if(publish(entry)){draft=null;el('result').hidden=true;status.textContent='Box colocado no quadro.';refresh();}
    }else status.textContent=controller?'Aguarde a resposta da IA.':'Prepare o box antes de posicioná-lo.';
    return true;
  }
  el('center').addEventListener('click',()=>placeAt([.5,.5],true),ev);
  el('place').addEventListener('click',()=>{drawMode();root.querySelector('#board-viewport').scrollIntoView({block:'center'});status.textContent='Toque na folha para colocar o box.';},ev);
  panel.hidden=true;tool.addEventListener('change',switchMode,ev);switchMode();
  return {placeAt,refresh,dispose(){version++;photoVersion++;controller?.abort();life.abort();if(kind)tool.value='pen';options.forEach(o=>o.remove());panel.remove();}};
}
