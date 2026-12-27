import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';
import {createHandler} from '../supabase/functions/online-translate/handler.mjs';
import {mountInterpreter} from '../aulas-online/interpreter.mjs';
import {route} from '../aulas-online/interpret-audio.mjs';
import {mountUsage} from '../portal/uso-api.mjs';
const delay=ms=>new Promise(done=>setTimeout(done,ms));
const settings={epoch:'x',host:'a',lang:'pt',mode:'full',choices:{b:'de',c:'de'}};
const teacher={isTeacher:true,member_id:'a'},student={isTeacher:false,member_id:'b'};
const pupil={isTeacher:false,id:'b',protocol:4},prof={isTeacher:true,id:'a',protocol:4};
test('routes depend on teacher, membership, mute and language',()=>{
 assert.equal(route(null,teacher,pupil,true),'');
 assert.equal(route(settings,teacher,pupil,true),'de');
 assert.equal(route(settings,teacher,{...pupil,micBlocked:true},true),'de');
 assert.equal(route(settings,teacher,{...pupil,micBlocked:true},false),'');
 assert.equal(route(settings,student,prof,true),'pt');
 assert.equal(route(settings,student,prof,false),'de');
 assert.equal(route(settings,student,pupil,true),'');
 assert.equal(route(settings,teacher,{...pupil,protocol:3},true),'');
 assert.equal(route(settings,teacher,{...pupil,id:'d'},true),'');
 assert.equal(route(settings,student,{...prof,id:'cohost'},false),'');
});
const id=crypto.randomUUID(),body={lesson_id:id,member_id:id,client_id:id,epoch:id,lang:'de',kind:'voice',offer:'v=0\r\nm=audio 9 test'};
function handler(allowed=true){
 const logs=[],mock=async(url,o)=>{
  logs.push([url.split('/').at(-1),o]);
  const json=Response.json;
  if(url.endsWith('user'))return json({id});
  if(url.endsWith('open'))return json(allowed?id:null);
  if(url.endsWith('result'))return json(true);
  if(url.endsWith('client_secrets'))return json({value:'TEMP'});
  if(url.endsWith('calls'))return new Response('v=0 answer');
  if(url.endsWith('completions'))return json({choices:[{message:{content:'{"lines":["Guten Tag"]}'}}],usage:{prompt_tokens:77,completion_tokens:13}});
  throw Error('unexpected');
 };
 const run=createHandler(key=>key,mock);
 return {logs,invoke:(data,origin='https://www.institutointegro.com.br')=>run(new Request('https://test/online-translate',{method:'POST',headers:{origin,authorization:'Bearer USER'},body:JSON.stringify(data)}))};
}
test('SDP exchange stays on server and is metered once',async()=>{
 const {logs,invoke}=handler();
 assert.deepEqual(await (await invoke(body)).json(),{ticket:id,answer:'v=0 answer'});
 assert.deepEqual(logs.map(x=>x[0]),['user','online_translate_open','client_secrets','calls','online_translate_result']);
 assert.equal(logs[3][1].headers.authorization,'Bearer TEMP');
 assert.equal(JSON.parse(logs[4][1].body).p_ok,true);
 const response=await invoke({...body,kind:'text',lines:['Bom dia']});
 assert.deepEqual(await response.json(),{lines:['Guten Tag']});
 const textRequest=JSON.parse(logs.findLast(x=>x[0]==='completions')[1].body);
 assert.equal(textRequest.model,'gpt-6-luna');assert.equal(textRequest.reasoning_effort,'none');
 assert.equal(textRequest.response_format.json_schema.strict,true);
 const board=await invoke({...body,kind:'board',image:'data:image/jpeg;base64,/9j/AAAA'});
 assert.deepEqual(await board.json(),{lines:['Guten Tag']});
 const boardRequest=JSON.parse(logs.findLast(x=>x[0]==='completions')[1].body);
 assert.equal(boardRequest.model,'gpt-6-luna');assert.equal(boardRequest.reasoning_effort,'none');
 assert.equal(boardRequest.messages[1].content[0].type,'image_url');
 assert.equal(JSON.parse(logs.find(x=>x[0]==='client_secrets')[1].body).session.model,'gpt-realtime-translate');
 assert.equal(JSON.parse(logs.at(-1)[1].body).p_input,77);
});
test('no provider access for inactive room or invalid requests',async()=>{
 const {logs,invoke}=handler(false);
 assert.equal((await invoke(body,'https://invalid.example')).status,403);
 assert.equal((await invoke({...body,lang:'fake'})).status,400);
 assert.equal((await invoke({...body,kind:'text',lines:[]})).status,400);
 assert.equal((await invoke(body)).status,403);
 assert.deepEqual(logs.map(x=>x[0]),['user','online_translate_open']);
});
function dom(path){
 const w=new JSDOM(readFileSync(new URL('../'+path,import.meta.url),'utf8'),{pretendToBeVisual:true}).window;
 for(const key of ['window','document','Option','MutationObserver','Event'])globalThis[key]=w[key];
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
 w.HTMLDialogElement.prototype.close=function(){this.open=false;};
 return w;
}
function mount(self){
 const w=dom('aulas-online/index.html'),d=w.document,root=d.querySelector('#classroom');
 const ops=[],peers=new Map(),tracks={},voice=[],packets=[],ticks=[];
 const db={functions:{async invoke(name,{body:b}){
  if(b.kind==='voice'){voice.push(b.lang);return {data:{ticket:'token',answer:'sdp'}};}
  return {data:{lines:b.lines?.map(s=>'DE '+s)||['Dreieck']}};
 }},rpc(name,data){ticks.push(data);return {abortSignal:()=>Promise.resolve({data:true})}}};
 const room={self,context:{client_id:'client'},tracks,peers,onData(l){this.listener=l;return ()=>{};},sendData(id,m){packets.push({id,...m});},
  async request(action,data){ops.push(data);return {translation:data.operation==='off'?null:settings};}};
 const ctl=mountInterpreter(room,db,root,()=>true);
 return {w,d,ctl,ops,peers,tracks,voice,packets,ticks,room,q:s=>d.querySelector(s)};
}
test('student choice, transcript, material copies and removal',async()=>{
 const {w,d,ctl,q,ops,peers,room}=mount(student);
 try{
  ctl.sync(null);assert(q('.it-button').hidden);
  ctl.sync({...settings,choices:{}});q('.it-button button').click();
  assert(q('.it-dialog').open);assert.equal(q('.it-dialog [name=mode]'),null);
  q('.it-dialog [name=lang]').value='de';q('.it-dialog [type=submit]').click();await delay(5);
  assert.equal(ops[0].operation,'listen');assert.equal(ops[0].language,'de');
  q('#chat-messages').innerHTML='<div class="chat-message"><p>Olá 2+3</p></div>';
  await delay(800);
  assert.equal(q('.it-copy')?.textContent,'DE Olá 2+3');
  assert.equal(q('.chat-message p').firstChild.textContent,'Olá 2+3');
  globalThis.MediaStream=class {};
  globalThis.Audio=class {play(){return Promise.resolve()}pause(){}};
  const p={person:prof,channel:{readyState:'open'}};peers.set('a',p);
  ctl.receive(p,{kind:'audio',readyState:'live',muted:false});
  room.listener.message(prof,{kind:'class-interpret-v1',live:true,lang:'de',epoch:'x',delta:'Guten Tag'});
  assert.match(q('.it-captions').textContent,/Guten Tag/);
  ctl.sync(null);assert(q('.it-button').hidden);assert(!q('.it-copy'));assert(q('.it-strip').hidden);
 }finally{ctl.dispose();w.close();}
});
test('one channel to two students, original stays available, shutdown and error recovery',async()=>{
 const {ctl,w,q,ops,peers,tracks,voice,packets,ticks,room}=mount(teacher);
 try{
  const deliveries=[];
  globalThis.MediaStream=class {};
  globalThis.RTCPeerConnection=class {
   addTrack(){}createDataChannel(){return this.channel={};}createOffer(){return {sdp:'offer'}}
   setLocalDescription(){}close(){}
   setRemoteDescription(){this.connectionState='connected';this.ontrack({track:{kind:'audio'}});this.onconnectionstatechange();this.channel.onmessage({data:JSON.stringify({type:'session.output_transcript.delta',delta:'Hallo'})});}
  };
  for(const id of ['b','c'])peers.set(id,{person:{...pupil,id},channel:{readyState:'open'},pc:{connectionState:'connected'},senders:[null,null,null,{async replaceTrack(t){deliveries.push([id,t?.kind]);}}]});
  ctl.sync(null);q('.it-button button').click();
  q('.it-dialog [name=mode]').value='full';q('.it-dialog [type=submit]').click();await delay(10);
  assert.equal(ops[0].operation,'full');assert.deepEqual(voice,[]);
  tracks.audio={readyState:'live'};ctl.refresh();await delay(10);
  assert.deepEqual(voice,['de']);assert.equal(deliveries.length,2);
  assert.equal(packets.filter(p=>p.live).length,2);
  assert.equal(packets.filter(p=>p.delta==='Hallo').length,2);
  assert.equal(q('.it-flags').textContent,'DE↑');
  const notify=(id,receiving,epoch=settings.epoch)=>room.listener.message(peers.get(id).person,{kind:'class-interpret-v1',lang:'de',epoch,receiving});
  notify('b',true,'old');assert(q('[data-receipt]').hidden);
  notify('b',true);assert.match(q('[data-receipt]').textContent,/Recebendo sua tradução/);
  notify('c',true);assert.match(q('[data-receipt]').textContent,/^2 /);
  notify('b',false);assert(!q('[data-receipt]').hidden);
  q('.it-button button').click();q('.it-dialog [data-off]').click();await delay(10);
  assert.equal(ticks[0].p_stop,true);assert.equal(deliveries.length,4);
  assert.equal(ops.at(-1).operation,'off');assert(q('[data-receipt]').hidden);
  globalThis.RTCPeerConnection.prototype.createOffer=()=>Promise.reject(Error('offline'));
  ctl.sync(settings);await delay(10);assert(!q('[data-again]').hidden);
  ctl.refresh();assert.equal(voice.length,1);
 }finally{ctl.dispose();w.close();}
});
test('Gestão presents voice minutes and token estimates separately',async()=>{
 const w=dom('portal/gestao-escolar.html'),p=w.document.querySelector('#painel-uso-api');
 try{
  p.hidden=false;p.classList.add('active');
  const report={areas:[],inicio:'2026-12-07',fim:'2026-12-13',atualizado:new Date().toISOString(),traducao:[{started:new Date().toISOString(),aula:'Geometria',turma:'A',segundos:120,tokens:130,voz_usd:0.068,texto_usd:0.0002,canais:1}]};
  mountUsage(p,{rpc:async()=>({data:report})});await delay(10);
  p.querySelector('.api-view-translation').click();
  assert.equal(p.querySelector('[data-api-unit]').value,'traducao');
  assert.match(p.textContent,/Geometria/);assert.match(p.textContent,/0,0682/);assert.match(p.textContent,/2 min/);
  assert.match(p.textContent,/130 tokens/);
 }finally{w.close();}
});
test('teacher fixes one pupil’s language, switches to original and returns control',async()=>{
 const {w,ctl,q,room,peers,ops}=mount(teacher);
 let saved={...settings,fixed:{},choices:{b:'de',c:'de'}};
 room.request=async(action,data)=>{
  ops.push(data);
  const fixed={...saved.fixed},choices={...saved.choices};
  if(data.operation==='release_language')delete fixed[data.target_id];else fixed[data.target_id]=true;
  if(data.language)choices[data.target_id]=data.language;else delete choices[data.target_id];
  saved={...saved,fixed,choices};return {translation:saved};
 };
 try{
  const people=q('#participants-list');
  people.innerHTML='<article data-member="a"></article><article data-member="b"></article><article data-member="c"></article>';
  for(const id of ['b','c'])peers.set(id,{person:{...pupil,id,name:id,protocol:5}});
  ctl.sync(null);assert(!q('.it-person'));
  ctl.sync(saved);assert(!q('[data-member="a"] .it-person'));
  const b=q('[data-member="b"] select'),c=q('[data-member="c"] select');
  assert.equal(b.value,'free');assert.equal(c.value,'free');
  async function choose(value){
   b.value=value;b.dispatchEvent(new Event('change',{bubbles:true}));await delay(5);
   assert.equal(b.value,value);assert.equal(c.value,'free');
   assert.equal(ops.at(-1).target_id,'b');assert.equal(ops.at(-1).epoch,'x');
  }
  await choose('en');assert.equal(saved.choices.b,'en');assert.equal(saved.choices.c,'de');
  await choose('original');assert(!saved.choices.b);assert(saved.fixed.b);
  await choose('free');assert.equal(ops.at(-1).operation,'release_language');
  ctl.sync(null);assert(!q('.it-person'));
 }finally{ctl.dispose();w.close();}
});
test('fixed language is read only, mic translation stays optional, live badge needs translated speech',async()=>{
 const {w,ctl,q,room,peers,ops}=mount(student);
 try{
  const config={...settings,mode:'voice',fixed:{b:true},listenOnly:{b:true}};
  const peer={person:prof,channel:{readyState:'open'}};peers.set('a',peer);
  assert.equal(route(config,student,prof,true),'');
  assert.equal(route(config,student,prof,false),'de');
  assert.equal(route(config,teacher,pupil,true),'de');
  q('#videos').innerHTML='<div class="video-tile" data-peer="a"></div>';
  ctl.sync(config);q('.it-button button').click();
  assert(q('.it-dialog [name=lang]').disabled);assert(!q('[name=reply]').checked);
  globalThis.MediaStream=class {};
  globalThis.Audio=class {play(){return Promise.resolve()}pause(){}};
  ctl.receive(peer,{kind:'audio',readyState:'live',muted:false});
  const message={kind:'class-interpret-v1',live:true,lang:'de',epoch:'x'};
  room.listener.message(prof,message);
  assert(!q('.it-live-lang'));
  room.listener.message(prof,{...message,epoch:'stale',delta:'Hallo'});
  assert(!q('.it-live-lang'));
  room.listener.message(prof,{...message,delta:'Guten Tag'});
  assert.match(q('.it-flags').textContent,/DE↓/);
  assert(q('.video-tile .it-live-lang svg'));
  room.listener.message(prof,{...message,live:false});
  assert(!q('.it-live-lang'));
  q('[name=reply]').checked=true;q('.it-dialog [type=submit]').click();await delay(5);
  assert.equal(ops[0].operation,'reply');assert.equal(ops[0].enabled,true);
  ctl.sync(settings);q('.it-button button').click();assert(!q('[name=lang]').disabled);
 }finally{ctl.dispose();w.close();}
});

import {makeSpeechGate,makeTurnMeter,lowDelay,preferVoice,playoutPolicy,followPlayout} from '../aulas-online/interpret-timing.mjs';
import {DirectRoom} from '../aulas-online/direct-room.mjs';

test('estimate first word and trailing audio separately, ignoring isolated noise in 400 turns',()=>{
 for(const onset of [650,1000,1850,2500,3310])
 for(const tail of [450,1000,2500,4200])
 for(const tap of [true,false])
 for(let phase=0;phase<100;phase+=10){
  const measure=makeTurnMeter(),starts=[],ends=[];
  for(let t=0;t<14000;t+=100){
   const ms=t-3000-phase;
   const a=ms>=0&&ms<4000||tap&&t===1500;
   const b=ms>=onset&&ms<4000+tail||tap&&t===3200;
   const x=measure(t,a ? .07 : 0,b ? .05 : 0);
   if(x.onset!=null)starts.push(x.onset);
   if(x.tail!=null)ends.push(x.tail);
  }
  assert.equal(starts.length,1);assert.equal(ends.length,1);
  assert(Math.abs(starts[0]-onset)<100);
  assert(Math.abs(ends[0]-tail)<100);
 }
});
test('short question waits for translated audio, survives mid-sentence pauses and expires',()=>{
 const measure=makeTurnMeter(),output=[];
 for(let t=0;t<=7000;t+=100)output.push(measure(t,t<600 ? .08 : 0,(t>=2500&&t<2800||t>=3200&&t<3700) ? .04 : 0));
 assert.equal(output[0].phase,'');assert.equal(output[1].phase,'talk');
 assert.equal(output[10].phase,'wait');assert.equal(output[24].phase,'wait');
 assert.equal(output[26].onset,2500);assert(output[27].receiving);
 assert.equal(output[31].phase,'voice');assert.equal(output[44].phase,'voice');
 assert.equal(output[45].phase,'pause');assert.equal(output[45].tail,3100);
 assert.equal(output[70].phase,'');
 const stale=makeTurnMeter();stale(0,.08,0);stale(100,.08,0);stale(4000,0,.04);
 assert.equal(stale(4100,0,.04).onset,undefined);
 const empty=makeTurnMeter();for(let t=0;t<=8000;t+=100)assert.equal(empty(t,t<500 ? .08 : 0,0).tail,undefined);
 assert.equal(empty(8100,0,0).phase,'');
});
test('adaptive playout asks for minimal delay only on a stable path and backs off on loss',async()=>{
 const target=playoutPolicy(),s=(packetsReceived,packetsLost=0,jitter=.008)=>target({packetsReceived,packetsLost,jitter,ssrc:123});
 assert.equal(s(100),20);assert.equal(s(200),20);assert.equal(s(300),0);
 assert.equal(s(380,12),40);assert.equal(s(500,12),40);assert.equal(s(620,12),0);
 assert.equal(s(720,12,.09),40);assert.equal(s(820,12,.03),20);
 assert.equal(s(1),20);assert.equal(target({}),undefined);
 let release;const receiver={jitterBufferTarget:0,getStats:()=>new Promise(r=>{release=r;})};
 const off=followPlayout(receiver,()=>assert.fail('late network callback'));off();
 release(new Map());await delay(0);assert.equal(receiver.jitterBufferTarget,20);
});
test('voice priority rejects a click and releases without pausing the stream',()=>{
 const gate=makeSpeechGate();
 assert.equal(gate(0,.12),false);
 assert.equal(gate(100,.002),false);
 assert.equal(gate(200,.09),false);
 assert.equal(gate(300,.05),true);
 assert.equal(gate(400,.001),true);
 assert.equal(gate(500,.02),true);
 assert.equal(gate(900,.001),false);
});
test('short jitter target is optional, with fallback in seconds',()=>{
 const current={jitterBufferTarget:null},legacy={playoutDelayHint:null};
 lowDelay(current);lowDelay(legacy);
 assert.equal(current.jitterBufferTarget,20);assert.equal(legacy.playoutDelayHint,.02);
 assert.doesNotThrow(()=>lowDelay(Object.freeze({jitterBufferTarget:null})));
 assert.doesNotThrow(()=>lowDelay(null));
});
test('conversation keeps captions current during local speech, returns live and measures the two incoming signals',async()=>{
 const {w,ctl,q,room,peers,tracks,packets}=mount(student);
 let out,original=0,translated=0,local=0,pauses=0;
 globalThis.MediaStream=class {};
 globalThis.Audio=class {constructor(){out=this}play(){return Promise.resolve()}pause(){pauses++}};
 const receiver=fn=>({jitterBufferTarget:null,getSynchronizationSources(){return [{audioLevel:fn(),timestamp:performance.now()}]}});
 const source=receiver(()=>original),dest=receiver(()=>translated);
 const track=tracks.audio={readyState:'live'};
 const sender={track,async getStats(){return new Map([['a',{type:'media-source',kind:'audio',audioLevel:local}]])}};
 const peer={person:{...prof,protocol:6},channel:{readyState:'open'},pc:{getTransceivers:()=>[{receiver:source}]},senders:[sender]};
 peers.set('a',peer);
 try{
  ctl.sync({...settings,mode:'voice',listenOnly:{b:true}});
  q('#audio').innerHTML='<audio data-peer="a"></audio>';
  ctl.receive(peer,{kind:'audio',readyState:'live',muted:false},dest);
  const msg={kind:'class-interpret-v1',lang:'de',epoch:'x'};
  original=.12;room.listener.message(prof,{...msg,live:true});
  await delay(280);translated=.1;original=0;await delay(210);
  assert.match(q('[data-delay]').textContent,/Beginn/);
  assert.deepEqual(packets.filter(p=>p.receiving).map(p=>p.lang),['de']);
  assert.equal(q('[data-turn]').lang,'de');
  assert.equal(q('#audio audio').volume,0);assert.equal(out.muted,false);
  local=.1;await delay(350);
  assert.equal(out.muted,false);assert.equal(out.volume,.35);
  assert.equal(q('[data-turn]').dataset.phase,'overlap');
  const choice=q('[name=overlap]');choice.value='0';choice.onchange();assert.equal(out.muted,true);
  choice.value='1';choice.onchange();assert.equal(out.muted,false);assert.equal(out.volume,1);
  choice.value='0.35';choice.onchange();assert.equal(out.volume,.35);
  room.listener.message(prof,{...msg,delta:'Hallo'});
  assert.match(q('.it-captions').textContent,/Hallo/);
  local=0;translated=0;await delay(530);assert.equal(out.muted,false);assert.equal(pauses,0);assert.equal(out.volume,1);
  q('[name=priority]').click();local=.1;await delay(610);assert.equal(out.muted,false);assert.equal(out.volume,1);
  assert(q('[data-turn]').hidden);
  assert.match(q('[data-delay]').textContent,/Nachlauf/);
  assert.equal(packets.at(-1).receiving,false);
  ctl.sync(null);assert.equal(q('#audio audio').volume,1);assert.equal(out.muted,true);
  assert(q('[data-delay]').hidden);
 }finally{ctl.dispose();w.close();}
});
test('an early notification can refresh a verified choice but never supply it',async()=>{
 const {w,ctl,room,q}=mount(student);let polls=0;
 room.request=async op=>{assert.equal(op,'poll');polls++;return {translation:settings}};
 try{
  ctl.sync(null);
  room.listener.message(pupil,{kind:'class-interpret-sync',translation:settings});await delay(30);
  assert.equal(polls,0);assert(q('.it-button').hidden);
  room.listener.message(prof,{kind:'class-interpret-sync',translation:{...settings,choices:{b:'en'}}});
  await delay(30);assert.equal(polls,1);assert.match(q('.it-button').textContent,/Deutsch/);
  assert(!q('.it-button').hidden);
 }finally{ctl.dispose();w.close();}
});
test('captions bypass congested board transfers and older rooms retain the original data channel',async()=>{
 for(const protocol of [5,6]){
  const packets=[],pc={
   createDataChannel(label){return {readyState:'open',bufferedAmount:0,send(text){packets.push([label,JSON.parse(text)])}}},
   addTransceiver:()=>({sender:{}}),close(){}
  };
  const room=new DirectRoom({admission:teacher,context:{},view:{participant(){},closed(){}},rtcFactory:()=>pc,mediaDevices:{},call:async()=>({})});
  room.interpreter={dispose(){}};
  try{
   const other=room.addPeer({...pupil,protocol});
   if(protocol===6)other.channel.bufferedAmount=200000;
   const event={kind:'class-interpret-v1',delta:'hallo'};
   room.sendInterpretation('b',event);
   assert.deepEqual(packets,[[protocol===6?'integro-translation-v1':'integro-classroom-v1',event]]);
   if(protocol===6){
    const input=[];room.onData({message:(p,d)=>input.push(d)});
    other.translationChannel.onmessage({data:JSON.stringify({kind:'board-paper'})});
    other.translationChannel.onmessage({data:JSON.stringify(event)});
    assert.deepEqual(input,[event]);
   }
  }finally{await room.disconnect();}
 }
});

test('voice priority preserves the negotiated bitrate, even with unsupported browsers',async()=>{
 const params={encodings:[{maxBitrate:40000,priority:'low',networkPriority:'low'}]};
 let next;
 await preferVoice({getParameters:()=>params,setParameters:value=>{next=value;}});
 assert.deepEqual(next.encodings,[{maxBitrate:40000,priority:'high',networkPriority:'high'}]);
 await preferVoice({getParameters(){throw Error('not implemented')}});
 await preferVoice({});
});


test('separate speakers, late first audio, same-language silence and uncertain pairs',()=>{
 const first=makeTurnMeter(),second=makeTurnMeter(),unclear=makeTurnMeter();
 const starts=[];
 for(let t=0;t<7200;t+=80){
  const a=first(t,t<480 ? .1 : 0,t<2480?undefined:t<3120 ? .2 : 0);
  const b=second(t,t>=480&&t<1200 ? .1 : 0,t>=1600&&t<2120 ? .2 : 0);
  const c=unclear(t,t<480||t>=3600&&t<4160 ? .1 : 0,t>=4400 ? .2 : 0);
  if(a.onset!=null)starts.push(['a',a.onset]);
  if(b.onset!=null)starts.push(['b',b.onset]);
  assert.equal(c.onset,undefined);
 }
 assert.deepEqual(starts,[['b',1120],['a',2480]]);
});
