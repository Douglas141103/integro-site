// Operations here refer to the untouched pen strokes. Geometric corrections and
// handwriting templates may have moved or joined paths, so cannot supply IDs.
function measure(path,index){
 if(!Array.isArray(path)||!path.length)return null;
 let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity,length=0,twiceArea=0;
 for(let i=0;i<path.length;i++){
  const p=path[i];
  if(!Array.isArray(p)||p.length!==2||!Number.isFinite(p[0])||!Number.isFinite(p[1]))return null;
  const [x,y]=p;
  left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
  if(i){
   const [px,py]=path[i-1];length+=Math.hypot(x-px,y-py);twiceArea+=px*y-x*py;
  }
 }
 const first=path[0],last=path[path.length-1];
 twiceArea+=last[0]*first[1]-first[0]*last[1];
 const w=right-left,h=bottom-top,dx=last[0]-first[0],dy=last[1]-first[1];
 const chord=Math.hypot(dx,dy);
 const diagonal=length>0&&chord>=.97*length&&dx*dy<0&&w>=.12*h&&w<=1.9*h;
 const oval=path.length>=7&&w>0&&h>0&&w>=.35*h&&w<=2.3*h&&
  chord<=.21*Math.max(w,h)&&Math.abs(twiceArea)/(2*w*h)>=.56&&length<2.08*(w+h);
 return {index,left,right,top,bottom,w,h,cx:(left+right)/2,cy:(top+bottom)/2,length,chord,diagonal,oval};
}
const gap=(a0,a1,b0,b1)=>Math.max(0,a0-b1,b0-a1);
const overlap=(a0,a1,b0,b1)=>Math.min(a1,b1)-Math.max(a0,b0);
function adjacentTo(mark,body){
 if(body===mark||body.h<.47*mark.h||body.h>2.8*mark.h)return false;
 if(overlap(mark.top,mark.bottom,body.top,body.bottom)<.28*Math.min(mark.h,body.h))return false;
 return gap(mark.left,mark.right,body.left,body.right)<=1.22*Math.max(mark.h,body.h);
}
function smallSeparateMark(mark,rows){
 const size=Math.max(mark.w,mark.h);
 const larger=rows.filter(r=>r!==mark&&r.h>0&&size<=.49*r.h&&
  gap(mark.left,mark.right,r.left,r.right)<=.95*r.h&&gap(mark.top,mark.bottom,r.top,r.bottom)<=.62*r.h);
 // A separated accent/dot over the body, or a cedilla under it, can belong to
 // the same character. Its identity still has to be confirmed as part of it.
 const attached=larger.some(r=>mark.cx>=r.left-.045*r.h&&mark.cx<=r.right+.045*r.h&&
  (mark.cy<=r.top+.24*r.h||mark.cy>=r.top+.77*r.h));
 const crossbar=larger.some(r=>mark.w>=.18*r.h&&mark.h<.12*r.h&&r.w<.20*r.h&&
  Math.min(Math.abs(mark.left-r.cx),Math.abs(mark.right-r.cx))<.09*r.h&&
  mark.cy>=r.top-.04*r.h&&mark.cy<=r.bottom+.04*r.h);
 // The middle bar of a capital A or crossed 7 is inside its main stroke.
 // Nearby tall letters must not turn that bar into isolated punctuation.
 const inside=larger.some(r=>mark.w>=.21*r.h&&mark.h<.12*r.h&&
  mark.left>=r.left-.09*r.h&&mark.right<=r.right+.09*r.h&&
  mark.left<r.cx&&mark.right>r.cx&&mark.cy>r.top+.24*r.h&&mark.cy<r.top+.77*r.h);
 if(attached||crossbar||inside)return false;
 return size===0||larger.some(r=>(size<=.11*r.h||mark.chord>=.81*mark.length)&&
  mark.cy>=r.top+.42*r.h&&mark.cy<=r.bottom+.45*r.h&&
  (mark.cx<r.left||mark.cx>r.right));
}
export function analyzeInkLayout(strokes,math={}){
 const rows=Array.isArray(strokes)&&strokes.length<=96?strokes.map(measure):[];
 const reserved=new Set([...(math?.barIndices||[]),...(math?.plusPairs||[]).flat(),...(math?.equalPairs||[]).flat()]);
 if(rows.every(Boolean)){
  for(const mark of rows){
   if(mark.diagonal||mark.oval){
    const neighbors=rows.filter(body=>adjacentTo(mark,body));
    const span=Math.max(.26*mark.w,.065*mark.h);
    const hasLeft=neighbors.some(b=>b.cx<mark.cx-span),hasRight=neighbors.some(b=>b.cx>mark.cx+span);
    if(mark.diagonal&&hasLeft&&hasRight)reserved.add(mark.index);
    if(mark.oval&&!hasLeft&&!hasRight&&!rows.some(b=>b!==mark&&
     gap(b.left,b.right,mark.left,mark.right)===0&&gap(b.top,b.bottom,mark.top,mark.bottom)<=.38*mark.h))reserved.add(mark.index);
   }
   if(smallSeparateMark(mark,rows))reserved.add(mark.index);
  }
 }
 return {rows,reserved,protectedIndices:[...reserved].sort((a,b)=>a-b)};
}

function groupBox(rows){
 const left=Math.min(...rows.map(r=>r.left)),right=Math.max(...rows.map(r=>r.right));
 const top=Math.min(...rows.map(r=>r.top)),bottom=Math.max(...rows.map(r=>r.bottom));
 return {left,right,top,bottom,w:right-left,h:bottom-top};
}
function componentsTouch(rows,box,word=false){
 if(rows.length<2)return true;
 const reached=new Set([rows[0]]),stack=[rows[0]],h=box.h;
 while(stack.length){
  const a=stack.pop();
  for(const b of rows){
   if(reached.has(b))continue;
   const small=Math.min(Math.max(a.w,a.h),Math.max(b.w,b.h))<.48*h;
   // Ancillary marks can be vertically detached. Independent bodies separated
   // on the baseline cannot be merged into a single handwritten character.
   const dx=gap(a.left,a.right,b.left,b.right),dy=gap(a.top,a.bottom,b.top,b.bottom);
   if(dx>(word?.35:small?.12:.14)*h||dy>(small?.58:.17)*h)continue;
   reached.add(b);stack.push(b);
  }
 }
 return reached.size===rows.length;
}
function enclosesForeignInk(box,outside){
 // Ignore stroke neighbors meeting at the edge of two handwritten characters.
 // A vertical stem or a dot should still count when its width is zero.
 const ox=overlap(box.left,box.right,outside.left,outside.right);
 const oy=overlap(box.top,box.bottom,outside.top,outside.bottom);
 return outside.cx>box.left+.08*box.w&&outside.cx<box.right-.08*box.w&&
  outside.cy>box.top+.06*box.h&&outside.cy<box.bottom-.06*box.h&&
  ox>=.55*outside.w&&oy>=.54*outside.h;
}
function separateDigits(a,b,box){
 // A split 3 has two vertically stacked bowls, and a split 2 has a tail
 // below its upper body. Two full-height shapes next to each other on the
 // same baseline should keep separate identities even when their edges touch.
 if(Math.min(a.h,b.h)<.59*box.h||overlap(a.top,a.bottom,b.top,b.bottom)<.53*box.h)return false;
 const h=box.h,thicker=a.w>b.w?a:b,thinner=thicker===a?b:a;
 if(thinner.w<.13*h){
  return thinner.cx<thicker.left-.035*h||thinner.cx>thicker.right+.035*h;
 }
 return overlap(a.left,a.right,b.left,b.right)<.18*thinner.w;
}
export function groupFitsLayout(group,layout){
 if(!layout||!Array.isArray(layout.rows)||layout.rows.some(r=>!r))return false;
 const ids=group?.strokeIndices,label=group?.text??'',cursive=group?.kind==='cursive';
 if((!cursive&&(typeof label!=='string'||!label.length))||!Array.isArray(ids)||!ids.length||ids.length>layout.rows.length)return false;
 if(ids.some(i=>!Number.isInteger(i)||i<0||i>=layout.rows.length||layout.reserved.has(i)))return false;
 const members=new Set(ids);if(members.size!==ids.length)return false;
 const rows=ids.map(i=>layout.rows[i]),box=groupBox(rows);
 if(!box.h||!box.w||!componentsTouch(rows,box,cursive&&Boolean(group.reading)))return false;
 if(/^\d$/.test(label)){
  if(box.w>1.95*box.h)return false;
  if(rows.some((a,i)=>rows.slice(i+1).some(b=>separateDigits(a,b,box))))return false;
 }
 if(/^\d{2,}$/.test(label)&&rows.length>1)return false;
 for(const outside of layout.rows){
  if(members.has(outside.index))continue;
  if(enclosesForeignInk(box,outside))return false;
  if(layout.reserved.has(outside.index)&&outside.diagonal&&rows.some(r=>r.cx<outside.cx)&&rows.some(r=>r.cx>outside.cx)&&
     overlap(outside.top,outside.bottom,box.top,box.bottom)>.2*Math.min(outside.h,box.h))return false;
 }
 return true;
}
