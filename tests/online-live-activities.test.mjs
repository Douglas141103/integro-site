import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {LiveActivities,mountLiveActivities} from '../aulas-online/live-activities.mjs';

// The transport supplies each sender's identity, as DirectRoom does.
function classroom(mount=room=>new LiveActivities(room)){
 const members=new Map();
 const traffic=[];
 const queue=[];
 function flush(){
  let count=0;
  while(queue.length){
   assert.ok(++count<300,'activity synchronization must settle');
   const {from,to,message}=queue.shift();
   const sender=members.get(from),receiver=members.get(to);
   if(sender&&receiver)for(const listener of receiver.listeners)listener.message?.(sender.person,structuredClone(message));
  }
 }
 function add(id,name,isTeacher=false){
  const person={id,name,isTeacher};
  const listeners=new Set();
  const peers=new Map([...members].map(([key,m])=>[key,{person:m.person}]));
  const room={
   self:{member_id:id,name,isTeacher,coordinator_id:'pc'},peers,
   onData(listener){
    listeners.add(listener);
    for(const peer of peers.values())listener.open?.(peer.person);
    return ()=>listeners.delete(listener);
   },
   sendData(to,message){
    if(!peers.has(to))return false;
    assert.ok(JSON.stringify(message).length<=16384,'message must fit the DirectRoom channel');
    const packet={from:id,to,message:structuredClone(message)};
    traffic.push(packet);queue.push(packet);return true;
   }
  };
  const member={person,room,listeners};
  members.set(id,member);
  member.model=mount(room);
  for(const [otherId,other] of members){
   if(otherId===id)continue;
   other.room.peers.set(id,{person});
   for(const listener of other.listeners)listener.open?.(person);
  }
  flush();
  return member;
 }
 function remove(id){
  const departing=members.get(id);
  departing.model.dispose();
  assert.equal(departing.listeners.size,0);
  members.delete(id);
  for(const other of members.values()){
   other.room.peers.delete(id);
   for(const listener of other.listeners)listener.close?.(departing.person);
  }
  flush();
 }
 return {add,remove,flush,traffic};
}

test('private answers and individual drawings reach both teachers and never another pupil',()=>{
 const c=classroom(),pc=c.add('pc','Professor',true),phone=c.add('phone','Professor',true);
 const ana=c.add('a','Ana'),bia=c.add('b','Bia');
 pc.model.open('question','Explique a sua estratégia.');
 pc.model.open('board','Desenhe uma fração.');
 c.flush();
 assert.equal(ana.model.activities.question.title,'Explique a sua estratégia.');
 assert.equal(bia.model.activities.board.title,'Desenhe uma fração.');
 const secret='Minha estratégia individual é decompor 48.';
 const drawing=[[[113,275],[411,804],[596,722]]];
 const offset=c.traffic.length;
 ana.model.answer(secret);
 ana.model.setBoard(drawing);
 c.flush();
 for(const teacher of [pc,phone]){
  assert.equal(teacher.model.work.question.get('a').value,secret);
  assert.equal(teacher.model.work.question.get('a').name,'Ana');
  assert.deepEqual(teacher.model.work.board.get('a').value,drawing);
 }
 assert.equal(ana.model.work.question.get('a').value,secret);
 assert.equal(bia.model.work.question.has('a'),false);
 assert.equal(bia.model.work.board.has('a'),false);
 for(const packet of c.traffic.slice(offset).filter(p=>p.to==='b')){
  const payload=JSON.stringify(packet.message);
  assert.ok(!payload.includes(secret)&&!payload.includes('[113,275]'),'individual work reached another student');
 }
 const late=c.add('late','Aluno que chegou depois');
 assert.equal(late.model.activities.question.id,pc.model.activities.question.id);
 assert.equal(late.model.activities.board.id,pc.model.activities.board.id);
 assert.equal(late.model.work.question.has('a'),false);
 assert.equal(late.model.work.board.has('a'),false);
 for(const packet of c.traffic.filter(p=>p.to==='late')){
  assert.ok(!JSON.stringify(packet.message).includes(secret));
  assert.ok(!JSON.stringify(packet.message).includes('[113,275]'));
 }
 phone.model.end('question');c.flush();
 assert.equal(ana.model.activities.question.closed,true);
 assert.equal(pc.model.work.question.get('a').value,secret);
 assert.throws(()=>ana.model.answer('Resposta depois do fim'));
 assert.equal(ana.model.activities.board.closed,false);
});

test('a second teacher device, a reconnecting peer and a fresh admission receive the permitted data',()=>{
 const c=classroom(),pc=c.add('pc','Professor',true),ana=c.add('a','Ana');
 pc.model.open('question','Qual é a unidade?', ['Metro','Litro']);c.flush();
 assert.throws(()=>ana.model.answer('Outro valor'));
 ana.model.answer('Metro');c.flush();
 const phone=c.add('phone','Professor',true);
 assert.equal(phone.model.activities.question.id,pc.model.activities.question.id);
 assert.equal(phone.model.work.question.get('a').value,'Metro');
 c.remove('pc');
 assert.equal(phone.model.work.question.get('a').value,'Metro');
 phone.model.end('question');c.flush();
 assert.equal(ana.model.activities.question.closed,true);
 const returning=c.add('pc','Professor',true);
 assert.equal(returning.model.activities.question.closed,true);
 assert.equal(returning.model.work.question.get('a').value,'Metro');
 c.remove('a');
 const samePupil=c.add('a','Ana');
 assert.equal(samePupil.model.activities.question.closed,true);
 assert.equal(samePupil.model.work.question.get('a').value,'Metro');
 // A fresh admission gets a new member ID. Matching a name cannot restore private work.
 const newPupil=c.add('outro','Ana');
 assert.equal(newPupil.model.activities.question.id,phone.model.activities.question.id);
 assert.equal(newPupil.model.work.question.size,0);
});

test('student and teacher actions follow the connected role and board bounds',()=>{
 const c=classroom(),pc=c.add('pc','Professora',true),ana=c.add('a','Ana'),bia=c.add('b','Bia');
 assert.throws(()=>ana.model.open('question','Pergunta'));
 assert.throws(()=>ana.model.end('board'));
 pc.model.open('question','O que observou?');
 pc.model.open('board','Marque um ponto.');c.flush();
 assert.throws(()=>pc.model.answer('Só para alunos'));
 assert.throws(()=>ana.model.setBoard([[[1001,0]]]));
 assert.throws(()=>ana.model.setBoard([[[NaN,1]]]));
 ana.model.answer('Registro da Ana');c.flush();
 const originalId=bia.model.activities.question.id;
 const offered=c.traffic.find(p=>p.from==='pc'&&p.to==='b'&&p.message.type==='activity'&&p.message.kind==='question');
 const answer=c.traffic.find(p=>p.from==='a'&&p.to==='pc'&&p.message.type==='work'&&p.message.kind==='question');
 assert.ok(offered&&answer);
 // A student data channel cannot deliver a teacher's definitions or replica state.
 for(const type of ['activity','mine','private-work']){
  const captured=type==='activity'?offered.message:answer.message;
  ana.room.sendData('b',{...captured,type});
 }
 c.flush();
 assert.equal(bia.model.activities.question.id,originalId);
 assert.equal(bia.model.work.question.size,0);
 pc.model.end('board');c.flush();
 assert.throws(()=>ana.model.setBoard([[[20,30]]]));
 for(const id of ['a','b','pc'])c.remove(id);
});

test('new activities start empty and late updates from the previous exercise stay out',()=>{
 const c=classroom(),pc=c.add('pc','Professora',true),ana=c.add('a','Ana');
 assert.throws(()=>pc.model.open('question','Alternativas',['Uma só']));
 assert.throws(()=>pc.model.open('question','Alternativas',['A','A']));
 pc.model.open('question','Primeira pergunta');c.flush();
 const previous=pc.model.activities.question.id;
 ana.model.answer('Rascunho antigo');c.flush();
 const oldAnswer=c.traffic.find(p=>p.from==='a'&&p.message.type==='work').message;
 ana.model.answer('Resposta revisada');c.flush();
 ana.room.sendData('pc',oldAnswer);c.flush();
 assert.equal(pc.model.work.question.get('a').value,'Resposta revisada');
 pc.model.end('question');c.flush();
 pc.model.open('question','Segunda pergunta');c.flush();
 assert.notEqual(pc.model.activities.question.id,previous);
 assert.equal(pc.model.work.question.size,0);
 assert.equal(ana.model.work.question.size,0);
 ana.room.sendData('pc',oldAnswer);c.flush();
 assert.equal(pc.model.work.question.size,0);
 assert.throws(()=>ana.model.answer('a'.repeat(1001)));
 assert.throws(()=>ana.model.answer('   '));
 c.remove('pc');
 assert.throws(()=>ana.model.answer('Professor indisponível'));
 c.remove('a');
 assert.equal(ana.model.work.question.size,0);
 assert.equal(ana.model.activities.question,null);
});

test('teacher and pupils use the activity forms, drawing canvas, result view and end controls',()=>{
 const c=classroom(room=>{
  const dom=new JSDOM('<main></main>',{pretendToBeVisual:true});
  const {window}=dom,root=window.document.querySelector('main');
  window.HTMLCanvasElement.prototype.getContext=()=>({fillRect(){},beginPath(){},moveTo(){},lineTo(){},stroke(){}});
  const dispose=mountLiveActivities(root,room);
  return {root,window,dispose:()=>{dispose();assert.equal(root.childElementCount,0);window.close();}};
 });
 const pc=c.add('pc','Professor',true).model,a=c.add('a','Ana').model,b=c.add('b','Bia').model;
 const announcements=[];
 a.root.addEventListener('class-activity-started',event=>announcements.push(event.detail.label));
 function submit(view,form){
  form.dispatchEvent(new view.window.Event('submit',{bubbles:true,cancelable:true}));
  c.flush();
 }
 function stroke(view,x){
  const canvas=view.root.querySelector('canvas[data-editable="true"]');
  canvas.getBoundingClientRect=()=>({left:0,top:0,width:200,height:100});
  for(const [type,clientX] of [['pointerdown',x],['pointermove',x+20],['pointerup',x+20]]){
   const event=new view.window.MouseEvent(type,{bubbles:true,cancelable:true,button:0,clientX,clientY:40});
   Object.defineProperty(event,'pointerId',{value:1});
   canvas.dispatchEvent(event);
  }
  c.flush();
 }
 try{
  assert.equal(a.root.querySelector('[data-compose]'),null);
  const q=pc.root.querySelector('[data-compose="question"]');
  q.elements.prompt.value='Qual unidade mede o volume?';
  q.elements.format.value='choice';
  q.elements.format.dispatchEvent(new pc.window.Event('change',{bubbles:true}));
  assert.equal(q.querySelector('[data-choice-options]').hidden,false);
  q.elements.choices.value='Metro\nLitro';
  submit(pc,q);
  const answer=a.root.querySelector('[data-answer]');
  answer.querySelector('input[value="Litro"]').checked=true;
  submit(a,answer);
  assert.match(a.root.querySelector('[data-submitted]').textContent,/Litro/);
  assert.equal(b.root.querySelector('[data-submitted]').textContent,'');
  assert.equal(pc.root.querySelector('[data-results]').textContent,'1 resposta recebida');
  assert.match(pc.root.querySelector('.live-answer-list').textContent,/AnaLitro/);
  assert.match(pc.root.querySelector('[data-tally]').textContent,/Litro\s*·\s*1/);

  const task=pc.root.querySelector('[data-compose="board"]');
  task.elements.prompt.value='Desenhe um retângulo.';submit(pc,task);
  assert.deepEqual(announcements,['Pergunta rápida','Quadros individuais']);
  stroke(a,20);stroke(b,110);
  const picker=pc.root.querySelector('[data-board-student]');
  assert.deepEqual(Array.from(picker.options,o=>o.textContent),['Ana','Bia']);
  picker.value='b';picker.dispatchEvent(new pc.window.Event('change',{bubbles:true}));
  assert.equal(picker.value,'b');
  assert.equal(pc.root.querySelector('canvas').hidden,false);
  assert.equal(a.root.querySelector('[data-board-student]'),null);
  const undo=a.root.querySelector('[data-live-action="undo"]');
  assert.equal(undo.disabled,false);undo.click();c.flush();assert.equal(undo.disabled,true);
  stroke(a,30);
  const clear=a.root.querySelector('[data-live-action="clear"]'),prompt=a.root.querySelector('[data-confirm-clear]');
  clear.click();a.root.querySelector('[data-live-action="cancel-clear"]').click();
  assert.equal(prompt.hidden,true);assert.equal(undo.disabled,false);
  clear.click();assert.equal(prompt.hidden,false);
  a.root.querySelector('[data-live-action="confirm-clear"]').click();c.flush();
  assert.equal(prompt.hidden,true);assert.equal(undo.disabled,true);
  assert.equal(b.root.querySelector('[data-live-action="undo"]').disabled,false);

  pc.root.querySelector('[data-tool="question"] [data-live-action="end"]').click();
  pc.root.querySelector('[data-tool="board"] [data-live-action="end"]').click();c.flush();
  assert.equal(a.root.querySelector('[data-answer]'),null);
  assert.equal(a.root.querySelector('canvas').dataset.editable,'false');
  assert.match(pc.root.querySelector('.live-answer-list').textContent,/AnaLitro/);
  assert.ok(pc.root.querySelector('[data-compose="question"]'));
 }finally{
  for(const id of ['a','b','pc'])c.remove(id);
 }
});
