import assert from 'node:assert/strict';
import test from 'node:test';
import {recognizeGlyph,recognizeShape} from '../aulas-online/ink-tools.mjs';

const path=points=>points.map(([x,y])=>[18+.84*x+.09*y,27+1.1*y]);
const samples=[
 ['upper','A',[path([[3,56],[13,29],[22,7],[25,4],[34,29],[47,55]]),path([[14,36],[24,35],[38,34]])]],
 ['upper','H',[path([[8,5],[7,20],[7,39],[6,59]]),path([[42,6],[43,22],[42,41],[41,57]]),path([[7,32],[22,31],[42,30]])]],
 ['lower','v',[path([[8,13],[13,24],[22,39],[24,42],[29,34],[38,17]])]],
 ['lower','l',[path([[24,2],[23,18],[23,37],[24,55],[29,58]])]],
 ['lower','i',[path([[19,20],[17,35],[18,49]]),path([[19,8],[20,8]])]],
 ['digits','7',[path([[5,11],[18,10],[37,11],[28,24],[19,39],[12,56]])]],
 ['digits','2',[path([[5,14],[11,8],[19,5],[27,7],[31,13],[31,18],[29,24],[21,34],[9,46],[5,52],[18,51],[35,52]])]],
 ['digits','0',[path([[22,3],[13,6],[8,18],[6,31],[9,48],[16,54],[24,51],[30,38],[31,25],[30,12],[26,6],[22,3]])]]
];
test('fontes de entrada manuscritas produzem candidatos ordenados e distintos',()=>{
 for(const [alphabet,letter,strokes] of samples){
  const alternatives=recognizeGlyph(strokes,alphabet);
  assert(alternatives.slice(0,3).includes(letter),letter+' em '+alternatives);
  assert.equal(new Set(alternatives).size,alternatives.length);
 }
 assert.deepEqual(recognizeGlyph([]),[]);
 assert.deepEqual(recognizeGlyph([[[NaN,4],[9,Infinity]]]),[]);
});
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
