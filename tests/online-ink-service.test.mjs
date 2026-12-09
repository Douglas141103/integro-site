import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareInkStrokes,recognizeRoomInk} from '../aulas-online/ink-service.mjs';

const room={self:{isTeacher:true},context:{lesson_id:'lesson',member_id:'teacher',client_id:'device',other:'omit'}};
const strokes=[[[210,120],[220,122]],[[200,137],[225,138],[250,137]],[[212,150],[225,160]]];
test('recognition sends only current strokes, scaled equally on both axes with intact stroke order',async()=>{
 const signal=new AbortController().signal,expected={kind:'fraction',shape:null,barIndex:1};
 let calls=0;
 const functions={async invoke(name,{body,signal:received}){
  calls++;assert.equal(name,'online-ink-recognize');assert.equal(received,signal);
  assert.deepEqual(Object.keys(body).sort(),['client_id','lesson_id','member_id','request_id','strokes']);
  assert.deepEqual(body.strokes,[[[200,0],[400,40]],[[0,340],[500,360],[1000,340]],[[240,600],[500,800]]]);
  assert.equal(body.member_id,'teacher');assert.match(body.request_id,/^[a-f0-9-]{36}$/);
  return {data:expected};
 }};
 assert.deepEqual(await recognizeRoomInk({functions},room,{strokes,signal}),expected);
 assert.deepEqual(strokes[0][0],[210,120]);assert.equal(calls,1);
 assert.deepEqual(prepareInkStrokes([[[30,40]]]),[[[0,0]]]);
});
test('preserva a causa e o intervalo de espera recebidos por HTTP',async()=>{
 const message='Limite temporário de revisões do professor atingido.';
 const db={functions:{invoke:async()=>({error:{context:Response.json({error:message,retryAfterSeconds:22},{status:429})}})}};
 await assert.rejects(recognizeRoomInk(db,room,{strokes}),e=>e.message===message&&e.retryAfterSeconds===22);
});
test('closed rooms, student requests and cancelled drafts never call the recognition service',async()=>{
 const db={functions:{invoke(){assert.fail('unexpected invocation');}}};
 await assert.rejects(recognizeRoomInk(db,{...room,closed:true},{strokes}),/professor/);
 await assert.rejects(recognizeRoomInk(db,{...room,self:{isTeacher:false}},{strokes}),/professor/);
 await assert.rejects(recognizeRoomInk(db,room,{strokes,signal:AbortSignal.abort()}),{name:'AbortError'});
 assert.throws(()=>prepareInkStrokes([[[Infinity,1]]]),/inválido/);
});
test('o modo caligrafia remete os vetores e aceita somente grupos com índices distintos e válidos',async()=>{
 const functions={async invoke(_name,{body}){
  assert.equal(body.mode,'handwriting');
  return {data:{kind:'ink',characters:[
   {text:'ação',strokeIndices:[1,0]},{text:'x',strokeIndices:[0]},
   {text:'erro',strokeIndices:[18]},{text:'3+2',strokeIndices:[2]}
  ]}};
 }};
 const result=await recognizeRoomInk({functions},room,{strokes:[...strokes,[[60,35]]],mode:'handwriting'});
 assert.deepEqual(result.characters,[{text:'ação',strokeIndices:[0,1]}]);
});

test('visual mode sends vectors and applies explicit preservation and independent cursive regions',async()=>{
 const paths=[...strokes,[[62,35]],[[88,30]],[[93,36]]];
 const functions={async invoke(_name,{body}){
  assert.equal(body.mode,'visual-ink');
  return {data:{kind:'ink',characters:[{text:'7',strokeIndices:[0]},{text:'2',strokeIndices:[1]},
   {text:'cidade',strokeIndices:[3]},{text:'6',strokeIndices:[4]}],
   cursiveGroups:[{text:'ignored',strokeIndices:[3,2]}],keepStrokeIndices:[4,1]}};
 }};
 assert.deepEqual(await recognizeRoomInk({functions},room,{strokes:paths,mode:'visual-ink'}),{
  kind:'ink',shape:null,barIndex:null,characters:[{text:'7',strokeIndices:[0]}],
  cursiveGroups:[{strokeIndices:[2,3]}],keepStrokeIndices:[4,1]});
});
test('visual mode rejects conflicting labels and ignores glyph proposals on uncertain or shape replies',async()=>{
 const characters=[{text:'2',strokeIndices:[0]},{text:'9',strokeIndices:[0,1]}];
 const run=kind=>recognizeRoomInk({functions:{invoke:async()=>({data:{kind,characters,cursiveGroups:[],keepStrokeIndices:[2]}})}},
  room,{strokes,mode:'visual-ink'});
 const ink=await run('ink');
 assert.deepEqual(ink.characters,[]);assert.deepEqual(new Set(ink.keepStrokeIndices),new Set([0,1,2]));
 for(const kind of ['shape','uncertain']){
  const result=await run(kind);assert.deepEqual(result.characters,[]);assert.deepEqual(result.keepStrokeIndices,[2]);
 }
});
