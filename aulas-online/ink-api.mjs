import {visiblyDifferent,needsContourPolish} from './ink-visual-fit.mjs?v=20261209-resultado1';
import {nearbyInk} from './ink-neighborhood.mjs?v=20261209-context1';
import {regularizeStroke} from './ink-curves.mjs?v=20261209-cursiva1';
import {alignMathInk,analyzeMathInk} from './ink-math-geometry.mjs?v=20261209-cursiva1';
import {recognizeLocalCharacters} from './ink-characters.mjs?v=20261209-cursiva1';
import {applyLettering,unaffectedReadings} from './ink-lettering.mjs?v=20261209-letras2';
import {InkWordMemory} from './ink-word-memory.mjs?v=20261209-visual1';
import {analyzeInkLayout,groupFitsLayout} from './ink-layout-guards.mjs?v=20261209-letras2';
import {validatedReadings,visualFeedback,calligraphyWord} from './ink-service.mjs?v=20261209-letras2';
// Coordinates remain in the board's original pixel space until the shared action is built.
const distance=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
const cap=(n,min,max)=>Math.max(min,Math.min(max,n));
function reducedStroke(stroke,count){
 if(stroke.length<=count)return stroke.map(p=>[...p]);
 const keep=new Set([0,stroke.length-1]);
 for(const dim of [0,1]){
  let min=0,max=0;
  for(let i=1;i<stroke.length;i++){if(stroke[i][dim]<stroke[min][dim])min=i;if(stroke[i][dim]>stroke[max][dim])max=i;}
  keep.add(min);keep.add(max);
 }
 const remaining=count-keep.size;
 if(remaining>0){
  const other=Array.from({length:stroke.length},(_,i)=>i).filter(i=>!keep.has(i));
  for(let i=0;i<remaining;i++)keep.add(other[Math.floor((i+.5)*other.length/remaining)]);
 }
 return [...keep].sort((a,b)=>a-b).map(i=>[...stroke[i]]);
}
export function limitInkPoints(strokes,max=4096){
 const lengths=strokes.map(stroke=>stroke.length),total=lengths.reduce((a,b)=>a+b,0);
 if(total<=max)return strokes.map(stroke=>stroke.map(p=>[...p]));
 const sizes=lengths.map(n=>Math.min(n,6)),base=sizes.reduce((a,b)=>a+b,0);
 let given=0,sum=0;
 return strokes.map((stroke,i)=>{
  sum+=(lengths[i]-sizes[i])*(max-base)/(total-base);
  const extra=Math.floor(sum+1e-8)-given;given+=extra;
  return reducedStroke(stroke,sizes[i]+extra);
 });
}
// Keep previous strokes intact as new strokes arrive; only changed strokes need curve fitting.
function adjustedStroke(stroke, firm, shape, cache) {
 const previous=cache?.get(stroke);
 if(previous && previous.firm===firm && previous.shape===shape)return previous.path;
 const path=regularizeStroke(stroke,{firm,shape});
 cache?.set(stroke,{firm,shape,path});
 return path;
}
export function tidyInk(strokes,interpretation,firm=true,cache,analysis) {
 const shape=strokes.length===1&&interpretation?.kind==='shape'?interpretation.shape:null;
 const curved=strokes.map(s=>adjustedStroke(s,firm,shape,cache));
 return alignMathInk(strokes,curved,interpretation,analysis);
}
const instructions=`
 <p class="ink-guide">Escreva no tamanho desejado. O quadro melhora as curvas da sua letra e ajusta os algarismos pelo formato que você desenhou.</p>
 <div class="ink-ai-actions">
  <button type="button" data-ai="apply">Fixar no quadro</button>
  <button type="button" data-ai="compare" aria-pressed="false" class="secondary">Ver original</button>
 </div>
 <details class="ink-ai-options"><summary>Opções do rascunho</summary>
 <div><label>Estilo da escrita <select data-ai="strength"><option value="firm">Letras cursivas de caderno</option><option value="soft">Suavizar meu traço</option></select></label>
 <button type="button" data-ai="finish" class="secondary">Revisar desenho com IA</button>
 <button type="button" data-ai="original" class="secondary">Compartilhar original</button>
 <button type="button" data-ai="undo" class="secondary">Desfazer último traço</button></div></details>
 <details data-ai="word-editor" class="ink-ai-options"><summary>Corrigir leitura da palavra</summary><div><label>Trecho <select data-ai="word-target"></select></label><label>Palavra escrita <input data-ai="word-input" maxlength="32" autocomplete="off"></label><button type="button" data-ai="word-apply">Redesenhar palavra</button></div></details>
 <p data-ai="status" class="ink-ai-status" role="status" aria-live="polite"></p>`;
const shapeNames={circle:'círculo',square:'quadrado',rectangle:'retângulo',triangle:'triângulo',line:'linha'};
export function mountInkApi({panel,canvas,surface,canWrite,color,width,publish,recognize,onPreview,getBoardInk}){
 const doc=canvas.ownerDocument,win=doc.defaultView;
 panel.innerHTML=instructions;const field=k=>panel.querySelector('[data-ai="'+k+'"]');
 if(onPreview)panel.querySelector('.ink-guide').textContent='Escreva uma palavra e faça uma pausa. Quando a IA identificar as letras, a turma verá a palavra em cursiva no mesmo lugar. Use Fixar no quadro para guardá-la.';
 if(typeof recognize!=='function'){
  field('finish').hidden=true;
  if(!onPreview)panel.querySelector('.ink-guide').textContent='Os números e as formas se ajustam neste aparelho. Use Fixar no quadro para mostrar à turma.';
 }
 panel.querySelector('.ink-ai-options').append(panel.querySelector('.ink-guide'));
 const layer=doc.createElement('canvas');layer.className='ink-preview';layer.setAttribute('aria-hidden','true');layer.width=canvas.width;layer.height=canvas.height;layer.hidden=true;surface.append(layer);
 const life=new win.AbortController(),events={signal:life.signal};
 const curveCache=new WeakMap();
 const wordMemory=new InkWordMemory();
 let strokes=[],current=null,style=null,pending=null,version=0,timer,frame,active=false,writable=false,disposed=false;
 let manualWords=[],wordOptions=[],optionsKey='';
 const appliedWords=new Set();
 let lastReviewNote='';
 let hint=null,preview=null,viewOriginal=false,state='empty';
 let revision=0,checked=-1,failed=-1,automaticAfter=0,blockedUntil=0;
 let waitReason='';
 const reviewTimes=[];
 let neighbors=[],combinedMath=null,combined=null;
 let measuredRevision=-1,math,layout,localCharacters=[],confirmed=[],cursive=[],keep=[],recalled=[];
 const fitCache=new Map();
 let liveTimer=null,lastLive=0,liveShown=false;
 let normalizedPaths=null,normalizedSource=null;
 const canEdit=()=>active&&writable&&canWrite()&&!disposed;
 function cancel(){
  version++;win.clearTimeout(timer);if(pending){pending.controller.abort();pending=null;}
 }
 function status(message){
  field('status').textContent=message;
 }
 function wordEditor(){
  const options=[];
  if(!current&&strokes.length&&canEdit()&&field('strength').value==='firm'&&layout){
   for(const g of [...manualWords,...cursive,...recalled,...confirmed.filter(g=>calligraphyWord(g.text))]){
    if(!options.some(o=>o.strokeIndices.some(i=>g.strokeIndices.includes(i))))
     options.push({strokeIndices:g.strokeIndices,reading:g.reading||g.text||''});
   }
   if(!options.length){
    const ids=strokes.map((_,i)=>i);
    if(groupFitsLayout({kind:'cursive',reading:true,strokeIndices:ids},layout))
     options.push({strokeIndices:ids,reading:''});
   }
  }
  const key=JSON.stringify(options);
  if(key!==optionsKey){
   optionsKey=key;wordOptions=options;
   const select=field('word-target');select.replaceChildren();
   options.forEach((g,i)=>{const option=doc.createElement('option');option.value=String(i);
    option.textContent=g.reading||'Trecho '+(i+1);select.append(option);});
   field('word-input').value=options[0]?.reading||'';
  }
  field('word-editor').hidden=!options.length;
 }
 function buttons(){
  wordEditor();
  const valid=canEdit(),has=Boolean(strokes.length),busy=state==='recognizing'||Boolean(current);
  field('finish').disabled=!valid||!has||busy||checked===revision||typeof recognize!=='function';
  field('apply').disabled=!valid||!has||Boolean(current)||!preview;
  field('apply').textContent=viewOriginal?'Compartilhar original':'Fixar no quadro';
  field('original').disabled=!valid||!has||Boolean(current);
  field('strength').disabled=!valid||Boolean(current);field('undo').disabled=!valid||!has||Boolean(current);
  field('compare').disabled=!has||!preview;field('compare').setAttribute('aria-pressed',String(viewOriginal));
  field('compare').textContent=viewOriginal?'Ver ajustado':'Ver original';
 }
 function paintPath(ctx,points,inProgress){
  if(!points.length)return;
  ctx.beginPath();ctx.moveTo(...points[0]);
  if(inProgress&&points.length>2&&ctx.quadraticCurveTo){
   for(let i=1;i<points.length-1;i++){
    const a=points[i],b=points[i+1];
    ctx.quadraticCurveTo(a[0],a[1],(a[0]+b[0])/2,(a[1]+b[1])/2);
   }
   ctx.lineTo(...points.at(-1));
  }else for(let i=1;i<points.length;i++)ctx.lineTo(...points[i]);
  if(points.length===1)ctx.lineTo(points[0][0]+.1,points[0][1]+.1);
  ctx.stroke();
 }
 function redraw(){
  frame=null;const ctx=layer.getContext('2d');ctx.clearRect(0,0,layer.width,layer.height);
  if(!active||!style)return;
  ctx.lineCap='round';ctx.lineJoin='round';ctx.lineWidth=style.width;ctx.strokeStyle=style.color;
  // Keep completed strokes corrected while the next symbol is being drawn.
  const originals=current?strokes.slice(0,-1):strokes;
  const completed=viewOriginal?originals:(preview||originals);
  for(const path of completed)paintPath(ctx,path,false);
  if(current)paintPath(ctx,current.points,true);
 }
 function renderSoon(){if(frame==null)frame=win.requestAnimationFrame?.(redraw)??win.setTimeout(redraw,16);}
 function normalize(points){return points.map(([x,y])=>[cap(x/canvas.width,0,1),cap(y/canvas.height,0,1)]);}
 function cancelLiveTimer(){win.clearTimeout(liveTimer);liveTimer=null;}
 function hideLive(){
  cancelLiveTimer();
  if(liveShown){liveShown=false;onPreview?.(null,'clear');}
 }
 function sendLive(phase){
  cancelLiveTimer();
  if(!onPreview||!canEdit()||!style)return;
  let paths=preview||[];
  if(current){
   if(paths.length>=96)paths=strokes.slice(0,-1);
   paths=[...paths,current.points];
  }
  if(!paths.length){hideLive();return;}
  let output;
  if(!current&&paths===normalizedSource)output=normalizedPaths;
  else if(current&&paths.reduce((n,path)=>n+path.length,0)>4096)output=limitInkPoints(paths).map(normalize);
  else if(current&&preview===normalizedSource&&paths.length===normalizedPaths?.length+1)
   output=[...normalizedPaths,normalize(current.points)];
  else output=paths.map(normalize);
  if(!current){normalizedSource=paths;normalizedPaths=output;}
  lastLive=win.performance.now();liveShown=true;
  onPreview({type:'tidy-ink',color:style.color,width:style.width,strokes:output},phase);
 }
 function streamMove(){
  if(!onPreview||liveTimer!==null)return;
  const delay=40-(win.performance.now()-lastLive);
  if(delay<=0)sendLive('drawing');
  else liveTimer=win.setTimeout(()=>sendLive('drawing'),delay);
 }
 function buildPreview(){
  // The live pen path is painted and sent separately until pointerup.
  const finished=current?strokes.slice(0,-1):strokes;
  const finishedRevision=current?revision-1:revision;
  if(measuredRevision!==finishedRevision){
   neighbors=finished.length?nearbyInk(finished,getBoardInk?.()):[];
   combined=neighbors.length?[...neighbors,...finished]:null;
   combinedMath=combined?analyzeMathInk(combined):null;
   math=analyzeMathInk(finished);
   layout=analyzeInkLayout(finished,math);
   const known=wordMemory.recognize(finished,math).map(g=>({reading:g.text,strokeIndices:g.strokeIndices}));
   recalled=[...known,...wordMemory.recognizeRegions(finished,math)].filter(g=>groupFitsLayout({kind:'cursive',...g},layout));
   const reserved=[...layout.protectedIndices,...recalled.flatMap(g=>g.strokeIndices)];
   localCharacters=validatedReadings(recognizeLocalCharacters(finished,math),finished.length,reserved)
    .filter(g=>groupFitsLayout(g,layout));
   fitCache.clear();
   measuredRevision=finishedRevision;
  }
  const firm=field('strength').value==='firm',geometry=tidyInk(finished,hint,firm,curveCache,math);
  if(combined){
   const curves=combined.map(path=>adjustedStroke(path,firm,null,curveCache));
   const aligned=alignMathInk(combined,curves,null,combinedMath);
   for(let i=0;i<finished.length;i++)if(aligned[neighbors.length+i]!==curves[neighbors.length+i])geometry[i]=aligned[neighbors.length+i];
  }
  appliedWords.clear();
  preview=limitInkPoints(firm?applyLettering(geometry,finished,layout,
   {remote:confirmed,local:localCharacters,cursive:[...manualWords,...cursive,...recalled],keep,appliedWords},fitCache):geometry);renderSoon();buttons();
  sendLive('adjusted');
 }
 function local(message){
  hint=null;state='local';buildPreview();status(message);
 }
 function setInitial(){
  manualWords=[];lastReviewNote='';state='empty';hint=null;preview=null;viewOriginal=false;confirmed=[];localCharacters=[];cursive=[];keep=[];recalled=[];measuredRevision=-1;
  fitCache.clear();
  normalizedSource=null;normalizedPaths=null;
  hideLive();
  status(!writable?'Aguarde o professor liberar o quadro.':'Escreva no quadro para começar.');
  renderSoon();buttons();
 }
 function operatorIndices(info){
  return [info.barIndex,...(info.barIndices||[]),...(info.plusPairs||[]).flat(),...(info.equalPairs||[]).flat()];
 }
 function rememberReview(result,source,originalLayout,extras){
  const visual=visualFeedback(result,source.length);
  const operators=new Set(operatorIndices(result));
  function intact(groups){
   for(const extra of extras)groups=unaffectedReadings(groups,source,extra);
   return groups;
  }
  const glyphs=intact(visual.characters.filter(g=>!g.strokeIndices.some(i=>operators.has(i))&&groupFitsLayout(g,originalLayout)));
  const regions=intact(visual.cursiveGroups.filter(g=>!g.strokeIndices.some(i=>operators.has(i))&&groupFitsLayout({kind:'cursive',...g},originalLayout)));
  const labeled=new Set([...regions,...glyphs].flatMap(g=>g.strokeIndices));
  const contourOnly=[];
  if(result.kind==='ink')for(const [i,path] of source.entries()){
   if(labeled.has(i)||operators.has(i)||!needsContourPolish(path))continue;
   const g={strokeIndices:[i]};
   if(groupFitsLayout({kind:'cursive',...g},originalLayout))contourOnly.push(g);
  }
  const safeCurves=intact(contourOnly);
  const vetoes=intact(visual.keepStrokeIndices.map(i=>({strokeIndices:[i]}))).flatMap(g=>g.strokeIndices);
  const updated=new Set([...vetoes,...glyphs.flatMap(g=>g.strokeIndices),...regions.flatMap(g=>g.strokeIndices),...safeCurves.flatMap(g=>g.strokeIndices)]);
  if(!updated.size)return false;
  keep=[...keep.filter(i=>!updated.has(i)),...vetoes];
  confirmed=[...confirmed.filter(g=>g.strokeIndices.every(i=>!updated.has(i))),...glyphs];
  cursive=[...cursive.filter(g=>g.strokeIndices.every(i=>!updated.has(i))),...regions,...safeCurves];
  wordMemory.learnRegions(source,regions.filter(g=>!g.reading));
  wordMemory.learn(source,regions.filter(g=>g.reading).map(g=>({text:g.reading,strokeIndices:g.strokeIndices})));
  return true;
 }
 function waiting(until,reason){
  const seconds=Math.max(1,Math.ceil((until-Date.now())/1000));
  const interval=seconds<60?seconds+' s':Math.ceil(seconds/60)+' min';
  status((reason?reason+' ':'')+'Revisão da IA em '+interval+'. Você pode continuar escrevendo.');
 }
 async function review(manual=true){
  if(!canEdit()||current||!strokes.length||pending||checked===revision||!manual&&failed===revision)return;
  const now=Date.now();
  while(reviewTimes.length&&reviewTimes[0]<=now-60000)reviewTimes.shift();
  const next=Math.max(blockedUntil,manual?0:automaticAfter,reviewTimes.length>=6?reviewTimes[0]+60001:0);
  if(now<next){waiting(next,blockedUntil>now?waitReason:'');win.clearTimeout(timer);timer=win.setTimeout(()=>review(manual),next-now);return;}
  cancel();const stamp=version;
  if(typeof recognize!=='function'){local('Serviço de IA indisponível. Confira a prévia com suavização local.');return;}
  const ctl=new win.AbortController(),sourceRevision=revision,source=strokes.slice(),originalLayout=layout;
  pending={controller:ctl,manual};state='recognizing';reviewTimes.push(now);
  automaticAfter=now+12500;
  status('Traços ajustados. A IA está revisando o desenho.');buttons();
  try{
   const useLettering=field('strength').value==='firm';
   const result=await recognize({strokes:limitInkPoints(strokes),...(useLettering?{mode:'visual-ink',...(neighbors.length?{contextStrokes:neighbors}:{})}:{}),signal:ctl.signal});
   if(stamp!==version||disposed||!canEdit())return;
   if(revision!==sourceRevision){
    // An automatic reading of the previous word may finish while the next word
    // is being written. Only reuse groups that the new pen strokes did not touch.
    if(useLettering&&['ink','fraction','uncertain'].includes(result?.kind)&&
       rememberReview(result,source,originalLayout,strokes.slice(source.length))&&current)buildPreview();
    return;
   }
   if(!result||!['ink','fraction','shape','uncertain'].includes(result.kind)){failed=revision;automaticAfter=Date.now()+60000;local('Resposta inesperada da IA. A prévia usa suavização local.');return;}
   const previousPreview=preview||source;
   checked=revision;failed=-1;
   if(useLettering)rememberReview(result,source,originalLayout,[]);
   if(result.kind==='uncertain'){local('A IA teve dúvida. A prévia usa suavização local e preserva a disposição dos traços.');return;}
   hint=result;state='ready';viewOriginal=false;buildPreview();
   if(frame!=null){if(win.cancelAnimationFrame)win.cancelAnimationFrame(frame);else win.clearTimeout(frame);redraw();}
   const note=result.barIndices?.length>1?'Frações identificadas. Cada barra foi ajustada no lugar.':result.kind==='fraction'?'Fração identificada. Numerador e denominador permanecem onde você escreveu.':result.kind==='shape'&&shapeNames[result.shape]?'Figura identificada: '+shapeNames[result.shape]+'. Confira o contorno no quadro.':'Ajuste pronto. A posição e o tamanho da escrita foram preservados.';
   const words=[...appliedWords];
   const changed=visiblyDifferent(previousPreview,preview);
   const identified=result.kind==='fraction'?'Fração identificada. ':result.kind==='shape'&&shapeNames[result.shape]?'Forma identificada ('+shapeNames[result.shape]+'). ':'';
   lastReviewNote=words.length?'Caligrafia aplicada: '+words.join(', ')+'. Use Ver original para comparar.':changed?(cursive.length?'Curvas da escrita ajustadas no quadro. Use Ver original para comparar.':note):
    visiblyDifferent(source,preview)?identified+'Revisão concluída. O ajuste já estava visível enquanto você escrevia. Use Ver original para comparar.':
    identified+'Revisão concluída. A IA preservou estes traços. Nenhuma alteração visível.';
   if(!words.length&&cursive.length)lastReviewNote+=' Para escolher as letras exatas, abra Corrigir leitura da palavra.';
   status(lastReviewNote);
  }catch(error){
   if(stamp!==version||disposed||!canEdit())return;
   if(Number.isFinite(error?.retryAfterSeconds)){
    blockedUntil=Date.now()+Math.min(86400,Math.max(1,error.retryAfterSeconds))*1000+250;
    waitReason=error.message;
    reviewTimes.pop();failed=-1;state='draft';
    if(!current){waiting(blockedUntil,waitReason);win.clearTimeout(timer);timer=win.setTimeout(()=>review(manual),blockedUntil-Date.now());}
    return;
   }
   if(revision!==sourceRevision){automaticAfter=Date.now()+60000;return;}
   failed=revision;automaticAfter=Date.now()+60000;
   local((error?.message||'Não foi possível consultar a IA.')+' O quadro continua com suavização local.');
  }finally{
   if(stamp===version){
    pending=null;
    if(sourceRevision!==revision&&!current&&canEdit()){win.clearTimeout(timer);schedule();}
    else buttons();
   }
  }
 }
 function schedule(){
  if(!strokes.length){setInitial();return;}
  if(checked===revision){buildPreview();status(state==='ready'?(lastReviewNote||'Ajuste pronto para conferir.'):'Confira a prévia com suavização local.');return;}
  hint=null;state='draft';buildPreview();
  const handled=new Set([...manualWords.flatMap(g=>g.strokeIndices),...math.barIndices,...math.plusPairs.flat(),...(math.equalPairs||[]).flat(),
   ...confirmed.flatMap(g=>g.strokeIndices),...localCharacters.flatMap(g=>g.strokeIndices),
   ...layout.protectedIndices,...keep,...cursive.flatMap(g=>g.strokeIndices),...recalled.flatMap(g=>g.strokeIndices)]);
  const completed=strokes.every((_,i)=>handled.has(i));
  if(completed&&(math.barIndices.length||math.plusPairs.length||math.equalPairs?.length)){
   const bars=math.barIndices.length;
   status(bars>1?'Barras de fração alinhadas.':bars===1?'Barra de fração alinhada.':'Sinais alinhados.');
   return;
  }
  if(completed){status('Ajuste visual pronto.');return;}
  if(typeof recognize!=='function'||field('strength').value==='soft'){status('Traços ajustados neste aparelho.');return;}
  status('Continue escrevendo. A IA confere o formato dos traços após uma pausa.');
  // A single stroke can be part of a digit. Its visual adjustment is immediate,
  // while the remote review waits for a group and respects the teacher quota.
  if(!pending&&failed!==revision&&(strokes.length>=2||strokes[0].length>=5)){
   const when=Math.max(automaticAfter,blockedUntil);
   if(when>Date.now())waiting(when,blockedUntil>Date.now()?waitReason:'');
   timer=win.setTimeout(()=>review(false),Math.max(260,when-Date.now()));
  }
 }
 function coords(e,box){
  return [cap((e.clientX-box.left)*canvas.width/box.width,0,canvas.width),cap((e.clientY-box.top)*canvas.height/box.height,0,canvas.height)];
 }
 function append(points,p){if(distance(points.at(-1),p)>.45)points.push(p);}
 function down(e){
  if(!canEdit()||current||e.button!==0||e.isPrimary===false)return;
  if(strokes.length>=96){status('Este rascunho já contém 96 traços. Confirme-o para iniciar outro.');return;}
  e.preventDefault();const rect=canvas.getBoundingClientRect();
  if(!rect.width||!rect.height)return;
  if(pending?.manual)cancel();else win.clearTimeout(timer);
  revision++;if(!style)style={color:color(),width:Number(width())};
  hint=null;viewOriginal=false;field('compare').setAttribute('aria-pressed','false');state='drawing';
  const points=[coords(e,rect)];strokes.push(points);current={id:e.pointerId,rect,points};canvas.setPointerCapture?.(e.pointerId);
  status('Escrevendo.');buttons();renderSoon();sendLive('drawing');
 }
 function move(e){
  if(!current||current.id!==e.pointerId)return;
  const list=e.getCoalescedEvents?.()??[];for(const sample of list.length?list:[e])append(current.points,coords(sample,current.rect));
  if(current.points.length>8192){
   const shorter=reducedStroke(current.points,4096);strokes[strokes.length-1]=shorter;current.points=shorter;
  }
  renderSoon();streamMove();
 }
 function end(e){
  if(!current||current.id!==e.pointerId)return;
  if(e.type==='pointerup')append(current.points,coords(e,current.rect));
  // When the device cancels a gesture, discard its incomplete stroke.
  if(e.type!=='pointerup'){
   current=null;strokes.pop();revision++;hideLive();
   if(!strokes.length){style=null;setInitial();}else schedule();
   return;
  }
  manualWords=unaffectedReadings(manualWords,strokes,current.points);
  confirmed=unaffectedReadings(confirmed,strokes,current.points);
  cursive=unaffectedReadings(cursive,strokes,current.points);
  keep=unaffectedReadings(keep.map(i=>({strokeIndices:[i]})),strokes,current.points).flatMap(g=>g.strokeIndices);
  current=null;
  if(strokes.reduce((n,s)=>n+s.length,0)>4096)strokes=limitInkPoints(strokes);
  schedule();
  // Commit the final geometry to the canvas now, even when the next frame is delayed.
  if(frame!=null){
   if(win.cancelAnimationFrame)win.cancelAnimationFrame(frame);else win.clearTimeout(frame);
   redraw();
  }
 }
 function apply(original){
  if(!canEdit()||!strokes.length||current||!original&&!preview)return;
  const points=original?strokes:preview;
  const action={type:'tidy-ink',strokes:limitInkPoints(points).map(normalize),color:style.color,width:style.width};
  cancel();
  let ok;
  try{ok=publish(action);}catch{ok=false;}
  if(ok===false){state='draft';status('Não foi possível compartilhar. Seu rascunho continua no quadro.');buttons();return;}
  strokes=[];style=null;setInitial();status(original?'Traços originais compartilhados.':'Ajuste compartilhado no quadro.');
 }
 function clear(){
  cancel();revision++;current=null;strokes=[];style=null;setInitial();
  // Clear the local bitmap before returning, including in a background tab.
  if(frame!=null){win.cancelAnimationFrame?.(frame);win.clearTimeout(frame);redraw();}
 }
 for(const [name,fn] of [['pointerdown',down],['pointermove',move],['pointerup',end],['pointercancel',end],['lostpointercapture',end]])canvas.addEventListener(name,fn,events);
 field('word-target').addEventListener('change',()=>{field('word-input').value=wordOptions[Number(field('word-target').value)]?.reading||'';},events);
 field('word-apply').addEventListener('click',()=>{
  const target=wordOptions[Number(field('word-target').value)],reading=field('word-input').value.trim().normalize('NFC');
  if(!canEdit()||current||!target)return;
  if(!calligraphyWord(reading)){status('Informe uma palavra, incluindo os acentos.');return;}
  cancel();const g={reading,strokeIndices:[...target.strokeIndices]};
  manualWords=[...manualWords.filter(old=>!old.strokeIndices.some(i=>g.strokeIndices.includes(i))),g];
  wordMemory.learn(strokes,[{text:reading,strokeIndices:g.strokeIndices}]);
  viewOriginal=false;state='ready';buildPreview();lastReviewNote=appliedWords.has(reading)?'Caligrafia aplicada: '+reading+'.':'O trecho é grande demais. Fixe parte dele e redesenhe a palavra separadamente.';status(lastReviewNote);
 },events);
 field('finish').addEventListener('click',()=>review(true),events);field('apply').addEventListener('click',()=>apply(viewOriginal),events);field('original').addEventListener('click',()=>apply(true),events);
 field('strength').addEventListener('change',()=>{if(strokes.length){cancel();schedule();}},events);
 field('compare').addEventListener('click',()=>{viewOriginal=!viewOriginal;buttons();renderSoon();},events);
 field('undo').addEventListener('click',()=>{if(!canEdit()||current)return;cancel();revision++;strokes.pop();
  manualWords=manualWords.filter(group=>group.strokeIndices.every(i=>i<strokes.length));
  confirmed=confirmed.filter(group=>group.strokeIndices.every(i=>i<strokes.length));
  cursive=cursive.filter(group=>group.strokeIndices.every(i=>i<strokes.length));keep=keep.filter(i=>i<strokes.length);
  if(!strokes.length)style=null;schedule();},events);
 function restyle(){
  if(!active||!writable||!style)return;
  style={color:color(),width:Number(width())};
  renderSoon();sendLive(current?'drawing':'adjusted');
 }
 function update(show,allowed){
  if(active===show&&writable===allowed)return;
  active=show;writable=allowed;panel.hidden=!show;layer.hidden=!show;
  if(!allowed){clear();return;}
  if(!show){cancel();hideLive();return;}
  restyle();
  if(strokes.length){schedule();return;}setInitial();
 }
 function invalidateContext(){
  cancel();measuredRevision=-1;checked=-1;confirmed=[];cursive=[];keep=[];hint=null;
  if(strokes.length&&active&&writable){if(current)buildPreview();else schedule();}
 }
 function captureDraft(){
  if(!strokes.length||!style)return null;
  const paths=viewOriginal||!preview||current?strokes:preview;
  const action={type:'tidy-ink',strokes:limitInkPoints(paths).map(normalize),color:style.color,width:style.width};
  return {strokes,style,preview,current:Boolean(current),manualWords,confirmed,cursive,keep,layout,viewOriginal,action};
 }
 function restoreDraft(saved){
  if(!saved)return;
  strokes=saved.strokes;style=saved.style;manualWords=saved.manualWords;confirmed=saved.confirmed;
  cursive=saved.cursive;keep=saved.keep;layout=saved.layout;viewOriginal=saved.viewOriginal;revision++;
  measuredRevision=-1;state='draft';preview=saved.current?strokes:saved.preview||strokes;
  if(active&&writable){renderSoon();buttons();sendLive('adjusted');status('Rascunho recuperado. Confira e fixe no quadro.');}
 }
 return {update,clear,captureDraft,restoreDraft,restyle,invalidateContext,dispose(){disposed=true;cancel();hideLive();wordMemory.clear();life.abort();if(frame!=null){win.cancelAnimationFrame?.(frame);win.clearTimeout(frame);}strokes=[];layer.remove();}};
}
