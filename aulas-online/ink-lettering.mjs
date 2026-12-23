import {renderHandwriting} from './ink-calligraphy.mjs?v=20261223-traco1';
import {fitVisualInk} from './ink-visual-fit.mjs?v=20261209-resultado1';
import {groupFitsLayout} from './ink-layout-guards.mjs?v=20261223-traco1';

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

export function applyLettering(geometry, original, layout, {remote,local,cursive,keep,appliedWords,printed=[]},cache) {
 const occupied=new Set(), blocked=new Set([...layout.protectedIndices,...keep]);
 const replacements = new Map();
 let count = geometry.length;
 function fit(group,connected,localMatch,model=null){
  const {strokeIndices}=group,text=connected?(group.reading||null):group.text;
  if(strokeIndices.some(i=>occupied.has(i)||!original[i]||(!connected&&blocked.has(i))))return;
  if(!groupFitsLayout(connected?{kind:'cursive',strokeIndices,reading:group.reading}:group,layout))return;
  const source=strokeIndices.map(i=>original[i]);
  const key=(connected?'cursive/'+(text||''):text)+'/'+localMatch+'/'+strokeIndices.join(',');
  let ink=model||cache?.get(key);
  if(ink===undefined){
   const template=text?renderHandwriting(text,source):null;
   const members=new Set(strokeIndices);
   const useLetters=Boolean(template&&text&&/^\p{L}+$/u.test(text)&&(connected||remote.includes(group)));
   ink=useLetters?template:fitVisualInk(text,source,template,{kind:connected?'cursive':'glyph',local:localMatch,
    neighbors:original.filter((_,i)=>!members.has(i))});
   if(!ink&&!connected&&!localMatch&&source.length===1){
    ink=fitVisualInk(null,source,null,{kind:'cursive'});
   }
   cache?.set(key,ink);
  }
  if(!ink?.length)return;
  const total=count-source.length+ink.length;
  if(total>96)return;
  count=total;
  if(connected&&text&&ink!==source)appliedWords?.add(text);
  // Apply only the translation already chosen by fraction alignment.
  const before=extent(source),aligned=extent(strokeIndices.map(i=>geometry[i]));
  const dx=(aligned.left+aligned.right-before.left-before.right)/2;
  const paths=Math.abs(dx)>.001?ink.map(path=>path.map(([x,y])=>[x+dx,y])):ink;
  for(const i of strokeIndices){occupied.add(i);replacements.set(i,[]);}
  replacements.set(strokeIndices[0],paths);
 }
 for(const group of cursive)fit(group,true,false);
 for(const group of remote){
  const agrees=local.some(g=>g.text===group.text&&g.strokeIndices.length===group.strokeIndices.length&&
   g.strokeIndices.every((v,i)=>v===group.strokeIndices[i]));
  fit(group,false,agrees);
 }
 for(const group of printed)fit(group,false,true,group.model);
 for(const group of local)fit(group,false,true);
 return geometry.flatMap((path,i) => replacements.get(i) ?? [path]);
}
