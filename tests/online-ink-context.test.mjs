import assert from 'node:assert/strict';
import test from 'node:test';
import {previousBoardInk} from '../aulas-online/collaboration.mjs';
import {recognizeRoomInk} from '../aulas-online/ink-service.mjs';
import {recognizeInk,validateInkPayload} from '../supabase/functions/online-ink-recognize/recognizer.mjs';

test('board uses current teacher vectors only and cuts off history covered by an eraser',()=>{
 const event=(author,color)=>({author,action:{type:'draw',color,points:[[0,.25],[.5,.5]]}});
 const board=[event('p','red'),event('s','#ffffff'),event('p','blue'),event('s','red')];
 const get=()=>previousBoardInk(board,'p',100,80);
 assert.deepEqual(get(),[[[0,20],[50,40]]]);
 board.splice(2,1);assert.deepEqual(get(),[]);
});
test('teacher service passes neighboring ink on the target scale and model receives a separate spatial overview',async()=>{
 const strokes=[[[50,70],[58,65],[65,71],[60,80],[54,83],[64,86],[66,95],[50,100]]];
 const contextStrokes=[[[45,60],[67,59]],[[40,45],[55,45],[56,52]],[[600,700]]];
 const room={self:{isTeacher:true},context:{}};
 const db={functions:{invoke:async(_name,{body})=>{
  assert.equal(body.contextStrokes.length,2);
  assert.deepEqual(body.strokes[0][0],[0,143]);assert(body.contextStrokes[0][0][1]<0);
  const data=await recognizeInk({strokes:body.strokes,mode:body.mode,contextStrokes:body.contextStrokes},{apiKey:'test',
   fetchImpl:async(_url,init)=>{
    const parts=JSON.parse(init.body).messages[1].content;
    assert.equal(parts.filter(p=>p.type==='image_url').length,2);
    assert.match(parts.map(p=>p.text).join(' '),/V0 acima V1 abaixo T0/);
    return Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify({regions:[{role:'glyph',glyph:'3',strokeIndices:[1]}]})}}]});
   }});
  return {data};
 }}};
 const result=await recognizeRoomInk(db,room,{strokes,contextStrokes,mode:'visual-ink'});
 assert.deepEqual(result.characters,[]);assert.deepEqual(result.keepStrokeIndices,[0]);
});
test('context cannot extend target indices or exceed vicinity, point or mode limits',()=>{
 const strokes=[[[0,0],[1000,1000]]];
 for(const context of [Array(13).fill([[0,0]]),[Array(385).fill([0,0])],[[[-1501,1]]]])
  assert.throws(()=>validateInkPayload({mode:'visual-ink',strokes,contextStrokes:context}));
 assert.throws(()=>validateInkPayload({mode:'handwriting',strokes,contextStrokes:[]}));
 assert.deepEqual(validateInkPayload({strokes}),strokes);
});
