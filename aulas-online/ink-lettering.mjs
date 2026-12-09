import {renderHandwriting} from './ink-calligraphy.mjs?v=20261209-cursiva1';

import {validatedReadings} from './ink-service.mjs?v=20261209-cursiva1';

function extent(paths){
 let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
 for(const path of paths)for(const [x,y] of path){
  left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
 }
 return {left,right,top,bottom};
}

// Reopen a confirmed letter for its dot, accent or a connecting pen stroke.
// A word written elsewhere keeps its existing calligraphy while the teacher continues.
export function unaffectedReadings(groups, strokes, added){
 if(!groups.length)return groups;
 const mark=extent([added]);
 return groups.filter(group=>{
  const word=extent(group.strokeIndices.map(i=>strokes[i])),h=Math.max(1,word.bottom-word.top);
  return mark.left>word.right+.12*h||mark.right<word.left-.12*h||
   mark.top>word.bottom+.22*h||mark.bottom<word.top-.40*h;
 });
}

export function applyLettering(geometry, remote, local, math) {
 const operators = [...math.barIndices, ...math.plusPairs.flat(), ...(math.equalPairs || []).flat()];
 const readings = validatedReadings(remote, geometry.length, operators);
 const used = readings.flatMap(group => group.strokeIndices);
 readings.push(...validatedReadings(local, geometry.length, [...operators, ...used]));
 const replacements = new Map();
 let count = geometry.length;
 for (const {text,strokeIndices} of readings) {
  const source = strokeIndices.map(i => geometry[i]);
  const ink = renderHandwriting(text, source);
  const total = count - source.length + ink.length;
  if (ink === source || !ink.length || total > 96) continue;
  count = total;
  for (const i of strokeIndices) replacements.set(i, []);
  replacements.set(strokeIndices[0], ink);
 }
 return geometry.flatMap((path,i) => replacements.get(i) ?? [path]);
}
