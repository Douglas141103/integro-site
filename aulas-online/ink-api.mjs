// Coordinates remain in the board's original pixel space until the shared action is built.
const distance=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
const cap=(n,min,max)=>Math.max(min,Math.min(max,n));
function bounds(points){
 let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
 for(const [x,y] of points){x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y);}
 return {x0,y0,x1,y1,w:x1-x0,h:y1-y0};
}
function mapBounds(points,to){
 const from=bounds(points);
 return points.map(([x,y])=>[from.w?to.x0+(x-from.x0)*to.w/from.w:(to.x0+to.x1)/2,from.h?to.y0+(y-from.y0)*to.h/from.h:(to.y0+to.y1)/2]);
}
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
function strokeSmooth(stroke,firm){
 if(stroke.length<3)return stroke.map(p=>[...p]);
 const box=bounds(stroke),radius=cap(Math.hypot(box.w,box.h)*(firm?.065:.042),1.5,firm?9:6);
 const path=[0];for(let i=1;i<stroke.length;i++)path.push(path[i-1]+distance(stroke[i-1],stroke[i]));
 let left=0,right=1;
 const smooth=stroke.map((p,i)=>{
  if(!i||i===stroke.length-1)return [...p];
  while(left<i-1&&path[i]-path[left+1]>=radius)left++;
  right=Math.max(i+1,right);while(right<stroke.length-1&&path[right]-path[i]<radius)right++;
  const a=stroke[left],b=stroke[right],ax=p[0]-a[0],ay=p[1]-a[1],bx=b[0]-p[0],by=b[1]-p[1];
  const la=Math.hypot(ax,ay),lb=Math.hypot(bx,by);
  if(!la||!lb||(ax*bx+ay*by)/(la*lb)<.4)return [...p];
  const t=la/(la+lb),weight=firm?.62:.42;
  return [p[0]+(a[0]+(b[0]-a[0])*t-p[0])*weight,p[1]+(a[1]+(b[1]-a[1])*t-p[1])*weight];
 });
 const fitted=mapBounds(smooth,box);
 fitted[0]=[...stroke[0]];fitted[fitted.length-1]=[...stroke.at(-1)];
 return fitted;
}
function principalLine(stroke){
 if(stroke.length<2)return stroke.map(p=>[...p]);
 let cx=0,cy=0;
 for(const [x,y] of stroke){cx+=x;cy+=y;}cx/=stroke.length;cy/=stroke.length;
 let xx=0,yy=0,xy=0;
 for(const [x,y] of stroke){xx+=(x-cx)**2;yy+=(y-cy)**2;xy+=(x-cx)*(y-cy);}
 const angle=Math.atan2(2*xy,xx-yy)/2,dx=Math.cos(angle),dy=Math.sin(angle);
 const proj=stroke.map(([x,y])=>(x-cx)*dx+(y-cy)*dy);
 let lo=Infinity,hi=-Infinity;for(const t of proj){lo=Math.min(lo,t);hi=Math.max(hi,t);}
 if(proj[0]>proj.at(-1))[lo,hi]=[hi,lo];
 const box=bounds(stroke);
 return [lo,hi].map(t=>[cap(cx+t*dx,box.x0,box.x1),cap(cy+t*dy,box.y0,box.y1)]);
}
function segmentError(p,a,b){
 const dx=b[0]-a[0],dy=b[1]-a[1];
 const t=cap(((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy||1),0,1);
 return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy);
}
function orientedRect(points){
 let best;
 for(let degree=0;degree<90;degree++){
  const angle=degree*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);
  const b=bounds(points.map(([x,y])=>[x*c+y*s,y*c-x*s]));
  const area=b.w*b.h;
  if(!best||area<best.area)best={area,b,c,s};
 }
 return best;
}
function triangleCorners(points){
 // Reduce the outline to its three dominant vertices; retain where the writer put its apex.
 let a=points[0],b=a,d=0;
 for(let pass=0;pass<2;pass++){
  d=0;for(const p of points){const next=distance(a,p);if(next>d){b=p;d=next;}}
  if(!pass)a=b;
 }
 let c=a,height=0;for(const p of points){const next=segmentError(p,a,b);if(next>height){c=p;height=next;}}
 return [a,b,c,a];
}
function shapeOutline(stroke,kind){
 if(stroke.length<2)return null;
 const box=bounds(stroke),diag=Math.hypot(box.w,box.h);
 if(diag<5)return null;
 if(kind==='line'){
  const line=principalLine(stroke);
  if(stroke.some(p=>segmentError(p,...line)>diag*.095))return null;
  return line;
 }
 if(stroke.length<4||Math.min(box.w,box.h)<diag*.08||distance(stroke[0],stroke.at(-1))>diag*.30)return null;
 let path;
 if(kind==='circle'){
  if(Math.min(box.w,box.h)/Math.max(box.w,box.h)<.72)return null;
  const cx=(box.x0+box.x1)/2,cy=(box.y0+box.y1)/2;
  path=Array.from({length:49},(_,i)=>{const a=2*Math.PI*i/48;return [cx+box.w/2*Math.cos(a),cy+box.h/2*Math.sin(a)];});
 }else if(kind==='triangle'){path=mapBounds(triangleCorners(stroke),box);}
 else if(kind==='square'||kind==='rectangle'){
  const {b,c,s}=orientedRect(stroke);
  if(kind==='square'&&Math.min(b.w,b.h)/Math.max(b.w,b.h)<.73)return null;
  path=[[b.x0,b.y0],[b.x1,b.y0],[b.x1,b.y1],[b.x0,b.y1],[b.x0,b.y0]].map(([x,y])=>[x*c-y*s,x*s+y*c]);
  path=mapBounds(path,box);
 }else return null;
 const largest=stroke.reduce((worst,p)=>Math.max(worst,Math.min(...path.slice(1).map((b,i)=>segmentError(p,path[i],b)))),0);
 if(largest>diag*.11)return null;
 path[path.length-1]=[...path[0]];
 return path;
}
export function tidyInk(strokes,interpretation,firm=false){
 const output=strokes.map(s=>strokeSmooth(s,firm));
 if(interpretation?.kind==='fraction'){
  const i=interpretation.barIndex,bar=Number.isInteger(i)?strokes[i]:null;
  if(bar?.length>=2){
   const box=bounds(bar),line=principalLine(bar),d=distance(...line);
   if(box.w>=3*box.h&&d>2&&bar.every(p=>segmentError(p,...line)<=Math.max(2,d*.09)))output[i]=line;
  }
 }else if(interpretation?.kind==='shape'&&strokes.length===1){
  const path=shapeOutline(strokes[0],interpretation.shape);if(path)output[0]=path;
 }
 return output;
}
const instructions=`
 <p class="ink-guide">Escreva a expressão ou desenhe a figura inteira. A IA analisa apenas os traços deste rascunho. Confirme o ajuste para compartilhá-lo com a sala.</p>
 <div class="ink-ai-actions">
  <button type="button" data-ai="finish" class="secondary">Concluir escrita</button>
  <button type="button" data-ai="apply">Aplicar ajuste</button>
  <button type="button" data-ai="original" class="secondary">Manter original</button>
 </div>
 <details class="ink-ai-options"><summary>Opções do rascunho</summary>
 <div><label>Suavização <select data-ai="strength"><option value="soft">Leve</option><option value="firm">Mais firme</option></select></label>
 <button type="button" data-ai="compare" aria-pressed="false" class="secondary">Ver original</button>
 <button type="button" data-ai="undo" class="secondary">Desfazer último traço</button></div></details>
 <p data-ai="status" class="ink-ai-status" role="status" aria-live="polite"></p>`;
const shapeNames={circle:'círculo',square:'quadrado',rectangle:'retângulo',triangle:'triângulo',line:'linha'};
export function mountInkApi({panel,canvas,surface,canWrite,color,width,publish,recognize}){
 const doc=canvas.ownerDocument,win=doc.defaultView;
 panel.innerHTML=instructions;const field=k=>panel.querySelector('[data-ai="'+k+'"]');
 const layer=doc.createElement('canvas');layer.className='ink-preview';layer.setAttribute('aria-hidden','true');layer.width=canvas.width;layer.height=canvas.height;layer.hidden=true;surface.append(layer);
 const life=new win.AbortController(),events={signal:life.signal};
 let strokes=[],current=null,style=null,pending=null,version=0,timer,frame,active=false,writable=false,disposed=false;
 let hint=null,preview=null,viewOriginal=false,state='empty';
 let revision=0,checked=-1,failed=-1,automaticAfter=0;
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
  field('apply').textContent=state==='ready'?'Aplicar ajuste':'Aplicar ajuste local';
  field('apply').disabled=!valid||!has||Boolean(current)||!preview;
  field('original').disabled=!valid||!has||Boolean(current);
  field('strength').disabled=!valid;field('undo').disabled=!valid||!has||Boolean(current);
  field('compare').disabled=!has||!preview;field('compare').setAttribute('aria-pressed',String(viewOriginal));
 }
 function redraw(){
  frame=null;const ctx=layer.getContext('2d');ctx.clearRect(0,0,layer.width,layer.height);
  if(!active||!style)return;
  ctx.lineCap='round';ctx.lineJoin='round';ctx.lineWidth=style.width;ctx.strokeStyle=style.color;
  for(const points of !current&&preview&&!viewOriginal?preview:strokes){
   if(!points.length)continue;ctx.beginPath();ctx.moveTo(...points[0]);
   for(let i=1;i<points.length;i++)ctx.lineTo(...points[i]);
   if(points.length===1)ctx.lineTo(points[0][0]+.1,points[0][1]+.1);
   ctx.stroke();
  }
 }
 function renderSoon(){if(frame==null)frame=win.requestAnimationFrame?.(redraw)??win.setTimeout(redraw,16);}
 function normalize(points){return points.map(([x,y])=>[cap(x/canvas.width,0,1),cap(y/canvas.height,0,1)]);}
 function buildPreview(){
  const geometry=tidyInk(strokes,hint,field('strength').value==='firm');
  preview=limitInkPoints(geometry);renderSoon();buttons();
 }
 function local(message){
  hint=null;state='local';buildPreview();status(message);
 }
 function setInitial(){
  state='empty';hint=null;preview=null;viewOriginal=false;
  status(!writable?'Aguarde o professor liberar o quadro.':typeof recognize==='function'?'Escreva no quadro para começar.':'Serviço de IA indisponível. A suavização local está disponível.');
  renderSoon();buttons();
 }
 async function review(manual=true){
  if(!canEdit()||current||!strokes.length||pending||checked===revision||!manual&&failed===revision)return;
  if(!manual&&Date.now()<automaticAfter){timer=win.setTimeout(()=>review(false),automaticAfter-Date.now());return;}
  cancel();const stamp=version;
  if(typeof recognize!=='function'){local('Serviço de IA indisponível. Confira a prévia com suavização local.');return;}
  const ctl=new win.AbortController();pending=ctl;state='recognizing';automaticAfter=Date.now()+10000;
  hint=null;buildPreview();status('Consultando a IA. Você já pode avaliar a suavização local.');buttons();
  try{
   const result=await recognize({strokes:limitInkPoints(strokes),signal:ctl.signal});
   if(stamp!==version||disposed||!canEdit())return;
   if(!result||!['ink','fraction','shape','uncertain'].includes(result.kind)){failed=revision;automaticAfter=Date.now()+60000;local('Resposta inesperada da IA. A prévia usa suavização local.');return;}
   checked=revision;failed=-1;
   if(result.kind==='uncertain'){local('A IA teve dúvida. A prévia usa suavização local e preserva a disposição dos traços.');return;}
   hint=result;state='ready';buildPreview();
   const note=result.kind==='fraction'?'Fração identificada. Numerador e denominador permanecem onde você escreveu.':result.kind==='shape'&&shapeNames[result.shape]?'Figura identificada: '+shapeNames[result.shape]+'. Confira o contorno no quadro.':'Ajuste pronto. A posição e o tamanho da escrita foram preservados.';
   status(note);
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
  if(typeof recognize!=='function'){local('Serviço de IA indisponível. Confira a suavização local.');return;}
  status('Rascunho local. Continue escrevendo ou conclua para revisar.');
  if(failed!==revision)timer=win.setTimeout(()=>review(false),Math.max(3500,automaticAfter-Date.now()));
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
  hint=null;preview=null;viewOriginal=false;state='drawing';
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
  // A system-interrupted touch still belongs to the writer's draft.
  current=null;strokes=limitInkPoints(strokes);schedule();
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
 field('finish').addEventListener('click',()=>review(true),events);field('apply').addEventListener('click',()=>apply(false),events);field('original').addEventListener('click',()=>apply(true),events);
 field('strength').addEventListener('change',()=>{if(strokes.length)buildPreview();},events);
 field('compare').addEventListener('click',()=>{viewOriginal=!viewOriginal;field('compare').setAttribute('aria-pressed',String(viewOriginal));renderSoon();},events);
 field('undo').addEventListener('click',()=>{if(!canEdit()||current)return;cancel();revision++;strokes.pop();if(!strokes.length)style=null;schedule();},events);
 function update(show,allowed){
  if(active===show&&writable===allowed)return;
  cancel();current=null;active=show;writable=allowed;panel.hidden=!show;layer.hidden=!show;
  if(!show){renderSoon();return;}
  if(!allowed){status('Aguarde o professor liberar o quadro.');renderSoon();buttons();return;}
  if(strokes.length){schedule();return;}setInitial();
 }
 return {update,dispose(){disposed=true;cancel();life.abort();if(frame!=null){win.cancelAnimationFrame?.(frame);win.clearTimeout(frame);}strokes=[];layer.remove();}};
}
