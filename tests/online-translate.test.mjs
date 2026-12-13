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
 const {ctl,w,q,ops,peers,tracks,voice,packets,ticks}=mount(teacher);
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
  q('.it-button button').click();q('.it-dialog [data-off]').click();await delay(10);
  assert.equal(ticks[0].p_stop,true);assert.equal(deliveries.length,4);
  assert.equal(ops.at(-1).operation,'off');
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
