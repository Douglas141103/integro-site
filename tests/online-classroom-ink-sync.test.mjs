import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';
import {mountCollaboration} from '../aulas-online/collaboration.mjs';
import {mountRoomPanels} from '../aulas-online/room-panels.mjs';
import {mountLiveActivities} from '../aulas-online/live-activities.mjs';

const html=readFileSync(new URL('../aulas-online/index.html',import.meta.url),'utf8');

test('a handwritten fraction preserves its layout on the student board and the activity alert opens the form',async()=>{
 const rooms=new Map();
 function mount(person){
  const dom=new JSDOM(html,{pretendToBeVisual:true});
  const win=dom.window,doc=win.document,get=id=>doc.getElementById(id);
  const canvas=get('board-canvas'),painted=[];
  win.HTMLCanvasElement.prototype.getContext=function(){
   const target=this;
   return new Proxy({fillText(value){if(target===canvas)painted.push(value);}},{get:(obj,k)=>obj[k]||(()=>{})});
  };
  canvas.getBoundingClientRect=()=>({left:0,top:0,width:canvas.width,height:canvas.height});
  const observers=new Set();
  const room={self:{member_id:person.id,name:person.name,isTeacher:person.isTeacher,coordinator_id:'t'},peers:new Map(),
   onData(handler){observers.add(handler);return ()=>observers.delete(handler);},
   sendData(id,message){const peer=rooms.get(id);if(!peer)return false;
    for(const handler of peer.observers)handler.message?.(person,structuredClone(message));return true;}};
  const collab=mountCollaboration(get('collaboration'),room,async()=>({kind:'fraction',barIndex:1,shape:null})),panels=mountRoomPanels(get('classroom'));
  const activities=mountLiveActivities(get('live-activities'),room);
  const selectTool=value=>{get('board-tool').value=value;get('board-tool').dispatchEvent(new win.Event('change'));};
  function trace(points){
   for(const [i,[x,y]] of points.entries()){
    const type=i===0?'pointerdown':i===points.length-1?'pointerup':'pointermove';
    const event=new win.MouseEvent(type,{button:0,clientX:x,clientY:y,bubbles:true});
    Object.defineProperties(event,{isPrimary:{value:true},pointerId:{value:1}});canvas.dispatchEvent(event);
   }
  }
  const peer={person,room,observers,win,doc,get,painted,selectTool,trace,close(){activities();panels();collab();dom.window.close();}};
  rooms.set(person.id,peer);return peer;
 }
 const teacher=mount({id:'t',name:'Professor',isTeacher:true}),student=mount({id:'s',name:'Aluno',isTeacher:false});
 try{
  teacher.room.peers.set('s',{person:student.person});student.room.peers.set('t',{person:teacher.person});
  for(const fn of teacher.observers)fn.open?.(student.person);
  teacher.doc.querySelector('[data-room-panel="board"]').click();
  teacher.selectTool('text');assert.equal(teacher.get('board-text').closest('label').hidden,false);
  teacher.selectTool('ink-ai');assert.equal(teacher.get('board-text').closest('label').hidden,true);
  teacher.trace([[70,31],[77,28],[81,32],[75,38],[82,41],[79,48],[70,50]]);
  teacher.trace([[62,60],[70,59],[80,61],[88,60]]);
  teacher.trace([[70,70],[68,81],[81,81],[79,69],[79,90]]);
  assert.equal(teacher.get('board-canvas').width/teacher.get('board-canvas').height,.75);
  teacher.doc.querySelector('.board-colors button[aria-label="Vermelho"]').click();
  teacher.doc.querySelector('.board-weights button[aria-label="Fino"]').click();
  const ai=key=>teacher.doc.querySelector('[data-ai="'+key+'"]');
  ai('finish').click();await new Promise(resolve=>setImmediate(resolve));
  assert.equal(student.room.collaboration.state.board.length,0);
  ai('apply').click();
  const note=student.room.collaboration.state.board[0].action;
  assert.equal(note.color,'#c43f3f');assert.equal(note.width,2);
  assert.equal(note.type,'tidy-ink');assert.equal(note.strokes.length,3);assert.deepEqual(student.painted,[]);
  const height=teacher.get('board-canvas').height;
  const ys=i=>note.strokes[i].map(([,y])=>y*height);
  assert.ok(Math.max(...ys(0))<Math.min(...ys(1)) && Math.max(...ys(1))<Math.min(...ys(2)));
  assert.ok(Math.abs(Math.min(...ys(0))-28)<1 && Math.abs(Math.max(...ys(2))-90)<1);
  assert.deepEqual(note.strokes,teacher.room.collaboration.state.board[0].action.strokes);
  assert.ok(student.get('board-tool').querySelector('option[value="ink-ai"]').hidden);
  teacher.selectTool('shape');
  teacher.trace([[130,50],[151,49],[175,50],[193,50],[194,71],[193,100],[194,113],[166,113],[143,112],[130,113],[130,88],[129,70],[130,50]]);
  const shape=student.room.collaboration.state.board[1].action;assert.equal(shape.type,'draw');assert.equal(shape.points.length,5);
  teacher.get('board-undo').click();assert.equal(student.room.collaboration.state.board.length,1);
  assert.equal(student.get('activity-alert').hidden,true);
  const form=teacher.doc.querySelector('form[data-compose="question"]');
  form.elements.prompt.value='Quanto é 2 + 2?';form.dispatchEvent(new teacher.win.Event('submit',{bubbles:true,cancelable:true}));
  assert.equal(student.get('activity-alert').hidden,false);
  student.get('activity-alert').querySelector('button').click();
  assert.equal(student.get('activities-panel').hidden,false);assert.equal(student.get('activity-alert').hidden,true);
  assert.match(student.get('live-activities').textContent,/Quanto é 2 \+ 2/);
  const permission=teacher.get('board-permission');
  permission.checked=true;permission.dispatchEvent(new teacher.win.Event('change'));
  assert.equal(student.get('board-tool').querySelector('option[value="ink-ai"]').hidden,false);
  student.selectTool('ink-ai');
  student.trace([[72,25],[82,20],[92,25],[92,33],[86,42],[71,57],[94,57]]);
  const confirm=student.doc.querySelector('[data-ai="apply"]');
  assert.equal(confirm.disabled,false);confirm.click();
  assert.equal(teacher.room.collaboration.state.board.at(-1).author,'s');
  assert.equal(teacher.room.collaboration.state.board.at(-1).action.type,'tidy-ink');
  permission.checked=false;permission.dispatchEvent(new teacher.win.Event('change'));
  assert.equal(student.get('board-tool').value,'pen');
  assert.equal(student.get('board-tool').querySelector('option[value="ink-ai"]').hidden,true);
 }finally{student.close();teacher.close();}
});

test('a second teacher device can draft and recognize while the shared board reconnects',async()=>{
 const dom=new JSDOM(html,{pretendToBeVisual:true}),win=dom.window,doc=win.document;
 const canvas=doc.getElementById('board-canvas');
 win.HTMLCanvasElement.prototype.getContext=()=>new Proxy({},{get:()=>()=>{}});
 canvas.getBoundingClientRect=()=>({left:0,top:0,width:canvas.width,height:canvas.height});
 let calls=0;
 const room={self:{member_id:'device-2',isTeacher:true,coordinator_id:'device-1'},peers:new Map(),onData:()=>()=>{},sendData:()=>false};
 const close=mountCollaboration(doc.getElementById('collaboration'),room,async()=>{calls++;return {kind:'ink',barIndex:null,shape:null};});
 try{
  assert.equal(room.collaboration.ready,false);assert.equal(canvas.getAttribute('aria-disabled'),'false');
  for(const [type,y] of [['pointerdown',80],['pointermove',91],['pointerup',105]]){
   const event=new win.MouseEvent(type,{button:0,clientX:90,clientY:y});
   Object.defineProperties(event,{isPrimary:{value:true},pointerId:{value:1}});canvas.dispatchEvent(event);
  }
  doc.querySelector('[data-ai="finish"]').click();await new Promise(resolve=>setImmediate(resolve));
  assert.equal(calls,1);doc.querySelector('[data-ai="apply"]').click();
  assert.equal(room.collaboration.state.board.length,0);
  assert.equal(doc.querySelector('[data-ai="original"]').disabled,false);
 }finally{close();win.close();}
});
