// Rebuild the 80 small, deterministic, 24 Hz rigid-body recordings with cannon-es 0.20.0.
// Entry format per piece per frame: x, y, z followed by quaternion x, y, z, w.
import * as C from 'cannon-es';
import {writeFileSync} from 'node:fs';
import {answer,question} from '../integro-box/acertei/rules.mjs';
const counts=[
 [8,12,9,15,11,16,13,18,14,19],
 [17,14,20,16,23,19,21,25,18,27],
 [15,21,19,24,22,28,26,20,25,31],
 [18,24,27,22,29,25,32,28,33,36],
 [20,27,24,29,32,30,36,33,38,41],
 [23,27,32,30,34,31,39,36,42,45],
 [37,44,39,49,35,47,42,53,48,55],
 [48,43,51,49,56,54,58,62,57,64]
];
function make(n){
 const w=Math.floor(n/10),i=n%10,total=counts[w][i];
 let seed=9862+n*373;
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
 const int=x=>Math.floor(rand()*x);
 const mode=w===4||w===7&&i%3===0&&i<9?'color':w===5||w===7&&i%3===1?'type':'all';
 const pick=mode==='color'?i%5:i%4;
 const desired=6+int(total*.32);
 const mix=Array.from({length:total},(_,j)=>j);
 for(let j=total-1;j>0;j--){const k=int(j+1);[mix[k],mix[j]]=[mix[j],mix[k]]}
 const items=mix.map((k,j)=>{
  let type=w===0?[0,1,0,2,1,0,3,1,2,0][i]:w===1?1:w===2?2+i%2:w===6&&i%2===0?i/2%4:int(4);
  let color=w===1&&i%3===0?i%5:int(5);
  if(mode==='color')color=k<desired?pick:(pick+1+int(4))%5;
  if(mode==='type')type=k<desired?pick:(pick+1+int(3))%4;
  return {type,color};
 });
 const world=new C.World({gravity:new C.Vec3(0,-22,0),allowSleep:true});
 world.solver.iterations=12;
 world.defaultContactMaterial.friction=.44;world.defaultContactMaterial.restitution=.24;
 const V=(...v)=>new C.Vec3(...v);
 function wall(x,y,z,a,b,c){
  world.addBody(new C.Body({mass:0,shape:new C.Box(V(a,b,c)),position:V(x,y,z)}));
 }
 wall(0,-1,0,5,1,5);
 for(const sign of [-1,1]){wall(4*sign,8,0,1,16,4);wall(0,8,4*sign,4,16,1)}
 const size=+(Math.min(1.62,Math.cbrt(36/total)*1.14)*(w===1?0.95:1)).toFixed(3);
 const shapes=[
  new C.Sphere(.50*size),
  new C.Box(V(.45*size,.45*size,.45*size)),
  new C.Cylinder(.015*size,.74*size,1.03*size,4),
  new C.ConvexPolyhedron({vertices:[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]].map(a=>V(...a.map(t=>t*.693*size))),
    faces:[[0,2,4],[4,2,1],[1,2,5],[5,2,0],[4,3,0],[1,3,4],[5,3,1],[0,3,5]]})
 ];
 const side=Math.floor(5.98/(1.32*size)),spacing=6/side;
 const slots=Array.from({length:side*side},(_,i)=>i);
 const bodies=items.map(({type},j)=>{
  if(j%slots.length===0)for(let t=slots.length-1;t>0;t--){const k=int(t+1);[slots[t],slots[k]]=[slots[k],slots[t]]}
  const slot=slots[j%slots.length];
  const init=u=>(u+.5)*spacing-3+(rand()-.5)*.12;
  const body=new C.Body({mass:1,shape:shapes[type],linearDamping:.15,angularDamping:.4,sleepSpeedLimit:.13,sleepTimeLimit:.32,
   position:V(init(slot%side),6+1.47*size*Math.floor(j/slots.length)+.35*rand(),init(Math.floor(slot/side))),
   velocity:V(rand()-.5,-rand(),rand()-.5),angularVelocity:V(rand()*4-2,rand()*4-2,rand()*4-2)});
  body.quaternion.setFromEuler(rand()*6,rand()*6,rand()*6);
  world.addBody(body);return body;
 });
 const frames=78,data=[];
 for(let f=0;f<frames;f++){
  for(let s=0;s<4;s++)world.step(1/96);
  for(const body of bodies){
   const {x,y,z}=body.position,q=body.quaternion;
   data.push(...[(x+3)*42,y*12,(z+3)*42,...[q.x,q.y,q.z,q.w].map(k=>(k+1)*127)].map(v=>Math.max(0,Math.min(255,Math.round(v)))));
  }
 }
 const high=Math.max(...bodies.map(b=>b.position.y+size*.52));
 const round={n,mode,pick,items,size,frames,data:Buffer.from(data).toString('base64')};
 console.log(n+1,question(round),answer(round),high.toFixed(2));
 return round;
}
for(let w=0;w<8;w++){
 const rounds=counts[w].map((_,i)=>make(w*10+i));
 writeFileSync(new URL('../integro-box/acertei/rounds/'+w+'.mjs',import.meta.url),'export default '+JSON.stringify(rounds)+';\n');
}
