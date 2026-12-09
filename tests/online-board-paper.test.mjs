import assert from 'node:assert/strict';
import test from 'node:test';
import {ClassroomCollaboration} from '../aulas-online/collaboration.mjs';

const teacher = {id:'pc',name:'Professor',isTeacher:true};
const phone = {id:'phone',name:'Professor no celular',isTeacher:true};
const pupil = {id:'child',name:'Aluna',isTeacher:false};
function paper(size,fill) {
  // Transport sample with the same JPEG signature and size as the cropped data URL.
  const bytes = Buffer.alloc(size,fill);
  bytes.set([0xff,0xd8,0xff],0);bytes.set([0xff,0xd9],size-2);
  return {width:640,height:320,dataUrl:'data:image/jpeg;base64,'+bytes.toString('base64')};
}
function network() {
  const nodes = new Map(), queue = [], sent = [], changes = new Map();
  let coordinator = teacher.id;
  function add(person) {
    changes.set(person.id,[]);
    const model = new ClassroomCollaboration({self:person,coordinatorId:coordinator,
      peers:()=>[...nodes.values()].filter(item=>item.self.id!==person.id).map(item=>item.self),
      send:(id,msg)=>{
        if (!nodes.has(id)) return false;
        const packet={from:person,to:id,msg:structuredClone(msg)};
        queue.push(packet);sent.push(packet);return true;
      },paperChanged:p=>changes.get(person.id).push(p)});
    nodes.set(person.id,model);
    if(person.id!==coordinator) model.open(nodes.get(coordinator).self);
    return model;
  }
  function step() {
    const packet=queue.shift();
    if(packet) nodes.get(packet.to)?.receive(packet.from,packet.msg);
    return packet;
  }
  function flush() { while(queue.length) step(); }
  function leaveAndPromote(old,next) {
    flush();nodes.delete(old.id);coordinator=next.id;
    for(const model of nodes.values()) model.closed(old);
    nodes.get(next.id).setCoordinator(next.id);
    for(const model of nodes.values()) if(model.self.id!==next.id)model.setCoordinator(next.id);
    flush();
  }
  return {nodes, sent, queue, changes, add, step, flush, leaveAndPromote};
}

test('teacher sends a single atomic paper update through multiple ordered packets; late pupils receive it', () => {
  const net=network(),main=net.add(teacher),child=net.add(pupil);net.flush();net.sent.length=0;
  const page=paper(32000,0xaa);
  main.paper.replace(page);
  const chunks=net.sent.filter(p=>p.to===pupil.id&&p.msg.part==='chunk');
  assert.ok(chunks.length>1);
  let length=0;
  for(const {msg} of chunks){assert.equal(msg.offset,length);length+=msg.data.length;}
  assert.equal(length,page.dataUrl.split(',')[1].length);
  while(net.queue.length>1){net.step();assert.equal(child.paper.value,null);}
  net.step();assert.deepEqual(child.paper.value,page);
  assert.equal(net.changes.get(pupil.id).filter(Boolean).length,1);
  const newcomer=net.add({id:'late',name:'Colega',isTeacher:false});net.flush();
  assert.equal(newcomer.ready,true);assert.deepEqual(newcomer.paper.value,page);
});

test('a pupil cannot upload or remove the worksheet, including when board writing is enabled', () => {
  const net=network(),main=net.add(teacher),child=net.add(pupil);net.flush();
  const first=paper(600,1);main.paper.replace(first);main.submit({type:'permission',allowed:true});net.flush();
  assert.equal(child.state.allowed,true);
  assert.throws(()=>child.paper.replace(paper(600,2)),/professor/);
  assert.throws(()=>child.paper.replace(null),/professor/);
  main.receive(pupil,{kind:'board-paper',part:'empty'});
  assert.deepEqual(main.paper.value,first);assert.deepEqual(child.paper.value,first);
});

test('a second teacher replaces through the coordinator, then keeps the sheet on promotion and can remove it for everyone', () => {
  const net=network(),main=net.add(teacher),second=net.add(phone),child=net.add(pupil);net.flush();
  const first=paper(600,1),next=paper(23000,2);
  main.paper.replace(first);net.flush();net.sent.length=0;
  second.paper.replace(next);
  assert.deepEqual(second.paper.value,first);
  assert.ok(net.sent.every(packet=>packet.to===teacher.id));
  net.flush();for(const model of [main,second,child])assert.deepEqual(model.paper.value,next);
  net.leaveAndPromote(teacher,phone);
  assert.ok(second.isCoordinator);assert.ok(child.ready);assert.deepEqual(child.paper.value,next);
  const late=net.add({id:'later',name:'Colega',isTeacher:false});net.flush();assert.deepEqual(late.paper.value,next);
  second.paper.replace(null);net.flush();for(const model of [second,child,late])assert.equal(model.paper.value,null);
});

test('incomplete replacement is discarded on disconnect and a clean new transfer still works', () => {
  const net=network(),main=net.add(teacher),child=net.add(pupil);net.flush();
  const old=paper(200,1),next=paper(35000,3);
  main.paper.replace(old);net.flush();main.paper.replace(next);
  net.step();net.step();assert.deepEqual(child.paper.value,old);
  child.closed(teacher);net.queue.length=0;assert.equal(child.paper.incoming.size,0);
  child.open(teacher);net.flush();assert.deepEqual(child.paper.value,next);
});
