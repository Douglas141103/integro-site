import test from 'node:test';
import assert from 'node:assert/strict';
import {inflateSync} from 'node:zlib';
import {InkRecognitionError,validateInkPayload,recognizeInk} from '../supabase/functions/online-ink-recognize/recognizer.mjs';

const bar=[[100,450],[300,451],[550,448]];
const upper=[[240,300],[270,230],[270,370]];
const lower=[[230,590],[300,560],[240,680],[320,680]];
const fraction={strokes:[upper,bar,lower]};
const line={strokes:[[[10,10],[200,100]]]};
const uncertain={kind:'uncertain',shape:null,barIndex:null};
const ink={kind:'ink',shape:null,barIndex:null};
const fractionResult={kind:'fraction',shape:null,barIndex:1};
function completion(value,overrides={}){
 return Response.json({choices:[{message:{content:JSON.stringify(value)},finish_reason:'stop',...overrides}]});
}
function run(payload,result){
 return recognizeInk(payload,{apiKey:'test',fetchImpl:async()=>completion(result)});
}
function status(expected){return error=>error instanceof InkRecognitionError&&error.status===expected;}

test('input accepts only a bounded sequence of normalised pen strokes and preserves path indices',()=>{
 assert.equal(validateInkPayload(fraction),fraction.strokes);
 for(const bad of [null,[],{}, {strokes:[]},{strokes:[[]]}, {strokes:[1]}, {strokes:[[[0,0,0]]]},
  {strokes:[[[0.25,0]]]}, {strokes:[[[1001,0]]]}, {strokes:[[[NaN,1]]]}, {...line,image:'data:image/png;base64,AF=='},
  {...line,prompt:'texto'}, {image:'https://invalid.example'}])assert.throws(()=>validateInkPayload(bad),status(400));
 const points=Array.from({length:4096},()=>[10,20]);
 assert.equal(validateInkPayload({strokes:[points]})[0].length,4096);
 assert.throws(()=>validateInkPayload({strokes:[points,[[0,0]]]}),status(413));
 assert.equal(validateInkPayload({strokes:Array.from({length:96},()=>[[5,7]])}).length,96);
 assert.throws(()=>validateInkPayload({strokes:Array.from({length:97},()=>[[5,7]])}),status(413));
});

function pixelsFromPng(dataUrl){
 const png=Buffer.from(dataUrl.split(',')[1],'base64');
 assert.deepEqual([...png.subarray(0,8)],[137,80,78,71,13,10,26,10]);
 const chunks=new Map();
 for(let offset=8;offset<png.length;){
  const n=png.readUInt32BE(offset),name=png.toString('ascii',offset+4,offset+8);
  chunks.set(name,png.subarray(offset+8,offset+8+n));offset+=12+n;
 }
 assert.deepEqual([...chunks.keys()],['IHDR','IDAT','IEND']);
 const header=chunks.get('IHDR'),w=header.readUInt32BE(0),h=header.readUInt32BE(4);
 assert.equal(header[8],1);assert.equal(header[9],0);
 const data=inflateSync(chunks.get('IDAT')),stride=1+Math.ceil(w/8);
 assert.equal(data.length,stride*h);
 const black=(x,y)=>(data[y*stride+1+(x>>3)]&(128>>(x&7)))===0;
 for(let y=0;y<h;y++)assert.equal(data[y*stride],0);
 return {w,h,black};
}
test('request contains a deterministic cropped monochrome PNG and strict structure-only schema',async()=>{
 const images=[];
 const fetchImpl=async(url,init)=>{
  assert.equal(url,'https://api.openai.com/v1/chat/completions');
  assert.equal(init.method,'POST');assert.equal(init.redirect,'error');assert.equal(init.headers.Authorization,'Bearer test');
  const body=JSON.parse(init.body);
  assert.equal(body.model,'gpt-6-luna');assert.equal(body.reasoning_effort,'none');assert.equal(body.store,false);
  assert.equal(body.response_format.type,'json_schema');assert.equal(body.response_format.json_schema.strict,true);
  assert.deepEqual(body.response_format.json_schema.schema.required,['kind','shape','barIndex']);
  assert.equal(body.messages.length,2);
  const parts=body.messages[1].content;
  assert.equal(parts.length,2);assert.equal(parts[1].type,'image_url');
  assert(!init.body.includes('"strokes"'));assert(!init.body.includes('Bearer test'));
  images.push(parts[1].image_url.url);
  return completion({kind:'shape',shape:'line',barIndex:null});
 };
 const horizontal={strokes:[[[0,400],[900,400]]]};
 for(let i=0;i<2;i++)await recognizeInk(horizontal,{apiKey:'test',fetchImpl});
 assert.equal(images[0],images[1]);
 const {w,h,black}=pixelsFromPng(images[0]);assert(w>h*4);assert(w<=564&&h<=346);
 assert(black(Math.floor(w/2),Math.round((h-1)/2)));assert(!black(0,0));assert(!black(w-1,h-1));
});
test('fraction keeps the original zero-based index after translation, reversed drawing and stroke reordering',async()=>{
 assert.deepEqual(await run(fraction,fractionResult),fractionResult);
 const moved={strokes:[bar.toReversed(),upper,lower].map(stroke=>stroke.map(([x,y])=>[x+20,y+10]))};
 const result={kind:'fraction',shape:null,barIndex:0};
 assert.deepEqual(await run(moved,result),result);
});
test('ambiguous bars, missing regions or wrong indices preserve the ink',async()=>{
 const badCases=[
  [{strokes:[bar,lower]},{...fractionResult,barIndex:0}],
  [{strokes:[upper,bar,upper]},fractionResult],
  [{strokes:[upper,bar,lower.map(([x,y])=>[x+580,y])]},fractionResult],
  [{strokes:[upper,bar,bar.map(([x,y])=>[x,y+6]),lower]},fractionResult],
  [{strokes:[...fraction.strokes,[[800,10],[810,20]]]}, {...fractionResult,barIndex:'1'}]
 ];
 for(const [payload,result] of badCases)assert.deepEqual(await run(payload,result),uncertain);
});
test('the server normalises classifications and never returns invented text or inconsistent metadata',async()=>{
 assert.deepEqual(await run(fraction,ink),fractionResult);
 const drawing={strokes:[[[0,0],[200,10],[200,200],[0,200],[0,0]]]};
 for(const shape of ['circle','square','rectangle','triangle','line']){
  const value={kind:'shape',shape,barIndex:null};
  assert.deepEqual(await run(drawing,value),value);
 }
 for(const bogus of [{...ink,text:'1/2'}, {...ink,shape:'circle'}, {...ink,barIndex:0}, {kind:'text',text:'2'},
  {kind:'shape',shape:'star',barIndex:null},{kind:'uncertain',shape:null,barIndex:0},null]){
  assert.deepEqual(await run(line,bogus),uncertain);
 }
 assert.deepEqual(await run({strokes:[[[0,0]]]}, {kind:'shape',shape:'line',barIndex:null}),uncertain);
});
test('a plainly separated seven over four uses the dividing stroke, including when the model is uncertain',async()=>{
 const example={strokes:[[[604,91],[641,91]],[[641,91],[618,132]],[[585,149],[656,149]],
  [[603,169],[599,194]],[[599,194],[639,194]],[[629,166],[629,215]]]};
 for(const guess of [uncertain,ink,{kind:'fraction',shape:null,barIndex:1},{kind:'shape',shape:'line',barIndex:null}]){
  assert.deepEqual(await run(example,guess),{kind:'fraction',shape:null,barIndex:2});
 }
 const equality={strokes:[[[200,100],[300,100]],[[200,130],[300,130]],[[200,160],[300,160]]]};
 assert.deepEqual(await run(equality,uncertain),uncertain);
});
test('errors, refusal and timeout cannot reveal upstream details',async()=>{
 let calls=0;
 await assert.rejects(recognizeInk(line,{apiKey:'',fetchImpl:()=>{calls++;}}),status(503));assert.equal(calls,0);
 for(const [upstream,expected] of [[401,503],[403,503],[429,429],[503,502],[504,504]]){
  await assert.rejects(recognizeInk(line,{apiKey:'test',fetchImpl:async()=>new Response('private upstream error',{status:upstream})}),
   err=>status(expected)(err)&&!err.message.includes('private'));
 }
 await assert.rejects(recognizeInk(line,{apiKey:'test',fetchImpl:async()=>new Response('non-JSON')}),status(502));
 await assert.rejects(recognizeInk(line,{apiKey:'test',fetchImpl:async()=>completion(ink,{finish_reason:'length'})}),status(502));
 assert.deepEqual(await recognizeInk(line,{apiKey:'test',fetchImpl:async()=>completion(null,{message:{refusal:'private refusal'}})}),uncertain);
 const fetchUntilAbort=(_url,{signal})=>new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(new Error('aborted')),{once:true}));
 await assert.rejects(recognizeInk(line,{apiKey:'test',fetchImpl:fetchUntilAbort,timeoutMs:5}),status(504));
 const controller=new AbortController();controller.abort();
 await assert.rejects(recognizeInk(line,{apiKey:'test',signal:controller.signal,fetchImpl:()=>{throw Error('unexpected call');}}),status(408));
});
test('unusually dense scribbles are retained without sending data to the model',async()=>{
 const scribble={strokes:[Array.from({length:4096},(_,i)=>[i%2?1000:0,i%2?500:0])]};
 const result=await recognizeInk(scribble,{apiKey:'test',fetchImpl:()=>{throw Error('should remain local');}});
 assert.deepEqual(result,uncertain);
});

// Layout from the photographed board, in its original 466 by 344 coordinate system.
const handwrittenSum=[
 [[160,71],[126,137],[169,128]],[[158,96],[147,160]],
 [[74,194],[103,187],[156,175],[199,165]],
 [[155,216],[118,219],[114,243],[135,232],[149,239],[151,251],[139,262],[115,266]],
 [[209,164],[232,164],[256,162]],[[229,145],[226,164],[220,186]],
 [[301,116],[314,111],[331,113],[328,124],[311,130],[324,130],[333,139],[328,150],[305,153]],
 [[290,168],[317,163],[344,159],[366,154]],
 [[310,191],[330,194],[338,203],[331,216],[309,230],[278,246],[270,258],[274,271],[293,277],[314,266],[319,253],[309,239],[292,221],[290,204],[299,193],[310,191]]
];
async function withoutVision(strokes){
 let calls=0;
 const value=await recognizeInk({strokes},{apiKey:'',fetchImpl:()=>{calls++;throw Error('unexpected vision request');}});
 assert.equal(calls,0);return value;
}
test('a handwritten sum keeps both inclined fraction bars and the central plus, instantly, in the original index space',async()=>{
 const original=structuredClone(handwrittenSum);
 assert.deepEqual(await withoutVision(handwrittenSum),{kind:'fraction',shape:null,barIndex:2,barIndices:[2,7],plusPairs:[[4,5]]});
 assert.deepEqual(handwrittenSum,original);
 const perm=[8,5,1,6,3,7,4,0,2];
 const shuffled=perm.map(i=>handwrittenSum[i].toReversed().map(([x,y])=>[2*x+13,2*y+7]));
 const i=old=>perm.indexOf(old);
 assert.deepEqual(await withoutVision(shuffled),{kind:'fraction',shape:null,barIndex:i(2),barIndices:[i(2),i(7)],plusPairs:[[i(4),i(5)]]});
});
test('single fractions retain the old response shape and a centered plus is recognised without the service',async()=>{
 assert.deepEqual(await withoutVision(fraction.strokes),fractionResult);
 assert.deepEqual(await withoutVision([handwrittenSum[5],handwrittenSum[4]]),{...ink,plusPairs:[[1,0]]});
 const two=handwrittenSum.filter((_,i)=>i!==4&&i!==5);
 assert.deepEqual(await withoutVision(two),{kind:'fraction',shape:null,barIndex:2,barIndices:[2,5],plusPairs:[]});
});
test('an off-center crossing, an unaligned row or extra writing cannot become a compound expression from a model guess',async()=>{
 for(const strokes of [
  [[[100,130],[160,130]],[[105,130],[105,175]]],
  handwrittenSum.map((st,i)=>i>5?st.map(([x,y])=>[x,y+130]):st),
  [...handwrittenSum,[[400,280],[405,270],[415,281]]]
 ]){
  let calls=0;
  const result=await recognizeInk({strokes},{apiKey:'test',fetchImpl:async()=>{calls++;return completion({...fractionResult,barIndices:[1,3],plusPairs:[[0,2]]});}});
  assert.equal(calls,1);assert.deepEqual(result,uncertain);
 }
});
