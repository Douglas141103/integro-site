import assert from 'node:assert/strict';
import test from 'node:test';
import {JSDOM} from 'jsdom';
import {mountInkApi} from '../aulas-online/ink-api.mjs';
import {toWireAction,fromWireAction,validTidyInk} from '../aulas-online/tidy-ink-wire.mjs';

// Independent pen replay of a mixed line. Two narrow separators are close to
// numerals and one upright stroke crosses the top flourish of the wide numeral.
const coordList=s=>s.split(' ').map(p=>p.split(',').map(Number));
const oval=Array.from({length:49},(_,i)=>{
 const a=2*Math.PI*i/48,dx=36*Math.cos(a),dy=26*Math.sin(a);
 return [Math.round(117+dx+.28*dy),Math.round(99+dy-.14*dx)];
});
const line=[
 oval,coordList('270,31 274,29 279,30'),
 coordList('289,53 296,37 301,25 297,41 294,56 302,40 311,27 315,27 315,32 309,55 319,37 327,27 331,29 329,40 324,52 327,56 333,52 341,39 350,31 356,32 357,36 350,43 341,45 344,52 352,56 359,53 367,40 374,28 372,42 369,55 380,38 389,29 394,28 396,32 392,45 389,54 394,57 401,50 409,36 417,31 425,31 423,40 416,48 410,49 409,45 414,38 427,29 423,43 421,53 425,56 432,48 440,33 446,25 439,46 440,53 445,56 452,52 462,36 468,25 462,47 463,54 469,55 477,45 484,34 487,27 481,49 483,56 488,58 496,53 504,42 510,30 512,24 511,36 515,48 515,53 510,56 501,53 496,49 504,54 513,58 520,52'),
 coordList('549,55 548,61 545,67 539,73 535,74'),
 coordList('587,35 591,30 597,32 600,39 599,45 594,48 589,46 590,40 593,36'),
 coordList('628,38 626,29 619,26 613,28 610,34 612,41 616,45 622,44 628,38 627,48 621,60 610,68'),
 coordList('673,26 667,31 658,43 650,55'),
 coordList('725,24 720,28 717,35 715,47 708,48 721,49'),
 coordList('686,37 692,30 705,24 724,19 744,17 765,18 782,22 790,28 791,34 785,42 773,51 754,61 730,70 705,78 684,80 713,80 744,81 769,81 790,82'),
 coordList('810,32 809,45 807,58 805,70 804,78'),
 coordList('819,54 822,45 831,39 843,36 859,36 870,40 878,48 876,57 868,66 852,77 835,86 820,95 839,95 859,95 878,96'),
 coordList('936,31 926,33 916,39 908,48 903,59 902,68 906,77 915,80 924,78 932,71 934,63 931,58 924,56 915,57 906,62')
];
const fraction=[
 coordList('96,159 91,159 84,163 81,170 88,171 98,170'),
 coordList('94,156 94,164 93,173 92,181'),
 coordList('70,193 80,191 93,189 110,187'),
 coordList('102,204 89,203 86,213 93,210 100,212 103,218 99,225 91,224 87,221')
];
const response={
 kind:'ink',characters:[
  {text:'o',strokeIndices:[0]},{text:'Manaus',strokeIndices:[1,2]},
  {text:'2',strokeIndices:[6,7,8]},{text:'1',strokeIndices:[9]}
 ],cursiveGroups:[{strokeIndices:[2]}],keepStrokeIndices:[0,1,2,3,9]
};
// End of geometry fixtures.

function board(){
 const dom=new JSDOM('<section></section><div><canvas width="1050" height="235"></canvas></div>',{pretendToBeVisual:true});
 const win=dom.window,doc=win.document,panel=doc.querySelector('section'),canvas=doc.querySelector('canvas');
 canvas.getBoundingClientRect=()=>({left:0,top:0,width:canvas.width,height:canvas.height});
 win.HTMLCanvasElement.prototype.getContext=()=>new Proxy({},{get:()=>()=>{}});
 const calls=[],updates=[],commits=[];
 const ink=mountInkApi({panel,canvas,surface:canvas.parentElement,canWrite:()=>true,
  color:()=>'#183f36',width:()=>4,
  onPreview:(a,phase)=>updates.push({a,phase}),publish:a=>{commits.push(a);return true;},
  recognize:q=>new Promise(resolve=>calls.push({q,resolve}))});
 ink.update(true,true);
 const field=k=>panel.querySelector('[data-ai="'+k+'"]');
 function trace(path){
  path.forEach(([x,y],i)=>{
   const name=i===0?'pointerdown':i===path.length-1?'pointerup':'pointermove';
   const e=new win.MouseEvent(name,{button:0,clientX:x,clientY:y,bubbles:true});
   Object.defineProperty(e,'pointerId',{value:1});canvas.dispatchEvent(e);
  });
 }
 function paths(){
  return updates.at(-1).a.strokes.map(stroke=>stroke.map(([x,y])=>[x*canvas.width,y*canvas.height]));
 }
 return {ink,calls,updates,commits,field,trace,paths,close(){ink.dispose();dom.window.close();}};
}
const settle=()=>new Promise(resolve=>setImmediate(resolve));
function inside(paths,rect){
 return paths.filter(path=>path.every(([x,y])=>x>=rect[0]&&x<=rect[2]&&y>=rect[1]&&y<=rect[3]));
}
function inkanchors(path){
 const out=[];
 for(let i=0;i<path.length-1;i++){
  const [x,y]=path[i],[xx,yy]=path[i+1],n=Math.ceil(Math.hypot(xx-x,yy-y)/2);
  for(let j=0;j<n;j++)out.push([x+(xx-x)*j/n,y+(yy-y)*j/n]);
 }
 return [...out,path.at(-1)];
}
function traceError(a,b){
 const original=inkanchors(a),adjusted=inkanchors(b);
 const distances=original.map(([x,y])=>Math.min(...adjusted.map(([cx,cy])=>Math.hypot(cx-x,cy-y)))).sort((a,b)=>a-b);
 return distances[Math.floor(distances.length*.9)];
}
test('a leitura visual mantém o oval, a cursiva e as duas marcas da data quando o palpite abrange vários símbolos',async()=>{
 const f=board();
 try{
  line.forEach(f.trace);
  f.field('finish').click();const {q,resolve}=f.calls.at(-1);
  assert.equal(q.mode,'visual-ink');
  resolve(response);await settle();
  const after=f.paths(),word=inside(after,[284,13,526,64]);
  assert.equal(word.length,1,'the single cursive stroke must remain separate from the detached mark');
  assert(traceError(line[2],word[0])<5);
  assert(traceError(word[0],line[2])<5);
  const round=inside(after,[68,58,166,143]);
  assert.equal(round.length,1);
  assert(Math.hypot(round[0][0][0]-round[0].at(-1)[0],round[0][0][1]-round[0].at(-1)[1])<5);
  assert.equal(inside(after,[530,49,556,80]).length,1);
  assert.equal(inside(after,[640,19,681,62]).length,1,'left separator');
  assert.equal(inside(after,[798,25,815,85]).length,1,'right separator');
  assert(inside(after,[703,17,735,56]).length>=1,'upright stroke inside flourish');
  const current=f.updates.at(-1).a;f.field('apply').click();
  assert.deepEqual(f.commits,[current]);assert(validTidyInk(f.commits[0]));
  assert.equal(fromWireAction(toWireAction(current)).strokes.length,current.strokes.length);
  f.ink.clear();assert.equal(f.updates.at(-1).a,null);
 }finally{f.close();}
});
test('a proteção da linha mista continua permitindo a barra horizontal de uma fração manuscrita isolada',()=>{
 const f=board();
 try{
  fraction.forEach(f.trace);
  const paths=f.paths(),bars=inside(paths,[66,182,114,200]);
  assert.equal(bars.length,1);
  assert(Math.max(...bars[0].map(p=>p[1]))-Math.min(...bars[0].map(p=>p[1]))<1);
  assert(inside(paths,[68,143,114,184]).length);
  assert(inside(paths,[68,201,115,228]).length);
 }finally{f.close();}
});

test('uma hipótese que junta marcas da data também é descartada quando a API omite toda a lista de preservação',async()=>{
 const f=board();
 try{
  line.forEach(f.trace);f.field('finish').click();
  f.calls.at(-1).resolve({...response,keepStrokeIndices:[]});await settle();
  const paths=f.paths();
  assert.equal(inside(paths,[640,19,681,62]).length,1);
  assert(inside(paths,[703,17,735,56]).length);
  assert.equal(inside(paths,[798,25,815,85]).length,1);
  assert(paths.every(path=>!(Math.min(...path.map(p=>p[0]))<679&&Math.max(...path.map(p=>p[0]))>745)),
   'no new cross-column digit can bridge the separator and the next number');
 }finally{f.close();}
});
