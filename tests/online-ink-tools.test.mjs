import assert from 'node:assert/strict';
import test from 'node:test';
import {recognizeShape} from '../aulas-online/ink-tools.mjs';

function noisyCircle(cx,cy,r){
 return Array.from({length:49},(_,i)=>{const a=2*Math.PI*i/48,k=r*(1+.035*Math.sin(a*5));return [cx+k*Math.cos(a),cy+k*Math.sin(a)];});
}
function roughSquare(angle=0){
 const vertices=[[-30,-29],[28,-31],[31,30],[-29,31],[-30,-29]];
 return vertices.slice(0,-1).flatMap(([x,y],edge)=>Array.from({length:11},(_,i)=>{
  const t=i/10,[ex,ey]=vertices[edge+1],a=x+t*(ex-x)+Math.sin(3*t),b=y+t*(ey-y)-Math.cos(4*t);
  return [80+a*Math.cos(angle)-b*Math.sin(angle),70+a*Math.sin(angle)+b*Math.cos(angle)];
 }));
}
test('fecha e regulariza contornos circulares trêmulos',()=>{
 const shape=recognizeShape(noisyCircle(110,80,34));assert.equal(shape?.kind,'circle');
 assert.deepEqual(shape.points[0],shape.points.at(-1));assert(shape.points.length<=64);
 const lengths=shape.points.slice(1).map((p,i)=>Math.hypot(p[0]-shape.points[i][0],p[1]-shape.points[i][1]));
 assert(Math.max(...lengths)-Math.min(...lengths)<1e-6);
});
test('reconhece quadrados inclinados com lados trêmulos e produz quatro lados iguais',()=>{
 for(const a of [0,.12,Math.PI/4]){
  const shape=recognizeShape(roughSquare(a));assert.equal(shape?.kind,'square');
  assert.equal(shape.points.length,5);assert.deepEqual(shape.points[0],shape.points[4]);
  const lengths=shape.points.slice(1).map((p,i)=>Math.hypot(p[0]-shape.points[i][0],p[1]-shape.points[i][1]));
  assert(Math.max(...lengths)-Math.min(...lengths)<1e-6);
 }
});
test('não transforma riscos abertos, toques e rabiscos repetidos em figuras',()=>{
 for(const invalid of [[],[[0,0],[1,1]],[[0,0],[30,2],[60,5],[98,8]],noisyCircle(50,50,23).slice(0,25),
 [...noisyCircle(50,50,23),...noisyCircle(50,50,23)],[[0,0],[4,0],[4,4],[0,4],[0,0]]])assert.equal(recognizeShape(invalid),null);
});
