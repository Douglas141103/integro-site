// Short-lived shape exemplars sampled at pen-up. Visual regions carry no word
// or character label. Nothing is persisted when the room closes.
const capacity=24, samples=80, markSamples=10;
const letters=/^[A-Za-zÀÁÂÃÇÉÊÍÓÔÕÚÜàáâãçéêíóôõúü]{3,24}$/u;

function measure(path){
 if(!Array.isArray(path)||!path.length||path.length>8192)return null;
 let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity,length=0,last;
 for(const p of path){
  if(!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite))return null;
  const [x,y]=p;
  left=Math.min(left,x);top=Math.min(top,y);right=Math.max(right,x);bottom=Math.max(bottom,y);
  if(last)length+=Math.hypot(x-last[0],y-last[1]);last=p;
 }
 return {left,top,right,bottom,w:right-left,h:bottom-top,length};
}

function sampled(path,count){
 const d=new Float64Array(path.length);
 for(let i=1;i<path.length;i++)d[i]=d[i-1]+Math.hypot(path[i][0]-path[i-1][0],path[i][1]-path[i-1][1]);
 const length=d[d.length-1],result=new Float64Array(2*count);
 let k=0;
 for(let j=0;j<count;j++){
  const travel=length*j/(count-1);
  while(k+1<path.length-1&&d[k+1]<travel)k++;
  const next=Math.min(path.length-1,k+1),a=path[k],b=path[next],fraction=(travel-d[k])/(d[next]-d[k]||1);
  result[j*2]=a[0]+fraction*(b[0]-a[0]);
  result[j*2+1]=a[1]+fraction*(b[1]-a[1]);
 }
 return result;
}

function bodyCandidate(stroke){
 const b=stroke.box;
 return stroke.path.length>=10&&b.h>=4&&b.w>=.9*b.h&&b.length>1.75*b.w;
}

function groupAt(body,rows){
 const b=body.box,marks=[];
 for(const other of rows){
  if(other===body)continue;
  const m=other.box;
  if(m.left>b.right+.18*b.h||m.right<b.left-.18*b.h||
     m.top>b.bottom+.68*b.h||m.bottom<b.top-.68*b.h)continue;
  // An extra pen stroke touching the word may be a new letter. Only small,
  // spatially associated marks are eligible, and every one must match the exemplar.
  if(m.w>Math.min(.48*b.w,1.2*b.h)||m.h>.8*b.h||m.left<b.left-.12*b.h||
     m.right>b.right+.12*b.h||marks.length>=3)return null;
  marks.push(other);
 }
 marks.sort((a,b)=>(a.box.left+a.box.right)-(b.box.left+b.box.right)||
  (a.box.top+a.box.bottom)-(b.box.top+b.box.bottom));
 return [body,...marks];
}

function normalized(data,b){
 const points=new Float32Array(data.length);
 for(let i=0;i<data.length;i+=2){
  points[i]=(data[i]-b.left)/b.h;points[i+1]=(data[i+1]-b.top)/b.h;
 }
 return points;
}

function signature(group){
 const [body,...marks]=group,b=body.box;
 body.signature??=normalized(sampled(body.path,samples),b);
 return {aspect:b.w/b.h,length:b.length/b.h,body:body.signature,marks:marks.map(mark=>{
  mark.markSamples??=sampled(mark.path,markSamples);
  return normalized(mark.markSamples,b);
 })};
}

function pathDifference(a,b,max){
 let total=0;
 for(let i=0;i<a.length;i+=2){
  const dx=a[i]-b[i],dy=a[i+1]-b[i+1],squared=dx*dx+dy*dy;
  if(squared>max*max)return Infinity;
  total+=squared;
 }
 return Math.sqrt(total/(a.length/2));
}

function difference(a,b){
 if(a.marks.length!==b.marks.length||Math.abs(a.aspect-b.aspect)>.075||
    Math.abs(a.length-b.length)>.09*Math.min(a.length,b.length))return Infinity;
 let error=pathDifference(a.body,b.body,.145);
 if(error>.067)return Infinity;
 for(let i=0;i<a.marks.length;i++){
  const delta=pathDifference(a.marks[i],b.marks[i],.105);
  if(delta>.058)return Infinity;
  error=Math.max(error,delta);
 }
 return error;
}

export class InkWordMemory{
 constructor(){this.clear();}
 clear(){this.examples=[];this.strokes=new WeakMap();}
 rows(paths){
  if(!Array.isArray(paths)||!paths.length||paths.length>96)return [];
  const rows=[];
  for(let index=0;index<paths.length;index++){
   const path=paths[index];if(!Array.isArray(path))return [];
   let data=this.strokes.get(path);
   if(!data||data.count!==path.length){
    const box=measure(path);if(!box)return [];
    data={path,box,count:path.length};this.strokes.set(path,data);
   }
   rows.push({index,data});
  }
  return rows;
 }
 learn(paths,readings){this.remember(paths,readings,false);}
 learnRegions(paths,regions){this.remember(paths,regions,true);}
 remember(paths,readings,regionOnly){
  if(!Array.isArray(readings)||!Array.isArray(paths)||readings.length>paths.length)return;
  const rows=this.rows(paths),data=rows.map(row=>row.data);
  if(rows.length!==paths.length)return;
  const used=new Set(),conflicts=new Set();
  for(const group of readings){
   if(!Array.isArray(group?.strokeIndices))continue;
   for(const i of group.strokeIndices){if(used.has(i))conflicts.add(i);used.add(i);}
  }
  for(const group of readings){
   const ids=group?.strokeIndices;
   const text=!regionOnly&&typeof group?.text==='string'?group.text.normalize('NFC'):undefined;
   if((!regionOnly&&(!text||!letters.test(text)))||!Array.isArray(ids)||!ids.length||ids.length>4||
      !ids.every(i=>Number.isInteger(i)&&i>=0&&i<rows.length&&!conflicts.has(i)))continue;
   const members=ids.map(i=>data[i]);
   const body=members.reduce((a,b)=>a.box.length>b.box.length?a:b);
   if(!bodyCandidate(body)||(!regionOnly&&body.path.length<text.length*2))continue;
   const whole=groupAt(body,data);
   if(!whole||whole.length!==members.length||!whole.every(s=>members.includes(s)))continue;
   const specimen=signature(whole);
   const identical=this.examples.findIndex(item=>item.text===text&&difference(item.specimen,specimen)<.025);
   if(identical!==-1)this.examples.splice(identical,1);
   this.examples.push(regionOnly?{specimen}:{text,specimen});
   if(this.examples.length>capacity)this.examples.shift();
  }
 }
 recognize(paths,geometry={}){return this.match(paths,geometry,false);}
 recognizeRegions(paths,geometry={}){return this.match(paths,geometry,true);}
 match(paths,geometry,regionOnly){
  const examples=this.examples.filter(item=>regionOnly?!Object.hasOwn(item,'text'):Object.hasOwn(item,'text'));
  if(!examples.length)return [];
  const rows=this.rows(paths),data=rows.map(row=>row.data);
  const reserved=new Set([...(geometry?.barIndices??[]),...(geometry?.plusPairs??[]).flat(),...(geometry?.equalPairs??[]).flat()]);
  const hits=[];
  for(const {index,data:body} of rows){
   if(reserved.has(index)||!bodyCandidate(body))continue;
   const group=groupAt(body,data);
   if(!group)continue;
   const indices=group.map(stroke=>data.indexOf(stroke)).sort((a,b)=>a-b);
   if(indices.some(i=>reserved.has(i)))continue;
   const word=signature(group);let best=null,ambiguous=false;
   for(const item of examples){
    const distance=difference(word,item.specimen);
    if(!Number.isFinite(distance))continue;
    // Even if one exemplar wins narrowly, contradictory labels need a fresh reading.
    if(best&&best.text!==item.text){ambiguous=true;break;}
    if(!best||distance<best.distance)best={text:item.text,distance};
   }
   if(best&&!ambiguous)hits.push(regionOnly?{strokeIndices:indices}:{text:best.text,strokeIndices:indices});
  }
  return hits;
 }
}
