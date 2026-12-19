export const W=10,H=12;
export const clean=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();
const range=Array.from({length:W*H},(_,n)=>[n%W,Math.floor(n/W)]);
const id=(x,y)=>y*32+x;
export function analyze(level,pos){
 const map=new Map(),hits=new Set(),marked=new Set(),joins=[];
 for(const [i,[,,cells]] of level.blocks.entries()){
  const [x,y]=pos[i];
  for(const [a,b,c] of cells){
   const k=id(x+a,y+b);
   if(x+a<0||x+a>=W||y+b<0||y+b>=H||map.has(k))return null;
   map.set(k,{c,i});
  }
 }
 const targets=level.words.map(([s])=>clean(s));
 let extra=false;
 for(const k of map.keys())for(const d of [1,32]){
  if(map.has(k-d)||!map.has(k+d))continue;
  const run=[];
  for(let j=k;map.has(j);j+=d)run.push(j);
  const w=targets.indexOf(run.map(j=>map.get(j).c).join(''));
  if(w===-1||hits.has(w)){extra=true;continue;}
  hits.add(w);const blockIds=new Set();
  for(const key of run){marked.add(key);blockIds.add(map.get(key).i);}
  joins.push(blockIds);
 }
 const connected=group(joins,0);
 return {map,hits,marked,joins,win:!extra&&hits.size===targets.length&&connected.size===pos.length&&marked.size===map.size};
}
export function group(joins,i){
 const ids=new Set([i]);
 for(const p of ids)for(const j of joins)if(j.has(p))for(const h of j)ids.add(h);
 return ids;
}
export const home=l=>l.blocks.map(([x,y])=>[x,y]);
export const valid=(l,p)=>Array.isArray(p)&&p.length===l.blocks.length&&p.every(t=>Array.isArray(t)&&t.length===2&&t.every(Number.isInteger))&&!!analyze(l,p);
function scatter(l,seed,pos=[],avoid=true){
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const used=new Set(),target=new Set(analyze(l,home(l)).map.keys());
 const set=(i,[x,y])=>l.blocks[i][2].forEach(([a,b])=>used.add(id(x+a,y+b)));
 pos.forEach((xy,i)=>{if(xy)set(i,xy)});
 const order=l.blocks.map((_,i)=>i).filter(i=>!pos[i]).sort((a,b)=>l.blocks[b][2].length-l.blocks[a][2].length);
 for(const i of order){
  const cells=l.blocks[i][2];
  let top=-Infinity,best;
  for(const [x,y] of range){
   let score=rand()*5;
   for(const [a,b] of cells){
    const k=id(x+a,y+b);
    if(x+a>=W||y+b>=H||used.has(k)){score=-Infinity;break;}
    if(avoid&&target.has(k))score-=10;
    if(x+a===0||y+b===0||x+a===W-1||y+b===H-1)score-=.75;
    for(const d of [1,-1,32,-32])if(used.has(k+d))score-=20;
    for(const d of [33,-33,31,-31,2,-2,64,-64])if(used.has(k+d))score-=.8;
   }
   if(score>top){top=score;best=[x,y]}
  }
  if(!best)return null;
  pos[i]=best;set(i,best);
 }
 return pos;
}
export function initial(l,seed=19){
 for(let n=0;n<100;n++){
  const p=scatter(l,seed+n);
  if(p&&!analyze(l,p).hits.size)return p;
 }
 throw Error('Sem espaço '+l.name);
}
export function move(l,p,ids,dx,dy){
 const dest=p.map(([x,y],i)=>ids.has(i)?[x+dx,y+dy]:[x,y]);
 return analyze(l,dest)?dest:null;
}
export function assist(l,p){
 const target=home(l),locked=p.map(([x,y],i)=>target[i][0]===x&&target[i][1]===y);
 const placed=target.flatMap(([x,y],i)=>locked[i]?l.blocks[i][2].map(([a,b])=>id(x+a,y+b)):[]);
 const rank=i=>l.blocks[i][2].reduce((s,[a,b])=>{
  const k=id(target[i][0]+a,target[i][1]+b);
  return s+1+[1,-1,32,-32].filter(d=>placed.includes(k+d)).length*10;
 },0);
 const i=target.map((_,i)=>i).filter(i=>!locked[i]).sort((a,b)=>rank(b)-rank(a))[0];
 if(i===undefined)return p;
 const dest=new Set(l.blocks[i][2].map(([a,b])=>id(target[i][0]+a,target[i][1]+b)));
 const next=p.map(([x,y],j)=>i===j?target[j]:l.blocks[j][2].some(([a,b])=>dest.has(id(x+a,y+b)))?null:[x,y]);
 return scatter(l,123+i,next)||scatter(l,456+i,target.map((xy,j)=>locked[j]||i===j?xy:null))||target;
}
