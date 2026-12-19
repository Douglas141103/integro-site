// Canvas renderer for browsers without WebGL 2, using the same 3D poses.
import {colors} from './rules.mjs';
const shapes=[null,[
 [[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1],[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1]].map(p=>p.map(x=>x*.45)),
 [[0,1,2,3],[4,7,6,5],[0,3,7,4],[1,5,6,2],[2,6,7,3],[0,4,5,1]]],
 [[[0,-.515,.74],[.74,-.515,0],[0,-.515,-.74],[-.74,-.515,0],[0,.515,0]],[[0,1,4],[1,2,4],[2,3,4],[3,0,4],[0,3,2,1]]],
 [[[.693,0,0],[-.693,0,0],[0,.693,0],[0,-.693,0],[0,0,.693],[0,0,-.693]],[[0,2,4],[4,2,1],[1,2,5],[5,2,0],[4,3,0],[1,3,4],[5,3,1],[0,3,5]]]
];
function rotate([x,y,z],[a,b,c,d]){
 const u=2*(b*z-c*y),v=2*(c*x-a*z),w=2*(a*y-b*x);
 return [x+d*u+b*w-c*v,y+d*v+c*u-a*w,z+d*w+a*v-b*u];
}
export function scene(canvas){
 const c=canvas.getContext('2d');
 const path=(ps,stroke,fill,width=.04)=>{
  c.beginPath();ps.forEach(([x,y])=>c.lineTo(x,y));if(ps.length>2)c.closePath();
  if(fill){c.fillStyle=fill;c.fill()}
  if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke()}
 };
 return ({items,project,extent,showBox})=>{
  const s=Math.ceil(canvas.clientWidth*Math.min(2,devicePixelRatio));
  if(s!==canvas.width)canvas.width=canvas.height=s;
  const unit=s/(2*extent);c.setTransform(unit,0,0,-unit,s/2,s/2);c.clearRect(-6,-6,12,12);c.lineJoin='round';
  const rim=y=>[[-3,y,-3],[-3,y,3],[3,y,3],[3,y,-3]].map(project),floor=rim(0),top=rim(5.3);
  if(showBox){
   path(rim(-.2),'#9955fa','#453e95',.2);path(floor,'#84faff','#5841a7',.07);
   for(let i=0;i<4;i++)path([floor[i],top[i],top[(i+1)%4],floor[(i+1)%4]],'#8feeff50','#67a6ff17',.05);
   for(const {p,scale} of items){
    const [x,y]=project([p[0],.03,p[2]]);
    c.beginPath();c.ellipse(x,y,.49*scale,.22*scale,0,0,7);c.fillStyle='rgba(25,17,83,'+Math.min(.6,.4/(p[1]*p[1]+.1))+')';c.fill();
   }
  }
  for(const {point:[x,y],scale,p,type,color} of items.sort((a,b)=>a.point[2]-b.point[2])){
   if(scale<.01)continue;
   const tint=colors[color];
   if(!type){
    const r=scale*.5,g=c.createRadialGradient(x-r*.35,y+r*.46,.01,x,y,r);
    g.addColorStop(0,'white');g.addColorStop(.18,tint);g.addColorStop(.58,tint);g.addColorStop(.94,'#2c155b');g.addColorStop(1,tint);
    c.beginPath();c.arc(x,y,r,0,7);c.fillStyle=g;c.fill();continue;
   }
   const [verts,faces]=shapes[type];
   const v=verts.map(vertex=>{
    const off=rotate(vertex,p.slice(3)),q=project(off.map((k,i)=>k*scale+p[i])),o=project(p);
    return [q[0]-o[0]+x,q[1]-o[1]+y,q[2]-o[2]];
   });
   for(const f of faces){
    const a=f.map(i=>v[i]),[u,b,d]=a;
    const z=(b[0]-u[0])*(d[1]-u[1])-(d[0]-u[0])*(b[1]-u[1]);
    if(z<=0)continue;
    const light=a.reduce((s,t)=>s+(t[1]-y)-.5*(t[0]-x),0)/(scale*a.length);
    const g=c.createLinearGradient(x-.38*scale,y+.54*scale,x+.42*scale,y-.47*scale);
    g.addColorStop(0,'rgba(255,255,255,'+Math.max(.04,light*.53+.21)+')');
    g.addColorStop(.53,light>0?'rgba(255,255,255,'+light*.46+')':'rgba(17,3,76,'+(-light*.92+.08)+')');
    g.addColorStop(1,'rgba(23,3,77,'+Math.max(.06,.29-light*.66)+')');
    path(a,tint,tint,.018);path(a,'#ffffff58',g,.018);
    if(light>.05)path([a[0],a[1]],'#ffffff88',null,.022);
   }
  }
  if(showBox){
   path(top,'#79ffff',null,.063);
   for(let i=0;i<4;i++)if(floor[i][2]>0)path([top[i],floor[i]],'#84f8ffb0',null,.052);
  }
 };
}
