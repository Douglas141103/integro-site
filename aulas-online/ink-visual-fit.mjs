// All distances stay in board pixels. A reading can select a treatment, but
// never supplies the shape of a connected word or the extent of a numeral.
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));

function bounds(paths){
 let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
 for(const path of paths)for(const [x,y] of path){
  left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
 }
 return {left,right,top,bottom,w:right-left,h:bottom-top};
}
function valid(paths){
 return Array.isArray(paths)&&paths.length>0&&paths.length<=96&&paths.every(path=>
  Array.isArray(path)&&path.length>0&&path.length<=8192&&path.every(p=>
   Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)));
}
const measurements=new WeakMap();
function measure(path){
 const previous=measurements.get(path);
 if(previous&&previous.saved.length===path.length*2&&path.every((p,i)=>
  p[0]===previous.saved[i*2]&&p[1]===previous.saved[i*2+1]))return previous;
 const arc=[0];
 for(let i=1;i<path.length;i++)arc.push(arc[i-1]+distance(path[i-1],path[i]));
 const stroke={path,arc,length:arc.at(-1),box:bounds([path]),saved:Float64Array.from(path.flat())};
 measurements.set(path,stroke);return stroke;
}
function pointAt(stroke,position){
 const {arc,path,length}=stroke;
 if(position<=0)return path[0];
 if(position>=length)return path.at(-1);
 let left=0,right=arc.length-1;
 while(left+1<right){
  const mid=(left+right)>>1;
  if(arc[mid]<=position)left=mid;else right=mid;
 }
 const t=(position-arc[left])/(arc[right]-arc[left]);
 return [path[left][0]+t*(path[right][0]-path[left][0]),path[left][1]+t*(path[right][1]-path[left][1])];
}
function straight(stroke){
 return !stroke.length||distance(stroke.path[0],stroke.path.at(-1))>=.965*stroke.length;
}
function oval(stroke){
 const {path,box:b,length}=stroke;
 if(!b.w||!b.h||distance(path[0],path.at(-1))>Math.max(b.w,b.h)*.16)return false;
 const center=[(b.left+b.right)/2,(b.top+b.bottom)/2],quadrants=new Set();
 let error=0,angleSum=0,last;
 for(let i=0;i<=24;i++){
  const p=pointAt(stroke,i*length/24),x=2*(p[0]-center[0])/b.w,y=2*(p[1]-center[1])/b.h;
  error+=Math.abs(Math.hypot(x,y)-1);quadrants.add((x>=0?1:0)+(y>=0?2:0));
  const angle=Math.atan2(y,x);
  if(last!==undefined)angleSum+=Math.atan2(Math.sin(angle-last),Math.cos(angle-last));
  last=angle;
 }
 return quadrants.size===4&&Math.abs(angleSum)>5.65&&error/25<.16;
}

// Keep stable crossings of the author's loops. Especially on a long word,
// uniformly smoothing in x would otherwise cut through ascenders and joins.
function crossingAnchors(stroke,scale){
 const count=clamp(Math.ceil(stroke.length/(scale*.105)),10,128),step=stroke.length/count;
 const points=Array.from({length:count+1},(_,i)=>pointAt(stroke,i*step)),anchors=[];
 for(let i=0;i<count;i++){
  const a=points[i],b=points[i+1],ax=b[0]-a[0],ay=b[1]-a[1];
  for(let j=i+3;j<count;j++){
   const c=points[j],d=points[j+1];
   if(Math.max(a[0],b[0])<Math.min(c[0],d[0])||Math.max(c[0],d[0])<Math.min(a[0],b[0])||
      Math.max(a[1],b[1])<Math.min(c[1],d[1])||Math.max(c[1],d[1])<Math.min(a[1],b[1]))continue;
   const bx=d[0]-c[0],by=d[1]-c[1],det=ax*by-ay*bx;
   if(Math.abs(det)<step*step*.20)continue;
   const cx=c[0]-a[0],cy=c[1]-a[1],t=(cx*by-cy*bx)/det,u=(cx*ay-cy*ax)/det;
   if(t<0||t>1||u<0||u>1)continue;
   anchors.push((i+t)*step,(j+u)*step);
   if(anchors.length>=32)return anchors;
  }
 }
 return anchors;
}
// Nearby lower turning points of joined letters tend to share a writing line.
function baselineTurns(stroke,scale){
 if(stroke.box.w<1.2*scale||stroke.length<3*scale)return [];
 const n=clamp(Math.ceil(stroke.length/(.07*scale)),12,240),step=stroke.length/n;
 const points=Array.from({length:n+1},(_,i)=>pointAt(stroke,i*step));
 const turns=[];
 for(let i=2;i<n-2;i++){
  const y=points[i][1];
  if(y<stroke.box.top+.48*scale||y<=points[i-1][1]||y<points[i+1][1]||
    y-Math.min(points[i-2][1],points[i+2][1])<.025*scale)continue;
  turns.push({s:i*step,y});
 }
 if(turns.length<3)return [];
 const ys=turns.map(t=>t.y).sort((a,b)=>a-b);
 const baseline=ys[Math.floor(ys.length/2)];
 return turns.filter(t=>Math.abs(t.y-baseline)<.15*scale).map(t=>({s:t.s,dy:baseline-t.y}));
}
function polish(stroke){
 const {path,arc,length,box:b}=stroke;
 if(path.length<4||length<2||straight(stroke))return path;
 const scale=Math.max(1,Math.min(Math.max(b.h,b.w*.15),Math.hypot(b.w,b.h)));
 const pins=[0,length,...crossingAnchors(stroke,scale)];
 for(const [axis,extremum] of [[0,b.left],[0,b.right],[1,b.top],[1,b.bottom]]){
  const idx=path.findIndex(p=>p[axis]===extremum);
  pins.push(arc[idx]);
 }
 const count=clamp(Math.ceil(length/(scale*.042)),12,384);
 const positions=new Set(pins);
 for(let i=1;i<count;i++)positions.add(length*i/count);
 const kernel=[1,4,6,4,1],spacing=scale*.091,turns=baselineTurns(stroke,scale);
 return [...positions].sort((a,b)=>a-b).map(s=>{
  const p=pointAt(stroke,s),toPin=Math.min(...pins.map(pin=>Math.abs(pin-s)));
  if(toPin<1e-7)return [...p];
  let x=0,y=0;
  for(let i=0;i<kernel.length;i++){
   const at=pointAt(stroke,clamp(s+(i-2)*spacing,0,length));
   x+=kernel[i]*at[0]/16;y+=kernel[i]*at[1]/16;
  }
  let best=0,offset=0;
  for(const turn of turns){const w=1-Math.abs(turn.s-s)/(.32*scale);if(w>best){best=w;offset=turn.dy*w*w;}}
  y+=offset;
  const dx=x-p[0],dy=y-p[1],t=Math.min(1,toPin/spacing,.067*scale/(Math.hypot(dx,dy)||1));
  return [clamp(p[0]+dx*t,b.left,b.right),clamp(p[1]+dy*t,b.top,b.bottom)];
 });
}
function distanceToSegment(p,a,b){
 const x=b[0]-a[0],y=b[1]-a[1],t=clamp(((p[0]-a[0])*x+(p[1]-a[1])*y)/(x*x+y*y||1),0,1);
 return Math.hypot(p[0]-a[0]-t*x,p[1]-a[1]-t*y);
}
function sample(stroke,n){
 if(!stroke.length)return [stroke.path[0]];
 return Array.from({length:n+1},(_,i)=>pointAt(stroke,stroke.length*i/n));
}
function directedGap(paths,other){
 const distances=[];
 for(const path of paths)for(const p of path){
  let nearest=Infinity;
  for(const line of other){
   if(line.length===1)nearest=Math.min(nearest,distance(p,line[0]));
   for(let j=1;j<line.length;j++)nearest=Math.min(nearest,distanceToSegment(p,line[j-1],line[j]));
  }
  distances.push(nearest);
 }
 distances.sort((a,b)=>a-b);
 return distances[Math.floor((distances.length-1)*.92)];
}
function containsIndependentMark(box,neighbors){
 const x0=box.left+box.w*.10,x1=box.right-box.w*.10,y0=box.top+box.h*.06,y1=box.bottom-box.h*.06;
 for(const path of neighbors){
  if(!path.length)continue;
  const n=bounds([path]);
  if(n.right<x0||n.left>x1||n.bottom<y0||n.top>y1)continue;
  const center=(n.left+n.right)/2;
  if(center>x0&&center<x1)return true;
  if(Math.min(n.right,x1)-Math.max(n.left,x0)>.20*box.w)return true;
 }
 return false;
}
function spansSeparateCharacters(strokes,height){
 const tall=strokes.map(s=>s.box).filter(b=>b.h>.55*height).sort((a,b)=>a.left-b.left);
 if(tall.length<2)return false;
 let right=tall[0].right;
 for(const next of tall.slice(1)){
  if(next.left-right>.07*height)return true;
  right=Math.max(right,next.right);
 }
 return false;
}

// This only authorizes smoothing one continuous path, never assigning it a character.
export function needsContourPolish(path){
 if(path.length<9)return false;
 const s=measure(path),{w,h}=s.box;
 if(h<4||w<3||straight(s)||oval(s))return false;
 if(w>=1.55*h&&s.length>1.6*w&&baselineTurns(s,h).length>=3)return true;
 // Frequent short reversals reveal hand tremor even on an unlabelled numeral.
 const scale=Math.hypot(w,h);
 if(path.length<16||distance(path[0],path.at(-1))<.12*scale)return false;
 const points=sample(s,clamp(Math.round(s.length/(.035*scale)),16,160));
 let count=0;
 for(let i=1;i<points.length-1;i++){
  const a=points[i-1],b=points[i],c=points[i+1];
  const ab=distance(a,b),bc=distance(b,c);
  if(ab*bc&&((b[0]-a[0])*(c[0]-b[0])+(b[1]-a[1])*(c[1]-b[1]))/(ab*bc)<.5)count++;
 }
 return count>=5&&count>=.15*points.length;
}
// Compare the ink along its length, independently of how densely either curve was sampled.
export function visiblyDifferent(before,after,threshold=.85){
 if(before.length!==after.length)return true;
 for(let i=0;i<after.length;i++){
  const a=measure(before[i]),b=measure(after[i]);
  const count=clamp(Math.ceil(Math.max(a.length,b.length)/4),10,192);
  let sustained=0;
  for(let j=0;j<=count;j++){
   const d=distance(pointAt(a,a.length*j/count),pointAt(b,b.length*j/count));
   sustained=d>=threshold?sustained+1:0;
   if(sustained>=2||d>=threshold*2)return true;
  }
 }
 return false;
}
export function fitVisualInk(text,source,template,{local=false,kind,neighbors=[]}={}){
 if(!valid(source))return null;
 const strokes=source.map(measure),box=bounds(source);
 if(strokes.length===1&&(straight(strokes[0])||oval(strokes[0])))return null;
 if(kind==='cursive'||(typeof text==='string'&&/^\p{L}+$/u.test(text))){
  // No character names, glyph models, respelling or inferred letter spacing
  // enter this branch. Accents, dots and stems retain their own pen paths.
  if(kind==='glyph'&&typeof text==='string'&&[...text].length===1&&valid(template)&&
     template.length===source.length&&!containsIndependentMark(box,neighbors)){
   const before=strokes.map(s=>sample(s,40)),after=template.map(path=>sample(measure(path),40));
   const closeEnds=source.every((p,i)=>distance(p[0],template[i][0])<=.09*box.h&&
     distance(p.at(-1),template[i].at(-1))<=.09*box.h);
   if(closeEnds&&Math.max(directedGap(before,after),directedGap(after,before))<.14*box.h)return template;
  }
  return strokes.map(stroke=>(stroke.polished??=polish(stroke)));
 }
 if(typeof text!=='string'||!/^\d$/.test(text)||!valid(template)||source.length>3||
    box.h<2||box.w<.07*box.h||box.w>1.58*box.h||
    spansSeparateCharacters(strokes,box.h)||containsIndependentMark(box,neighbors))return null;
 const proposed=bounds(template),eps=Math.max(.5,box.h*.018);
 if(['left','right','top','bottom'].some(key=>Math.abs(proposed[key]-box[key])>eps))return null;
 const before=strokes.map(s=>sample(s,26)),after=template.map(path=>sample(measure(path),26));
 const error=Math.max(directedGap(before,after),directedGap(after,before));
 // A positive local match compares actual pen movements to handwritten
 // variants, including a looped 2. A remote-only reading needs closer support.
 let tolerance=.15;
 if(local)tolerance=text==='4'?.38:.36; // Open-topped 4 has a low crossbar and a short right stem.
 if(error>box.h*tolerance)return null;
 return template;
}
