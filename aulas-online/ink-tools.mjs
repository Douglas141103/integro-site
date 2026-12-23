import {mountInkApi,limitInkPoints} from './ink-api.mjs?v=20261223-traco1';
import {fitFigure} from './ink-figures.mjs?v=20261223-traco1';
import {regularizeStroke} from './ink-curves.mjs?v=20261223-traco1';
import {paintTidyInk} from './tidy-ink-wire.mjs?v=20261209-escrita1';

// Local geometric recognition uses distances in board pixels to preserve aspect ratio.
const inkPointDistance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function strokeBounds(points){
 let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
 for(const [x,y] of points){left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);}
 return {left,top,right,bottom,width:right-left,height:bottom-top};
}
export function recognizeShape(points,{lines=false}={}){
 return fitFigure(points,{loose:true,lines});
}
const names={line:'Reta',circle:'Círculo',ellipse:'Elipse',square:'Quadrado',rectangle:'Retângulo',triangle:'Triângulo'};
function fitToBoard(points,w,h){
 const b=strokeBounds(points),scale=Math.min(1,w/b.width,h/b.height);
 const x=Math.max(0,Math.min(b.left,w-b.width*scale)),y=Math.max(0,Math.min(b.top,h-b.height*scale));
 return points.map(p=>[(x+(p[0]-b.left)*scale)/w,(y+(p[1]-b.top)*scale)/h]);
}
export function mountInkTools({host,canvas,tool,canWrite,color,width,publish,recognize,onPreview,getBoardInk}){
 const doc=canvas.ownerDocument,win=doc.defaultView;
 host.classList.add('ink-tools');host.replaceChildren();
 const panel=doc.createElement('section');panel.className='ink-ai-panel';panel.setAttribute('aria-label','Ajeitar escrita');panel.hidden=true;
 const shapeHelp=doc.createElement('p');shapeHelp.textContent='Desenhe uma reta, um círculo, uma elipse, um quadrado, um retângulo ou um triângulo em um só traço. Solte para ajustar.';shapeHelp.hidden=true;
 const status=doc.createElement('p');status.className='ink-status';status.setAttribute('role','status');host.append(panel,shapeHelp,status);
 const wrap=doc.createElement('div'),overlay=doc.createElement('canvas');
 wrap.className='ink-board-surface';overlay.className='ink-preview';overlay.setAttribute('aria-hidden','true');overlay.hidden=true;
 overlay.width=canvas.width;overlay.height=canvas.height;canvas.before(wrap);wrap.append(canvas,overlay);
 const api=mountInkApi({panel,canvas,surface:wrap,canWrite,color,width,publish,recognize,onPreview,getBoardInk});
 const liveLayer=doc.createElement('canvas');
 liveLayer.className='ink-preview ink-live-preview';liveLayer.setAttribute('aria-hidden','true');
 liveLayer.width=canvas.width;liveLayer.height=canvas.height;liveLayer.hidden=true;
 wrap.insertBefore(liveLayer,overlay);
 function paintRemote(drafts){
  if(!drafts?.size&&liveLayer.hidden)return;
  const ctx=liveLayer.getContext('2d');
  ctx.clearRect(0,0,liveLayer.width,liveLayer.height);
  liveLayer.hidden=!drafts?.size;
  if(liveLayer.hidden)return;
  ctx.lineCap='round';ctx.lineJoin='round';
  for(const action of drafts.values()){
   ctx.strokeStyle=action.color;paintTidyInk(ctx,action,liveLayer.width,liveLayer.height);
  }
 }
 const life=new win.AbortController(),events={signal:life.signal};
 let shape=null,mode=null,allowed=false;
 function point(e,box){
  return [Math.max(0,Math.min(canvas.width,(e.clientX-box.left)*canvas.width/box.width)),Math.max(0,Math.min(canvas.height,(e.clientY-box.top)*canvas.height/box.height))];
 }
 function preview(){
  const ctx=overlay.getContext('2d');ctx.clearRect(0,0,overlay.width,overlay.height);
  if(!shape)return;
  ctx.lineCap='round';ctx.lineJoin='round';ctx.lineWidth=shape.width;ctx.strokeStyle=shape.color;ctx.beginPath();ctx.moveTo(...shape.points[0]);
  for(const p of shape.points.slice(1))ctx.lineTo(...p);ctx.stroke();
 }
 function laterPoint(e){
  const p=point(e,shape.box);
  if(inkPointDistance(p,shape.points.at(-1))>.75)shape.points.push(p);
  if(shape.points.length>1024)shape.points=shape.points.filter((_,i)=>i%2===0);
 }
 function down(e){
  if(tool.value!=='shape'||!canWrite()||shape||e.button!==0||e.isPrimary===false)return;
  e.preventDefault();const box=canvas.getBoundingClientRect();if(!box.width||!box.height)return;
  shape={id:e.pointerId,box,points:[point(e,box)],width:Number(width()),color:color()};status.textContent='';canvas.setPointerCapture?.(e.pointerId);preview();
 }
 function move(e){
  if(!shape||e.pointerId!==shape.id)return;
  const samples=e.getCoalescedEvents?.()||[];for(const sample of samples.length?samples:[e])laterPoint(sample);preview();
 }
 function end(e){
  if(!shape||shape.id!==e.pointerId)return;
  if(e.type==='pointerup')laterPoint(e);
  const entry=shape;shape=null;preview();if(e.type!=='pointerup'||!canWrite())return;
  const result=recognizeShape(entry.points,{lines:true});
  const path=result?.points||regularizeStroke(entry.points,{adaptive:true});
  const points=fitToBoard(limitInkPoints([path],64)[0],canvas.width,canvas.height);
  const ok=publish({type:'draw',stroke:crypto.randomUUID(),color:entry.color,width:entry.width,points});
  status.textContent=ok===false?'Não foi possível enviar a forma.':result?names[result.kind]+' no quadro.':'Traço suavizado. Desenho mantido.';
 }
 for(const [name,fn] of [['pointerdown',down],['pointermove',move],['pointerup',end],['pointercancel',end],['lostpointercapture',end]])canvas.addEventListener(name,fn,events);
 function update(){
  const next=tool.value,writable=Boolean(canWrite());
  if(next===mode&&allowed===writable)return;
  mode=next;allowed=writable;shape=null;host.hidden=next!=='ink-ai'&&next!=='shape';
  shapeHelp.hidden=next!=='shape';overlay.hidden=shapeHelp.hidden;
  status.textContent=next==='shape'&&!writable?'Aguarde o professor liberar o quadro.':'';
  api.update(next==='ink-ai',writable);preview();
 }
 tool.addEventListener('change',update,events);update();
 function clear(){
  shape=null;status.textContent='';preview();api.clear();
 }
 return {update,clear,captureDraft:api.captureDraft,restoreDraft:api.restoreDraft,restyle:api.restyle,invalidateContext:api.invalidateContext,paintRemote,dispose(){life.abort();api.dispose();host.replaceChildren();host.hidden=true;wrap.replaceWith(canvas);}};
}
