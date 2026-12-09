import test from 'node:test';
import assert from 'node:assert/strict';
import {regularizeStroke} from '../aulas-online/ink-curves.mjs';

const lerp=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
const d=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const box=ps=>[Math.min(...ps.map(p=>p[0])),Math.min(...ps.map(p=>p[1])),Math.max(...ps.map(p=>p[0])),Math.max(...ps.map(p=>p[1]))];
const samples=(n,f)=>Array.from({length:n+1},(_,i)=>f(i/n));
const segment=(a,b,n=20)=>samples(n,t=>lerp(a,b,t));
const bezier=(a,b,c,d,n=29)=>samples(n,t=>lerp(lerp(lerp(a,b,t),lerp(b,c,t),t),lerp(lerp(b,c,t),lerp(c,d,t),t),t));
const join=(...paths)=>paths.flatMap((p,i)=>i?p.slice(1):p);
const jitter=(path,amp=1.3)=>path.map(([x,y],i)=>i===0||i===path.length-1?[x,y]:[x+amp*(.70*Math.sin(i*2.19)+.30*Math.cos(i*.51)),y+amp*(.64*Math.cos(i*1.82)+.36*Math.sin(i*.62))]);
const almost=(a,b,e=1e-6)=>Math.abs(a-b)<=e;
function bends(points){
 let total=0;
 for(let i=1;i<points.length-1;i++){
  const a=points[i-1],b=points[i],c=points[i+1];
  if(d(a,b)<1e-6||d(b,c)<1e-6)continue;
  total+=Math.abs(Math.atan2((b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0]),(b[0]-a[0])*(c[0]-b[0])+(b[1]-a[1])*(c[1]-b[1])));
 }
 return total;
}
function gap(p,a,b){
 const x=b[0]-a[0],y=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*x+(p[1]-a[1])*y)/(x*x+y*y||1)));
 return Math.hypot(p[0]-a[0]-t*x,p[1]-a[1]-t*y);
}
const nearest=(p,path)=>Math.min(...path.slice(1).map((b,i)=>gap(p,path[i],b)));
const maxGap=(from,to)=>Math.max(...from.map(p=>nearest(p,to)));
const three=join(bezier([12,12],[31,-3],[52,14],[38,25]),bezier([38,25],[34,29],[30,30],[21,30]),bezier([21,30],[49,26],[59,53],[39,59]),bezier([39,59],[25,65],[15,60],[9,56]));
const five=join(segment([44,8],[18,8]),segment([18,8],[15,31]),bezier([15,31],[29,22],[49,26],[50,40]),bezier([50,40],[54,61],[27,71],[12,56]));
const eight=samples(120,t=>[40+15*Math.sin(4*Math.PI*t),40+27*Math.sin(2*Math.PI*t)]);
const four=join(segment([39,8],[13,42]),segment([13,42],[53,42]),segment([53,42],[38,42]),segment([38,42],[39,8]),segment([39,8],[39,65]));
const circle=samples(120,t=>[60+25*Math.cos(2*Math.PI*t),44+25*Math.sin(2*Math.PI*t)]);
const rotate=(p,a)=>[90+p[0]*Math.cos(a)-p[1]*Math.sin(a),70+p[0]*Math.sin(a)+p[1]*Math.cos(a)];
const polygon=vs=>join(...vs.map((v,i)=>segment(v,vs[(i+1)%vs.length],19)));
test('retas tremidas ficam retas, e círculos ficam com raio constante sem indicação remota',()=>{
 const line=jitter(segment([12,30],[91,58],71));
 assert.deepEqual(regularizeStroke(line),[line[0],line.at(-1)]);
 const result=regularizeStroke(jitter(circle,1.7));assert(result.length>=20);
 const b=box(result),cx=(b[0]+b[2])/2,cy=(b[1]+b[3])/2;
 const radii=result.map(p=>d(p,[cx,cy]));
 assert(Math.max(...radii)-Math.min(...radii)<.02,'O raio deve ser constante.');
 assert.deepEqual(result.at(-1),result[0]);assert(Math.abs(cx-60)<1&&Math.abs(cy-44)<1);
});
test('quadrado girado mantém orientação e os quatro lados iguais; retângulo mantém razão e ângulos retos',()=>{
 for(const width of [42,78]){
  const angle=.31,vs=[[-width/2,-21],[width/2,-21],[width/2,21],[-width/2,21]].map(p=>rotate(p,angle));
  const path=regularizeStroke(jitter(polygon(vs),1));assert.equal(path.length,5);
  const sides=path.slice(1).map((b,i)=>[b[0]-path[i][0],b[1]-path[i][1]]),len=sides.map(v=>Math.hypot(...v));
  assert(sides.every((v,i)=>Math.abs(v[0]*sides[(i+1)%4][0]+v[1]*sides[(i+1)%4][1])<1e-5));
  if(width===42)assert(Math.max(...len)-Math.min(...len)<1e-6);
  else assert(almost(Math.max(...len)/Math.min(...len),width/42,.15));
  const orientation=Math.atan2(sides[0][1],sides[0][0]);assert(Math.abs(Math.sin(2*(orientation-angle)))<.12);
 }
 const tri=regularizeStroke(jitter(polygon([[7,53],[30,5],[66,53]]),.8));assert.equal(tri.length,4);
});
test('3, 5 e 8 ficam mais redondos, próximos do desenho e na posição original',()=>{
 for(const [digit,guide] of [['3',three],['5',five],['8',eight]]){
  const raw=jitter(guide,1.65),result=regularizeStroke(raw);
  assert(bends(result)<bends(raw)*.11,digit+' ainda tem muito tremor');
  assert(maxGap(guide,result)<4,digit+' mudou de formato');
  assert(maxGap(result,guide)<4,digit+' criou uma saliência');
  assert(box(raw).every((v,i)=>almost(v,box(result)[i],.1)),digit+' mudou a caixa');
  if(digit!=='8'){assert.deepEqual(result[0],raw[0]);assert.deepEqual(result.at(-1),raw.at(-1));}
 }
 const clean8=regularizeStroke(jitter(eight));const mid=[40,40];let visits=0,inside=false;
 for(const p of clean8){const next=d(p,mid)<5;if(next&&!inside)visits++;inside=next;}
 assert(visits>=3,'O traço deve atravessar o centro e voltar a ele na outra alça do oito.');
 assert(clean8.slice(1,-1).every((p,i)=>bends([clean8[i],p,clean8[i+2]])<.55),'As alças do oito devem ser curvas contínuas.');
});
test('preserva cruzamento interno de oito girado e os cantos de um radical aberto',()=>{
 const offsetEight=samples(160,t=>rotate([16*Math.sin((t+.16)*4*Math.PI),29*Math.sin((t+.16)*2*Math.PI)],.35));
 const path=regularizeStroke(jitter(offsetEight)),expectedCross=rotate([0,0],.35);
 let sharedKnot=false;
 for(let i=1;i<path.length-1;i++)for(let j=i+Math.ceil(path.length*.25);j<path.length-1;j++){
  if(d(path[i],path[j])<1e-5&&d(path[i],expectedCross)<3)sharedKnot=true;
 }
 assert(sharedKnot);
 const radical=join(segment([10,39],[16,47]),segment([16,47],[24,67]),segment([24,67],[47,9]),segment([47,9],[100,12]));
 const cleaned=regularizeStroke(jitter(radical));assert(nearest([24,67],cleaned)<2.5);assert(nearest([47,9],cleaned)<2.5);assert.deepEqual(cleaned.at(-1),[100,12]);
});
test('o vértice do 4 e a abertura de curvas incompletas permanecem',()=>{
 const clean=regularizeStroke(jitter(four));
 for(const apex of [[13,42],[53,42],[39,8]])assert(nearest(apex,clean)<3);
 assert(!clean.every(p=>p[0]===clean[0][0]));
 const open=circle.slice(5,-5),arc=regularizeStroke(jitter(open));
 assert(d(arc[0],arc.at(-1))>10,'Um C ou arco aberto não deve virar círculo.');
});
test('retornos são finitos e limitados com traços grandes, curtos ou degenerados',()=>{
 assert.deepEqual(regularizeStroke([]),[]);assert.deepEqual(regularizeStroke([[1,2],[1,2]]),[[1,2]]);
 const input=samples(4095,t=>[20+400*t,40+12*Math.sin(t*9)+4*Math.sin(t*180)]);
 const out=regularizeStroke(input);assert(out.length<=512&&out.length>2);assert(out.every(p=>p.every(Number.isFinite)));
});
