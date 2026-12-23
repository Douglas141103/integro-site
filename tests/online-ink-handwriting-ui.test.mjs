import assert from 'node:assert/strict';
import test from 'node:test';
import {JSDOM} from 'jsdom';
import {mountInkApi} from '../aulas-online/ink-api.mjs';
import {renderHandwriting} from '../aulas-online/ink-calligraphy.mjs';
import {fitVisualInk} from '../aulas-online/ink-visual-fit.mjs';
import {fromWireAction,paintTidyInk,toWireAction,validTidyInk} from '../aulas-online/tidy-ink-wire.mjs';

const width=1024,height=450;
const two=[[0,49],[4,19],[18,4],[29,5],[41,19],[50,47],[49,71],[38,96],[23,113],[5,128],
 [1,137],[7,142],[21,141],[35,131],[43,115],[47,105],[52,118],[60,132],[68,138]];
const fit=(path,x,y,w,h)=>{
 const [l,t,r,b]=box([path]);
 return path.map(([px,py])=>[Math.round(x+(px-l)*w/(r-l)),Math.round(y+(py-t)*h/(b-t))]);
};
function box(strokes){
 const pts=strokes.flat(),xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]);
 return [Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)];
}
const three=[[2,2],[12,0],[23,4],[29,12],[26,22],[17,29],[11,31],[19,29],
 [30,32],[36,40],[36,50],[28,57],[16,60],[4,58],[0,53]];
const five=[[27,5],[5,1],[4,18],[3,28],[14,23],[28,26],[35,36],[35,48],[25,59],[11,61],[2,56]];
const formula=[
 fit(two,37,43,110,178),fit(two,208,56,101,165),[[181,278],[239,277],[298,277],[340,276]],
 fit(two,218,315,90,72),[[368,280],[396,282],[446,270]],[[376,242],[388,264],[391,288],[387,305]],
 fit(three,550,90,63,119),[[505,228],[560,227],[614,229],[660,228]],
 [[566,274],[559,288],[556,300],[571,306],[594,309],[609,301],[608,321],[605,341]],
 [[698,204],[725,208],[756,207]],[[690,242],[708,240],[730,238]],
 fit(three,836,134,55,105),fit(five,890,128,49,81)
];
const cursiveA=[[28,42],[22,40],[12,43],[6,51],[7,57],[13,60],[21,56],[28,45],[30,41],[28,52],[32,57],[38,58]];
// Portuguese sample of connected school handwriting, with ascenders of unequal height.
const cursiveWord=[[66,53],[73,46],[83,43],[86,47],[81,52],[71,55],[68,52],[72,46],[88,41],[86,53],[91,60],
 [97,59],[106,44],[103,54],[105,59],[109,60],[120,44],[117,55],[119,60],[124,58],[135,37],
 [143,19],[142,12],[137,17],[128,36],[125,51],[126,58],[132,61],[137,56],[144,48],[154,43],
 [158,48],[153,54],[143,58],[140,55],[143,49],[159,42],[157,54],[163,60],[168,56]];
const accented=[
 [[62,55],[67,47],[74,44],[79,46],[76,51],[68,55],[65,53],[70,47],[80,44],[80,54],[84,58],
  [90,52],[98,45],[102,47],[98,47],[94,50],[94,55],[99,59],[105,56],
  [113,47],[120,45],[123,48],[119,52],[111,55],[109,53],[113,48],[125,44],[123,53],[127,59],
  [133,55],[141,46],[147,47],[149,52],[145,57],[139,57],[137,52],[142,48],[150,49],[156,46]],
 [[98,59],[101,62],[100,66],[95,68]],
 [[109,39],[113,35],[117,36],[120,38],[123,35]]
];

// Drive the same pointer, review and sharing controls used during class.
function board({live=false,getBoardInk}={}){
 const dom=new JSDOM('<section></section><div><canvas></canvas></div>',{pretendToBeVisual:true});
 const win=dom.window,doc=win.document,panel=doc.querySelector('section'),canvas=doc.querySelector('canvas');
 canvas.width=width;canvas.height=height;
 canvas.getBoundingClientRect=()=>({left:0,top:0,width,height});
 const calls=[],actions=[],updates=[],frames=new Map(),timers=new Map();
 let drawn=[],pen,sequence=0;
 const ctx={clearRect(){drawn=[];},beginPath(){},moveTo(x,y){pen=[[x,y]];drawn.push(pen);},
  lineTo(x,y){pen.push([x,y]);},quadraticCurveTo(_x,_y,x,y){pen.push([x,y]);},stroke(){}};
 win.HTMLCanvasElement.prototype.getContext=()=>ctx;
 win.requestAnimationFrame=fn=>{frames.set(++sequence,fn);return sequence;};
 win.cancelAnimationFrame=id=>frames.delete(id);
 win.setTimeout=(fn,ms)=>{timers.set(++sequence,{fn,ms});return sequence;};
 win.clearTimeout=id=>timers.delete(id);
 const mounted=mountInkApi({panel,canvas,surface:canvas.parentElement,getBoardInk,canWrite:()=>true,
  color:()=>'#183f36',width:()=>4,
  onPreview:live?(action,phase)=>updates.push({action,phase}):undefined,
  recognize:request=>new Promise((resolve,reject)=>calls.push({request,resolve,reject})),
  publish:action=>{actions.push(action);return true;}});
 mounted.update(true,true);
 function event(type,[x,y]){
  const e=new win.MouseEvent(type,{button:0,clientX:x,clientY:y,bubbles:true});
  Object.defineProperty(e,'pointerId',{value:1});
  canvas.dispatchEvent(e);
 }
 return {calls,actions,updates,timers,mounted,field:key=>panel.querySelector('[data-ai="'+key+'"]'),
  trace(points){points.forEach((p,i)=>event(i===0?'pointerdown':i===points.length-1?'pointerup':'pointermove',p));},
  event,read(){
   for(const [id,fn] of [...frames]){frames.delete(id);fn();}
   return structuredClone(drawn);
  },reviewNow(){
   const next=[...timers].sort((a,b)=>a[1].ms-b[1].ms)[0];
   assert(next,'the board should schedule recognition of the writing without another click');
   timers.delete(next[0]);next[1].fn();
   return calls.at(-1);
  },close(){mounted.dispose();dom.window.close();}
 };
}

test('a revisão usa tinta próxima do quadro atual e descarta resposta quando ela é apagada',async()=>{
 let previous=[[[10,50],[28,53],[42,49]],[[850,330],[920,400]]];
 const ui=board({getBoardInk:()=>previous,live:true});
 try{
  ui.trace(cursiveWord);const first=ui.reviewNow();
  assert.deepEqual(first.request.contextStrokes,[previous[0]]);
  previous=[];ui.mounted.invalidateContext();
  assert.equal(first.request.signal.aborted,true);
  first.resolve({kind:'ink',cursiveGroups:[{strokeIndices:[0]}]});
  await Promise.resolve();
  ui.field('finish').click();const second=ui.calls.at(-1);assert.equal(ui.calls.length,2);assert.equal(second.request.contextStrokes,undefined);
  assert.equal(ui.actions.length,0);
 }finally{ui.close();}
});

test('uma barra nova usa operandos anteriores e só compartilha o traço atual',()=>{
 const neighbors=[fit(three,70,35,25,28),fit(five,72,98,25,32)];
 const ui=board({getBoardInk:()=>neighbors,live:true});
 try{
  const bar=[[51,81],[73,82],[95,84],[117,86]];
  ui.trace(bar);
  const paths=ui.updates.at(-1).action.strokes;
  assert.equal(paths.length,1);assert.equal(paths[0][0][1],paths[0].at(-1)[1]);
  ui.field('apply').click();assert.equal(ui.actions[0].strokes.length,1);
 }finally{ui.close();}
});

function inArea(paths,[left,top,right,bottom]){
 return paths.filter(path=>path.every(([x,y])=>x>=left&&x<=right&&y>=top&&y<=bottom));
}
function assertCalligraphy(paths,text){
 assert(paths.length,'the writing must still be visible');
 const expected=renderHandwriting(text,paths);
 assert.notEqual(expected,paths);
 assert.deepEqual(paths.map(p=>p.length),expected.map(p=>p.length));
 for(let i=0;i<paths.length;i++)for(let j=0;j<paths[i].length;j++){
  assert(Math.hypot(paths[i][j][0]-expected[i][j][0],paths[i][j][1]-expected[i][j][1])<1e-6);
 }
}
function distanceToPath([x,y],path){
 let best=Infinity;
 for(let i=0;i<path.length;i++){
  const [ax,ay]=path[i], [bx,by]=path[i+1]??path[i];
  const dx=bx-ax,dy=by-ay;
  const t=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy||1)));
  best=Math.min(best,Math.hypot(x-ax-t*dx,y-ay-t*dy));
 }
 return best;
}
function assertAuthoredShape(actual,source){
 assert.equal(actual.length,source.length,'each original pen lift and detached mark must remain');
 for(let i=0;i<source.length;i++){
  const ink=actual[i],input=source[i],targetBox=box([input]),drawnBox=box([ink]);
  const height=targetBox[3]-targetBox[1],budget=Math.max(1.8,height*.11);
  for(let edge=0;edge<4;edge++)assert(Math.abs(drawnBox[edge]-targetBox[edge])<2.5,'a stroke moved outside its own region');
  for(const end of [0,-1])assert(Math.hypot(ink.at(end)[0]-input.at(end)[0],ink.at(end)[1]-input.at(end)[1])<2.5,'pen endpoints moved');
  for(const p of input)assert(distanceToPath(p,ink)<=budget,'the original stroke lost a feature');
  for(const p of ink)assert(distanceToPath(p,input)<=budget,'the redrawn stroke invented a feature');
 }
}
const cursiveReading=(...indices)=>({kind:'ink',characters:[],cursiveGroups:[{strokeIndices:indices}],keepStrokeIndices:indices});
const shiftWord=(dx,dy)=>cursiveWord.map(([x,y])=>[x+dx,y+dy]);
function assertShared(f,visible){
 assert.equal(f.actions.length,0);
 f.field('apply').click();
 assert.equal(f.actions.length,1);
 const shared=f.actions[0];
 assert(validTidyInk(shared),'the teacher output must be valid on all boards');
 const student=fromWireAction(toWireAction(shared)),painted=[];
 let current;
 paintTidyInk({beginPath(){},stroke(){},moveTo(x,y){current=[[x,y]];painted.push(current);},
  lineTo(x,y){current.push([x,y]);}},student,width,height);
 assert.deepEqual(painted.map(p=>p.length),visible.map(p=>p.length));
 for(let i=0;i<painted.length;i++)for(let j=0;j<painted[i].length;j++){
  assert(Math.abs(painted[i][j][0]-visible[i][j][0])<=width/2046+1e-8);
  assert(Math.abs(painted[i][j][1]-visible[i][j][1])<=height/2046+1e-8);
 }
}
const settle=()=>new Promise(resolve=>setImmediate(resolve));

test('a turma recebe o primeiro ponto, movimentos agrupados e a correção no próprio evento de soltar',()=>{
 const f=board({live:true});
 try{
  const path=fit(two,37,43,110,178);
  f.event('pointerdown',path[0]);
  assert.equal(f.updates[0].phase,'drawing');
  assert.deepEqual(f.updates[0].action.strokes,[[[path[0][0]/width,path[0][1]/height]]]);
  for(const p of path.slice(1,-1))f.event('pointermove',p);
  const before=f.updates.length;
  assert(before<path.length-1);
  const scheduled=[...f.timers].find(([,t])=>t.ms<=40);
  if(scheduled){f.timers.delete(scheduled[0]);scheduled[1].fn();}
  assert.equal(f.updates.at(-1).phase,'drawing');
  assert(f.updates.at(-1).action.strokes[0].length>=2);
  f.event('pointerup',path.at(-1));
  const corrected=f.updates.at(-1);assert.equal(corrected.phase,'adjusted');
  assert(validTidyInk(corrected.action));assert.equal(f.calls.length,0);assert.equal(f.actions.length,0);
  const count=f.updates.length;
  f.field('compare').click();assert.equal(f.updates.length,count);
  f.field('compare').click();
  f.field('apply').click();assert.deepEqual(f.actions[0],corrected.action);
  assert.deepEqual(f.updates.at(-1),{action:null,phase:'clear'});
 }finally{f.close();}
});

test('limpar ou revogar escrita apaga o rascunho e invalida a resposta pendente',async()=>{
 const f=board({live:true});
 try{
  f.trace(cursiveWord);
  const call=f.reviewNow();
  assert(call);
  f.mounted.clear();
  const count=f.updates.length;
  assert(call.request.signal.aborted);
  assert.deepEqual(f.read(),[]);assert.deepEqual(f.updates.at(-1),{action:null,phase:'clear'});
  call.resolve(cursiveReading(0));await settle();
  assert.equal(f.updates.length,count);assert.deepEqual(f.read(),[]);
  f.event('pointerdown',[340,40]);f.event('pointermove',[350,50]);
  f.mounted.update(true,false);
  const after=f.updates.length;
  assert.equal(f.updates.at(-1).action,null);
  f.event('pointerup',[370,60]);assert.equal(f.updates.length,after);assert.deepEqual(f.read(),[]);
 }finally{f.close();}
});

test('leitura automática de uma palavra continua em andamento quando o docente escreve longe dela',async()=>{
 const f=board({live:true});
 try{
  f.trace(cursiveWord);
  assert([...f.timers.values()].some(t=>t.ms<=260));
  const call=f.reviewNow();
  f.trace(fit(two,315,100,30,50));
  assert.equal(call.request.signal.aborted,false);
  call.resolve(cursiveReading(0));await settle();
  assertAuthoredShape(inArea(f.read(),[63,9,171,64]),[cursiveWord]);
  assert.equal(f.updates.at(-1).phase,'adjusted');
 }finally{f.close();}
});

test('o aluno recebe a palavra anterior corrigida e uma só cópia do novo traço ainda em movimento',async()=>{
 const f=board({live:true});
 try{
  f.trace(cursiveWord);
  const call=f.reviewNow(),pen=[[314,104],[322,111]];
  f.event('pointerdown',pen[0]);f.event('pointermove',pen[1]);
  call.resolve(cursiveReading(0));await settle();
  const live=f.updates.at(-1),teacher=f.read(),word=inArea(teacher,[63,9,171,64]);
  assert.equal(live.phase,'adjusted');assertAuthoredShape(word,[cursiveWord]);
  const student=live.action.strokes.map(path=>path.map(([x,y])=>[x*width,y*height]));
  assertAuthoredShape(inArea(student,[63,9,171,64]),[cursiveWord]);
  assert.deepEqual(teacher.slice(word.length),[pen]);assert.deepEqual(student.slice(word.length),[pen]);
  f.event('pointerup',[330,117]);f.mounted.clear();
  f.trace(shiftWord(180,33));
  assertAuthoredShape(f.read(),[shiftWord(180,33)]);assert.equal(f.calls.length,1);assert.equal(f.timers.size,0);
 }finally{f.close();}
});

test('o contorno cursivo pode reaparecer localmente depois de limpar o quadro sem transcrição',async()=>{
 const f=board({live:true});
 try{
  f.trace(cursiveWord);
  const call=f.reviewNow();
  call.resolve(cursiveReading(0));await settle();
  f.mounted.clear();
  f.trace(shiftWord(200,37));
  assertAuthoredShape(f.read(),[shiftWord(200,37)]);
  assert.equal(f.calls.length,1);assert.equal(f.timers.size,0);assert.equal(f.updates.at(-1).phase,'adjusted');
 }finally{f.close();}
});

test('uma recusa temporária mantém a tinta e repete a análise ao terminar a espera',async()=>{
 const f=board(),realNow=Date.now;let now=realNow();Date.now=()=>now;
 try{
  f.trace(cursiveWord);const before=f.read();
  f.reviewNow().reject(Object.assign(Error('Limite temporário.'),{retryAfterSeconds:18}));await settle();
  assert.match(f.field('status').textContent,/Limite temporário.*19 s/);assert.deepEqual(f.read(),before);
  f.field('finish').click();assert.equal(f.calls.length,1);
  now+=19200;const retried=f.reviewNow();assert.equal(f.calls.length,2);
  retried.resolve(cursiveReading(0));await settle();
  assert.match(f.field('status').textContent,/ajustadas/);
 }finally{Date.now=realNow;f.close();}
});
test('uma revisão antiga não altera a palavra depois de um novo acento e a proteção de seis pedidos continua ativa',async()=>{
 const f=board({live:true});
 try{
  f.trace(cursiveWord);const first=f.reviewNow();
  f.trace([[104,42],[110,38],[113,37]]);
  const before=f.read();
  first.resolve(cursiveReading(0));await settle();
  assert.deepEqual(f.read(),before);
  for(let i=1;i<6;i++){
   f.mounted.clear();f.trace(cursiveWord);
   f.field('finish').click();const call=f.calls.at(-1);assert.equal(f.calls.length,i+1);
   call.resolve({kind:'uncertain',characters:[]});await settle();
  }
  f.mounted.clear();f.trace(cursiveWord);f.field('finish').click();
  assert.equal(f.calls.length,6);
  assert([...f.timers.values()].some(t=>t.ms>50000));
 }finally{f.close();}
});

test('recognizing digits preserves both fraction columns, the written answer and the student view',async()=>{
 const f=board();
 try{
  formula.forEach(path=>f.trace(path));
  const immediate=f.read(),bars=immediate.filter(path=>path.length===2&&Math.abs(path[0][1]-path[1][1])<1e-7);
  assert(bars.some(path=>Math.abs(path[0][1]-277)<3));
  assert(bars.some(path=>Math.abs(path[0][1]-228)<3));
  const plus=inArea(immediate,[360,235,453,318]);
  assert.equal(plus.length,2);
  assert(plus.some(path=>path.length===2&&path[0][0]===path[1][0]));
  assert(plus.some(path=>path.length===2&&path[0][1]===path[1][1]));
  assertCalligraphy(inArea(immediate,[493,250,671,350]),'4');
  assertCalligraphy(inArea(immediate,[165,45,345,240]),'2');
  assertCalligraphy(inArea(immediate,[498,70,675,214]),'3');
  assertCalligraphy(inArea(immediate,[878,115,951,218]),'5');
  assert.equal(f.calls.length,0);
  f.field('finish').click();
  const call=f.calls.at(-1);
  assert.equal(call.request.mode,'visual-ink');
  assert.equal(call.request.strokes.length,formula.length);
  call.resolve({kind:'ink',characters:[
   {text:'2',strokeIndices:[0]},{text:'2',strokeIndices:[1]},{text:'2',strokeIndices:[3]},
   {text:'3',strokeIndices:[6]},{text:'4',strokeIndices:[8]},{text:'3',strokeIndices:[11]},{text:'5',strokeIndices:[12]}
  ]});await settle();
  const visible=f.read();
  for(const region of [[24,35,160,228],[165,45,345,240],[172,296,344,396],[498,70,675,214],
   [493,250,671,350],[820,115,953,248]])assert(inArea(visible,region).length);
  assertCalligraphy(inArea(visible,[165,45,345,240]),'2');
  assertCalligraphy(inArea(visible,[498,70,675,214]),'3');
  assert.deepEqual(inArea(visible,[360,235,453,318]),plus);
  assertShared(f,visible);
 }finally{f.close();}
});

test('a connected word is redrawn within its written bounds, survives a new stroke and ignores a stale reading',async()=>{
 const f=board();
 try{
  f.trace(cursiveA);
  assertAuthoredShape(f.read(),[cursiveA]);
  assert.equal(f.calls.length,0);
  // The separate 'a' is clear locally. Request a second opinion, then start a word.
  f.field('finish').click();
  const first=f.calls.at(-1);
  f.trace(cursiveWord);
  assert(first.request.signal.aborted);
  const awaiting=f.read();
  first.resolve({kind:'ink',characters:[{text:'erro',strokeIndices:[0]}]});await settle();
  assert.deepEqual(f.read(),awaiting);
  f.field('finish').click();
  const full=f.calls.at(-1);assert.notEqual(full,first);
  assert.equal(full.request.mode,'visual-ink');
  full.resolve({...cursiveReading(1),characters:[{text:'a',strokeIndices:[0]}]});await settle();
  const after=f.read(),word=inArea(after,[63,9,171,64]);
  assert(word.length>0);
  assertAuthoredShape(word,[cursiveWord]);
  assert.notDeepEqual(word,[cursiveWord],'confirmed cursive should be refined in the original hand');
  const originalBox=box([cursiveWord]),wordBox=box(word);
  for(let i=0;i<4;i++)assert(Math.abs(wordBox[i]-originalBox[i])<=2.5);
  f.event('pointerdown',[300,104]);const during=f.read();
  assert.deepEqual(inArea(during,[63,9,171,64]),word);
  f.event('pointerup',[309,108]);
  const final=f.read();assert.deepEqual(inArea(final,[63,9,171,64]),word);
  assertShared(f,final);
 }finally{f.close();}
});

test('the accent, cedilla and connected letters stay together after the recognition of a multi-stroke word',async()=>{
 const f=board();
 try{
  accented.forEach(path=>f.trace(path));
  const request=f.reviewNow();
  assert.equal(request.request.mode,'visual-ink');
  request.resolve(cursiveReading(0,1,2));await settle();
  const adjusted=f.read();assertAuthoredShape(adjusted,accented);
  const originalBox=box(accented),newBox=box(adjusted);
  for(let i=0;i<4;i++)assert(Math.abs(newBox[i]-originalBox[i])<1);
  f.field('compare').click();assert.deepEqual(f.read(),accented);
  f.field('compare').click();assert.deepEqual(f.read(),adjusted);
  f.event('pointerdown',[300,102]);assert.deepEqual(inArea(f.read(),[60,33,158,70]),adjusted);
  f.event('pointerup',[310,109]);const final=f.read();
  assert.deepEqual(inArea(final,[60,33,158,70]),adjusted);
  assertShared(f,final);
 }finally{f.close();}
});

test('revisão sem rótulos arredonda a palavra no quadro do professor e transmite a geometria nova',async()=>{
 const f=board({live:true});
 try{
  f.trace(cursiveWord);const local=f.read();
  f.reviewNow().resolve({kind:'ink',characters:[],cursiveGroups:[],keepStrokeIndices:[0]});
  await settle();
  const reviewed=f.read();assert.notDeepEqual(reviewed,local);
  assertAuthoredShape(reviewed,[cursiveWord]);
  assert.match(f.field('status').textContent,/ajustadas/);
  assertShared(f,reviewed);
 }finally{f.close();}
});
test('uma reta já alinhada não é anunciada como nova correção',async()=>{
 const f=board({live:true});
 try{
  f.trace([[40,60],[100,60]]);const original=f.read();
  f.field('finish').click();f.calls[0].resolve({kind:'ink',keepStrokeIndices:[0]});
  await settle();assert.deepEqual(f.read(),original);
  assert.match(f.field('status').textContent,/Nenhuma alteração visível/);
 }finally{f.close();}
});
test('a leitura da palavra desenha todas as letras do modelo, e o professor pode corrigir a leitura',async()=>{
 const f=board({live:true});
 try{
  f.trace(cursiveWord);
  f.reviewNow().resolve({kind:'ink',cursiveGroups:[{reading:'Manaus',strokeIndices:[0]}],keepStrokeIndices:[]});
  await settle();
  const expected=renderHandwriting('Manaus',[cursiveWord]);
  assert.deepEqual(f.read(),expected);
  assert.deepEqual(box(expected),box([cursiveWord]));
  f.field('compare').click();assert.deepEqual(f.read(),[cursiveWord]);f.field('compare').click();
  assert.equal(f.field('word-editor').hidden,false);
  f.field('word-input').value='manhã';f.field('word-apply').click();
  const corrected=renderHandwriting('manhã',[cursiveWord]);assert.deepEqual(f.read(),corrected);
  assertShared(f,corrected);
 }finally{f.close();}
});
test('letras de forma lidas pela API também aparecem no modelo de caligrafia',async()=>{
 const paths=[[[1,1],[1,51]],[[1,1],[24,1]],[[1,25],[19,25]],[[1,51],[24,51]],
  [[35,1],[35,51]],[[35,51],[59,51]],[[59,51],[59,1]]];
 const f=board();
 try{
  paths.forEach(p=>f.trace(p));f.field('finish').click();
  f.calls[0].resolve({kind:'ink',cursiveGroups:[{reading:'EU',strokeIndices:paths.map((_,i)=>i)}]});
  await settle();assert.deepEqual(f.read(),renderHandwriting('EU',paths));
 }finally{f.close();}
});
test('o professor consegue redesenhar a palavra mesmo sem resposta da API',()=>{
 const f=board();
 try{
  f.trace(cursiveWord);f.field('word-input').value='ação';f.field('word-apply').click();
  const expected=renderHandwriting('ação',[cursiveWord]);assert.deepEqual(f.read(),expected);assertShared(f,expected);
 }finally{f.close();}
});
test('uma palavra inventada pelo serviço não muda o desenho ou a leitura mostrada à turma',async()=>{
 const clean=board(),invented=board();
 try{
  for(const f of [clean,invented])f.trace(cursiveWord);
  clean.reviewNow().resolve(cursiveReading(0));
  invented.reviewNow().resolve({...cursiveReading(0),characters:[{text:'Manaus',strokeIndices:[0]}]});
  await settle();
  const displayed=clean.read();
  const refined=fitVisualInk(null,[cursiveWord],null,{kind:'cursive'});
  assert.notDeepEqual(refined,[cursiveWord]);
  assert.deepEqual(displayed,refined,'a group identified as cursive should receive its visual treatment');
  assertAuthoredShape(displayed,[cursiveWord]);
  assert.deepEqual(invented.read(),displayed);
  assert(!/Manaus/i.test(invented.field('status').textContent));
  assertShared(invented,displayed);
 }finally{clean.close();invented.close();}
});

test('o automático ajeita um A em duas partes e permite trocar de modo sem perder o original',()=>{
 const f=board({live:true});
 const mode=f.field('strength');
 const change=value=>{mode.value=value;mode.dispatchEvent(new mode.ownerDocument.defaultView.Event('change'));};
 try{
  assert.equal(mode.value,'smart');
  const original=[[[0,55],[10,26],[19,2],[23,1],[31,24],[40,53]],[[10,32],[21,34],[34,32]]];
  for(const p of original)f.trace(p);
  const adjusted=f.read();assert.equal(adjusted.length,2);
  assert.equal(adjusted[1][0][1],adjusted[1].at(-1)[1]);
  assert.notDeepEqual(adjusted,original);assert.equal(f.timers.size,0);
  const shared=f.updates.at(-1).action;
  for(const value of ['soft','drawing']){
   change(value);assert.notDeepEqual(f.read(),adjusted);assert.equal(f.timers.size,0);
   assert(f.field('finish').hidden);assert.equal(f.mounted.captureDraft().mode,value);
  }
  change('smart');assert.deepEqual(f.read(),adjusted);
  assert.deepEqual(f.updates.at(-1).action,shared);
  f.field('compare').click();assert.deepEqual(f.read(),original);
  f.field('compare').click();f.field('apply').click();
  assert.deepEqual(f.actions,[shared]);assert.equal(f.calls.length,0);
 }finally{f.close();}
});

test('desenho livre descarta uma revisão em andamento e preserva o desenho ao restaurar a folha',async()=>{
 const f=board({live:true});
 try{
  f.trace(cursiveWord);const call=f.reviewNow(),mode=f.field('strength');
  mode.value='drawing';mode.dispatchEvent(new mode.ownerDocument.defaultView.Event('change'));
  assert(call.request.signal.aborted);const drawn=f.read();
  call.resolve(cursiveReading(0));await settle();
  assert.deepEqual(f.read(),drawn);assert.equal(f.timers.size,0);
  const draft=f.mounted.captureDraft();f.mounted.clear();
  mode.value='smart';f.mounted.restoreDraft(draft);
  assert.equal(mode.value,'drawing');assert.deepEqual(f.read(),drawn);
  assert.deepEqual(f.updates.at(-1).action,draft.action);
 }finally{f.close();}
});
