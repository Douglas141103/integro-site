// Match only the visible shape. There is no lexical prediction or arithmetic.
// A template stays in the character's box, including its original aspect ratio.
import {pathsFor} from './ink-calligraphy.mjs?v=20261223-traco1';
import {spaced} from './ink-figures.mjs?v=20261223-traco1';
import {groupFitsLayout} from './ink-layout-guards.mjs?v=20261223-traco1';

const letters={
 A:'M0 10 L4 0 L8 10 M1.6 6 L6.4 6',
 B:'M0 10 L0 0 L4 0 C8 0 8 5 4 5 L0 5 M4 5 C8.8 5 8.8 10 4 10 L0 10',
 C:'M8 1.5 C5 -2 0 0 0 5 C0 10 5 12 8 8.5',
 D:'M0 10 L0 0 L2 0 C10 0 10 10 2 10 L0 10',
 E:'M7 0 L0 0 L0 10 L7 10 M0 5 L6 5',F:'M7 0 L0 0 L0 10 M0 5 L6 5',
 G:'M8 1.5 C5 -2 0 0 0 5 C0 10 5 12 8 9 L8 5.5 L4.7 5.5',
 H:'M0 0 L0 10 M8 0 L8 10 M0 5 L8 5',I:'M0 0 L6 0 M3 0 L3 10 M0 10 L6 10',
 J:'M1 0 L7 0 M5 0 L5 7 C5 11 0 11 0 7',K:'M0 0 L0 10 M7 0 L0 5.5 L7 10',
 L:'M0 0 L0 10 L7 10',M:'M0 10 L0 0 L4 6 L8 0 L8 10',N:'M0 10 L0 0 L8 10 L8 0',
 P:'M0 10 L0 0 L4 0 C8.5 0 8.5 5.5 4 5.5 L0 5.5',
 Q:'M4 0 C-1 0 -1 10 4 10 C9 10 9 0 4 0 M5 7 L9 11',
 R:'M0 10 L0 0 L4 0 C8.5 0 8.5 5.5 4 5.5 L0 5.5 M3.5 5.5 L7.5 10',
 S:'M7 1.5 C5 -1 0 -.2 .5 2.5 C1 5.5 7 4.2 7 7.6 C7 10.6 2 11 0 8.5',
 T:'M0 0 L8 0 M4 0 L4 10',U:'M0 0 L0 6 C0 11.5 8 11.5 8 6 L8 0',
 V:'M0 0 L4 10 L8 0',W:'M0 0 L2.5 10 L5 3.5 L7.5 10 L10 0',
 X:'M0 0 L8 10 M8 0 L0 10',Y:'M0 0 L4 5 L8 0 M4 5 L4 10',Z:'M0 0 L8 0 L0 10 L8 10',
 a:'M6 3 C-2 2 -2 11 3.5 10 Q6 9.7 6 6 L6 3 L6 10',
 b:'M0 0 L0 10 M0 6.6 C0 1.9 6 1.9 6 6.6 C6 11 0 11 0 6.6',
 d:'M6 0 L6 10 M6 6.6 C6 1.9 0 1.9 0 6.6 C0 11 6 11 6 6.6',
 e:'M0 6.5 L6 6.5 C6 2 0 2 0 6.5 C0 10 3 11 5.8 9',
 f:'M5 1 Q1.5 -1 1.5 3 L1.5 10 M0 4 L4 4',g:'M6 3 C6 -1 0 -1 0 3 C0 7 6 7 6 3 L6 0 L6 7 Q6 11 1 9',
 h:'M0 0 L0 10 M0 6 Q0 3.5 3 3.5 Q6 3.5 6 6 L6 10',
 k:'M0 0 L0 10 M5 3 L0 6.5 L5 10',
 m:'M0 10 L0 4 M0 6 Q0 3.5 2.5 3.5 Q5 3.5 5 6 L5 10 M5 6 Q5 3.5 7.5 3.5 Q10 3.5 10 6 L10 10',
 n:'M0 10 L0 4 M0 6 Q0 3.5 3 3.5 Q6 3.5 6 6 L6 10',
 p:'M0 0 L0 10 M0 3.2 C0 -1 6 -1 6 3.2 C6 7.4 0 7.4 0 3.2',
 q:'M6 0 L6 10 M6 3.2 C6 -1 0 -1 0 3.2 C0 7.4 6 7.4 6 3.2',
 r:'M0 4 L0 10 M0 7 Q1 3.5 5 4',t:'M2 0 L2 8 Q2 10 5 9.5 M0 3 L5 3',
 u:'M0 3 L0 7 C0 11 6 11 6 7 L6 3 L6 10',y:'M0 0 L3.5 6 M7 0 L2 10',
 '1':'M0 3 L3 0 L3 10','2':'M0 2.8 C.8 -1.4 7 -.7 7 2.5 C7 5 3 7 0 10 L7.5 10',
 '3':'M0 1.3 C3 -1.2 7 0 7 2.3 Q7 5 3 5 C8 4.7 9 10 4 10 Q1.5 10 0 8.5',
 '4':'M5 0 L0 6.5 L7.5 6.5 M5 0 L5 10',
 '5':'M7 0 L1 0 L.5 4.5 C8 1 10 10 4 10 Q1.5 10 0 8.4',
 '6':'M6 0 Q0 2 0 7 C0 11 7 11 7 7 C7 3 0 3 0 7',
 '7':'M0 0 L7 0 L2 10',
 '8':'M3.5 5 C-1 3.8 0 0 3.5 0 C7 0 8 3.8 3.5 5 C-1.5 6.2 -.8 10 3.5 10 C7.8 10 8.5 6.2 3.5 5',
 '9':'M7 2.8 C7 -1 0 -1 0 2.8 C0 6.7 7 6.7 7 2.8 Q7 8 1 10'
};
const variants=[['1','M1 3 L4 0 L4 10 M1 10 L7 10'],['7','M0 0 L7 0 L2 10 M2 5 L6 5'],
 ['9','M6 3 C6 -1 0 -1 0 3 C0 7 6 7 6 3 L6 10'],['4','M1 0 L0 6 L7 6 M5 0 L5 10']];
function box(paths){
 let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity;
 for(const path of paths)for(const [x,y] of path){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);}
 return {l,t,w:r-l,h:b-t};
}
function unit(paths,b){
 return paths.map(path=>path.map(([x,y])=>[(x-b.l)/b.w,(y-b.t)/b.h]));
}
// Compare the two centerlines in both directions, independent of pen lifts,
// drawing speed, point count and whether the character was traced backwards.
const N=32;
function signature(paths){
 const dots=[];
 let total=0;
 for(const path of paths){
  if(path.length<2)continue;
  let len=0;
  for(let i=1;i<path.length;i++)len+=Math.hypot(path[i][0]-path[i-1][0],path[i][1]-path[i-1][1]);
  total+=len;
  if(total>9)return null;
  for(const [x,y] of spaced(path,Math.max(3,Math.ceil(len*26))))dots.push(Math.round(y*N)*(N+1)+Math.round(x*N));
 }
 if(!dots.length)return null;
 const map=new Float32Array((N+1)**2).fill(50);
 for(const p of dots)map[p]=0;
 for(let i=0;i<map.length;i++){
  const x=i%(N+1);
  if(x)map[i]=Math.min(map[i],map[i-1]+1);
  if(i>N)map[i]=Math.min(map[i],map[i-N-1]+1,x?map[i-N-2]+1.414:50,x<N?map[i-N]+1.414:50);
 }
 for(let i=map.length-1;i>=0;i--){
  const x=i%(N+1);
  if(x<N)map[i]=Math.min(map[i],map[i+1]+1);
  if(i<map.length-N-1)map[i]=Math.min(map[i],map[i+N+1]+1,x<N?map[i+N+2]+1.414:50,x?map[i+N]+1.414:50);
 }
 return {dots,map,total};
}
function error(a,b){
 let sum=0,peak=0;
 for(const i of a.dots){
  const d=b.map[i];sum+=d*d;if(d>peak)peak=d;
 }
 return (.78*Math.sqrt(sum/a.dots.length)+.22*peak)/N;
}
const library=[...Object.entries(letters),...variants].map(([text,spec])=>{
 const raw=pathsFor(spec),model=unit(raw,box(raw));
 return {text,model,sig:signature(model)};
});
function classify(paths){
 const b=box(paths);
 if(b.h<7||b.w<3||b.w/b.h<.21||b.w/b.h>1.72||paths.some(p=>p.length<2))return null;
 const s=signature(unit(paths,b));if(!s||s.total<1.42)return null;
 let best,score=.125,next=1;
 for(const glyph of library){
  const ratio=s.total/glyph.sig.total;
  if(ratio<.68||ratio>1.75)continue;
  const d=Math.max(error(s,glyph.sig),error(glyph.sig,s));
  if(d<score){
   if(best?.text!==glyph.text)next=score;
   score=d;best=glyph;
  }else if(best?.text!==glyph.text)next=Math.min(next,d);
 }
 if(!best||score>.096||next-score<.018)return null;
 return {text:best.text,model:best.model.map(path=>path.map(([x,y])=>[b.l+x*b.w,b.t+y*b.h]))};
}
function connects(a,b){
 const scale=Math.max(a.h,b.h);
 const dx=Math.max(0,b.left-a.right,a.left-b.right),dy=Math.max(0,b.top-a.bottom,a.top-b.bottom);
 return scale>0&&dx<=.055*scale&&dy<.11*scale;
}
export function printedGroups(paths,layout,cache=new WeakMap()){
 const pending=new Set(layout.rows.filter(r=>r&&!layout.reserved.has(r.index)));
 const out=[];
 while(pending.size){
  const rows=[pending.values().next().value];pending.delete(rows[0]);
  for(const row of rows)for(const other of pending)if(connects(row,other)){pending.delete(other);rows.push(other);}
  if(rows.length>4)continue;
  const indices=rows.map(r=>r.index).sort((a,b)=>a-b),source=indices.map(i=>paths[i]);
  const saved=cache.get(source[0]);
  let glyph;
  if(saved&&saved.source.length===source.length&&saved.source.every((p,i)=>p===source[i]))glyph=saved.glyph;
  else{glyph=classify(source);cache.set(source[0],{source,glyph});}
  if(!glyph)continue;
  const group={...glyph,strokeIndices:indices};
  if(groupFitsLayout(group,layout))out.push(group);
 }
 return out;
}
