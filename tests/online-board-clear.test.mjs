import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {JSDOM} from 'jsdom';
import {ClassroomCollaboration,mountCollaboration} from '../aulas-online/collaboration.mjs';

const html=readFileSync(new URL('../aulas-online/index.html',import.meta.url),'utf8');
const teacher={id:'teacher',isTeacher:true,name:'Professor'};
const student={id:'student',isTeacher:false,name:'Aluno'};
const draw=stroke=>({type:'draw',stroke,color:'#183f36',width:4,points:[[.2,.3],[.4,.5]]});
const paper={dataUrl:'data:image/jpeg;base64,/9j/2Q==',width:3,height:2};

test('clear works at the writing limit, preserves permission, chat and paper and rejects late drawing',()=>{
 const queued=[],changes=[];
 const main=new ClassroomCollaboration({self:teacher,peers:()=>[student],send:(_id,packet)=>{copy.receive(teacher,packet);return true;}});
 const copy=new ClassroomCollaboration({self:student,coordinatorId:teacher.id,peers:()=>[teacher],
  send:(_id,packet)=>{queued.push(packet);return true;},changed:(_state,_ready,event)=>changes.push(event?.action.type)});
 try{
  main.tidyPeers.add(student.id);
  main.sendSnapshot(student.id);main.submit({type:'permission',allowed:true});
  main.submit({type:'chat',text:'Pergunta da aula'});main.submit(draw('teacher-pen'));
  main.paper.replace(paper);
  copy.submit(draw('queued-before-clear'));
  main.rates.set(teacher.id,{start:Date.now(),total:180,chat:12,points:16384});
  assert.equal(main.submit({type:'clear'}),true);
  const generation=main.clearRevision;
  assert.equal(copy.clearRevision,generation);assert.equal(copy.state.allowed,true);
  assert.equal(copy.state.chat[0].action.text,'Pergunta da aula');assert.equal(main.paper.value.dataUrl,paper.dataUrl);
  main.receive(student,queued.pop());assert.equal(copy.state.board.length,0);assert.equal(main.state.board.length,0);
  copy.submit(draw('after-clear'));main.receive(student,queued.pop());
  assert.equal(copy.state.board[0].action.stroke,'after-clear');
  main.submit({type:'clear'});
  copy.clearRevision=generation;copy.ready=false;changes.length=0;
  main.sendSnapshot(student.id);
  assert.ok(copy.ready);assert.equal(copy.clearRevision,main.clearRevision);assert.deepEqual(copy.state.board,[]);
  assert.ok(changes.includes('clear'));
 }finally{main.clearSnapshotTimers();copy.clearSnapshotTimers();}
});

function mount(offline=false){
 const dom=new JSDOM(html,{pretendToBeVisual:true}),win=dom.window,doc=win.document,get=id=>doc.getElementById(id);
 win.HTMLCanvasElement.prototype.getContext=()=>new Proxy({},{get:()=>()=>{}});
 const canvas=get('board-canvas');canvas.setPointerCapture=()=>{};
 canvas.getBoundingClientRect=()=>({left:0,top:0,width:canvas.width,height:canvas.height});
 const room={self:{member_id:'teacher-ui',name:'Professor',isTeacher:true,coordinator_id:offline?'other-device':'teacher-ui'},
  peers:new Map(),onData(){return ()=>{};},sendData(){return false;}};
 let resolve,signal;
 const close=mountCollaboration(get('collaboration'),room,input=>{signal=input.signal;return new Promise(r=>{resolve=r;});});
 const pointer=(type,x,y)=>{
  const e=new win.MouseEvent('pointer'+type,{button:0,clientX:x,clientY:y,bubbles:true});
  Object.defineProperties(e,{pointerId:{value:7},isPrimary:{value:true}});canvas.dispatchEvent(e);
 };
 const mode=v=>{get('board-tool').value=v;get('board-tool').dispatchEvent(new win.Event('change'));};
 return {doc,get,room,pointer,mode,signal:()=>signal,resolve:v=>resolve(v),close(){close();win.close();}};
}

test('clearing after confirmation drops calligraphy, a later AI result and the uncommitted pen segment',async()=>{
 const f=mount(),button=key=>f.doc.querySelector('[data-ai="'+key+'"]');
 try{
  f.pointer('down',20,20);f.pointer('move',35,35);f.pointer('move',50,25);f.pointer('up',60,45);
  button('finish').click();assert.ok(f.signal());
  f.get('board-clear').click();assert.equal(f.get('board-clear-confirm').hidden,false);
  f.get('board-clear-cancel').click();assert.equal(f.get('board-clear-confirm').hidden,true);assert.equal(f.signal().aborted,false);
  f.get('board-clear').click();f.get('board-clear-apply').click();
  assert.ok(f.signal().aborted);assert.equal(button('apply').disabled,true);
  f.resolve({kind:'ink',characters:[{text:'a',strokeIndices:[0]}]});await new Promise(r=>setImmediate(r));
  assert.equal(button('apply').disabled,true);assert.equal(f.room.collaboration.state.board.length,0);
  f.mode('pen');f.pointer('down',10,20);f.pointer('move',12,21);
  f.get('board-clear').click();f.get('board-clear-apply').click();f.pointer('up',15,30);
  assert.equal(f.room.collaboration.state.board.length,0);
  f.mode('shape');f.pointer('down',20,20);f.pointer('move',55,20);f.pointer('move',55,55);f.pointer('move',20,55);
  f.get('board-clear').click();f.get('board-clear-apply').click();f.pointer('up',20,20);
  assert.equal(f.room.collaboration.state.board.length,0);
 }finally{f.close();}
});

test('the offline teacher can clear the local draft while the second device reconnects',()=>{
 const f=mount(true);
 try{
  f.pointer('down',10,12);f.pointer('move',20,35);f.pointer('up',40,15);
  const apply=f.doc.querySelector('[data-ai="apply"]');
  assert.equal(apply.disabled,false);f.get('board-clear').click();assert.match(f.get('board-clear-apply').textContent,/local/);
  f.get('board-clear-apply').click();assert.equal(apply.disabled,true);assert.equal(f.room.collaboration.clearRevision,0);
 }finally{f.close();}
});
