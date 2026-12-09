import test from 'node:test';
import assert from 'node:assert/strict';
import {analyzeMathInk} from '../aulas-online/ink-math-geometry.mjs';
import {recognizeLocalCharacters} from '../aulas-online/ink-characters.mjs';

// Independent centerline traces from the teacher's board. They deliberately
// include uneven turns, different ways of writing 2, and broken pen gestures.
const board=[
 [[127,99],[123,95],[110,98],[94,101],[77,98],[60,92],[52,84],[47,72],[46,62],[50,51],[58,46],[66,45],[77,51],[86,63],[92,78],[95,95],[94,106],[85,124],[72,144],[55,166],[42,185],[39,195],[42,203],[51,210],[68,215],[92,220],[112,221],[131,217],[142,211],[146,205]],
 [[273,144],[262,139],[253,131],[247,120],[246,109],[248,94],[254,78],[262,64],[271,57],[279,56],[288,60],[296,70],[303,86],[309,105],[312,124],[311,139],[305,156],[297,172],[284,186],[269,198],[252,209],[236,214],[222,215],[214,210],[210,202],[211,191],[217,175]],
 [[224,175],[234,189],[245,203],[259,217],[269,222],[280,223],[290,218],[300,208],[303,203]],
 [[182,277],[220,277],[284,277],[340,277]],
 [[260,337],[260,333],[268,323],[279,317],[291,316],[300,321],[304,331],[303,341],[300,352],[292,362],[281,371],[267,378],[249,383],[234,384],[222,382],[217,379],[217,373],[223,363],[231,358],[239,357],[246,361],[254,370],[264,380],[275,385],[286,387],[298,385],[305,376]],
 [[372,282],[388,284],[412,278],[444,271]],[[377,244],[383,255],[387,271],[388,291],[387,303]],
 [[585,92],[596,95],[605,101],[610,110],[611,121],[609,132],[603,142],[593,153],[580,162],[562,165],[567,160],[577,156],[587,156],[597,161],[606,170],[612,181],[613,191],[608,201],[596,208],[581,211],[566,209],[555,204],[549,198]],
 [[505,228],[560,228],[606,228],[660,228]],
 [[565,275],[559,285],[556,295],[557,299],[567,302],[580,306],[594,308],[603,307],[609,303],[609,312],[608,325],[605,340]],
 [[699,204],[720,207],[739,208],[755,207]],[[691,241],[710,240],[731,238]],
 [[857,137],[858,134],[864,134],[872,136],[877,142],[878,151],[876,161],[869,171],[858,182],[843,192]],
 [[867,194],[875,196],[884,200],[889,207],[889,215],[884,225],[875,232],[864,237],[853,238],[842,235],[835,230]],
 [[912,136],[909,133],[903,133],[895,131],[890,130],[895,139],[903,145],[915,149],[926,153],[935,163],[939,177],[940,188],[937,199],[931,206],[924,209],[917,208],[909,203],[905,198]]
];
const trace=(a,dx=0,dy=0,k=1)=>a.map(([x,y])=>[dx+x*k,dy+y*k]);
const read=rows=>recognizeLocalCharacters(rows,analyzeMathInk(rows));
test('identifica as diferentes formas de 2, as frações e os dígitos separados após o igual',()=>{
 const expected=[
  {text:'2',strokeIndices:[0]},{text:'2',strokeIndices:[1,2]},{text:'2',strokeIndices:[4]},
  {text:'3',strokeIndices:[7]},{text:'4',strokeIndices:[9]},
  {text:'3',strokeIndices:[12,13]},{text:'5',strokeIndices:[14]}
 ];
 assert.deepEqual(read(board),expected);
 assert.deepEqual(read(board.map(p=>trace(p,47,-13,.43))),expected);
});
test('preserva ambiguidade de círculo, linhas, ponto, sinais aritméticos e palavra cursiva ligada',()=>{
 const circle=Array.from({length:45},(_,i)=>[35+24*Math.cos(i/44*2*Math.PI),56+32*Math.sin(i/44*2*Math.PI)]);
 const scribble=[[0,60],[11,34],[18,28],[13,39],[18,48],[33,30],[43,12],[36,20],[28,37],[24,48],[28,59],[39,54],[54,33],[60,25],[54,42],[60,49],[75,33],[81,24],[74,45],[77,55],[95,36]];
 for(const marks of [[circle],[[[8,2],[8,50]]],[[[22,16]]],[[[0,10],[32,10]],[[15,-5],[15,25]]],[scribble],[board[10],board[11]]]){
  assert.deepEqual(read(marks),[]);
 }
});
test('letras isoladas distintas e limites de entrada',()=>{
 const w=[[0,0],[3,15],[5,28],[9,19],[13,12],[17,21],[20,29],[25,15],[29,0]];
 assert.deepEqual(read([w]),[{text:'W',strokeIndices:[0]}]);
 const a=[[29,10],[23,8],[15,9],[8,13],[4,19],[4,24],[8,27],[14,27],[23,20],[29,9],[30,8],[28,20],[30,25],[35,28],[39,26]];
 assert.deepEqual(read([a]),[{text:'a',strokeIndices:[0]}]);
 const s=[[29,6],[24,2],[16,0],[9,2],[4,8],[5,14],[12,20],[21,23],[27,28],[29,34],[26,40],[18,43],[8,42],[1,38]];
 assert.deepEqual(read([s]),[]);
 for(const x of [null,{},[null],[[[NaN,0]]],Array(97).fill([[0,0],[2,2]])])assert.deepEqual(recognizeLocalCharacters(x),[]);
});
test('reconhecimento incremental respeita dados já medidos e pontos editados pelo chamador',()=>{
 const digits=[board[0].map(p=>p.slice())];assert.equal(read(digits)[0].text,'2');
 assert.equal(read(digits)[0].text,'2');
 for(const p of digits[0])p[1]=20;
 assert.deepEqual(read(digits),[]);
});
