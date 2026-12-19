import {colors,target,readRound} from './rules.mjs';
const clamp=x=>Math.max(0,Math.min(1,x));
const ease=x=>x*x*(3-2*x);
const mix=(a,b,t)=>a+(b-a)*t;
export function choreography(r){
 const at=readRound(r),which=r.items.map((item,i)=>target(r,item)?i:-1).filter(i=>i!==-1);
 const total=which.length,cols=Math.ceil(Math.sqrt(total)),rows=Math.ceil(total/cols),spacing=Math.min(2.35,8.6/cols);
 const delay=Math.min(.20,3.5/total);
 return {duration:.77+total*delay,count:t=>Math.min(total,Math.max(0,Math.floor((t-.48)/delay)+1)),frame(seconds,yaw,pitch,review=-1){
  const cy=Math.cos(yaw),sy=Math.sin(yaw),cx=Math.cos(pitch),sx=Math.sin(pitch);
  const project=([x,y,z])=>[cy*x+sy*z,cx*(y-2.45)-sx*(cy*z-sy*x),sx*(y-2.45)+cx*(cy*z-sy*x)];
  const items=r.items.map(({type,color},i)=>{
   const p=at(i,seconds),index=which.indexOf(i);
   const point=project(p);
   const t=ease(clamp((review-index*delay)/.48));
   const grid=[((index%cols)-(cols-1)/2)*spacing,((rows-1)/2-Math.floor(index/cols))*spacing,0];
   const scale=index<0?r.size*(1-clamp(review*4)):mix(r.size,(type===0?.80:type===1?.61:.63)*spacing,t);
   return {type,color,point:point.map((x,k)=>mix(x,grid[k],index<0?0:t)),p,scale,index,t};
  });
  const extent=Math.max(4.75,3*cx+3.15*sx*(Math.abs(cy)+Math.abs(sy)));
  return {items,project,pitch,yaw,extent,showBox:review<0};
 }};
}
export async function createView(canvas){
 try{
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,premultipliedAlpha:true});
  if(gl){const {scene}=await import('./webgl.mjs');return scene(canvas,gl)}
 }catch{
  const backup=document.createElement('canvas');const {scene}=await import('./soft.mjs');const draw=scene(backup);return frame=>{if(!backup.isConnected){backup.style.cssText='position:absolute;inset:0;margin:0 auto;pointer-events:none';canvas.after(backup)}draw(frame)};
 }
 const {scene}=await import('./soft.mjs');return scene(canvas);
}
