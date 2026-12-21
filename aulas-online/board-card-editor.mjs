import {mountImageInput} from './board-image-input.mjs?v=20261221-print1';
import {cardLabels,cardParagraphs,validCard} from './board-card.mjs?v=20261209-box1';

const modes={
  equation:{field:'Equação',hint:'Ex.: 2(x + 3) = 14',button:'Resolver passo a passo'},
  summary:{field:'Assunto',hint:'Ex.: Fotossíntese para o 7º ano',button:'Gerar resumo'},
  question:{field:'Enunciado da questão',hint:'Cole a questão e as alternativas, se houver.',button:'Resolver e comentar'}
};

const teachingGoals={
 equation:'Mostre uma transformação por etapa e explique o motivo. Confira o resultado na expressão original. A abertura deve trazer apenas o problema, sem a solução.',
 summary:'Explique com suas palavras, em até quatro tópicos encadeados. Use um exemplo do cotidiano na conclusão. Evite repetir o título ou a abertura.',
 question:'Na abertura mantenha os dados, a pergunta e as alternativas essenciais sem revelar a solução. Comece com uma pista útil, depois explique o raciocínio e justifique o resultado.'
};
export function teachingPrompt(kind,source,level){
  const instruction=(level?'Turma: '+level+'. ':'')+teachingGoals[kind];
  const prompt=instruction+'\n'+(source||'Use o conteúdo da imagem.');
  return prompt.length<=3200?prompt:source;
}
// Check only an unambiguous linear equality and a single proposed value.
// Compare integer products, never run text from a model as code.
export function linearCheck(lead,answer){
  const clean=s=>s.trim().replaceAll('−','-');
  const eq=clean(lead).match(/^([+-]?\d{0,5})\s*[xX]\s*(?:([+-])\s*(\d{1,5}))?\s*=\s*([+-]?\d{1,5})[.]?$/);
  const result=clean(answer).match(/^(?:Resposta:\s*)?x\s*=\s*([+-]?\d{1,6})(?:(?:\s*\/\s*(\d{1,6}))|(?:,(\d{1,5})))?(?:\s*[.!](?:\s+(?:Conferindo|Verificação|Conferência|Substituindo)\b.*)?)?$/i);
  if(!eq||!result)return null;
  const a=Number(eq[1]==='-'?'-1':eq[1]==='+'||!eq[1]?'1':eq[1]);
  const b=Number(eq[3]||0)*(eq[2]==='-'?-1:1),c=Number(eq[4]);
  const den=result[2]!==undefined?Number(result[2]):10**(result[3]?.length||0);
  const num=Number(result[1]+(result[3]||''));
  if(!den||!a||!Number.isSafeInteger(a*num+b*den))return null;
  return a*num+b*den===c*den;
}
export function reviewNotes(card){
  if(card.kind==='expression')return '';
  const notes=[];
  const rows=[card.lead,...card.steps,card.answer].map(s=>s.trim().toLocaleLowerCase('pt-BR'));
  if(new Set(rows).size!==rows.length)notes.push('Há trechos repetidos. Confira se cada etapa acrescenta uma ideia.');
  if(rows.some(s=>/\\(?:frac|sqrt|begin|left|right)|\*\*|\$\$/.test(s)))notes.push('Revise a formatação dos símbolos antes de compartilhar.');
  if(rows.some(s=>/ilegível|não (?:é possível|consigo)|faltam dados|dados insuficientes/i.test(s)))notes.push('Confira os dados do enunciado ou envie uma foto mais nítida.');
  if(card.kind==='equation'){
    const check=linearCheck(card.lead,card.answer);
    notes.push(check===true?'A substituição de x confere na equação da prévia. Confira também o enunciado e as etapas.':
      check===false?'Atenção! O valor de x não satisfaz a igualdade da prévia. Revise a resposta.':
      'Confira os sinais e substitua a solução na equação original.');
  }
  if(card.kind==='summary')notes.push('Veja se o exemplo ajuda a turma a explicar a ideia central.');
  if(card.kind==='question')notes.push('Confira a transcrição e o gabarito. O enunciado deve ficar sem a resposta.');
  return notes.join(' ');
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
    <label>Turma<select data-level><option value="">Nível do enunciado</option>
      <option>6º ano</option><option>7º ano</option><option>8º ano</option><option>9º ano</option>
      <option>1ª série do ensino médio</option><option>2ª série do ensino médio</option><option>3ª série do ensino médio</option></select></label>
    <label><span data-field></span><textarea data-prompt maxlength="3200" rows="3"></textarea></label>
    <div data-symbols class="card-symbols" role="group" aria-label="Símbolos para a equação"></div>
    <details data-hand><summary>Escrever equação à mão</summary>
      <canvas data-pad width="960" height="360" aria-label="Área para escrever a equação à mão"></canvas>
      <button type="button" class="secondary" data-wipe>Apagar escrita</button></details>
    <section class="board-image-input" data-photo hidden aria-label="Incluir imagem no exercício"></section>
    <p class="card-message" data-priority hidden>A IA usará a imagem. Remova-a para voltar à escrita à mão.</p>
    <div class="card-editor-actions"><button type="button" data-generate></button><button type="button" class="secondary" data-manual>Usar só a equação</button></div>
    <p class="card-message" data-status role="status"></p>
    <section data-result hidden><h4>Prévia do professor</h4>
    <p data-review class="card-message"></p>
    <details data-edit><summary>Revisar e editar</summary><div data-fields></div></details>
    <label data-format>Compartilhar<select data-scope><option value="problem">Só o enunciado</option><option value="all">Resolução completa</option></select></label>
    <div data-preview class="card-preview"></div>
    <div class="card-editor-actions"><button type="button" data-place>Posicionar na folha</button><button type="button" class="secondary" data-center>Inserir no centro</button></div></section>`;
  root.querySelector('.board-toolbar').after(panel);
  const el=k=>panel.querySelector('[data-'+k+']'),input=el('prompt'),pad=el('pad'),status=el('status');
  let kind=null,draft=null,controller=null,hasInk=false,pen=null,version=0;
  const prompts=new Map(),prepared=new Map();
  const attachment=mountImageInput(panel,{signal:life.signal,changed:invalidate,refresh});
  function refresh(){
    if(!kind)return;
    const busy=Boolean(controller)||attachment.busy;
    el('priority').hidden=kind!=='equation'||!attachment.image||!hasInk;
    el('hand').hidden=el('manual').hidden=kind!=='equation'||Boolean(attachment.image);
    const hasText=Boolean(input.value.trim());
    el('generate').disabled=busy||!ready()||!(hasText||kind==='equation'&&hasInk||attachment.image);
    el('manual').disabled=!ready()||busy||!hasText||input.value.trim().length>240;
    el('center').disabled=el('place').disabled=busy||!ready()||!draft||!validCard(draft);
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
    if(kind){
      prompts.set(kind,input.value);
      if(draft)prepared.set(kind,{draft,scope:el('scope').value});
      else prepared.delete(kind);
    }
    invalidate();kind=next;panel.hidden=!kind;el('hand').open=false;
    attachment.setActive(kind==='question'||kind==='equation');
    if(!kind)return;
    if(kind==='equation')wipe();
    input.value=prompts.get(kind)||'';input.placeholder=modes[kind].hint;el('field').textContent=modes[kind].field;
    el('generate').textContent=modes[kind].button;
    el('symbols').hidden=kind!=='equation';
    const saved=prepared.get(kind);
    if(saved)preview(saved.draft,saved.scope);
    refresh();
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
  el('level').addEventListener('change',()=>{prepared.clear();invalidate();},ev);
  function selectedCard(){
    if(el('scope').value==='problem'&&['equation','question'].includes(draft.kind)){
      // No answer or hidden steps travel over the data channel in exercise mode.
      return {kind:'expression',title:draft.kind==='equation'?'Resolva a equação':'Agora é sua vez',lead:draft.lead,steps:[],answer:''};
    }
    return {...draft,steps:[...draft.steps]};
  }
  function renderReview(){
    if(!draft)return;
    const valid=validCard(draft);
    el('review').textContent=valid?reviewNotes(draft):'Preencha todos os campos. Use de 1 a 6 etapas de até 200 caracteres cada.';
    el('review').classList.toggle('alert-check',draft.kind==='equation'&&linearCheck(draft.lead,draft.answer)===false);
    el('preview').replaceChildren();
    if(valid)showCardText(el('preview'),selectedCard());
    refresh();
  }
  function preview(card,scope){
    draft={...card,steps:[...card.steps]};
    el('result').hidden=false;el('edit').open=false;
    const exercise=['equation','question'].includes(card.kind);
    el('format').hidden=!exercise;
    el('scope').value=scope||(exercise?'problem':'all');
    const fields=el('fields');fields.replaceChildren();
    function field(key,name,limit,rows){
      const label=doc.createElement('label'),area=doc.createElement('textarea');
      label.textContent=name;area.rows=rows;area.dataset.reviewField=key;area.maxLength=limit;
      area.value=key==='steps'?draft.steps.join('\n'):draft[key];
      label.append(area);fields.append(label);
    }
    field('title','Título',84,2);
    field('lead',card.kind==='summary'?'Ideia central':'Enunciado',240,3);
    if(card.kind!=='expression'){
      field('steps','Etapas ou tópicos, um por linha',1205,6);
      field('answer',card.kind==='summary'?'Exemplo':'Resposta e conferência',240,3);
    }
    renderReview();
    status.textContent='Confira o conteúdo antes de compartilhar. Você pode editar sem gerar de novo.';
  }
  el('fields').addEventListener('input',event=>{
    const key=event.target.dataset.reviewField;
    if(!draft||!['title','lead','steps','answer'].includes(key))return;
    const value=event.target.value.trim();
    draft[key]=key==='steps'?value.split(/\n/).map(s=>s.trim()).filter(Boolean):value;
    renderReview();
  },ev);
  el('scope').addEventListener('change',renderReview,ev);
  el('manual').addEventListener('click',()=>{const lead=input.value.trim();if(!lead||lead.length>240)return;
    preview({kind:'expression',title:'Equação',lead,steps:[],answer:''});},ev);
  el('generate').addEventListener('click',async()=>{
    if(controller||attachment.busy||!ready()||el('generate').disabled)return;
    const previous=draft,priorScope=el('scope').value;invalidate();
    const serial=version,task=kind;
    controller=new win.AbortController();status.textContent='A IA está preparando o box…';refresh();
    try{
      const image=attachment.image||(task==='equation'&&hasInk?pad.toDataURL('image/jpeg',.84):null);
      const card=await generate({kind:task,prompt:teachingPrompt(task,input.value.trim(),el('level').value),image,signal:controller.signal});
      if(serial!==version)return;
      if(!validCard(card)||card.kind!==task)throw Error('Resposta incompleta. Tente de novo.');
      preview(card);
    }catch(error){
      if(serial===version){
        if(previous)preview(previous,priorScope);
        status.textContent=(error.message||'Tente novamente.')+(previous?' Mantivemos a prévia anterior.':'');
      }
    }
    finally{if(serial===version){controller=null;refresh();}}
  },ev);
  function placeAt(position,centered=false){
    if(!kind)return false;
    if(draft&&!attachment.busy&&ready()&&validCard(draft)){
      const card=selectedCard();
      const entry={type:'text',text:(card.kind==='expression'?card.lead:card.title+' · '+card.answer).slice(0,160),color:root.querySelector('#board-color').value,position,card,...(centered?{centered:true}:{})};
      if(publish(entry)){
        if(card.kind==='expression'&&draft.kind!=='expression'){
          renderReview();
          status.textContent='Enunciado no quadro. Quando quiser mostrar os passos, selecione “Resolução completa” e insira em outro espaço ou em uma nova folha.';
        }else{
          draft=null;prepared.delete(kind);el('result').hidden=true;status.textContent='Box colocado no quadro.';refresh();
        }
      }
    }else status.textContent=controller?'Aguarde a resposta da IA.':'Prepare o box antes de posicioná-lo.';
    return true;
  }
  el('center').addEventListener('click',()=>placeAt([.5,.5],true),ev);
  el('place').addEventListener('click',()=>{drawMode();root.querySelector('#board-viewport').scrollIntoView({block:'center'});status.textContent='Toque na folha para colocar o box.';},ev);
  panel.hidden=true;tool.addEventListener('change',switchMode,ev);switchMode();
  return {placeAt,refresh,dispose(){version++;controller?.abort();life.abort();if(kind)tool.value='pen';options.forEach(o=>o.remove());panel.remove();}};
}
