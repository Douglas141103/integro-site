import {regularizeStroke} from './ink-curves.mjs?v=20261209-cursiva1';
import {alignMathInk,analyzeMathInk} from './ink-math-geometry.mjs?v=20261209-cursiva1';
import {recognizeLocalCharacters} from './ink-characters.mjs?v=20261209-cursiva1';
import {applyLettering,unaffectedReadings} from './ink-lettering.mjs?v=20261209-cursiva1';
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
 <p class="ink-guide">Escreva no tamanho desejado. Os números reconhecidos ganham traços regulares. Faça uma pausa ao terminar a palavra para ver a caligrafia cursiva.</p>
 <div class="ink-ai-actions">
  <button type="button" data-ai="apply">Compartilhar no quadro</button>
  <button type="button" data-ai="compare" aria-pressed="false" class="secondary">Ver original</button>
 </div>
 <details class="ink-ai-options"><summary>Opções do rascunho</summary>
 <div><label>Estilo da escrita <select data-ai="strength"><option value="firm">Caligrafia arredondada</option><option value="soft">Suavizar meu traço</option></select></label>
 <button type="button" data-ai="finish" class="secondary">Revisar com IA</button>
 <button type="button" data-ai="original" class="secondary">Compartilhar original</button>
 <button type="button" data-ai="undo" class="secondary">Desfazer último traço</button></div></details>
 <p data-ai="status" class="ink-ai-status" role="status" aria-live="polite"></p>`;
const shapeNames={circle:'círculo',square:'quadrado',rectangle:'retângulo',triangle:'triângulo',line:'linha'};
export function mountInkApi({panel,canvas,surface,canWrite,color,width,publish,recognize}){
 const doc=canvas.ownerDocument,win=doc.defaultView;
 panel.innerHTML=instructions;const field=k=>panel.querySelector('[data-ai="'+k+'"]');
 const layer=doc.createElement('canvas');layer.className='ink-preview';layer.setAttribute('aria-hidden','true');layer.width=canvas.width;layer.height=canvas.height;layer.hidden=true;surface.append(layer);
 const life=new win.AbortController(),events={signal:life.signal};
 const curveCache=new WeakMap();
 let strokes=[],current=null,style=null,pending=null,version=0,timer,frame,active=false,writable=false,disposed=false;
 let hint=null,preview=null,viewOriginal=false,state='empty';
 let revision=0,checked=-1,failed=-1,automaticAfter=0;
 let measuredRevision=-1,math,localCharacters=[],confirmed=[];
 const canEdit=()=>active&&writable&&canWrite()&&!disposed;
 function cancel(){
  version++;win.clearTimeout(timer);if(pending){pending.abort();pending=null;}
 }
 function status(message){
  field('status').textContent=message;
 }
 function buttons(){
  const valid=canEdit(),has=Boolean(strokes.length),busy=state==='recognizing'||Boolean(current);
  field('finish').disabled=!valid||!has||busy||checked===revision||typeof recognize!=='function';
  field('apply').disabled=!valid||!has||Boolean(current)||!preview;
  field('apply').textContent=viewOriginal?'Compartilhar original':'Compartilhar no quadro';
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
 function buildPreview(){
  if(measuredRevision!==revision){
   math=analyzeMathInk(strokes);localCharacters=recognizeLocalCharacters(strokes,math);measuredRevision=revision;
  }
  const firm=field('strength').value==='firm',geometry=tidyInk(strokes,hint,firm,curveCache,math);
  preview=limitInkPoints(firm?applyLettering(geometry,confirmed,localCharacters,math):geometry);renderSoon();buttons();
 }
 function local(message){
  hint=null;state='local';buildPreview();status(message);
 }
 function setInitial(){
  state='empty';hint=null;preview=null;viewOriginal=false;confirmed=[];localCharacters=[];measuredRevision=-1;
  status(!writable?'Aguarde o professor liberar o quadro.':typeof recognize==='function'?'Escreva no quadro para começar.':'Serviço de IA indisponível. A suavização local está disponível.');
  renderSoon();buttons();
 }
 async function review(manual=true){
  if(!canEdit()||current||!strokes.length||pending||checked===revision||!manual&&failed===revision)return;
  if(!manual&&Date.now()<automaticAfter){timer=win.setTimeout(()=>review(false),automaticAfter-Date.now());return;}
  cancel();const stamp=version;
  if(typeof recognize!=='function'){local('Serviço de IA indisponível. Confira a prévia com suavização local.');return;}
  const ctl=new win.AbortController();pending=ctl;state='recognizing';automaticAfter=Date.now()+10000;
  status('Traços ajustados. A IA está revisando o desenho.');buttons();
  try{
   const useLettering=field('strength').value==='firm';
   const result=await recognize({strokes:limitInkPoints(strokes),...(useLettering?{mode:'handwriting'}:{}),signal:ctl.signal});
   if(stamp!==version||disposed||!canEdit())return;
   if(!result||!['ink','fraction','shape','uncertain'].includes(result.kind)){failed=revision;automaticAfter=Date.now()+60000;local('Resposta inesperada da IA. A prévia usa suavização local.');return;}
   checked=revision;failed=-1;
   if(result.kind==='uncertain'){local('A IA teve dúvida. A prévia usa suavização local e preserva a disposição dos traços.');return;}
   if(Array.isArray(result.characters)){
    const replaced=new Set(result.characters.flatMap(g=>g.strokeIndices));
    confirmed=[...confirmed.filter(g=>g.strokeIndices.every(i=>!replaced.has(i))),...result.characters];
   }
   hint=result;state='ready';buildPreview();
   const note=result.barIndices?.length>1?'Frações identificadas. Cada barra foi ajustada no lugar.':result.kind==='fraction'?'Fração identificada. Numerador e denominador permanecem onde você escreveu.':result.kind==='shape'&&shapeNames[result.shape]?'Figura identificada: '+shapeNames[result.shape]+'. Confira o contorno no quadro.':'Ajuste pronto. A posição e o tamanho da escrita foram preservados.';
   const words=useLettering?confirmed.map(group=>group.text).slice(-6):[];
   status(words.length?'Caligrafia aplicada a '+words.map(word=>'“'+word+'”').join(', ')+'.':note);
  }catch{
   if(stamp!==version||disposed||!canEdit())return;
   failed=revision;automaticAfter=Date.now()+60000;
   local('Não foi possível consultar a IA. Confira a suavização local ou tente concluir a escrita novamente.');
  }finally{if(stamp===version){pending=null;buttons();}}
 }
 function schedule(){
  if(!strokes.length){setInitial();return;}
  if(checked===revision){buildPreview();status(state==='ready'?'Ajuste pronto para conferir.':'Confira a prévia com suavização local.');return;}
  hint=null;state='draft';buildPreview();
  const handled=new Set([...math.barIndices,...math.plusPairs.flat(),...(math.equalPairs||[]).flat(),
   ...confirmed.flatMap(g=>g.strokeIndices),...localCharacters.flatMap(g=>g.strokeIndices)]);
  const completed=strokes.every((_,i)=>handled.has(i));
  if(completed&&(math.barIndices.length||math.plusPairs.length||math.equalPairs?.length)){
   const bars=math.barIndices.length;
   status(bars>1?'Barras de fração alinhadas.':bars===1?'Barra de fração alinhada.':'Sinais alinhados.');
   return;
  }
  if(completed&&(localCharacters.length||confirmed.length)){status('Caligrafia aplicada aos caracteres reconhecidos.');return;}
  if(typeof recognize!=='function'||field('strength').value==='soft'){status('Traços ajustados neste aparelho.');return;}
  status('Continue escrevendo. O quadro reconhece a caligrafia após uma pausa.');
  // A single stroke can be part of a digit. Its visual adjustment is immediate,
  // while the remote review waits for a group and respects the teacher quota.
  if(failed!==revision&&(strokes.length>=2||strokes[0].length>=5)){
   timer=win.setTimeout(()=>review(false),Math.max(650,automaticAfter-Date.now()));
  }
 }
 function coords(e,box){
  return [cap((e.clientX-box.left)*canvas.width/box.width,0,canvas.width),cap((e.clientY-box.top)*canvas.height/box.height,0,canvas.height)];
 }
 function append(points,p){if(distance(points.at(-1),p)>.45)points.push(p);}
 function down(e){
  if(!canEdit()||current||e.button!==0||e.isPrimary===false)return;
  if(strokes.length>=96){status('Este rascunho já contém 96 traços. Confirme-o para iniciar outro.');return;}
  e.preventDefault();cancel();const rect=canvas.getBoundingClientRect();
  if(!rect.width||!rect.height)return;
  revision++;if(!style)style={color:color(),width:Number(width())};
  hint=null;viewOriginal=false;field('compare').setAttribute('aria-pressed','false');state='drawing';
  const points=[coords(e,rect)];strokes.push(points);current={id:e.pointerId,rect,points};canvas.setPointerCapture?.(e.pointerId);
  status('Escrevendo.');buttons();renderSoon();
 }
 function move(e){
  if(!current||current.id!==e.pointerId)return;
  const list=e.getCoalescedEvents?.()??[];for(const sample of list.length?list:[e])append(current.points,coords(sample,current.rect));
  if(current.points.length>8192){
   const shorter=reducedStroke(current.points,4096);strokes[strokes.length-1]=shorter;current.points=shorter;
  }
  renderSoon();
 }
 function end(e){
  if(!current||current.id!==e.pointerId)return;
  if(e.type==='pointerup')append(current.points,coords(e,current.rect));
  confirmed=unaffectedReadings(confirmed,strokes,current.points);
  // A system-interrupted touch still belongs to the writer's draft.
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
 for(const [name,fn] of [['pointerdown',down],['pointermove',move],['pointerup',end],['pointercancel',end],['lostpointercapture',end]])canvas.addEventListener(name,fn,events);
 field('finish').addEventListener('click',()=>review(true),events);field('apply').addEventListener('click',()=>apply(viewOriginal),events);field('original').addEventListener('click',()=>apply(true),events);
 field('strength').addEventListener('change',()=>{if(strokes.length){cancel();schedule();}},events);
 field('compare').addEventListener('click',()=>{viewOriginal=!viewOriginal;buttons();renderSoon();},events);
 field('undo').addEventListener('click',()=>{if(!canEdit()||current)return;cancel();revision++;strokes.pop();
  confirmed=confirmed.filter(group=>group.strokeIndices.every(i=>i<strokes.length));
  if(!strokes.length)style=null;schedule();},events);
 function update(show,allowed){
  if(active===show&&writable===allowed)return;
  cancel();current=null;active=show;writable=allowed;panel.hidden=!show;layer.hidden=!show;
  if(!show){renderSoon();return;}
  if(!allowed){status('Aguarde o professor liberar o quadro.');renderSoon();buttons();return;}
  if(strokes.length){schedule();return;}setInitial();
 }
 return {update,dispose(){disposed=true;cancel();life.abort();if(frame!=null){win.cancelAnimationFrame?.(frame);win.clearTimeout(frame);}strokes=[];layer.remove();}};
}
