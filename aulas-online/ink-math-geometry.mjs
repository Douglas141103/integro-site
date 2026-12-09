// Input is in the board's pixel coordinates. Work on the complete expression;
// the original stroke indexes continue to identify the user's ink.
function describe(points,index){
 if(!Array.isArray(points)||!points.length)return null;
 let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity,length=0,alongX=0,alongY=0,meanY=0;
 let last=points[0];
 for(const p of points){
  if(!Array.isArray(p)||!Number.isFinite(p[0])||!Number.isFinite(p[1]))return null;
  const [x,y]=p,dx=x-last[0],dy=y-last[1],d=Math.hypot(dx,dy);
  left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
  length+=d;alongX+=Math.abs(dx);alongY+=Math.abs(dy);
  meanY+=d*(y+last[1])/2;last=p;
 }
 const first=points[0],w=right-left,h=bottom-top;
 const dx=last[0]-first[0],dy=last[1]-first[1],chord=Math.hypot(dx,dy);
 let bend=0;
 if(chord)for(const [x,y] of points)bend=Math.max(bend,Math.abs(dx*(y-first[1])-dy*(x-first[0]))/chord);
 return {index,points,first,last,left,right,top,bottom,w,h,dx,dy,length,bend,cx:(left+right)/2,cy:(top+bottom)/2,
  level:length?meanY/length:first[1],
  horizontal:w>=3&&h<=.43*w&&Math.abs(dx)>=.82*w&&alongX<=1.32*w&&length<=1.42*w,
  vertical:h>=3&&w<=.43*h&&Math.abs(dy)>=.84*h&&alongY<=1.22*h&&length<=1.30*h};
}
const fits=(n,lo,hi)=>n>=lo&&n<=hi;
const disjoint=(a,b,pad)=>a.right+pad<b.left||a.left>b.right+pad||a.bottom+pad<b.top||a.top>b.bottom+pad;
function levelAt(bar,x){
 return bar.first[1]+bar.dy*(x-bar.first[0])/bar.dx;
}
function touchesBothSides(bar,s){
 if(disjoint(bar,s,.06*bar.w))return false;
 let min=Infinity,max=-Infinity;
 for(const [x,y] of s.points){
  if(!fits(x,bar.left-.03*bar.w,bar.right+.03*bar.w))continue;
  const dy=y-levelAt(bar,x);min=Math.min(min,dy);max=Math.max(max,dy);
 }
 return min<-.075*bar.w&&max>.075*bar.w;
}
function looksParallel(a,b){
 if(!b.horizontal||!fits(b.w/a.w,.62,1.60))return false;
 const overlap=Math.min(a.right,b.right)-Math.max(a.left,b.left);
 return overlap>=.69*Math.min(a.w,b.w)&&Math.abs(a.level-b.level)<.44*Math.min(a.w,b.w);
}
function fractionBar(bar,features,hinted){
 if(!bar.horizontal||bar.bend>bar.w*.24)return false;
 const upper=[],lower=[];
 for(const s of features){
  if(s===bar)continue;
  // An equals sign and a crossbar connected to another character both need
  // their own geometry preserved, even when a remote hint suggests a bar.
  if(looksParallel(bar,s)||touchesBothSides(bar,s))return false;
  const size=bar.w;
  if(s.horizontal||s.h<.11*size||s.h>2.3*size||s.w>1.7*size||Math.abs(s.cx-bar.cx)>.6*size)continue;
  const y=levelAt(bar,s.cx),above=s.cy<y;
  const gap=above?y-s.bottom:s.top-y;
  if(gap < -.10*size||gap>(hinted?.92:.80)*size||Math.abs(s.cy-y)<.13*size)continue;
  (above?upper:lower).push(s);
 }
 return upper.some(a=>lower.some(b=>Math.abs(a.cx-b.cx)<=.70*bar.w));
}
function chordIntersection(h,v){
 const det=h.dx*v.dy-h.dy*v.dx;
 if(!det)return null;
 const x=v.first[0]-h.first[0],y=v.first[1]-h.first[1];
 const onH=(x*v.dy-y*v.dx)/det,onV=(x*h.dy-y*h.dx)/det;
 return {onH,onV,x:h.first[0]+onH*h.dx,y:h.first[1]+onH*h.dy};
}
function acrossAt(stroke,axis,at){
 for(let i=1;i<stroke.points.length;i++){
  const a=stroke.points[i-1],b=stroke.points[i],delta=b[axis]-a[axis];
  if(!delta)continue;
  const t=(at-a[axis])/delta;
  if(t>=0&&t<=1)return a[1-axis]+t*(b[1-axis]-a[1-axis]);
 }
 return NaN;
}
function plusPair(h,v,features,bars,hinted){
 const size=Math.min(h.w,v.h);
 if(size<3||!fits(h.w/v.h,.67,1.50))return null;
 if(h.length>1.22*h.w||v.length>1.22*v.h)return null;
 const cross=chordIntersection(h,v);if(!cross)return null;
 let {x,y,onH,onV}=cross;
 const near=b=>Math.abs(b.level-y)<1.3*size&&Math.abs(x-b.cx)<6*size;
 const between=bars.some(b=>b.right<x&&near(b))&&bars.some(b=>b.left>x&&near(b));
 const maxBend=between?.18:.11;
 if(h.bend>maxBend*h.w||v.bend>maxBend*v.h)return null;
 // A curved stem can cross well away from its endpoint chord. When two
 // neighboring fractions anchor the sign, measure the actual ink crossing.
 if(between){
  for(let i=0;i<3;i++){
   x=acrossAt(v,1,y);
   y=acrossAt(h,0,x);
   if(!Number.isFinite(y))return null;
  }
  onH=(x-h.first[0])/h.dx;onV=(y-v.first[1])/v.dy;
 }
 const isOperand=bars.some(b=>fits(x,b.left-.02*b.w,b.right+.02*b.w)&&Math.abs(y-b.level)<2*b.w);
 if(isOperand)return null;
 // Context allows a slightly off-centre intersection, as with a quickly
 // written plus. Alone it should be balanced enough to distinguish a letter t.
 const margin=(between||hinted) ? .23 : .35;
 if(!fits(onH,margin,1-margin)||!fits(onV,margin,1-margin))return null;
 if(!between&&!hinted&&!fits(h.w/v.h,.80,1.25))return null;
 const region={left:Math.min(h.left,v.left),right:Math.max(h.right,v.right),top:Math.min(h.top,v.top),bottom:Math.max(h.bottom,v.bottom)};
 if(features.some(s=>s!==h&&s!==v&&!disjoint(region,s,.07*size)))return null;
 // The fitted center stays between the writer's intersection and the centers
 // of the two original spans. All four corrected arms have the same length.
 return {h,v,cx:(x+h.cx)/2,cy:(y+v.cy)/2,r:(h.w+v.h)/4,score:Math.abs(onH-.5)+Math.abs(onV-.5)};
}
function horizontal(s,cx,cy,r){
 return s.dx>=0?[[cx-r,cy],[cx+r,cy]]:[[cx+r,cy],[cx-r,cy]];
}
const plans=new WeakMap();
function putPlus(lines,{h,v,cx,cy,r}){
 lines.set(h.index,horizontal(h,cx,cy,r));
 lines.set(v.index,v.dy>=0?[[cx,cy-r],[cx,cy+r]]:[[cx,cy+r],[cx,cy-r]]);
}

function equalPair(a,b,features,bars){
 const width=(a.w+b.w)/2;
 const shorter=Math.min(a.w,b.w),longer=Math.max(a.w,b.w);
 const gap=Math.abs(a.level-b.level);
 const overlap=Math.min(a.right,b.right)-Math.max(a.left,b.left);
 if(shorter<4||shorter/longer<.66||overlap<.7*shorter||gap<.14*width)return null;
 if(Math.abs(a.dy/a.dx-b.dy/b.dx)>.28||Math.max(a.bend/a.w,b.bend/b.w)>.12)return null;
 const upper=a.level<b.level?a:b,lower=upper===a?b:a;
 if(lower.top<=upper.bottom+.035*width)return null;
 const region={left:Math.min(a.left,b.left),right:Math.max(a.right,b.right),top:upper.top,bottom:lower.bottom};
 const cx=(a.cx+b.cx)/2,cy=(a.level+b.level)/2;
 const besideFraction=bars.some(bar=>(bar.right<region.left||bar.left>region.right)&&
  Math.min(Math.abs(bar.right-region.left),Math.abs(bar.left-region.right))<3*width&&Math.abs(bar.level-cy)<.85*width);
 if(gap>(besideFraction?.80:.53)*width||Math.abs(a.cx-b.cx)>(besideFraction?.37:.23)*width)return null;
 // A touching stroke or an additional horizontal rule makes the two marks
 // ambiguous. Also keep bars between vertically stacked writing independent.
 let hasAbove=false,hasBelow=false;
 for(const s of features){
  if(s===a||s===b)continue;
  if(!disjoint(s,region,.06*width))return null;
  if(s.right<region.left||s.left>region.right)continue;
  const nearAbove=s.bottom<region.top&&region.top-s.bottom<.8*width;
  const nearBelow=s.top>region.bottom&&s.top-region.bottom<.8*width;
  if(s.horizontal&&(nearAbove||nearBelow)&&s.w>.48*width)return null;
  hasAbove||=nearAbove;hasBelow||=nearBelow;
  if(hasAbove&&hasBelow)return null;
 }
 return {upper,lower,cx,r:width/2};
}

function inOperandBand(s,bar,side){
 const w=bar.w,level=levelAt(bar,s.cx),gap=side<0?level-s.bottom:s.top-level;
 return s.w<=1.25*w&&s.h<=2*w&&Math.abs(s.cx-bar.cx)<=.61*w&&side*(s.cy-level)>=.09*w&&fits(gap,-.085*w,.83*w);
}
function operandGroup(bar,side,features,operators){
 const w=bar.w,candidates=features.filter(s=>!operators.has(s.index)&&inOperandBand(s,bar,side));
 // Use a full-height stroke as the seed so a loose superscript or a dot
 // cannot, by itself, determine the center of the whole operand.
 const anchors=candidates.filter(s=>!s.horizontal&&s.h>=.14*w&&Math.abs(s.cx-bar.cx)<=.53*w);
 if(!anchors.length)return null;
 const seed=anchors.reduce((a,b)=>a.h>b.h?a:b);
 const raised=s=>s.h<.56*seed.h&&s.w>.10*seed.h&&s.cy<seed.top+.26*seed.h&&s.cx>seed.cx+.15*seed.w;
 const members=new Set([seed]),pending=[seed];
 while(pending.length){
  const part=pending.pop();
  for(const s of candidates){
   if(members.has(s)||raised(s))continue;
   const gapX=Math.max(0,s.left-part.right,part.left-s.right);
   const overlapY=Math.min(s.bottom,part.bottom)-Math.max(s.top,part.top);
   const near=!disjoint(s,part,.018*w);
   const sameBaseline=s.h>=.49*seed.h&&part.h>=.49*seed.h&&overlapY>=.42*Math.min(s.h,part.h)&&
    Math.abs(s.bottom-part.bottom)<=.34*seed.h&&gapX<=Math.min(.14*w,.40*seed.h);
   if(near||sameBaseline){members.add(s);pending.push(s);}
  }
 }
 // Two plausible, unconnected symbols on the same side may be a subexpression.
 // Keep it in place, including when a detached exponent is near the seed.
 for(const s of candidates){
  if(!members.has(s)&&(anchors.includes(s)||raised(s))&&!disjoint(s,seed,.22*w))return null;
 }
 if(anchors.some(s=>!members.has(s)))return null;
 const strokes=[...members];
 const left=Math.min(...strokes.map(p=>p.left)),right=Math.max(...strokes.map(p=>p.right));
 if(right-left>1.12*w)return null;
 const delta=bar.cx-(left+right)/2;
 if(Math.abs(delta)<.025*w)return null;
 const expressionLeft=Math.min(...features.map(s=>s.left)),expressionRight=Math.max(...features.map(s=>s.right));
 const dx=Math.max(-.14*w,expressionLeft-left,Math.min(.14*w,delta,expressionRight-right));
 for(const s of strokes){
  const shifted={left:s.left+dx,right:s.right+dx,top:s.top,bottom:s.bottom};
  for(const other of features){
   if(members.has(other)||other===bar)continue;
   if(disjoint(s,other,0)&&!disjoint(shifted,other,.018*w))return null;
  }
 }
 return {strokes,dx,bar};
}
function operandTranslations(features,bars,lines){
 const proposals=[],counts=new Map(),translations=new Map();
 for(const bar of bars){
  // Bars at different heights sharing a column form a nested/stacked
  // expression. Horizontal repositioning there would require a full parse.
  const nested=bars.some(other=>other!==bar&&
   Math.min(bar.right,other.right)-Math.max(bar.left,other.left)>.22*Math.min(bar.w,other.w)&&
   Math.abs(bar.level-other.level)<2.2*Math.max(bar.w,other.w));
  if(nested)continue;
  for(const side of [-1,1]){
   const group=operandGroup(bar,side,features,lines);if(!group)continue;
   proposals.push(group);
   for(const s of group.strokes)counts.set(s.index,(counts.get(s.index)||0)+1);
  }
 }
 for(const group of proposals){
  if(group.strokes.some(s=>counts.get(s.index)>1||bars.some(b=>b!==group.bar&&
   (inOperandBand(s,b,-1)||inOperandBand(s,b,1)))))continue;
  for(const s of group.strokes)translations.set(s.index,group.dx);
 }
 return translations;
}
export function analyzeMathInk(original){
 const features=Array.isArray(original)&&original.length>1?original.map(describe).filter(Boolean):[];
 const bars=features.filter(s=>fractionBar(s,features,false)).sort((a,b)=>a.cx-b.cx);
 const lines=new Map(bars.map(bar=>[bar.index,horizontal(bar,bar.cx,bar.level,bar.w/2)]));
 const used=new Set(bars.map(b=>b.index));
 const pairs=[],chosen=[];
 for(const h of features){
  if(!h.horizontal||used.has(h.index))continue;
  for(const v of features){
   if(!v.vertical||disjoint(h,v,0))continue;
   const pair=plusPair(h,v,features,bars,false);
   if(pair)pairs.push(pair);
  }
 }
 for(const pair of pairs.sort((a,b)=>a.score-b.score)){
  const {h,v}=pair;if(used.has(h.index)||used.has(v.index))continue;
  putPlus(lines,pair);chosen.push(pair);used.add(h.index);used.add(v.index);
 }
 const result={barIndices:bars.map(b=>b.index),plusPairs:chosen.sort((a,b)=>a.cx-b.cx).map(p=>[p.h.index,p.v.index])};
 const marks=features.filter(s=>s.horizontal&&!used.has(s.index)),equals=[];
 for(let i=0;i<marks.length;i++)for(let j=i+1;j<marks.length;j++){
  const pair=equalPair(marks[i],marks[j],features,bars);
  if(pair)equals.push(pair);
 }
 if(equals.length){
  result.equalPairs=[];
  for(const {upper,lower,cx,r} of equals.sort((a,b)=>a.cx-b.cx)){
   if(used.has(upper.index)||used.has(lower.index))continue;
   for(const s of [upper,lower]){lines.set(s.index,horizontal(s,cx,s.level,r));used.add(s.index);}
   result.equalPairs.push([upper.index,lower.index]);
  }
 }
 plans.set(result,{original,features,bars,lines,translations:operandTranslations(features,bars,lines)});
 return result;
}
export function alignMathInk(original,adjusted,hint,analysis=analyzeMathInk(original)){
 let plan=plans.get(analysis);
 if(!plan||plan.original!==original)plan=plans.get(analyzeMathInk(original));
 const {features}=plan,lines=new Map(plan.lines),bars=plan.bars.slice(),output=adjusted.slice();
 // Reuse the local measurement; a remote suggestion can only add a new pair
 // when it also passes the geometric checks at those specific stroke indexes.
 const indices=new Set(Array.isArray(hint?.barIndices)?hint.barIndices:[]);
 if(Number.isInteger(hint?.barIndex))indices.add(hint.barIndex);
 for(const i of indices){
  if(lines.has(i))continue;
  const bar=features.find(s=>s.index===i);
  if(bar&&fractionBar(bar,features,true)){bars.push(bar);lines.set(i,horizontal(bar,bar.cx,bar.level,bar.w/2));}
 }
 for(const pair of Array.isArray(hint?.plusPairs)?hint.plusPairs:[]){
  if(!Array.isArray(pair)||pair.length!==2||lines.has(pair[0])||lines.has(pair[1]))continue;
  const h=features.find(s=>s.index===pair[0]),v=features.find(s=>s.index===pair[1]);
  if(h?.horizontal&&v?.vertical&&!disjoint(h,v,0)){
   const fitted=plusPair(h,v,features,bars,true);if(fitted)putPlus(lines,fitted);
  }
 }
 const translations=lines.size===plan.lines.size?plan.translations:operandTranslations(features,bars,lines);
 for(const [i,dx] of translations)output[i]=adjusted[i].map(([x,y])=>[x+dx,y]);
 for(const [i,points] of lines)output[i]=points.map(p=>p.slice());
 return output;
}
