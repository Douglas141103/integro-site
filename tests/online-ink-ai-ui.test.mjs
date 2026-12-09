import assert from 'node:assert/strict';
import test from 'node:test';
import {JSDOM} from 'jsdom';
import {limitInkPoints,tidyInk,mountInkApi} from '../aulas-online/ink-api.mjs';

const bounds=points=>[Math.min(...points.map(p=>p[0])),Math.min(...points.map(p=>p[1])),Math.max(...points.map(p=>p[0])),Math.max(...points.map(p=>p[1]))];
const fraction=[
 [[29,18],[32,15],[41,14],[46,18],[45,22],[41,25],[38,26],[43,27],[47,30],[47,35],[42,39],[36,39]],
 [[19,48],[28,49],[38,47],[51,48],[59,49],[70,48]],
 [[46,61],[37,70],[30,76],[35,77],[45,76],[52,77]],[[47,59],[46,67],[45,81],[45,87]]
];
const tick=()=>new Promise(r=>setTimeout(r,0));
test('fração conserva dimensões e altura dos dígitos e realinha cada grupo dentro da mesma barra',()=>{
 const adjusted=tidyInk(fraction,{kind:'fraction',barIndex:1},true);
 assert.equal(adjusted.length,fraction.length);assert.equal(adjusted[1].length,2);
 for(const group of [[0],[2,3]]){
  const before=bounds(group.flatMap(i=>fraction[i])),after=bounds(group.flatMap(i=>adjusted[i]));
  const dx=after[0]-before[0],bar=bounds(adjusted[1]),center=(bar[0]+bar[2])/2;
  assert(Math.abs(dx)<=.15*(bar[2]-bar[0]));
  assert(Math.abs((after[0]+after[2])/2-center)<=Math.abs((before[0]+before[2])/2-center)+1e-6);
  for(const i of group){
   const original=bounds(fraction[i]),moved=bounds(adjusted[i]);
   for(const edge of [0,2])assert(Math.abs(moved[edge]-original[edge]-dx)<1e-6);
   for(const edge of [1,3])assert(Math.abs(moved[edge]-original[edge])<1e-6);
  }
 }
 assert(bounds(adjusted[0])[3]<bounds(adjusted[1])[1]);assert(bounds(adjusted[1])[3]<bounds(adjusted[2])[1]);
 assert.deepEqual(tidyInk(fraction,{kind:'fraction',barIndex:20}),tidyInk(fraction,null));
 const exponent=[[[110,80],[130,101]],[[145,39],[151,31],[158,33],[159,39],[150,49],[161,49]]];
 assert.deepEqual(tidyInk(exponent,{kind:'ink'}).map(bounds),exponent.map(bounds));
});
test('forma regularizada mantém caixa e rotação; múltiplos traços mantêm sua separação',()=>{
 const a=.43,c=Math.cos(a),s=Math.sin(a);
 const square=[[-30,-29],[3,-30],[28,-29],[29,0],[30,30],[0,29],[-30,30],[-29,1],[-30,-29]].map(([x,y])=>[81+x*c-y*s,70+x*s+y*c]);
 const corrected=tidyInk([square],{kind:'shape',shape:'square'})[0];assert.equal(corrected.length,5);
 const before=bounds(square),after=bounds(corrected);
 for(const axis of [0,1])assert(Math.abs((before[axis]+before[axis+2])-(after[axis]+after[axis+2]))<1e-6);
 assert(after.every((n,i)=>Math.abs(n-before[i])<1));
 const sides=corrected.slice(1).map((p,i)=>Math.hypot(p[0]-corrected[i][0],p[1]-corrected[i][1]));
 assert(Math.max(...sides)-Math.min(...sides)<1e-6);
 const angles=corrected.slice(1).map((p,i)=>Math.atan2(p[1]-corrected[i][1],p[0]-corrected[i][0]));
 assert(angles.every(v=>Math.abs(Math.sin(2*v))>.5));
 const compound=[square,[[180,20],[187,27]]];
 assert.equal(tidyInk(compound,{kind:'shape',shape:'square'}).length,2);
 const triangle=[[[10,30],[30,4],[54,33],[10,30]]];
 assert.equal(tidyInk(triangle,{kind:'shape',shape:'triangle'})[0].length,4);
});
test('a redução respeita o limite total sem perder traços, extremos ou pontos de início e fim',()=>{
 const paths=Array.from({length:96},(_,n)=>Array.from({length:103},(_,i)=>[n+i,20+Math.sin(i*.15+n)*8]));
 const limited=limitInkPoints(paths);assert.equal(limited.flat().length,4096);assert.equal(limited.length,96);
 limited.forEach((p,i)=>{assert.deepEqual(bounds(p),bounds(paths[i]));assert.deepEqual(p[0],paths[i][0]);assert.deepEqual(p.at(-1),paths[i].at(-1));});
 assert.equal(limitInkPoints([paths[0]])[0].length,103);
});
function fixture(recognize,publish=()=>true){
 const dom=new JSDOM('<section></section><div><canvas width="1200" height="720"></canvas></div>',{pretendToBeVisual:true});
 const win=dom.window,doc=win.document,panel=doc.querySelector('section'),canvas=doc.querySelector('canvas');
 let drawFrame,shown=[],path;
 win.requestAnimationFrame=fn=>{drawFrame=fn;return 1;};
 win.cancelAnimationFrame=()=>{drawFrame=null;};
 const ctx={clearRect(){shown=[];},beginPath(){path=[];},moveTo(x,y){path.push([x,y]);},lineTo(x,y){path.push([x,y]);},
  quadraticCurveTo(x,y,endX,endY){path.push([endX,endY]);},stroke(){shown.push(path);}};
 win.HTMLCanvasElement.prototype.getContext=()=>ctx;
 canvas.getBoundingClientRect=()=>({left:0,top:0,width:1200,height:720});
 const mounted=mountInkApi({panel,canvas,surface:canvas.parentElement,canWrite:()=>true,color:()=>'#111111',width:()=>4,publish,recognize});
 mounted.update(true,true);
 const field=name=>panel.querySelector('[data-ai="'+name+'"]');
 function trace(points){
  points.forEach(([x,y],i)=>{const name=!i?'pointerdown':i===points.length-1?'pointerup':'pointermove';
   const e=new win.MouseEvent(name,{button:0,clientX:x,clientY:y,bubbles:true});Object.defineProperty(e,'pointerId',{value:1});canvas.dispatchEvent(e);});
 }
 return {trace,field,mounted,canvas,win,visible:()=>shown,paint(){const fn=drawFrame;drawFrame=null;fn?.();return shown;},close(){mounted.dispose();dom.window.close();}};
}
test('the local canvas immediately levels both bars and keeps them level while writing the next stroke',()=>{
 const shared=[];const f=fixture(()=>new Promise(()=>{}),a=>{shared.push(a);return true;});
 try{
  for(const points of [
   [[143,74],[127,112],[144,121],[165,91],[156,142],[164,159]],
   [[74,194],[102,186],[131,182],[171,174],[199,165]],
   [[153,217],[123,216],[118,238],[141,234],[152,242],[147,255],[134,265],[116,259]],
   [[209,164],[230,163],[255,162]],[[229,145],[228,165],[220,186]],
   [[301,113],[318,112],[323,119],[309,130],[329,126],[333,134],[317,151],[306,146]],
   [[291,167],[303,159],[329,160],[348,157],[367,155]],
   [[306,222],[293,213],[301,199],[319,192],[327,198],[316,215],[295,236],[272,264],[282,275],[305,269],[333,243],[325,233],[306,222]]
  ]) f.trace(points);
  const displayed=f.visible();assert.equal(displayed.length,8);
  for(const i of [1,6]){assert.equal(displayed[i].length,2);assert.equal(displayed[i][0][1],displayed[i][1][1]);}
  assert.equal(displayed[3][0][1],displayed[3][1][1]);assert.equal(displayed[4][0][0],displayed[4][1][0]);
  assert.equal(f.field('apply').disabled,false);assert.equal(shared.length,0);
  const down=new f.win.MouseEvent('pointerdown',{button:0,clientX:410,clientY:150});Object.defineProperty(down,'pointerId',{value:1});f.canvas.dispatchEvent(down);
  assert.deepEqual(f.paint().slice(0,8),displayed);
  const up=new f.win.MouseEvent('pointerup',{button:0,clientX:412,clientY:154});Object.defineProperty(up,'pointerId',{value:1});f.canvas.dispatchEvent(up);
  f.field('apply').click();const ink=shared[0].strokes;assert.equal(ink.length,9);assert.equal(ink[6][0][1],ink[6][1][1]);
 }finally{f.close();}
});
test('ignora a resposta desatualizada ao acrescentar a barra ou o denominador; compartilha somente depois da confirmação',async()=>{
 const calls=[],shared=[];
 const f=fixture(({strokes,signal})=>new Promise(resolve=>calls.push({strokes,signal,resolve})),a=>{shared.push(a);return true;});
 try{
  f.trace(fraction[0]);f.field('finish').click();assert.equal(calls.length,1);
  f.trace(fraction[1]);assert(calls[0].signal.aborted);calls[0].resolve({kind:'shape',shape:'circle'});await tick();
  f.trace(fraction[2]);f.trace(fraction[3]);f.field('finish').click();assert.equal(calls[1].strokes.length,4);
  calls[1].resolve({kind:'fraction',barIndex:1});await tick();assert.match(f.field('status').textContent,/Fração/);
  assert.equal(shared.length,0);f.field('apply').click();f.field('apply').click();assert.equal(shared.length,1);
  assert.equal(shared[0].type,'tidy-ink');assert.equal(shared[0].strokes.length,4);
  assert.equal(shared[0].strokes[1].length,2);assert(shared[0].strokes.flat().every(p=>p.every(x=>x>=0&&x<=1)));
 }finally{f.close();}
});
test('falha ou incerteza preserva traço longo e permite compartilhar o original ou a suavização local',async()=>{
 let attempt=0,rejectSend=true;const actions=[];
 const f=fixture(async()=>{if(attempt++===0)throw Error('offline');return {kind:'uncertain'};},a=>{if(rejectSend){rejectSend=false;return false;}actions.push(a);return true;});
 try{
  const many=Array.from({length:140},(_,i)=>[10+i*2,45+Math.sin(i*.09)*8]);f.trace(many);
  f.field('finish').click();await tick();assert.match(f.field('status').textContent,/suavização local/i);
  f.field('original').click();assert(!f.field('original').disabled);
  f.field('finish').click();await tick();assert.match(f.field('status').textContent,/dúvida/);
  f.field('compare').click();assert.equal(f.field('apply').textContent,'Compartilhar original');
  f.field('apply').click();assert.equal(actions[0].strokes[0].length,140);
  const saved=actions[0].strokes[0];assert(saved.every(([x,y],i)=>Math.abs(x-many[i][0]/1200)<1e-8&&Math.abs(y-many[i][1]/720)<1e-8));
  f.trace(fraction[0]);f.field('finish').click();await tick();f.field('apply').click();assert.equal(actions.length,2);
 }finally{f.close();}
});
