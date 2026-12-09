import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';
import {mountCollaboration} from '../aulas-online/collaboration.mjs';
import {mountRoomPanels} from '../aulas-online/room-panels.mjs';
import {mountLiveActivities} from '../aulas-online/live-activities.mjs';

const html=readFileSync(new URL('../aulas-online/index.html',import.meta.url),'utf8');

test('teacher handwriting and shapes reach the student canvas and the activity alert opens the student form',()=>{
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
  const collab=mountCollaboration(get('collaboration'),room),panels=mountRoomPanels(get('classroom'));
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
  teacher.selectTool('handwriting');assert.equal(teacher.get('board-text').closest('label').hidden,true);
  teacher.doc.querySelector('[data-ink="alphabet"]').value='upper';
  teacher.trace([[70,30],[70,54],[71,80],[72,103],[91,104],[109,103]]);
  teacher.doc.querySelector('[data-ink="insert"]').click();
  const note=student.room.collaboration.state.board[0].action;
  assert.equal(note.type,'text');assert.equal(note.text,'L');assert.equal(student.painted.at(-1),'L');
  assert.deepEqual(note.position,teacher.room.collaboration.state.board[0].action.position);
  student.selectTool('handwriting');assert.equal(student.doc.querySelector('[data-ink="insert"]').disabled,true);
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
 }finally{student.close();teacher.close();}
});
