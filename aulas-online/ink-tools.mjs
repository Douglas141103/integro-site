import {mountInkApi} from './ink-api.mjs?v=20261221-folhas1';
import {paintTidyInk} from './tidy-ink-wire.mjs?v=20261209-escrita1';

// Local geometric recognition uses distances in board pixels to preserve aspect ratio.
const inkPointDistance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function strokeBounds(points){
 let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
 for(const [x,y] of points){left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);}
 return {left,top,right,bottom,width:right-left,height:bottom-top};
}
function outlineSamples(points,count){
 const positions=[0];
 for(let i=1;i<points.length;i++)positions.push(positions[i-1]+inkPointDistance(points[i-1],points[i]));
 const length=positions.at(-1),samples=[];
 let segment=1;
 for(let n=0;n<count;n++){
  const target=length*n/(count-1);
  while(segment<positions.length-1&&positions[segment]<target)segment++;
  const a=points[segment-1],b=points[segment],t=(target-positions[segment-1])/(positions[segment]-positions[segment-1]||1);
  samples.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])]);
 }
 return {length,samples};
}
function fitInkOutline(samples,kind,angle){
 const cos=Math.cos(angle),sin=Math.sin(angle);
 const rotated=samples.map(([x,y])=>[x*cos+y*sin,y*cos-x*sin]);
 const box=strokeBounds(rotated),cx=(box.left+box.right)/2,cy=(box.top+box.bottom)/2;
 const radii=rotated.map(([x,y])=>kind==='circle'?Math.hypot(x-cx,y-cy):Math.max(Math.abs(x-cx),Math.abs(y-cy)));
 const r=radii.reduce((s,v)=>s+v,0)/radii.length;
 const error=Math.sqrt(radii.reduce((s,v)=>s+(v-r)**2,0)/radii.length)/r;
 return {kind,angle,r,error,cx:cx*cos-cy*sin,cy:cx*sin+cy*cos};
}
export function recognizeShape(points){
 if(!Array.isArray(points)||points.length<4||points.some(p=>!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite)))return null;
 const box=strokeBounds(points),size=Math.max(box.width,box.height);
 if(size<6||Math.min(box.width,box.height)/size<.65||inkPointDistance(points[0],points.at(-1))>size*.34)return null;
 const {length,samples}=outlineSamples(points,72);
 let best=fitInkOutline(samples,'circle',0);
 for(let i=0;i<45;i++){
  const square=fitInkOutline(samples,'square',i*Math.PI/90);
  if(square.error<best.error)best=square;
 }
 const {kind,angle,r,cx,cy,error}=best;
 const perimeter=kind==='square'?8*r:2*Math.PI*r;
 if(error>.105||length/perimeter<.77||length/perimeter>1.35)return null;
 const sectors=new Set(samples.map(([x,y])=>Math.floor((Math.atan2(y-cy,x-cx)+Math.PI)*12/(2*Math.PI))%12));
 if(sectors.size<10)return null;
 const snapped=[];
 if(kind==='circle'){
  for(let i=0;i<=48;i++){const a=i*Math.PI/24;snapped.push([cx+r*Math.cos(a),cy+r*Math.sin(a)]);}
 }else{
  const a=Math.min(angle,Math.PI/2-angle)<Math.PI/24?0:angle,cos=Math.cos(a),sin=Math.sin(a);
  for(const [dx,dy] of [[-r,-r],[r,-r],[r,r],[-r,r],[-r,-r]])snapped.push([cx+dx*cos-dy*sin,cy+dx*sin+dy*cos]);
 }
 snapped[snapped.length-1]=snapped[0].slice();
 return {kind,points:snapped};
}
function fitToBoard(points,w,h){
 const b=strokeBounds(points),scale=Math.min(1,w/b.width,h/b.height);
 const x=Math.max(0,Math.min(b.left,w-b.width*scale)),y=Math.max(0,Math.min(b.top,h-b.height*scale));
 return points.map(p=>[(x+(p[0]-b.left)*scale)/w,(y+(p[1]-b.top)*scale)/h]);
}
export function mountInkTools({host,canvas,tool,canWrite,color,width,publish,recognize,onPreview,getBoardInk}){
 const doc=canvas.ownerDocument,win=doc.defaultView;
 host.classList.add('ink-tools');host.replaceChildren();
 const panel=doc.createElement('section');panel.className='ink-ai-panel';panel.setAttribute('aria-label','Ajeitar escrita');panel.hidden=true;
 const shapeHelp=doc.createElement('p');shapeHelp.textContent='Feche o contorno do círculo ou quadrado em um só traço. Ao soltar, a forma será alinhada no quadro.';shapeHelp.hidden=true;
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
  e.preventDefault();const box=canvas.getBoundingClientRect();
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
  const result=recognizeShape(entry.points);
  if(!result){status.textContent='Forma indefinida. Feche um círculo ou quadrado e tente novamente.';return;}
  const ok=publish({type:'draw',stroke:crypto.randomUUID(),color:entry.color,width:entry.width,points:fitToBoard(result.points,canvas.width,canvas.height)});
  status.textContent=ok===false?'Não foi possível enviar a forma.':result.kind==='circle'?'Círculo inserido no quadro.':'Quadrado inserido no quadro.';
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
