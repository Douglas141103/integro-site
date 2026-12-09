import test from 'node:test';
import assert from 'node:assert/strict';
import {alignMathInk,analyzeMathInk} from '../aulas-online/ink-math-geometry.mjs';

// Hand-traced approximate geometry of the 466 × 344 reference. The two
// operands differ noticeably in size, baseline, width and pen direction.
const sum=[
 [[144,76],[139,91],[130,108],[126,116],[144,115],[157,112],[169,110]],
 [[156,71],[154,95],[153,118],[151,144],[149,160]],
 [[74,194],[91,190],[113,183],[137,177],[161,173],[180,170],[199,165]],
 [[151,217],[132,216],[124,221],[119,238],[134,232],[148,234],[155,244],[149,257],[133,266],[114,262]],
 [[209,164],[221,164],[231,163],[247,161],[256,162]],
 [[229,145],[228,153],[226,164],[223,176],[220,186]],
 [[301,112],[318,111],[328,114],[325,124],[310,130],[325,132],[333,138],[325,149],[315,153],[302,152]],
 [[290,168],[301,162],[313,159],[326,158],[339,160],[351,159],[366,154]],
 [[302,222],[286,211],[288,200],[302,192],[318,191],[331,198],[329,210],[314,222],[289,236],[273,248],[270,264],[278,275],[300,277],[321,266],[339,249],[337,239],[322,229],[302,222]],
];
const clone=x=>structuredClone(x);
function span(pts,d){return [Math.min(...pts.map(p=>p[d])),Math.max(...pts.map(p=>p[d]))];}
const distance=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
test('local analysis reports both fractions and one plus and can be reused without reading the samples again',()=>{
 const input=clone(sum),adjusted=clone(sum),analysis=analyzeMathInk(input);
 assert.deepEqual(analysis,{barIndices:[2,7],plusPairs:[[4,5]]});
 const hint={barIndices:[2,7],plusPairs:[[4,5]]};
 // The original array identity remains stable. Throw if a second pass tries to measure it again.
 Object.defineProperty(input,'map',{value:()=>{throw Error('unexpected second measurement');}});
 const first=alignMathInk(input,adjusted,hint,analysis),originalY=first[2][0][1];
 first[2][0][1]=999;
 assert.equal(alignMathInk(input,adjusted,hint,analysis)[2][0][1],originalY);
 assert.deepEqual(analyzeMathInk([]),{barIndices:[],plusPairs:[]});
});
for(const hint of [null,{kind:'fraction',barIndex:2},{kind:'fraction',barIndices:[2,7],plusPairs:[[4,5]]}]){
 test('both fraction bars and the central plus are level in place '+JSON.stringify(hint),()=>{
  const input=clone(sum),smoothed=clone(input);
  // The operand can move as a block, but every previously smoothed point
  // must retain its height and relative position within that block.
  smoothed[8][1][0]+=.7;
  const before=clone(smoothed),result=alignMathInk(input,smoothed,hint);
  assert.equal(result.length,input.length);assert.deepEqual(input,sum);assert.deepEqual(smoothed,before);
  for(const [indexes,bar] of [[[0,1],2],[[3],2],[[6],7],[[8],7]]){
   const from=indexes.flatMap(i=>smoothed[i]),to=indexes.flatMap(i=>result[i]);
   const dx=to[0][0]-from[0][0];
   assert.ok(Math.abs(dx)<=.14*(span(input[bar],0)[1]-span(input[bar],0)[0])+1e-8);
   from.forEach(([x,y],j)=>{assert.ok(Math.abs(to[j][0]-(x+dx))<1e-8);assert.equal(to[j][1],y);});
   const middle=pts=>span(pts,0).reduce((a,b)=>(a+b)/2),center=middle(input[bar]);
   assert.ok(Math.abs(middle(to)-center)<=Math.abs(middle(from)-center)+1e-8);
  }
  assert.ok(result[8][0][0]-smoothed[8][0][0]>10.5,'the displaced 8 moves toward its own bar');
  assert.deepEqual(result[3],smoothed[3],'the already centered 5 stays in place');
  for(const i of [2,7]){
   assert.equal(result[i].length,2);assert.equal(result[i][0][1],result[i][1][1]);
   assert.deepEqual(span(result[i],0),span(input[i],0));
   const [low,high]=span(input[i],1);
   assert.ok(Math.abs(result[i][0][1]-(low+high)/2)<3);
  }
  const [h0,h1]=result[4],[v0,v1]=result[5];
  assert.equal(result[4].length,2);assert.equal(result[5].length,2);
  assert.equal(h0[1],h1[1]);assert.equal(v0[0],v1[0]);
  const center=[v0[0],h0[1]],r=distance(h0,center);
  for(const point of [h1,v0,v1])assert.ok(Math.abs(distance(point,center)-r)<1e-8);
  assert.ok(distance(center,[227,164])<5);assert.ok(r>=19&&r<=25);
 });
}
test('pen direction is preserved and stroke order does not alter spatial grouping',()=>{
 const reversed=sum.map(stroke=>stroke.slice().reverse()).reverse(),res=alignMathInk(reversed,reversed);
 const remap=i=>sum.length-1-i;
 for(const i of [2,4,7])assert.ok(res[remap(i)][0][0]>res[remap(i)][1][0]);
 assert.ok(res[remap(5)][0][1]>res[remap(5)][1][1]);
 assert.equal(res[remap(2)].length,2);assert.equal(res[remap(7)].length,2);
});
test('a crossbar in a 4 and the top of a 5 are not fraction bars, even if hinted',()=>{
 const four=[[[18,4],[13,13],[7,22]],[[6,22],[18,21],[28,20]],[[24,2],[23,11],[22,22],[21,33]]];
 const five=[[[21,3],[13,4],[5,3]],[[6,3],[5,14],[12,11],[19,16],[16,21],[6,22]]];
 for(const glyph of [four,five])assert.deepEqual(alignMathInk(glyph,glyph,{kind:'fraction',barIndex:1}),glyph);
});
test('a t with a hooked stem, two diagonal arms of x, and an exponent stay intact',()=>{
 const t=[[[39,11],[38,18],[37,26],[36,36],[38,44],[42,44]],[[30,20],[39,19],[47,18]]];
 const x=[[[10,7],[16,15],[25,23]],[[24,6],[18,14],[10,22]]];
 const power=[...x,[[27,5],[30,2],[33,2],[35,4],[29,9],[34,9]]];
 for(const glyph of [t,x,power])assert.deepEqual(alignMathInk(glyph,glyph,{kind:'ink'}),glyph);
});
test('parallel equals marks and unpaired strokes remain distinct even between a numerator and denominator',()=>{
 const eq=[[[4,14],[12,13],[22,12]],[[4,19],[13,18],[22,17]]];
 const withContext=[[[10,2],[18,2],[12,6]],...eq,[[12,24],[18,28],[11,33]]];
 assert.deepEqual(alignMathInk(withContext,withContext,{kind:'fraction',barIndices:[1,2]}),withContext);
 const plusEq=[[[8,18],[15,17],[24,16]],[[17,9],[16,18],[15,25]],...eq.map(stroke=>stroke.map(([x,y])=>[x+29,y]))];
 const result=alignMathInk(plusEq,plusEq);
 assert.equal(result[0].length,2);assert.equal(result[1].length,2);
 assert.deepEqual(analyzeMathInk(plusEq).equalPairs,[[2,3]]);
 assert.equal(result[2][0][1],result[2][1][1]);assert.equal(result[3][0][1],result[3][1][1]);
});
test('offset equals in the reference equation becomes two centered horizontal strokes of the same length',()=>{
 const ink=[
  [[582,91],[605,101],[612,119],[600,143],[561,167],[587,157],[606,171],[610,194],[589,211],[555,210]],
  [[506,228],[580,228],[660,228]],
  [[565,274],[555,299],[586,309],[608,302],[606,340]],
  [[698,204],[716,207],[736,209],[755,207]],[[731,238],[712,240],[691,242]],
  [[855,135],[873,138],[878,154],[870,174],[842,193],[868,194],[885,204],[884,222],[863,237],[841,232]],
 ];
 const result=analyzeMathInk(ink);
 assert.deepEqual(result.barIndices,[1]);assert.deepEqual(result.equalPairs,[[3,4]]);
 const out=alignMathInk(ink,ink,null,result),upper=out[3],lower=out[4];
 assert.equal(upper.length,2);assert.equal(lower.length,2);
 assert.equal(upper[0][1],upper[1][1]);assert.equal(lower[0][1],lower[1][1]);assert(upper[0][1]<lower[0][1]);
 assert.deepEqual(span(upper,0),span(lower,0));assert(Math.abs(upper[1][0]-upper[0][0]-48.5)<1e-6);
 assert(lower[0][0]>lower[1][0],'the lower mark was written right to left');
 assert.deepEqual(analyzeMathInk(ink.slice().reverse()).equalPairs,[[2,1]]);
});
test('the curved plus between the two offset fractions uses the actual crossing of its strokes',()=>{
 const plus=[[[368,280],[396,282],[446,270]],[[376,242],[388,264],[391,288],[387,305]]];
 assert.deepEqual(analyzeMathInk(plus).plusPairs,[],'an isolated hooked stem stays ambiguous');
 const ink=[
  [[240,100],[280,72],[302,100],[255,176],[290,202]],[[181,278],[239,277],[298,277],[340,276]],
  [[220,348],[262,318],[294,335],[253,372],[303,383]],
  ...plus,[[550,92],[590,96],[606,126],[574,154],[608,172],[580,203]],
  [[505,228],[560,227],[614,229],[660,228]],[[566,274],[556,300],[594,309],[609,301],[605,341]],
 ];
 const plan=analyzeMathInk(ink);assert.deepEqual(plan.barIndices,[1,6]);assert.deepEqual(plan.plusPairs,[[3,4]]);
 const out=alignMathInk(ink,ink,null,plan),[a,b]=out[3],[c,d]=out[4];
 assert.equal(a[1],b[1]);assert.equal(c[0],d[0]);
 assert.ok(Math.abs((b[0]-a[0])-(d[1]-c[1]))<1e-8);
 assert.ok(Math.abs((b[0]+a[0])/2-c[0])<1e-8);
 assert.ok(Math.abs((d[1]+c[1])/2-a[1])<1e-8);
});
test('text underlines, ledger rules and the parallel strokes of an E stay separate',()=>{
 const lines=[[[0,0],[20,0]],[[1,7],[20,8]]];
 const cases=[
  [...lines,[[0,-5],[4,-7],[7,-4]],[[5,12],[6,15],[10,11]]],
  [...lines,[[.5,15],[20,16]]],
  [...lines,[[1,-1],[0,7],[2,12],[15,13]]],
  [[[0,0],[100,0]],[[0,7],[100,7]]],
  [[[0,0],[20,0]],[[0,26],[20,26]]],
 ];
 for(const marks of cases){assert.equal(analyzeMathInk(marks).equalPairs,undefined);assert.deepEqual(alignMathInk(marks,marks),marks);}
});
test('fraction inference needs both levels and rejects a distant exponent as a numerator',()=>{
 const candidate=[[[10,25],[22,23],[34,22]],[[12,32],[24,34],[15,42]],[[36,6],[40,4],[44,8],[38,13]]];
 assert.deepEqual(alignMathInk(candidate,candidate,{kind:'fraction',barIndex:0}),candidate);
});

test('two digits on one baseline move together and keep their internal gap',()=>{
 const ink=[
  [[55,20],[61,16],[61,39]],[[68,18],[81,17],[73,27],[81,29],[71,39]],
  [[39,51],[70,50],[112,49]],[[80,66],[74,81],[90,79],[90,63],[90,88]],
 ];
 const a=analyzeMathInk(ink),out=alignMathInk(ink,ink,null,a);
 assert.deepEqual(a.barIndices,[2]);
 const dx=out[0][0][0]-ink[0][0][0];
 assert.ok(dx>3&&dx<=.14*73);
 for(const i of [0,1])ink[i].forEach(([x,y],j)=>assert.deepEqual(out[i][j],[x+dx,y]));
});
test('ambiguous raised exponents and the nearby numerator remain in their original positions',()=>{
 const ink=[
  [[104,31],[113,30],[117,38],[108,43],[116,47],[101,57]],
  [[122,29],[127,28],[130,31],[124,36],[130,36]],
  [[80,75],[117,74],[160,75]],[[140,86],[128,103],[145,102],[141,118]],
 ];
 const a=analyzeMathInk(ink),out=alignMathInk(ink,ink,null,a);
 assert.deepEqual(a.barIndices,[2]);
 assert.deepEqual(out[0],ink[0]);assert.deepEqual(out[1],ink[1]);
 assert.ok(out[3][0][0]<ink[3][0][0]);
});
test('nested fraction bars align without shifting inner numerals or the outer denominator',()=>{
 const ink=[
  [[111,9],[119,8],[117,16],[107,24]],
  [[80,47],[115,44],[155,42]],
  [[112,53],[120,61],[110,70]],
  [[60,94],[130,91],[200,86]],
  [[149,111],[137,130],[153,129],[150,145]],
 ];
 const a=analyzeMathInk(ink),out=alignMathInk(ink,ink,null,a);
 assert.deepEqual(a.barIndices.sort((x,y)=>x-y),[1,3]);
 for(const i of [0,2,4])assert.deepEqual(out[i],ink[i]);
 assert.equal(out[1][0][1],out[1][1][1]);assert.equal(out[3][0][1],out[3][1][1]);
});
