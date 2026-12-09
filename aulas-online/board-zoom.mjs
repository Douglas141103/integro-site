export function mountBoardZoom(root){
  const by=id=>root.querySelector('#'+id);
  const viewport=by('board-viewport'),page=by('board-page'),pan=by('board-pan');
  const win=root.ownerDocument.defaultView,life=new win.AbortController(),ev={signal:life.signal};
  const pointers=new Map();
  let scale=1,moving=false,gesture;
  function setScale(value,cx=viewport.clientWidth/2,cy=viewport.clientHeight/2,anchor){
    const px=anchor?.x??(viewport.scrollLeft+cx)/scale,py=anchor?.y??(viewport.scrollTop+cy)/scale;
    scale=Math.min(3,Math.max(1,value));page.style.width=scale*100+'%';
    viewport.scrollLeft=px*scale-cx;viewport.scrollTop=py*scale-cy;
    by('board-scale').textContent=Math.round(scale*100)+'%';
    by('board-minus').disabled=scale<=1;by('board-plus').disabled=scale>=3;
  }
  function setMove(next){
    moving=next;viewport.classList.toggle('board-moving',moving);
    pan.setAttribute('aria-pressed',String(moving));pointers.clear();gesture=null;
  }
  function reset(){setScale(1);setMove(false);}
  by('board-plus').addEventListener('click',()=>setScale(Math.floor(scale*4+.001)/4+.25),ev);
  by('board-minus').addEventListener('click',()=>setScale(Math.ceil(scale*4-.001)/4-.25),ev);
  by('board-fit').addEventListener('click',reset,ev);
  pan.addEventListener('click',()=>setMove(!moving),ev);
  const rectPoint=e=>{const box=viewport.getBoundingClientRect();return {x:e.clientX-box.left,y:e.clientY-box.top};};
  function metrics(){
    const [a,b]=pointers.values();
    return b?{x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(b.x-a.x,b.y-a.y)}:{...a,d:0};
  }
  function start(){
    if(!pointers.size){gesture=null;return;}
    const m=metrics();gesture={...m,scale,anchor:{x:(viewport.scrollLeft+m.x)/scale,y:(viewport.scrollTop+m.y)/scale}};
  }
  const capture={...ev,capture:true};
  viewport.addEventListener('pointerdown',e=>{
    if(!moving||e.button!==0)return;
    e.preventDefault();e.stopPropagation();
    if(pointers.size>=2)return;
    viewport.setPointerCapture(e.pointerId);pointers.set(e.pointerId,rectPoint(e));start();
  },capture);
  viewport.addEventListener('pointermove',e=>{
    if(!pointers.has(e.pointerId)||!gesture)return;
    e.preventDefault();e.stopPropagation();pointers.set(e.pointerId,rectPoint(e));
    const m=metrics();setScale(gesture.d>1?gesture.scale*m.d/gesture.d:gesture.scale,m.x,m.y,gesture.anchor);
  },capture);
  for(const type of ['pointerup','pointercancel','lostpointercapture'])viewport.addEventListener(type,e=>{
    if(!pointers.delete(e.pointerId))return;e.stopPropagation();start();
  },capture);
  reset();
  return {drawMode:()=>setMove(false),dispose(){life.abort();reset();}};
}
