import assert from 'node:assert/strict';
import test from 'node:test';
import {RoomInkPreview} from '../aulas-online/live-ink-preview.mjs';
import {DirectRoom} from '../aulas-online/direct-room.mjs';
import {toWireAction} from '../aulas-online/tidy-ink-wire.mjs';

const teacher={id:'teacher',isTeacher:true},phone={id:'phone',isTeacher:true},student={id:'student',isTeacher:false};
const mark=(y=.2)=>({type:'tidy-ink',strokes:[[[.2,.1],[.5,y]]],color:'#183f36',width:4});
function classroom(){
 let now=0,serial=0;
 const timers=new Map(),users=new Map(),traffic=[],links=new Set();
 const setTimer=(fn,delay)=>{timers.set(++serial,{fn,at:now+delay});return serial;};
 const clearTimer=id=>timers.delete(id);
 function advance(ms){
  const end=now+ms;
  while(true){
   const next=[...timers].sort((a,b)=>a[1].at-b[1].at)[0];if(!next||next[1].at>end)break;
   now=next[1].at;timers.delete(next[0]);next[1].fn();
  }
  now=end;
 }
 function mount(person){
  let handler,epoch=0,congested=false,live=true;
  const room={self:{member_id:person.id,isTeacher:person.isTeacher},
   onData(h){handler=h;return ()=>{handler=null;};},
   sendData(id,msg){
    if(!links.has([person.id,id].sort().join(':')))return false;
    traffic.push({to:id,from:person,msg:structuredClone(msg)});
    if(live)users.get(id)?.receive(person,structuredClone(msg));return true;
   },
   sendPreviewData(id,msg){return !congested&&this.sendData(id,msg);}
  };
  const preview=new RoomInkPreview(room,{clearRevision:()=>epoch,now:()=>now,setTimer,clearTimer});
  const device={room,person,preview,epoch:n=>{epoch=n;},block:value=>{congested=value;},deliver:value=>{live=value;},
   open:p=>handler.open(p),close:p=>handler.close(p),receive:(p,msg)=>handler?.message(p,msg)};
  users.set(person.id,device);return device;
 }
 function pair(a,b){
  links.add([a.person.id,b.person.id].sort().join(':'));
  a.open(b.person);b.open(a.person);
 }
 return {mount,pair,traffic,advance,timers};
}
test('a draft travels directly from either teacher; correction, out-of-order moves and cancel leave no old ink',()=>{
 const c=classroom(),t=c.mount(teacher),p=c.mount(phone),s=c.mount(student);c.pair(t,s);c.pair(p,s);
 t.preview.publish(mark(.3),'drawing');const old=c.traffic.at(-1).msg;
 p.preview.publish(mark(.6),'adjusted');
 assert.equal(s.preview.remote.size,2);
 t.preview.publish(mark(.8),'adjusted');const final=c.traffic.at(-1).msg;
 const visible=s.preview.remote.get(teacher.id);assert(Math.abs(visible.strokes[0][1][1]-.8)<.001);
 s.receive(teacher,old);assert.strictEqual(s.preview.remote.get(teacher.id),visible);
 t.preview.publish(null);s.receive(teacher,final);assert(!s.preview.remote.has(teacher.id));
 assert(s.preview.remote.has(phone.id));
 assert.equal(s.preview.publish(mark()),false);s.receive(student,{...final,seq:100,author:'teacher'});assert(!s.preview.remote.has(student.id));
 s.receive(phone,{...final,seq:100,action:{type:'tidy-ink',ink:'over',lengths:[4097]}});
 assert(Math.abs(s.preview.remote.get(phone.id).strokes[0][1][1]-.6)<.001);
});
test('idle ink stays visible, late students receive current ink, a silent disconnect expires and heartbeat resynchronises',()=>{
 const c=classroom(),t=c.mount(teacher),s=c.mount(student);
 t.preview.publish(mark());assert.equal(c.traffic.length,0);assert.equal(c.timers.size,0);
 c.pair(t,s);assert(s.preview.remote.has(teacher.id));c.traffic.length=0;
 c.advance(96000);assert(s.preview.remote.has(teacher.id));
 assert(c.traffic.every(({msg})=>msg.op==='beat'&&msg.action===undefined));
 const late=c.mount({id:'late',isTeacher:false});c.pair(t,late);assert.deepEqual(late.preview.remote,s.preview.remote);
 t.deliver(false);c.advance(96000);assert.equal(s.preview.remote.size,0);
 t.deliver(true);c.advance(8100);assert(s.preview.remote.has(teacher.id));assert(late.preview.remote.has(teacher.id));
 s.close(teacher);assert.equal(s.preview.remote.size,0);
});
test('clear invalidates stale drafts even if received late; a replica with a fresh board snapshot recovers the matching draft',async()=>{
 const c=classroom(),t=c.mount(teacher),s=c.mount(student);c.pair(t,s);
 t.preview.publish(mark(.3));const old=c.traffic.at(-1).msg;
 s.epoch(5);s.preview.clear();s.receive(teacher,{...old,seq:99});assert.equal(s.preview.remote.size,0);
 t.epoch(5);t.preview.clear();t.preview.publish(mark(.7));assert(s.preview.remote.has(teacher.id));
 const late=c.mount({id:'late',isTeacher:false});c.pair(t,late);assert.equal(late.preview.remote.size,0);
 late.epoch(5);late.receive(teacher,{kind:'ready'});await Promise.resolve();assert(late.preview.remote.has(teacher.id));
});
test('congestion coalesces motion; a released pen sends the latest correction and reconnects within the RTC size limit',()=>{
 const c=classroom(),t=c.mount(teacher),s=c.mount(student);c.pair(t,s);
 t.block(true);for(let i=0;i<80;i++)t.preview.publish(mark(i/80),'drawing');
 t.preview.publish(mark(.9),'adjusted');assert.equal(s.preview.remote.size,0);
 t.block(false);c.advance(130);
 assert(Math.abs(s.preview.remote.get(teacher.id).strokes[0][1][1]-.9)<.001);
 assert.equal(c.traffic.filter(({msg})=>msg.op==='frame').length,1);
 const full=mark();full.strokes=[Array.from({length:4096},(_,n)=>[(n%1024)/1023,Math.floor(n/1024)/4])];
 t.preview.publish(full);assert.equal(s.preview.remote.get(teacher.id).strokes[0].length,4096);
 assert(Buffer.byteLength(JSON.stringify(c.traffic.at(-1).msg))<=16384);
 const invalid=mark();invalid.strokes=[Array(4097).fill([0,0])];assert.equal(t.preview.publish(invalid),false);
 t.preview.dispose();assert.equal(s.preview.remote.size,0);s.preview.dispose();assert.equal(c.timers.size,0);
});
test('transient transport never queues a stale frame alongside a pending board event',()=>{
 const sent=[],channel={readyState:'open',bufferedAmount:40000,send:msg=>sent.push(msg)};
 const peer={outbox:[],channel},room={peers:new Map([['s',peer]])};
 const msg={scope:'board-ink-preview',op:'frame',epoch:0,seq:1,action:toWireAction(mark())};
 assert.equal(DirectRoom.prototype.sendPreviewData.call(room,'s',msg),false);channel.bufferedAmount=0;
 peer.outbox.push('evento persistente');assert.equal(DirectRoom.prototype.sendPreviewData.call(room,'s',msg),false);
 peer.outbox.shift();assert.equal(DirectRoom.prototype.sendPreviewData.call(room,'s',msg),true);
 assert.deepEqual(sent.map(JSON.parse),[msg]);assert.deepEqual(peer.outbox,[]);
});
test('browser timers receive their Window receiver while scheduling, replacing and ending previews',()=>{
 const savedSet=globalThis.setTimeout,savedClear=globalThis.clearTimeout,active=new Set();
 let preview,listener,serial=0;
 try{
  globalThis.setTimeout=function(callback,delay){
   assert.equal(this,globalThis,'native Window.setTimeout receiver');assert.equal(typeof callback,'function');
   assert(delay>0);active.add(++serial);return serial;
  };
  globalThis.clearTimeout=function(id){
   assert.equal(this,globalThis,'native Window.clearTimeout receiver');active.delete(id);
  };
  const room={self:{isTeacher:true},onData(observer){listener=observer;return ()=>{};},sendData:()=>true};
  preview=new RoomInkPreview(room);listener.open(student);preview.publish(mark());
  assert.equal(active.size,1);preview.publish(mark(.9),'adjusted');assert.equal(active.size,1);
  preview.publish(null);assert.equal(active.size,0);preview.publish(mark());preview.dispose();assert.equal(active.size,0);
 }finally{globalThis.setTimeout=savedSet;globalThis.clearTimeout=savedClear;}
});
