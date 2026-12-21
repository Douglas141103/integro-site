import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {setImmediate as settle} from 'node:timers/promises';
import {JSDOM} from 'jsdom';
import {cropPixels,detectBoardFile,prepareBoardDocument} from '../aulas-online/board-document.mjs';
import {mountNotebook} from '../aulas-online/notebook-pages.mjs';
import {renderAgenda,nextAgendaChange} from '../aulas-online/agenda.mjs';
import {decorateRoom,mediaControls} from '../aulas-online/room-hud.mjs';

test('detects supported local files from their contents and clips crop edges to whole pixels',()=>{
 assert.equal(detectBoardFile(Uint8Array.of(255,216,255)), 'photo');
 assert.equal(detectBoardFile(new TextEncoder().encode('RIFF1234WEBP')), 'photo');
 assert.equal(detectBoardFile(new TextEncoder().encode('%PDF-1.7')), 'pdf');
 assert.throws(()=>detectBoardFile(new TextEncoder().encode('unknown file')),/Escolha/);
 assert.deepEqual(cropPixels({x:.25,y:.5,w:.5,h:.75},100,81),{x:25,y:40,w:50,h:41});
 assert.deepEqual(cropPixels({x:1,y:1,w:0,h:0},13,11),{x:12,y:10,w:1,h:1});
});

function fixture(t,markup='<main></main>'){
 const dom=new JSDOM(markup,{url:'https://portal.test/aulas-online/',pretendToBeVisual:true,runScripts:'outside-only'});
 const host=dom.window.document.querySelector('main');
 const saved=['Image','FileReader'].map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]);
 const image={width:100,height:80};
 globalThis.Image=class {
  get naturalWidth(){return image.width;} get naturalHeight(){return image.height;}
  async decode(){}
 };
 globalThis.FileReader=class {
  async readAsDataURL(blob){this.result='data:'+blob.type+';base64,'+Buffer.from(await blob.arrayBuffer()).toString('base64');this.onload();}
 };
 const canvas=dom.window.HTMLCanvasElement.prototype;
 const calls=[];
 canvas.getContext=()=>({fillRect(){},drawImage(...args){calls.push(args);}});
 canvas.toBlob=callback=>callback(new Blob([Uint8Array.of(255,216,255,217)],{type:'image/jpeg'}));
 t.after(()=>{
  dom.window.close();
  for(const [key,desc] of saved){if(desc)Object.defineProperty(globalThis,key,desc);else delete globalThis[key];}
 });
 return {host,image,calls,window:dom.window,el:key=>host.querySelector('[data-'+key+']')};
}
function loaded(target,ready){
 if(ready())return Promise.resolve();
 return new Promise(resolve=>{
  const Observer=target.ownerDocument.defaultView.MutationObserver;
  const watch=new Observer(()=>{if(ready()){watch.disconnect();resolve();}});
  watch.observe(target,{attributes:true,childList:true,subtree:true});
 });
}
test('the teacher selects a crop, reviews the image and explicitly confirms a filename-free JPEG',async t=>{
 const {host,el,calls}=fixture(t),secret='Nome-pessoal-original.jpg';
 const file=new File([Uint8Array.of(255,216,255),secret],secret,{type:'image/jpeg'});
 const result=prepareBoardDocument(file,{host});
 await loaded(host,()=>Boolean(host.querySelector('canvas')));
 const top=host.querySelector('[data-margin="top"]');top.value='25';top.onchange();
 el('preview').click();await loaded(host,()=>!el('confirm').hidden);
 assert.equal(host.textContent.includes(secret),false);assert.equal(host.querySelector('dialog').open,true);
 assert.deepEqual(calls.at(-1).slice(1),[0,20,100,60,0,0,100,60]);
 el('back').click();assert.equal(el('confirm').hidden,true);el('reset').click();
 el('preview').click();await loaded(host,()=>!el('confirm').hidden);el('share').click();
 const prepared=await result;assert.equal(host.querySelector('dialog'),null);
 assert.deepEqual(Object.keys(prepared).sort(),['dataUrl','height','width']);
 assert.deepEqual([prepared.width,prepared.height],[100,80]);
 assert.equal(prepared.dataUrl,'data:image/jpeg;base64,/9j/2Q==');
});

test('closing, leaving the room and replacing a dialog cancel local previews',async t=>{
 const {host,el}=fixture(t),file=new Blob([Uint8Array.of(255,216,255)]);
 const aborted=new AbortController();aborted.abort();assert.equal(await prepareBoardDocument(file,{host,signal:aborted.signal}),null);
 const first=prepareBoardDocument(file,{host}),controller=new AbortController();
 const second=prepareBoardDocument(file,{host,signal:controller.signal});assert.equal(await first,null);
 controller.abort();assert.equal(await second,null);assert.equal(host.children.length,0);
 const invalid=prepareBoardDocument(new Blob(['unsupported']),{host});
 await loaded(host,()=>el('message').textContent.includes('Escolha'));
 assert.equal(el('confirm').hidden,true);el('cancel').click();assert.equal(await invalid,null);
});

async function notebookFixture(t,teacher,extraDevice=false){
 const root=new URL('../aulas-online/',import.meta.url);
 const {window}=fixture(t,readFileSync(new URL('index.html',root),'utf8'));
 const doc=window.document,el=selector=>doc.querySelector(selector),papers=[],downloads=[];
 const lessons=['live','ended'].map((status,i)=>({id:'encontro'+i,title:'Encontro '+i,status,
  starts_at:new Date(Date.now()-3600000).toISOString(),ends_at:new Date(Date.now()+3600000).toISOString()}));
 const group={id:'class',title:'Turma',teacher_name:'Docente',can_manage:teacher,active:true,students:[{id:'a',name:'Aluno'}],enrolled_count:1,lessons};
 const admission={member_id:'self',name:teacher?'Docente':'Aluno',isTeacher:teacher,extraDevice,peers:[]};
 const storage={
  list:async path=>({data:path.endsWith('/original')?[{id:'one',name:'0'.repeat(36)+'-foto.jpg'}]:[]}),
  download:async path=>{downloads.push(path);return {data:new Blob([Uint8Array.of(255,216,255)],{type:'image/jpeg'})};}
 };
 const handlers={
  list:()=>({role:teacher?'professor':'responsavel',classes:[group]}),options:()=>({teachers:[],students:[]}),
  submissions:({lesson_id})=>[{id:lesson_id,title:'Atividade',message:'',student_name:'Aluno',created_at:lessons[0].starts_at,status:'received'}],
  start:()=>admission,join:()=>admission,health:()=>({ok:true})
 };
 const db={auth:{getUser:async()=>({data:{user:{id:'self'}}})},storage:{from:()=>storage},
  from:()=>({select(){return this;},eq(){return this;},single:async()=>({data:{full_name:'Pessoa'}})}),
  rpc(_fn,{p_action,p_data}){
   const request=Promise.resolve({data:handlers[p_action](p_data)});request.abortSignal=()=>request;return request;
  }};
 class Room {
  constructor({admission,view}){this.self=admission;this.view=view;this.localParticipant={};}
  async start(){} async disconnect(){this.view.closed('Saiu da sala.');}
 }
 const bindings={sceneAudio:()=>({refresh(){},mute(){}}),mountBroadcast:()=>({dispose(){}}),mountInterpreter:()=>({dispose(){}}),mountNotebook,createClient:()=>db,zipSync(){},DirectRoom:Room,directView:view=>view,renderAgenda,nextAgendaChange,
  decorateRoom,mediaControls,mountParticipants:()=>({dispose(){}}),mountRoomPanels:()=>()=>{},mountLiveActivities:()=>()=>{},
  mountCollaboration:(_el,room)=>{room.collaboration={paper:{replace:paper=>papers.push(paper)}};return ()=>{};},prepareBoardDocument};
 window.INTEGRO_SUPABASE={url:'https://db.test',anonKey:'mock'};
 window.INTEGRO_ONLINE={mode:'direct'};window.RTCPeerConnection=class{};
 Object.defineProperty(window.navigator,'mediaDevices',{value:{}});
 window.HTMLElement.prototype.scrollIntoView=()=>{};window.setInterval=()=>1;
 const src=readFileSync(new URL('app.js',root),'utf8').replace(/^import .*?;$/gm,'');
 const bootstrap=window.eval('(async function('+Object.keys(bindings).join(',')+'){\n'+src+'\n})');
 await bootstrap(...Object.values(bindings));
 const enter=()=>{el('[data-agenda-view="agenda"]').click();el('[data-action="'+(teacher?'start':'join')+'"][data-lesson="encontro0"]').click();};
 const notebook=()=>el('#room-files').click();
 const history=()=>{el('[data-agenda-view="history"]').click();el('[data-action="deliveries"][data-lesson="encontro1"]').click();};
 return {doc,el,papers,downloads,enter,notebook,history};
}

test('only a teacher inside the matching lesson can take a confirmed notebook crop to the board',async t=>{
 const {doc,el,papers,downloads,enter,notebook,history}=await notebookFixture(t,true);
 history();await settle();assert.equal(el('[data-share-paper]').hidden,true);
 enter();await settle();assert.equal(el('#classroom').hidden,false);
 assert.equal(el('[data-share-paper]').hidden,true);
 notebook();await settle();assert.equal(el('[data-share-paper]').hidden,false);
 el('[data-share-paper]').click();await loaded(doc.body,()=>Boolean(el('dialog canvas')));
 el('dialog [data-preview]').click();await loaded(doc.body,()=>!el('dialog [data-confirm]').hidden);
 assert.equal(papers.length,0);el('dialog [data-share]').click();await settle();
 assert.equal(papers.length,1);assert.equal(papers[0].dataUrl,'data:image/jpeg;base64,/9j/2Q==');
 assert.match(downloads[0],/^encontro0\/original\//);assert.equal(el('#deliveries').hidden,true);
 notebook();await settle();el('[data-share-paper]').click();
 await loaded(doc.body,()=>Boolean(el('dialog canvas')));el('#leave').click();await settle();
 assert.equal(el('dialog'),null);assert.equal(el('[data-share-paper]').hidden,true);assert.equal(papers.length,1);
});

test('a learner in the matching live lesson gets download controls without a board sharing action',async t=>{
 const {el,papers,downloads,enter,notebook}=await notebookFixture(t,false);
 enter();await settle();assert.equal(el('#classroom').hidden,false);notebook();await settle();
 assert.ok(el('[data-download]'));assert.equal(el('[data-share-paper]'),null);
 assert.equal(downloads.length,0);assert.equal(papers.length,0);
});

for(const teacher of [false,true]){
 test('additional '+(teacher?'teacher':'student')+' browser joins muted with access to Caderno',async t=>{
  const {el,enter,notebook}=await notebookFixture(t,teacher,true);
  enter();await settle();
  assert.equal(el('#classroom').hidden,false,el('#notice').textContent);
  assert.equal(el('#mute-sound').textContent,'Ligar som neste aparelho');
  assert.match(el('#device-help').textContent,teacher?/três dispositivos/:/dois dispositivos/);
  notebook();await settle();
  assert.equal(el('#deliveries').hidden,false);
  assert.equal(el('#classroom').hidden,false);
 });
}
