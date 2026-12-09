import test from 'node:test';
import assert from 'node:assert/strict';
import {fitVisualInk,visiblyDifferent} from '../aulas-online/ink-visual-fit.mjs';
import {renderHandwriting} from '../aulas-online/ink-calligraphy.mjs';

function extent(path){
 const xs=path.map(p=>p[0]),ys=path.map(p=>p[1]);
 return [Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)];
}
const gesture=[
 [[28,60],[32,51],[36,47],[38,49],[36,54],[30,59],[27,57],[30,50],[38,45],
  [37,57],[40,62],[46,55],[51,45],[48,55],[49,60],[52,61],[60,48],[58,58],
  [61,62],[67,56],[76,36],[80,23],[78,21],[71,32],[65,48],[64,59],[69,64],[77,57]],
 [[44,43],[49,40],[52,40.5],[56,43],[60,39]],
 [[45,63],[47,66],[46,68],[42,69]]
];
function pointDistance(p,path){
 return Math.min(...path.slice(1).map((end,i)=>{
  const a=path[i],x=end[0]-a[0],y=end[1]-a[1];
  const k=Math.max(0,Math.min(1,((p[0]-a[0])*x+(p[1]-a[1])*y)/(x*x+y*y||1)));
  return Math.hypot(p[0]-a[0]-k*x,p[1]-a[1]-k*y);
 }));
}
test('a palavra é determinada pelos traços e preserva ligações, extensão, acentos e extremos',()=>{
 const polished=fitVisualInk(null,gesture,null,{kind:'cursive'});
 assert(polished);assert.notDeepEqual(polished,gesture);
 assert.deepEqual(fitVisualInk('educação',gesture,null),polished);
 assert.deepEqual(fitVisualInk('inventada',gesture,renderHandwriting('inventada',gesture)),polished);
 assert.equal(polished.length,gesture.length);
 polished.forEach((p,i)=>{
  assert.deepEqual(extent(p),extent(gesture[i]));
  assert.deepEqual(p[0],gesture[i][0]);assert.deepEqual(p.at(-1),gesture[i].at(-1));
  const bounds=extent(p),limit=Math.max(bounds[3]-bounds[1],.15*(bounds[2]-bounds[0]),1)*.068;
  assert(p.every(q=>pointDistance(q,gesture[i])<=limit));
 });
});
test('a letra isolada recebe um modelo manuscrito quando a trajetória e as pontas coincidem',()=>{
 const model=renderHandwriting('a',[[[0,0],[55,65]]]);
 const noisy=model.map(path=>path.map(([x,y],i)=>[x+(i%3===1?1:0),y]));
 const fine=fitVisualInk('a',noisy,model,{kind:'glyph'});
 assert.deepEqual(fine,model);assert.notDeepEqual(fine,noisy);
 assert.equal(visiblyDifferent([[[0,0],[8,0]]],[[[0,0],[4,0],[8,0]]]),false);
 assert.equal(visiblyDifferent([[[0,0],[8,0]]],[[[0,0],[4,4],[8,0]]]),true);
});
test('um oval ao lado da linha escrita e os separadores não viram caracteres ou palavras',()=>{
 const oval=[Array.from({length:43},(_,i)=>[119+39*Math.cos(i*Math.PI/21),99+25*Math.sin(i*Math.PI/21)])];
 const slash=[[[662,58],[668,47],[676,35],[682,27]]];
 for(const text of ['o','0','manaus']){
  assert.equal(fitVisualInk(text,oval,renderHandwriting(text,oval),{local:true}),null);
 }
 for(const text of ['1','2','l'])assert.equal(fitVisualInk(text,slash,renderHandwriting(text,slash),{local:true}),null);
});
const two=[[[0,49],[4,19],[18,4],[29,5],[41,19],[50,47],[49,71],[38,96],[23,113],
 [5,128],[1,137],[7,142],[21,141],[35,131],[43,115],[47,105],[52,118],[60,132],[68,138]]];
test('algarismo local inequívoco conserva o modelo arredondado dentro dos próprios limites',()=>{
 const template=renderHandwriting('2',two);
 assert.deepEqual(fitVisualInk('2',two,template,{local:true}),template);
 const outside=template.map(path=>path.map(([x,y])=>[x+18,y]));
 assert.equal(fitVisualInk('2',two,outside,{local:true}),null);
 // An extended stroke of a neighboring slash would fall inside the proposed 2.
 assert.equal(fitVisualInk('2',two,template,{local:true,neighbors:[[[30,96],[37,82],[42,75]]]}),null);
});
test('o quatro aberto de um denominador recebe a forma regular só com confirmação local',()=>{
 const four=[[[566,274],[559,288],[556,300],[571,306],[594,309],[609,301],[608,321],[605,341]]];
 const template=renderHandwriting('4',four);
 assert.deepEqual(fitVisualInk('4',four,template,{local:true,neighbors:[[[503,227],[661,227]]]}),template);
 assert.equal(fitVisualInk('4',four,template),null);
 const disconnected=[[[0,4],[5,0],[6,20],[1,42]],[[13,43],[19,30],[20,10],[18,5]]];
 assert.equal(fitVisualInk('4',disconnected,renderHandwriting('4',disconnected),{local:true}),null);
});
test('rótulos remotos desconexos ou com pouca sobreposição com o modelo mantêm o desenho',()=>{
 const separated=[[[0,40],[10,2],[21,40]],[[96,40],[110,5],[112,35]]];
 assert.equal(fitVisualInk('2',separated,renderHandwriting('2',separated)),null);
 const angular=[[[0,8],[0,0],[30,0],[30,23],[0,23],[0,39],[30,39]]];
 assert.equal(fitVisualInk('1',angular,renderHandwriting('1',angular)),null);
 assert.equal(fitVisualInk('26',two,renderHandwriting('26',two)),null);
 for(const bad of [[[[NaN,1]]],[],[[]],null])assert.equal(fitVisualInk('a',bad,null),null);
});
