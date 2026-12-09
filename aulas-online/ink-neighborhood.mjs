function bounds(paths){
 let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
 for(const path of paths)for(const [x,y] of path){
  left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
 }
 return {left,right,top,bottom,span:Math.max(1,right-left,bottom-top)};
}
export function nearbyInk(target,previous){
 if(!target.length||!previous?.length)return [];
 const t=bounds(target),margin=1.5*t.span;
 const candidates=[];
 for(const [index,path] of previous.entries()){
  if(!path.length)continue;
  const b=bounds([path]);
  if(b.left<t.left-margin||b.right>t.right+margin||b.top<t.top-margin||b.bottom>t.bottom+margin)continue;
  const dx=Math.max(0,b.left-t.right,t.left-b.right),dy=Math.max(0,b.top-t.bottom,t.top-b.bottom);
  candidates.push({index,path,distance:Math.hypot(dx,dy)});
 }
 return candidates.sort((a,b)=>a.distance-b.distance||b.index-a.index).slice(0,12).sort((a,b)=>a.index-b.index).map(({path})=>
  path.length<=32?path:Array.from({length:32},(_,i)=>path[Math.round(i*(path.length-1)/31)]));
}
export function normalizeNearby(target,previous){
 const {left,top,span}=bounds(target);
 return nearbyInk(target,previous).map(path=>path.map(([x,y])=>[Math.round(1000*(x-left)/span),Math.round(1000*(y-top)/span)]));
}
