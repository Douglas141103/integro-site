// Measure in page pixels, independently of screen density and zoom.
const gap=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const mix=(a,b,t)=>[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])];
const bounded=t=>Math.min(1,Math.max(0,t));
const rotate=([x,y],a)=>[x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a)];
function bounds(points){
 let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity;
 for(const [x,y] of points){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);}
 return {w:r-l,h:b-t,c:[(r+l)/2,(b+t)/2]};
}
function segment(p,a,b){
 const x=b[0]-a[0],y=b[1]-a[1],k=bounded(((p[0]-a[0])*x+(p[1]-a[1])*y)/(x*x+y*y||1));
 return gap(p,mix(a,b,k));
}
export function spaced(points,count){
 const lengths=[0],samples=[];
 for(let i=1;i<points.length;i++)lengths.push(lengths[i-1]+gap(points[i-1],points[i]));
 const length=lengths.at(-1);
 for(let i=0,k=1;i<count;i++){
  const d=i*length/(count-1);
  while(k<lengths.length-1&&lengths[k]<d)k++;
  samples.push(mix(points[k-1],points[k],(d-lengths[k-1])/(lengths[k]-lengths[k-1]||1)));
 }
 return samples;
}

// Suppress short reversals without straightening a sustained bow or a radical.
function ruler(points,loose){
 const a=points[0].slice(),b=points.at(-1).slice(),len=gap(a,b);
 if(len<8)return null;
 const samples=spaced(points,25);
 let back=0,sum=0,max=0,prev=0,bias=0;
 const offsets=[];
 for(const [i,p] of samples.entries()){
  const t=((p[0]-a[0])*(b[0]-a[0])+(p[1]-a[1])*(b[1]-a[1]))/(len*len);
  back=Math.max(back,prev-t);prev=Math.max(prev,t);
  const d=((p[0]-a[0])*(b[1]-a[1])-(p[1]-a[1])*(b[0]-a[0]))/len;
  max=Math.max(max,Math.abs(d));sum+=d*d;
  offsets.push(d);
  if(i>4&&i<20)bias+=d/15;
 }
 if(back>.08||max>Math.max(1.6,len*(loose?.095:.064))||Math.sqrt(sum/25)>Math.max(.8,len*(loose?.052:.035))||
  Math.abs(bias)>Math.max(.7,len*(loose?.055:.024)))return null;
 // A long, shallow sine curve can otherwise look as straight as a ruler.
 // Look for sustained changes of direction, ignoring single-sample jitter.
 let sign=0,bends=0;
 for(let i=2;i<offsets.length-2;i++){
  const mean=(offsets[i-1]+offsets[i]+offsets[i+1])/3;
  if(Math.abs(mean)<Math.max(1.3,.015*len))continue;
  if(sign&&sign!==Math.sign(mean))bends++;
  sign=Math.sign(mean);
 }
 if(bends>=2)return null;
 for(const k of [0,1])if(Math.abs(a[k]-b[k])<len*(loose?.13:.067)){
  a[k]=b[k]=samples.reduce((s,p)=>s+p[k],0)/samples.length;
 }
 return {kind:'line',points:[a,b]};
}

function polygon(points,size,loose){
 // Start at a stable diameter, so the first point may be halfway along a side.
 const n=points.length;
 const farthest=a=>points.reduce((j,p,i)=>gap(p,a)>gap(points[j],a)?i:j,0);
 const i=farthest(points[0]),ids=[i,farthest(points[i])].sort((a,b)=>a-b);
 while(ids.length<=4){
  let error=0,index;
  for(let k=0;k<ids.length;k++){
   const u=ids[k],v=ids[k+1]??ids[0]+n;
   for(let j=u+1;j<v;j++){
    const d=segment(points[j%n],points[u],points[v%n]);
    if(d>error){error=d;index=j%n;}
   }
  }
  if(error<size*(loose?.087:.068))break;
  ids.push(index);ids.sort((a,b)=>a-b);
 }
 if(ids.length<3||ids.length>4)return null;
 let vertices=ids.map(j=>points[j]),sign=0,sum=0;
 for(let k=0;k<ids.length;k++){
  const u=ids[k],v=ids[k+1]??ids[0]+n;
  const a=points[u],b=points[v%n],c=vertices[(k+2)%ids.length];
  const turn=(b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0]);
  if(gap(a,b)<.16*size||Math.abs(turn)<size*size*.04||sign*turn<0)return null;
  sign=Math.sign(turn);
  for(let j=u;j<v;j++)sum+=segment(points[j%n],a,b)**2;
 }
 if(Math.sqrt(sum/n)>size*(loose?.041:.032))return null;
 if(ids.length===3){
  vertices=vertices.map(p=>p.slice());
  for(let k=0;k<3;k++){
   const a=vertices[k],b=vertices[(k+1)%3],c=vertices[(k+2)%3];
   for(const axis of [0,1])if(Math.abs(a[axis]-b[axis])<gap(a,b)*.095){
    a[axis]=b[axis]=(a[axis]+b[axis])/2;
    const x=1-axis,mid=(a[x]+b[x])/2;
    if(Math.abs(c[x]-mid)<gap(a,b)*.065)c[x]=mid;
   }
  }
  return {kind:'triangle',points:[...vertices,vertices[0].slice()]};
 }
 let sin=0,cos=0;
 const angles=vertices.map(([x,y],k)=>{
  const q=vertices[(k+1)%4],a=Math.atan2(q[1]-y,q[0]-x);
  sin+=Math.sin(4*a);cos+=Math.cos(4*a);return a;
 });
 if(angles.some((a,k)=>Math.abs(Math.cos(a-angles[(k+1)%4]))>(loose?.39:.30)))return null;
 let angle=Math.atan2(sin,cos)/4;if(Math.abs(angle)<.095)angle=0;
 const local=vertices.map(p=>rotate(p,-angle)),box=bounds(local);
 const square=Math.min(box.w,box.h)/Math.max(box.w,box.h)>(loose?.84:.89);
 const w=square?(box.w+box.h)/2:box.w,h=square?w:box.h;
 const aligned=local.map(([x,y])=>rotate([box.c[0]+(x>box.c[0]?w:-w)/2,box.c[1]+(y>box.c[1]?h:-h)/2],angle));
 if(aligned.some((p,k)=>gap(p,vertices[k])>size*.145))return null;
 return {kind:square?'square':'rectangle',points:[...aligned,aligned[0].slice()]};
}

function oval(samples,loose){
 // Test both axis-aligned and slanted ellipses. Require one continuous lap.
 const center=bounds(samples).c;
 let xx=0,xy=0;
 for(const [x,y] of samples){const u=x-center[0],v=y-center[1];xx+=u*u-v*v;xy+=2*u*v;}
 let best;
 for(const theta of [0,Math.atan2(xy,xx)/2]){
  const local=samples.map(p=>rotate(p,-theta)),{c,w,h}=bounds(local);
  const ratio=Math.min(w,h)/Math.max(w,h);
  if(ratio<.26)continue;
  let sum=0,peak=0,last,turn=0,travel=0;
  for(const [x,y] of local){
   const u=2*(x-c[0])/w,v=2*(y-c[1])/h;
   const angle=Math.atan2(v,u),e=Math.abs(Math.hypot(u,v)-1);
   sum+=e*e;peak=Math.max(peak,e);
   if(last!=null){const step=Math.atan2(Math.sin(angle-last),Math.cos(angle-last));turn+=step;travel+=Math.abs(step);}
   last=angle;
  }
  const err=Math.sqrt(sum/local.length);
  if(err>(loose?.115:.086)||peak>(loose?.26:.195)||Math.abs(turn)<5.85||Math.abs(turn)>6.6||travel-Math.abs(turn)>.68)continue;
  if(!best||err<best.err-.006)best={c,w,h,theta,err,ratio};
 }
 if(!best)return null;
 const {c,w,h,theta,ratio}=best,round=ratio>(loose?.83:.9);
 const rx=round?(w+h)/4:w/2,ry=round?rx:h/2,points=[];
 for(let i=0;i<56;i++)points.push(rotate([c[0]+rx*Math.cos(i*Math.PI/28),c[1]+ry*Math.sin(i*Math.PI/28)],theta));
 points.push(points[0].slice());return {kind:round?'circle':'ellipse',points};
}

export function fitFigure(path,{loose=false,lines=true}={}){
 if(!Array.isArray(path)||path.length<2||path.length>8192||path.some(p=>!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite)))return null;
 const {w,h}=bounds(path),size=Math.max(w,h);
 if(size<7)return null;
 const opening=gap(path[0],path.at(-1));
 if(lines&&opening>=size*.88)return ruler(path,loose);
 if(opening>size*(loose?.28:.145)||Math.min(w,h)<size*.17||path.length<4)return null;
 const raw=spaced([...path,path[0]],97).slice(0,-1);
 const ring=raw.map((p,i)=>mix(p,mix(raw[(i+95)%96],raw[(i+1)%96],.5),.45));
 const poly=polygon(ring,size,loose);
 return poly||(path.length>7?oval(ring,loose):null);
}
