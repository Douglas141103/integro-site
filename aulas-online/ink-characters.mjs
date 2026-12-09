// A small on-device recognizer for distinctive isolated pen gestures. A template
// describes the motion of the hand; it is never sent to the shared canvas.
// Ambiguous shapes are intentionally left for contextual handwriting recognition.
const examples = [
 ['0','5,0 2,1 0,4 0,8 2,10 5,10 7,8 8,4 7,1 5,0'],
 ['1','1,3 4,0 4,10'],
 ['1','1,3 4,0 4,10|1,10 7,10'],
 ['2','0,3 1,1 3,0 5,0 7,2 7,4 5,6 1,9 0,10 8,10'],
 ['2','1,3 2,1 4,0 6,1 7,3 6,5 4,7 1,10 4,10 7,10 8,9'],
 ['2','0,3.4 .3,1.8 1,1 2,0 3,.3 3.8,1.2 4.2,3 4.1,5 3.3,6.4 1.4,8.1 .4,9.2 .6,10 1.7,9.9 2.7,9.1 3.5,8 4.2,7.4 4.6,8.6 5.1,9.5 5.8,9.8'],
 ['2','4,4 2,3 1,2 1,1 2,0 3,0 4,1 5,3 5,4 4,6 2,8 1,9 1,10 3,10 5,10 7,9'],
 // A looped handwritten 2 can start on its top or its bottom loop. Its
 // descending diagonal and the direction of the finishing stroke distinguish it.
 ['2','4,5 2,4 1,3 1,2 2,0 3,0 4,1 5,3 5,5 4,7 2,9 1,10 0,10 0,9 1,8 2,9 3,10 4,11 5,11 6,10'],
 ['2','1,3 2,1 4,0 6,0 7,1 7,3 6,5 4,7 2,8 0,8 0,7 1,6 2,6 4,8 5,9 7,9 8,8'],
 ['2','7,3 6,3 4,3 2,3 1,2 0,1 1,0 2,0 3,1 4,2 4,4 3,6 1,8 0,9 1,10 4,10 6,10 8,9'],
 ['2','4,5 3,4.5 2.5,3.6 2.5,2.5 3.2,1.1 4,0 5,0 6,1.8 6.5,4 6.2,5.9 5.2,7.4 3.3,8.9 1.3,9.5 .4,9.4 0,8.8 .1,8 .6,7|.8,7 1.8,8.4 3,9.7 4,10 5,9.7 5.8,8.7'],
 ['2','4,3.1 4.5,2.1 5.7,1 7.1,.5 8.1,.6 8.8,1.4 9,3 8.5,4.9 7.5,6.3 6,7.5 4.5,8.1 2.5,8.4 1.3,8.2 1,7.5 1.5,6.1 2.5,5.1 3.3,5.2 4.4,6.5 5.8,8 7,8.7 8.5,8.6 9.1,7.6'],
 ['3','0,1 2,0 5,0 7,1 7,3 6,4 4,5 2,5 5,5 7,6 8,8 7,9 5,10 2,10 0,9'],
 ['3','1,0 3,0 5,1 6,2 6,3 5,4 3,5 1,5 3,4.6 5,5 6,6 7,7 7,8 6,9 4,10 2,10 0,9'],
 ['3','3.1,0 4.3,.3 5.1,1 5.3,2 4.9,3.4 4.2,4.5 2.8,5.6 1,6.1 1.9,5.6 3,5.4 4.4,6 5.2,7 5.5,8.1 5.2,9 4.2,9.7 2.7,10 1.1,9.8 0,9'],
 ['3','0,2 2,1 4,1 5,2 5,3 3,5 1,6 3,6 5,7 6,8 5,9 3,10 1,10 0,9'],
 ['3','1,1 3,0 5,0 7,1 7,3 6,4 4,5 2,5|2,5 5,5 7,6 8,8 7,9 5,10 2,10 0,9'],
 ['3','2,0 4,0 5,1 5,2 4,4 2,5 1,5.5|3,5.7 5,6 6,7 6,8 5,9 3,10 1,10 0,9'],
 ['4','5,0 3,2 1,4 0,5 1,6 3,6 5,6 6,5 6,8 6,10'],
 ['4','2,0 1,2 0,4 1,5 3,5 5,5 6,4.5 6,7 5.6,10'],
 ['4','4,0 1,4 0,5 1,6 3,6 5,3 6,1 5,5 5,8 6,10'],
 ['4','4,0 0,6 7,6|5,2 5,10'],
 ['4','5,1 2,4 0,6 2,6.5 6,6|5,0 5,4 4.8,10'],
 ['5','7,0 2,0 1,5 3,4 5,4 7,5 8,7 7,9 5,10 2,10 0,9'],
 ['5','7,1 5,0 2,0 1,3 1,5 3,4 5,4 7,6 7,8 5,10 3,10 1,9'],
 ['5','7,1 6,1 5,1 3,0 2,0 2.5,1.5 4,2.6 6,3.3 7,4.5 8,6 8,8 7,9 6,10 4,10 3,9'],
 ['5','2.8,.9 2.4,.5 1.6,.4 0,0 .4,.9 1.1,1.6 2.2,2.1 3.5,2.6 4.9,3.4 5.8,5.1 6.2,6.8 6.1,8.2 5.4,9.3 4.3,10 3.4,9.9 2.2,9.1 1.8,8.4'],
 ['5','7,0 2,0|2,0 1,5 3,4 5,4 7,5 8,7 7,9 5,10 2,10 0,9'],
 ['6','7,0 5,0.5 3,2 1,5 0,7 1,9 3,10 5,10 7,8 7,6 6,5 4,4.8 2,5.5 1,7'],
 ['7','0,1 3,0 7,0 5,3 3,6 2,10'],
 ['7','0,1 3,0 7,0 5,3 3,6 2,10|2,5 6,5'],
 ['8','4,0 2,0 1,1 1,3 3,4.5 5,5.5 7,7 7,8 6,9.5 4,10 2,10 0,9 0,7.5 1,6 3,5 5,4 6,2.5 6,1 5,0 4,0'],
 ['8','4,5 2,4 1,3 1,2 2,1 4,0 5,0 6,1 6,2 5,3 4,5 2,7 0,9 1,10 3,10 5,9 7,7 7,6 6,5 4,5'],
 ['9','6,4 4,5 2,5 1,4 0.5,2 1,1 3,0 5,0 6,1 6,4 5.5,7 5,10'],
 ['9','6,2 5,1 4,0 2,0 1,1 0,3 0.5,4 2,5 3,5 5,4 6,2 5.5,6 4,10'],
 ['m','0,8 1,5 2,3 2,7 3,4 4,3 5,3 6,4 5.5,7 7,4 8,3 9,4 9,7 10,8 11,7'],
 ['a','6,1 4,.5 2,1 1,2 0,4 0,5.5 1,6.2 2.5,6 4,5 5.4,3 6.5,.6 6.1,3.2 6.5,5.3 7.4,6 9,6 10,5.3'],
 ['e','0,5 1.4,4.8 3.6,4 5.1,2.8 5.2,1.5 4.5,1 3,1.1 1.8,2.4 1.1,4.3 1.3,5.6 2.6,6.6 4.5,6.6 6.4,5.7'],
 ['w','0,2 1,7 2,8 3,7 5,3 5,6 6,8 7,7 10,2'],
 ['M','0,10 1,0 4,6 7,0 8,10'],
 ['W','0,0 2,10 4,4 6,10 9,0'],
 ['B','0,10 0,0 3,0 5,1 5,3 4,4 1,5 3,5 5,6 6,7 6,8 5,9 3,10 0,10'],
 ['E','7,0 1,0 1,10 7,10|1,5 6,5'],
 ['F','1,10 1,0 7,0|1,5 6,5'],
 // Confusers never produce an output. They protect similar pen motions in
 // ordinary writing from aggressive digit matches.
 ['?','0,10 2,6 5,2 4,0 3,0 2,1 1,3 1,6 1,8 2,10 4,10 6,8'],
 ['?','6,1 4,0 2,0 1,1 0,2 1,4 3,5 6,6 7,8 6,9 4,10 2,10 0,9'],
 ['?','0,0 7,0 0,10 7,10'],
 ['?','0,3 1,6 3,6 5,4 7,1 5,7 4,10 2,12 0,12 0,11 1,10 4,8 7,6 10,3'],
 ['a','1,2 3,0 5,0 6,1 6,3 4,5 2,5 1,4 2,2 5,0 6,0 5,4 5,6 7,6 9,4'],
 ['?','3,0 1,3 0,6 0,9 1,10 3,10 6,7']
];
const samples=24;
const between=(a,l,h)=>a>=l&&a<=h;
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function boxes(paths){
 let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
 for(const path of paths)for(const p of path){
  if(!Array.isArray(p)||!p.every(Number.isFinite)||p.length!==2)return null;
  left=Math.min(left,p[0]);right=Math.max(right,p[0]);top=Math.min(top,p[1]);bottom=Math.max(bottom,p[1]);
 }
 if(!Number.isFinite(left))return null;
 return {left,right,top,bottom,w:right-left,h:bottom-top};
}
function resample(path){
 const lengths=[0];for(let i=1;i<path.length;i++)lengths[i]=lengths[i-1]+distance(path[i-1],path[i]);
 const total=lengths.at(-1),out=[];let k=1;
 if(total===0)return Array(samples).fill(path[0]);
 for(let j=0;j<samples;j++){
  const target=j/(samples-1)*total;
  while(k<path.length-1&&lengths[k]<target)k++;
  const a=path[k-1],b=path[k],t=(target-lengths[k-1])/(lengths[k]-lengths[k-1]||1);
  out.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])]);
 }
 return out;
}
function signature(paths,b){
 const scale=Math.max(b.w,b.h,1e-8),sx=Math.max(b.w,.24*scale),sy=Math.max(b.h,.24*scale);
 return {ratio:b.w/Math.max(b.h,1e-8),paths:paths.map(path=>resample(path.map(([x,y])=>[(x-b.left-b.w/2)/sx,(y-b.top-b.h/2)/sy])))};
}
const library=examples.map(([text,definition])=>{
 const paths=definition.split('|').map(line=>line.split(' ').map(point=>point.split(',').map(Number)));
 return {text,...signature(paths,boxes(paths))};
});
// Completed strokes are revisited as soon as the next pen gesture ends. Keep
// their classification inexpensive while accepting mutable input from callers.
const observations=new WeakMap(),predictions=new WeakMap();
function measure(path){
 const old=observations.get(path);
 if(old&&old.points.length===path.length*2&&path.every((p,i)=>Array.isArray(p)&&p.length===2&&
   p[0]===old.points[i*2]&&p[1]===old.points[i*2+1]))return old.box;
 const box=boxes([path]);
 if(box)observations.set(path,{box,points:Float64Array.from(path.flat())});
 return box;
}
function pathError(a,b,reversed){
 let sum=0,peak=0;
 for(let j=0;j<samples;j++){
  const p=a[j],index=reversed?samples-1-j:j,q=b[index];
  const direct=(p[0]-q[0])**2+(p[1]-q[1])**2;
  let near=direct;
  // Pen movements vary in where they bend. Compare a short window along
  // the same gesture while retaining its direction and original endpoints.
  if(j!==0&&j!==samples-1){
   for(let k=Math.max(0,index-2);k<=Math.min(samples-1,index+2);k++){
    const v=b[k];near=Math.min(near,(p[0]-v[0])**2+(p[1]-v[1])**2);
   }
  }
  const d=.25*direct+.75*near;
  sum+=d;peak=Math.max(peak,d);
 }
 return Math.sqrt(sum/samples)*.81+Math.sqrt(peak)*.19;
}
function pathScore(a,b){return Math.min(pathError(a,b,false),pathError(a,b,true));}
function compare(s,t){
 if(s.paths.length!==t.paths.length)return Infinity;
 const ratioError=Math.abs(Math.log(Math.max(.03,s.ratio)/Math.max(.03,t.ratio)));
 if(ratioError>1.12)return Infinity;
 let err=pathScore(s.paths[0],t.paths[0]);
 if(s.paths.length===2){
  const ordered=(err+pathScore(s.paths[1],t.paths[1]))/2;
  const flipped=(pathScore(s.paths[0],t.paths[1])+pathScore(s.paths[1],t.paths[0]))/2;
  err=Math.min(ordered,flipped);
 }
 return err+.031*ratioError;
}
function mathContext(b,barBoxes,plusBoxes){
 const x=(b.left+b.right)/2,y=(b.top+b.bottom)/2;
 if(barBoxes.some(bar=>{
  const gap=Math.max(0,bar.top-b.bottom,b.top-bar.bottom);
  return b.h<=2*bar.w && gap<=bar.w*.9 && x>=bar.left-.08*bar.w && x<=bar.right+.08*bar.w;
 }))return true;
 return plusBoxes.some(op=>Math.abs(x-(op.left+op.right)/2)<4.5*op.h&&Math.abs(y-(op.top+op.bottom)/2)<1.7*Math.max(op.h,b.h));
}
function adjoining(a,b){
 const h=Math.max(a.h,b.h);if(!h)return false;
 const dx=Math.max(0,a.left-b.right,b.left-a.right),dy=Math.max(0,a.top-b.bottom,b.top-a.bottom);
 const overlapX=Math.min(a.right,b.right)-Math.max(a.left,b.left);
 // A detached loop, serif, crossbar or dot may be a separate pen stroke.
 // Touching bounding boxes alone must not glue neighboring characters together.
 if(dx>h*.055||dy>h*.16)return false;
 if(overlapX>=.24*Math.max(1,Math.min(a.w,b.w)))return true;
 return dx===0&&dy===0&&(Math.min(a.w,b.w)<.22*h);
}
function hasFiveCorner(path){
 const first=path[0];
 if(first[1]>-.32||path.at(-1)[1]<.24)return false;
 for(let i=2;i<8;i++){
  const p=path[i];
  if(first[0]-p[0]<.42||Math.abs(p[1]-first[1])>.13)continue;
  for(let j=i+1;j<=i+4;j++){
   const q=path[j];
   if(q[1]-p[1]>=.26&&Math.abs(q[0]-p[0])<=.095&&
      path.slice(j+1,j+6).some(r=>r[0]-q[0]>.28&&r[1]<.1))return true;
  }
 }
 return false;
}
function hasCursiveAJoin(path){
 const start=path[0],end=path.at(-1);
 if(start[0]<-.12||start[1]>-.24||end[0]<.34||end[1]<.12)return false;
 for(let i=9;i<samples-3;i++){
  const join=path[i];
  if(join[0]<-.05||join[1]>-.23||distance(join,start)>.23||end[0]-join[0]<.12)continue;
  const bowl=path.slice(1,i),leg=path.slice(i+1);
  if(bowl.some(p=>p[0]<-.32)&&bowl.some(p=>p[1]>.33)&&leg.some(p=>p[1]>.27))return true;
 }
 return false;
}
function classify(paths,b,inMath){
 if(paths.length>2||b.h<3||b.w<1||b.w>1.8*b.h||b.w<.065*b.h)return null;
 const sig=signature(paths,b),scores=new Map();
 for(const template of library){
  const score=compare(sig,template);
  if(score<(scores.get(template.text)??Infinity))scores.set(template.text,score);
 }
 const ranked=Array.from(scores).sort((a,b)=>a[1]-b[1]);
 const best=ranked[0];if(!best||best[0]==='?')return null;
 const [text,score]=best,isDigit=/^\d$/.test(text);
 // 0/O, 1/l, 6/b, 9/g and a single-line 7/angle have no reliable local
 // distinction without an adjacent operator or an established fraction.
 if(isDigit&&!inMath&&'01679'.includes(text))return null;
 if(!isDigit&&inMath)return null;
 if(text==='5'&&score<.12&&sig.paths.length===1&&
  (hasFiveCorner(sig.paths[0])||hasFiveCorner(sig.paths[0].slice().reverse())))return text;
 const margin=(ranked[1]?.[1]??Infinity)-score;
 if(text==='a'&&margin>.095&&score<.13&&sig.paths.length===1&&
  (hasCursiveAJoin(sig.paths[0])||hasCursiveAJoin(sig.paths[0].slice().reverse())))return text;
 const threshold=inMath&&isDigit?(margin>.11?.122:.099):isDigit?.079:.056;
 if(score>threshold||margin<(inMath?.024:.04))return null;
 return text;
}
export function recognizeLocalCharacters(strokes,geometry={}){
 if(!Array.isArray(strokes)||!strokes.length||strokes.length>96)return [];
 const rows=strokes.map((p,index)=>Array.isArray(p)&&p.length&&p.length<=8192?{p,index,b:measure(p)}:null);
 const bars=Array.isArray(geometry?.barIndices)?geometry.barIndices:[];
 const pairs=Array.isArray(geometry?.plusPairs)?geometry.plusPairs.filter(p=>Array.isArray(p)&&p.length===2):[];
 const equals=Array.isArray(geometry?.equalPairs)?geometry.equalPairs.filter(p=>Array.isArray(p)&&p.length===2):[];
 const operators=[...pairs,...equals];
 const skip=new Set([...bars,...operators.flat()]),barBoxes=bars.map(i=>rows[i]?.b).filter(Boolean);
 const plusBoxes=operators.map(([i,j])=>rows[i]?.b&&rows[j]?.b&&boxes([rows[i].p,rows[j].p])).filter(Boolean);
 const remaining=new Set(rows.filter(row=>row?.b&&!skip.has(row.index)));
 const matches=[];
 for(const row of [...remaining]){
  if(!remaining.delete(row))continue;
  const group=[row];
  for(let i=0;i<group.length;i++)for(const near of remaining){
   if(adjoining(group[i].b,near.b)){remaining.delete(near);group.push(near);}
  }
  if(group.length>2)continue;
  group.sort((a,b)=>a.index-b.index);
  const paths=group.map(r=>r.p),b=group.length===1?row.b:boxes(paths),inMath=mathContext(b,barBoxes,plusBoxes);
  const first=group[0].b,other=group[1]?.b,stored=predictions.get(first);
  const result=stored&&stored.other===other&&stored.inMath===inMath?stored.result:classify(paths,b,inMath);
  predictions.set(first,{other,inMath,result});
  if(result)matches.push({text:result,strokeIndices:group.map(r=>r.index)});
 }
 return matches;
}
