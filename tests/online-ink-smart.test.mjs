import test from 'node:test';
import assert from 'node:assert/strict';
import {analyzeMathInk} from '../aulas-online/ink-math-geometry.mjs';
import {analyzeInkLayout} from '../aulas-online/ink-layout-guards.mjs';
import {printedGroups} from '../aulas-online/ink-print.mjs';
import {fitFigure} from '../aulas-online/ink-figures.mjs';
import {tidyInk} from '../aulas-online/ink-api.mjs';
import {recognizeShape} from '../aulas-online/ink-tools.mjs';

// Hand-entered examples, independent from the vector models.
const traces={
A:[[[0,55],[10,26],[19,2],[23,1],[31,24],[40,53]],[[10,32],[21,34],[34,32]]],
H:[[[2,0],[0,25],[1,49]],[[38,1],[39,22],[37,51]],[[1,25],[19,23],[38,26]]],
G:[[[37,10],[31,4],[23,0],[14,3],[5,8],[1,20],[2,36],[8,45],[23,50],[35,47],[38,43],[39,27],[21,26]]],
M:[[[1,50],[3,1],[23,32],[39,0],[41,48]]],
X:[[[0,0],[18,26],[39,48]],[[40,2],[17,27],[1,49]]],
B:[[[1,0],[0,54]],[[2,1],[21,1],[30,5],[33,14],[30,22],[20,25],[2,25],[21,26],[34,32],[36,43],[26,51],[20,52],[1,52]]],
'2':[[[0,14],[5,6],[14,0],[28,1],[34,6],[36,15],[31,22],[0,48],[35,50]]],
'3':[[[1,5],[13,1],[25,2],[36,8],[33,19],[15,26],[25,24],[34,29],[37,39],[33,47],[18,50],[0,44]]],
'4':[[[31,0],[0,36],[42,35]],[[30,0],[31,54]]],
'5':[[[41,0],[7,1],[4,26],[17,20],[33,21],[39,29],[39,43],[30,50],[21,52],[3,47]]],
'7':[[[1,2],[20,0],[37,1],[22,25],[13,51]],[[11,26],[28,25]]],
'8':[[[18,25],[7,21],[2,14],[4,5],[12,0],[23,0],[32,8],[31,15],[18,25],[4,33],[1,41],[8,49],[22,50],[33,46],[36,37],[30,29],[18,24]]],
'9':[[[32,13],[27,5],[18,0],[7,2],[1,11],[0,20],[5,26],[17,29],[29,23],[31,13],[29,50]]]
};
const groups=paths=>printedGroups(paths,analyzeInkLayout(paths,analyzeMathInk(paths)));
const move=(paths,x,y,k=1)=>paths.map(path=>path.map(([u,v])=>[u*k+x,v*k+y]));
const extent=paths=>[0,1].flatMap(axis=>{
 const v=paths.flat().map(p=>p[axis]);return [Math.min(...v),Math.max(...v)];
});
const oval=(a,b)=>Array.from({length:63},(_,i)=>[(a+1.4*Math.sin(3*i))*Math.cos(i*.1),(b+1.6*Math.cos(i*2))*Math.sin(i*.1)]);
test('letras e números de forma ficam na caixa original em ambos os sentidos de escrita',()=>{
 for(const [letter,paths] of Object.entries(traces)){
  for(const example of [paths,move(paths,56,102,.65).map(p=>p.reverse()).reverse()]){
   const snapshot=structuredClone(example),hits=groups(example);
   assert.equal(hits.length,1,letter);assert.equal(hits[0].text,letter);
   assert.deepEqual(extent(hits[0].model),extent(example));
   assert.deepEqual(example,snapshot);
  }
 }
});
test('preserva a barra interna de A ao lado de letras altas e mantém o ponto separado',()=>{
 const paths=[...traces.A,...move(traces.B,62,0),...move(traces.M,125,0),[[183,51]]];
 assert.deepEqual(groups(paths).map(g=>g.text),['A','B','M']);
 assert(!groups(paths).some(g=>g.strokeIndices.includes(paths.length-1)));
});
test('2x + 4 = 8 mantém as posições dos sinais e os dois traços do 4',()=>{
 const paths=[...traces[2],...move(traces.X,52,0),[[120,26],[139,24],[156,27]],[[139,6],[138,42]],
  ...move(traces[4],180,0),[[245,14],[265,16],[290,13]],[[245,35],[267,33],[290,35]],...move(traces[8],321,0)];
 const math=analyzeMathInk(paths);
 assert.deepEqual(math.plusPairs,[[3,4]]);assert.deepEqual(math.equalPairs,[[7,8]]);
 assert.deepEqual(groups(paths).find(g=>g.text==='4').strokeIndices,[5,6]);
 const out=tidyInk(paths,null,true,new WeakMap(),math,'smart');
 for(const i of [3,7,8])assert.equal(out[i][0][1],out[i].at(-1)[1]);
 assert.equal(out[4][0][0],out[4].at(-1)[0]);
});
test('barra de fração não é incorporada ao 7 do numerador ou ao 4 do denominador',()=>{
 const paths=[...move(traces[7],30,0),[[10,63],[48,60],[91,62]],...move(traces[4],30,76)];
 const math=analyzeMathInk(paths);assert.deepEqual(math.barIndices,[2]);
 const selected=groups(paths);assert.deepEqual(selected.map(g=>g.text),['7','4']);
 assert.deepEqual(selected.flatMap(g=>g.strokeIndices),[0,1,3,4]);
});
test('reconhece formas trêmulas de um traço e fecha somente o contorno',()=>{
 const examples={circle:oval(42,41),ellipse:oval(60,26),triangle:[[1,81],[32,29],[50,0],[91,79],[45,78],[3,80]],
  rectangle:[[1,0],[45,1],[90,0],[89,52],[47,51],[0,52],[1,2]],
  square:[[50,1],[100,48],[52,97],[0,48],[51,2]]};
 for(const [kind,path] of Object.entries(examples)){
  const result=fitFigure(path);
  assert.equal(result?.kind,kind);
  assert.deepEqual(result.points[0],result.points.at(-1));assert(result.points.length<=64);
  assert.equal(recognizeShape(path)?.kind,kind);
 }
 const line=recognizeShape([[0,12],[20,11],[51,13],[80,14]],{lines:true});
 assert.equal(line.kind,'line');assert.equal(line.points[0][1],line.points[1][1]);
});
test('preserva ondas, radicais, curvas abertas e traços que se cruzam',()=>{
 const wave=Array.from({length:140},(_,i)=>[10+i*2,45+Math.sin(i*.09)*8]);
 for(const path of [wave,oval(60,26).slice(10,51),[[0,31],[5,30],[14,48],[27,0],[98,0]],traces[8][0]]){
  for(const loose of [true,false])assert.equal(fitFigure(path,{loose}),null);
 }
 const adjusted=tidyInk([wave],null,true,null,null,'drawing')[0];
 assert(adjusted.length>12);
 let count=0,side=0;
 for(const [,y] of adjusted)if(Math.abs(y-45)>4){
  if(side!==Math.sign(y-45))count++;side=Math.sign(y-45);
 }
 assert.equal(count,4);
});
test('suavização reduz zigue-zagues e mantém a inclinação e os extremos do traço',()=>{
 const raw=Array.from({length:100},(_,i)=>[i,10+20*Math.sin(i*Math.PI/99)+Math.sin(2.2*i)*1.7]);
 const smooth=tidyInk([raw],null,false,new WeakMap(),null,'soft')[0];
 const length=path=>path.slice(1).reduce((s,[x,y],i)=>s+Math.hypot(x-path[i][0],y-path[i][1]),0);
 assert(length(smooth)<.85*length(raw));
 assert.deepEqual(smooth[0],raw[0]);assert.deepEqual(smooth.at(-1),raw.at(-1));
 assert(Math.max(...smooth.map(p=>p[1]))>28);
});
