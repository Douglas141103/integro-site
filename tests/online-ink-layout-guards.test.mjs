import test from 'node:test';
import assert from 'node:assert/strict';
import {analyzeInkLayout,groupFitsLayout} from '../aulas-online/ink-layout-guards.mjs';
import {analyzeMathInk} from '../aulas-online/ink-math-geometry.mjs';

const ellipse=(cx,cy,rx,ry)=>Array.from({length:33},(_,i)=>{
 const angle=2*Math.PI*i/32;return [cx+rx*Math.cos(angle),cy+ry*Math.sin(angle)];
});
const two=[[0,5],[7,0],[16,1],[22,7],[21,15],[15,24],[1,36],[24,36]];
const offset=(path,dx,dy)=>path.map(([x,y])=>[x+dx,y+dy]);
const accept=(layout,text,...strokeIndices)=>groupFitsLayout({text,strokeIndices},layout);
test('separa oval, vírgula, ponto e barras de uma linha contendo palavra e números',()=>{
 const strokes=[ellipse(85,108,33,25),
  [[278,73],[285,48],[297,40],[293,62],[304,43],[314,42],[310,66],[322,44],[336,43],[330,66],[349,60],[361,48],[371,43],[366,62],[383,70],[402,55],[414,44],[407,66],[430,63],[458,51],[478,42],[496,65],[507,59]],
  [[544,68],[544,73],[541,80],[534,83]],ellipse(583,56,6,9),
  [[620,71],[635,50],[636,37],[630,30],[619,34],[614,43],[618,53],[628,54],[635,48]],
  [[645,73],[652,60],[661,48],[668,37]],
  [[694,52],[706,39],[706,76]],offset(two,726,40),
  [[778,79],[783,52],[787,33]],offset(two,805,42),
  [[891,37],[878,46],[869,62],[870,73],[877,78],[890,74],[894,65],[887,58],[876,62]],
  [[921,76]]];
 const layout=analyzeInkLayout(strokes);
 for(const i of [0,2,5,8,11])assert(layout.protectedIndices.includes(i),'preserve mark '+i);
 for(const i of [1,3,4,6,7,9,10])assert(!layout.protectedIndices.includes(i),'preserve candidate '+i);
 assert(accept(layout,'palavra',1));assert(accept(layout,'2',7));
 assert(!accept(layout,'12',6,7));assert(!accept(layout,'2',6,7,8,9));
 assert(!accept(layout,'palavra',1,2));assert(!accept(layout,'0',0));
});
test('rejeita um suposto 2 que cobriria tinta alheia, ainda que o modelo confirme',()=>{
 const wide=[[10,18],[22,7],[53,3],[90,7],[102,16],[96,26],[70,40],[16,62],[105,62]];
 for(const other of [[[[34,26],[40,19],[40,40]]],[[[48,26]]]]){
  const layout=analyzeInkLayout([wide,...other]);
  assert(!accept(layout,'2',0));
 }
});
test('mantém o 2 em dois traços em uma fração e os dois algarismos que apenas se encostam',()=>{
 const marks=[
  [[273,144],[250,129],[246,109],[254,78],[271,57],[288,60],[303,86],[312,124],[305,156],[284,186],[252,209],[222,215],[211,202],[217,175]],
  [[224,175],[245,203],[269,222],[290,218],[303,203]],[[182,277],[240,277],[340,277]],
  offset(two,235,311),offset(two,390,215),offset(two,413,214)
 ];
 const math=analyzeMathInk(marks),layout=analyzeInkLayout(marks,math);
 assert(accept(layout,'2',0,1));assert(accept(layout,'2',3));
 assert(accept(layout,'2',4));assert(accept(layout,'2',5));assert(!accept(layout,'1',2));
});
test('acentos da palavra continuam disponíveis e um ponto final solto permanece separado',()=>{
 const body=[[25,58],[34,40],[50,37],[44,57],[55,59],[67,42],[76,43],[67,57],[85,62],
  [99,38],[110,41],[103,60],[121,55],[138,39],[150,41],[148,55],[135,57],[142,49],[160,55]];
 const marks=[body,[[74,63],[76,67],[72,70]],[[97,32],[102,29],[109,32],[114,28]],[[170,58]]];
 const layout=analyzeInkLayout(marks);
 assert(accept(layout,'ação',0,1,2));
 assert(groupFitsLayout({kind:'cursive',strokeIndices:[0,1,2]},layout));
 assert(!groupFitsLayout({kind:'cursive',strokeIndices:[0,1,2,3]},layout));
 assert(!accept(layout,'ação',0,1,2,3));assert(layout.protectedIndices.includes(3));
});
test('separa vizinhos em linhas diferentes, grupos sem suporte e entradas inválidas',()=>{
 const marks=[offset(two,0,0),offset(two,92,125),offset(two,22,0)];
 const layout=analyzeInkLayout(marks);
 assert(!accept(layout,'termo',0,1));
 assert(!accept(layout,'2',0,2));
 assert(accept(layout,'2',0));assert(accept(layout,'2',2));
 for(const ids of [[9],[-1],[0,0],[],['0']])assert(!accept(layout,'2',...ids));
 assert(!accept(analyzeInkLayout([[[NaN,2]]]),'a',0));
});
