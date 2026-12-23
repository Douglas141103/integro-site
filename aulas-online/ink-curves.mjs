// Regularize the geometry of a single pen stroke in board pixels.
// This module never recognizes or substitutes a character.
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
function boxOf(points){
 let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
 for(const [x,y] of points){x0=Math.min(x,x0);y0=Math.min(y,y0);x1=Math.max(x,x1);y1=Math.max(y,y1);}
 return {x0,y0,x1,y1,w:x1-x0,h:y1-y0};
}
function fitBox(points,target){
 const b=boxOf(points);
 const axis=(n,lo,hi,outLo,outHi)=>n===lo?outLo:n===hi?outHi:hi===lo?outLo:(n-lo)/(hi-lo)*(outHi-outLo)+outLo;
 return points.map(([x,y])=>[axis(x,b.x0,b.x1,target.x0,target.x1),axis(y,b.y0,b.y1,target.y0,target.y1)]);
}
const vector=(a,b)=>{const d=dist(a,b)||1;return [(b[0]-a[0])/d,(b[1]-a[1])/d];};
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1];
const cross=(a,b)=>a[0]*b[1]-a[1]*b[0];
function uniform(points,diag,ceiling=224){
 const arc=[0];for(let i=1;i<points.length;i++)arc.push(arc[i-1]+dist(points[i],points[i-1]));
 const length=arc.at(-1),count=clamp(Math.ceil(length/Math.max(.6,diag/62)),12,ceiling);
 let j=1;const p=[];
 for(let i=0;i<=count;i++){
  const at=length*i/count;
  while(j<arc.length-1&&arc[j]<at)j++;
  p.push(mix(points[j-1],points[j],clamp((at-arc[j-1])/(arc[j]-arc[j-1]||1),0,1)));
 }
 return {p,step:length/count,length};
}
function near(p,i,closed){
 if(!closed)return p[clamp(i,0,p.length-1)];
 const n=p.length-1;return p[(i%n+n)%n];
}
function blur(p,sigma,closed){
 const radius=Math.max(1,Math.ceil(sigma*2.7)),weights=Array.from({length:radius+1},(_,i)=>Math.exp(-.5*(i/sigma)**2));
 return p.map((a,i)=>{
  if(!closed&&(i===0||i===p.length-1))return [...a];
  let x=0,y=0,weight=0;
  for(let k=-radius;k<=radius;k++){const v=near(p,i+k,closed),w=weights[Math.abs(k)];x+=w*v[0];y+=w*v[1];weight+=w;}
  return [x/weight,y/weight];
 });
}
function bend(p,i,k,closed){
 const a=near(p,i-k,closed),b=p[i],c=near(p,i+k,closed);
 return Math.acos(clamp(dot(vector(a,b),vector(b,c)),-1,1));
}
function cornerIndices(p,step,diag,closed,letter=false){
 const n=p.length-1,k=clamp(Math.round(diag*.057/step),2,12),out=[];
 for(let i=closed?0:k;i<(closed?n:n-k);i++){
  const small=bend(p,i,k,closed),wide=bend(p,i,Math.min(3*k,Math.floor(n/4)),closed);
  if(small>(letter?.92:.64)&&small>wide*(letter?.69:.62))out.push({i,score:small+Math.min(1.5,small/Math.max(.15,wide))*.12});
 }
 const keep=[];
 for(const {i} of out.sort((a,b)=>b.score-a.score)){
  if(keep.every(j=>{const d=Math.abs(i-j);return (closed?Math.min(d,n-d):d)>=k*2.2;}))keep.push(i);
 }
 return keep.sort((a,b)=>a-b);
}
function segmentGap(p,a,b){
 const x=b[0]-a[0],y=b[1]-a[1],t=clamp(((p[0]-a[0])*x+(p[1]-a[1])*y)/(x*x+y*y||1),0,1);
 return Math.hypot(p[0]-a[0]-t*x,p[1]-a[1]-t*y);
}
function crossKnots(p,step,diag,closed){
 const n=p.length-1,min=Math.max(5,Math.ceil(diag*.15/step)),out=[];
 for(let i=0;i<n;i++){
  const a=p[i],b=p[i+1],x=b[0]-a[0],y=b[1]-a[1];
  for(let j=i+min;j<n;j++){
   if(closed&&n-(j-i)<min)continue;
   const c=p[j],d=p[j+1];
   if(Math.max(a[0],b[0])<Math.min(c[0],d[0])||Math.max(c[0],d[0])<Math.min(a[0],b[0])||
      Math.max(a[1],b[1])<Math.min(c[1],d[1])||Math.max(c[1],d[1])<Math.min(a[1],b[1]))continue;
   const dx=d[0]-c[0],dy=d[1]-c[1],den=x*dy-y*dx;
   if(Math.abs(den)<Math.hypot(x,y)*Math.hypot(dx,dy)*.22||!den)continue;
   const q=[c[0]-a[0],c[1]-a[1]],t=(q[0]*dy-q[1]*dx)/den,u=(q[0]*y-q[1]*x)/den;
   if(t<0||t>1||u<0||u>1)continue;
   const first=i+Math.round(t),second=j+Math.round(u);
   const k=clamp(Math.round(diag*.038/step),2,8);
   const tangent=(at)=>vector(near(p,at-k,closed),near(p,at+k,closed));
   if(Math.abs(cross(tangent(first),tangent(second)))<.38)continue;
   if(out.some(k=>Math.abs(first-k.first)<4&&Math.abs(second-k.second)<4))continue;
   out.push({first,second,point:[a[0]+t*x,a[1]+t*y]});if(out.length>=12)return out;
  }
 }
 return out;
}
function fitLine(points,diag,firm){
 const a=points[0],b=points.at(-1),d=dist(a,b);if(d<diag*.89)return null;
 let sum=0,max=0,back=0,progress=0;const v=vector(a,b),bias=Array(9).fill(0),counts=Array(9).fill(0);
 for(const p of points){
  const error=segmentGap(p,a,b);sum+=error*error;max=Math.max(max,error);
  const x=p[0]-a[0],y=p[1]-a[1],t=x*v[0]+y*v[1];back=Math.max(back,progress-t);progress=Math.max(progress,t);
  const bin=clamp(Math.floor(t/d*9),0,8);bias[bin]+=v[0]*y-v[1]*x;counts[bin]++;
 }
 if(max>Math.max(.65,diag*(firm?.072:.048))||Math.sqrt(sum/points.length)>diag*(firm?.034:.023)||back>diag*.07)return null;
 if(bias.some((n,i)=>Math.abs(n)/(counts[i]||1)>Math.max(.65,d*(firm?.022:.015))))return null;
 return [[...a],[...b]];
}
function openPolyline(p,diag,step){
 const last=p.length-1,ids=[0,last],limit=Math.max(.55,diag*.030);
 for(let added=0;added<6;added++){
  let error=limit,where=-1;
  for(let j=0;j<ids.length-1;j++){
   for(let i=ids[j]+1;i<ids[j+1];i++){
    const gap=segmentGap(p[i],p[ids[j]],p[ids[j+1]]);
    if(gap>error){error=gap;where=i;}
   }
  }
  if(where<0)break;
  ids.push(where);ids.sort((a,b)=>a-b);
 }
 if(ids.length<3||ids.length>7)return null;
 const lines=[];
 for(let j=0;j<ids.length-1;j++){
  const lo=ids[j],hi=ids[j+1],count=hi-lo,a=p[lo],b=p[hi],len=dist(a,b);
  if(len<diag*.105||count<3)return null;
  let sum=0;for(let i=lo;i<=hi;i++)sum+=segmentGap(p[i],a,b)**2;
  if(Math.sqrt(sum/(count+1))>Math.max(.52,diag*.016))return null;
  const inset=Math.max(1,Math.floor(count*.10));
  const start=p[lo+inset],end=p[hi-inset];
  lines.push({p:start,v:vector(start,end)});
 }
 const out=[[...p[0]]],reach=clamp(Math.round(diag*.055/step),2,12);
 for(let j=1;j<ids.length-1;j++){
  const i=ids[j],a=lines[j-1],b=lines[j],angle=Math.acos(clamp(dot(a.v,b.v),-1,1));
  if(angle<.48||bend(p,i,reach,false)<angle*.54)return null;
  const det=cross(a.v,b.v);
  let corner=p[i];
  if(Math.abs(det)>.20){
   const t=cross([b.p[0]-a.p[0],b.p[1]-a.p[1]],b.v)/det,at=[a.p[0]+t*a.v[0],a.p[1]+t*a.v[1]];
   if(dist(at,corner)<diag*.065)corner=at;
  }
  out.push(corner);
 }
 out.push([...p[last]]);return out;
}
function polygonFit(p,indices,diag,kind){
 const n=p.length-1,m=indices.length;if(m<3||m>8)return null;
 if(kind==='triangle'&&m!==3||['rectangle','square'].includes(kind)&&m!==4||kind==='circle')return null;
 const verts=indices.map(i=>p[i]);
 let totalSquared=0,largest=0;
 for(let k=0;k<m;k++){
  const u=indices[k],v=indices[(k+1)%m],a=verts[k],b=verts[(k+1)%m];
  if(dist(a,b)<diag*.10)return null;
  const count=(v-u+n)%n;
  for(let h=0;h<count;h++){const error=segmentGap(p[(u+h)%n],a,b);totalSquared+=error*error;largest=Math.max(largest,error);}
 }
 if(largest>diag*.059||Math.sqrt(totalSquared/n)>diag*.028)return null;
 return verts;
}
function rectangle(vertices,box,kind,firm){
 if(vertices.length!==4)return null;
 const vectors=vertices.map((p,i)=>vector(p,vertices[(i+1)%4]));
 if(vectors.some((t,i)=>Math.abs(dot(t,vectors[(i+1)%4]))>(firm?.32:.23)))return null;
 // Averaging the four edge directions modulo a right angle preserves deskewed orientation.
 let cx=0,cy=0,sin4=0,cos4=0;
 for(let i=0;i<4;i++){
  const p=vertices[i],t=vectors[i],angle=Math.atan2(t[1],t[0]);
  const w=dist(p,vertices[(i+1)%4]);cos4+=w*Math.cos(4*angle);sin4+=w*Math.sin(4*angle);cx+=p[0]/4;cy+=p[1]/4;
 }
 let angle=Math.atan2(sin4,cos4)/4;
 const nearAxis=(firm?3:1)*Math.PI/180;if(Math.abs(angle)<nearAxis)angle=0;
 const c=Math.cos(angle),s=Math.sin(angle),local=vertices.map(([x,y])=>[(x-cx)*c+(y-cy)*s,(y-cy)*c-(x-cx)*s]);
 const b=boxOf(local);let w=b.w,h=b.h;const ratio=Math.min(w,h)/Math.max(w,h);
 const square=kind==='square'?ratio>.78:kind!=='rectangle'&&ratio>(firm?.90:.94);
 if(kind==='square'&&!square)return null;
 if(square){
  // A true square has equal axis-aligned extents at every angle.
  w=h=(box.w+box.h)/(2*(Math.abs(c)+Math.abs(s)));
 }else{
  const ac=Math.abs(c),as=Math.abs(s),det=ac*ac-as*as;
  if(Math.abs(det)>.20){const nw=(box.w*ac-box.h*as)/det,nh=(box.h*ac-box.w*as)/det;if(nw>0&&nh>0){w=nw;h=nh;}}
 }
 cx=(box.x0+box.x1)/2;cy=(box.y0+box.y1)/2;
 return local.map(([x,y])=>{const dx=x<(b.x1+b.x0)/2?-w/2:w/2,dy=y<(b.y1+b.y0)/2?-h/2:h/2;return [cx+dx*c-dy*s,cy+dx*s+dy*c];});
}
function loopFit(points,box,firm,kind){
 if(kind&&kind!=='circle')return null;
 const cx=(box.x0+box.x1)/2,cy=(box.y0+box.y1)/2,rx=box.w/2,ry=box.h/2,ratio=Math.min(rx,ry)/Math.max(rx,ry);
 if(ratio<.32)return null;
 const round=ratio>=(kind==='circle'?.81:firm?.89:.94);if(kind==='circle'&&!round)return null;
 const r=(rx+ry)/2,a=round?r:rx,b=round?r:ry;
 let sum=0,total=0,max=0,back=0,last;
 for(const [x,y] of points){
  const u=(x-cx)/a,v=(y-cy)/b,err=Math.abs(Math.hypot(u,v)-1);
  sum+=err*err;max=Math.max(max,err);
  const angle=Math.atan2(v,u);
  if(last!==undefined){const delta=Math.atan2(Math.sin(angle-last),Math.cos(angle-last));total+=delta;back+=Math.abs(delta);}
  last=angle;
 }
 if(Math.abs(total)<5.92||back-Math.abs(total)>.7||max>(firm?.205:.14)||Math.sqrt(sum/points.length)>(firm?.084:.057))return null;
 const start=Math.atan2((points[0][1]-cy)/b,(points[0][0]-cx)/a),direction=Math.sign(total);
 const path=[];
 for(let i=0;i<64;i++){const t=start+direction*i*Math.PI/32;path.push([cx+a*Math.cos(t),cy+b*Math.sin(t)]);}
 path.push([...path[0]]);return path;
}
function cubicPoint(a,b,c,d,t){
 const u=1-t,a0=u*u*u,a1=3*u*u*t,a2=3*u*t*t,a3=t*t*t;
 return [a0*a[0]+a1*b[0]+a2*c[0]+a3*d[0],a0*a[1]+a1*b[1]+a2*c[1]+a3*d[1]];
}
function fitCubic(p,lo,hi,enter,leave,arc,tolerance,resolution,out,depth=0){
 const a=p[lo],d=p[hi],length=arc[hi]-arc[lo];
 if(hi-lo<2||length<.6){out.push([...d]);return;}
 let m00=0,m01=0,m11=0,y0=0,y1=0;
 for(let i=lo+1;i<hi;i++){
  const t=(arc[i]-arc[lo])/length,u=1-t,v0=3*u*u*t,v1=3*u*t*t;
  const residual=[p[i][0]-((u*u*u+v0)*a[0]+(t*t*t+v1)*d[0]),p[i][1]-((u*u*u+v0)*a[1]+(t*t*t+v1)*d[1])];
  m00+=v0*v0;m01-=v0*v1*dot(enter,leave);m11+=v1*v1;
  y0+=v0*dot(enter,residual);y1-=v1*dot(leave,residual);
 }
 const det=m00*m11-m01*m01;
 let alpha=det>1e-8?(y0*m11-y1*m01)/det:length/3,beta=det>1e-8?(y1*m00-y0*m01)/det:length/3;
 alpha=clamp(alpha,length*.03,length*.82);beta=clamp(beta,length*.03,length*.82);
 const b=[a[0]+enter[0]*alpha,a[1]+enter[1]*alpha],c=[d[0]-leave[0]*beta,d[1]-leave[1]*beta];
 let error=0,split=lo+1;
 for(let i=lo+1;i<hi;i++){const delta=dist(cubicPoint(a,b,c,d,(arc[i]-arc[lo])/length),p[i]);if(delta>error){error=delta;split=i;}}
 if(error>tolerance&&hi-lo>5&&depth<7){
  split=clamp(split,lo+2,hi-2);const k=Math.min(3,split-lo,hi-split),tangent=vector(p[split-k],p[split+k]);
  fitCubic(p,lo,split,enter,tangent,arc,tolerance,resolution,out,depth+1);
  fitCubic(p,split,hi,tangent,leave,arc,tolerance,resolution,out,depth+1);return;
 }
 const count=clamp(Math.ceil(length/resolution),2,36);
 for(let i=1;i<=count;i++)out.push(cubicPoint(a,b,c,d,i/count));
}
function roundPath(p,corners,crossings,closed,box,diag,step,firm,original,adaptive){
 const n=p.length-1,sigma=clamp((firm?.045:.027)*diag/step,.85,8);
 const clean=blur(p,sigma,closed),sharp=blur(p,clamp(diag*.012/step,.48,2.6),closed);
 const knots=new Set([0,n]);
 for(const i of corners){
  // Blend into an intentional corner instead of leaving a one-sample spike.
  if(adaptive){
   const radius=Math.max(2,Math.ceil(2*sigma));
   for(let j=Math.max(1,i-radius);j<Math.min(n,i+radius);j++){
    const t=1-Math.abs(i-j)/radius;
    clean[j]=mix(clean[j],sharp[j],t*t*(3-2*t));
   }
  }
  clean[i]=sharp[i];knots.add(i);
 }
 for(const {first,second,point} of crossings){clean[first]=[...point];clean[second]=[...point];knots.add(first);knots.add(second);}
 if(closed)clean[n]=[...clean[0]];else{clean[0]=[...original[0]];clean[n]=[...original.at(-1)];}
 const ids=[...knots].sort((a,b)=>a-b),arc=[0];for(let i=1;i<=n;i++)arc.push(arc[i-1]+dist(clean[i-1],clean[i]));
 const output=[[...clean[0]]],tolerance=Math.max(.3,diag*(firm?.025:.014)),resolution=Math.max(.65,diag*.022);
 for(let j=0;j<ids.length-1;j++){
  const lo=ids[j],hi=ids[j+1],k=clamp(Math.round((hi-lo)/7),1,5);
  const enter=vector(clean[lo],clean[Math.min(hi,lo+k)]),leave=vector(clean[Math.max(lo,hi-k)],clean[hi]);
  fitCubic(clean,lo,hi,enter,leave,arc,tolerance,resolution,output);
 }
 const fitted=fitBox(output,box);
 if(!closed){fitted[0]=[...original[0]];fitted[fitted.length-1]=[...original.at(-1)];}
 else fitted[fitted.length-1]=[...fitted[0]];
 return fitted;
}
export function regularizeStroke(stroke,{firm=true,shape=null,adaptive=false}={}){
 if(!Array.isArray(stroke)||!stroke.length)return [];
 const raw=[];
 for(const p of stroke){if(!Array.isArray(p)||!Number.isFinite(p[0])||!Number.isFinite(p[1]))continue;if(!raw.length||dist(raw.at(-1),p)>.001)raw.push([p[0],p[1]]);}
 if(raw.length<3)return raw;
 const box=boxOf(raw),diag=Math.hypot(box.w,box.h);
 if(diag<2)return raw;
 const line=fitLine(raw,diag,firm);
 if(line)return line;
 const model=uniform(raw,diag),p=model.p,step=model.step;
 const closed=dist(raw[0],raw.at(-1))<=Math.max(.45,diag*(shape&&shape!=='line'?.09:.036))&&model.length>diag*1.8;
 if(closed)p[p.length-1]=[...p[0]];
 if(closed){
  const light=blur(p,clamp(diag*.014/step,.65,3.2),true);
  if(!crossKnots(light,step,diag,true).length){
   const structural=blur(p,clamp(diag*.025/step,.8,4.4),true);
   const vertices=polygonFit(light,cornerIndices(structural,step,diag,true),diag,shape);
   if(vertices){const rect=rectangle(vertices,box,shape,firm),v=rect??fitBox(vertices,box);return [...v,[...v[0]]];}
   const loop=loopFit(light,box,firm,shape);if(loop)return loop;
  }
 }else{
  const poly=openPolyline(blur(p,clamp(diag*.020/step,.8,3.5),false),diag,step);
  if(poly){const mapped=fitBox(poly,box);mapped[0]=[...raw[0]];mapped[mapped.length-1]=[...raw.at(-1)];return mapped;}
 }
 // Tremor inflates accumulated distance and would otherwise turn tiny zigzags
 // into apparent sharp corners. Remove it before finding letter landmarks.
 // A long connected word can be many times wider than each letter.
 // Scale the kernel to pen features, not to the width of the entire word.
 const scale=adaptive?Math.min(diag,Math.max(9,box.h*1.12,diag*.16),Math.max(diag*.2,diag*diag*3/model.length)):diag;
 const dense=scale<.85*diag?uniform(raw,scale,512):model;
 if(closed)dense.p[dense.p.length-1]=dense.p[0].slice();
 const initial=blur(dense.p,clamp(1+scale*(firm?.034:.019)/dense.step,1.3,5.5),closed);
 const fine=uniform(initial,scale,adaptive?512:224);
 const landmarks=blur(fine.p,clamp(scale*.022/fine.step,.8,4),closed);
 const sharp=cornerIndices(landmarks,fine.step,scale,closed,true);
 const junctions=crossKnots(landmarks,fine.step,scale,closed);
 return roundPath(fine.p,sharp,junctions,closed,box,scale,fine.step,firm,raw,adaptive);
}
