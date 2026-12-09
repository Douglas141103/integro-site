import {validTidyInk,toWireAction,fromWireAction} from './tidy-ink-wire.mjs?v=20261209-escrita1';

const scope='board-ink-preview';
const heartbeatMs=8000, expiryMs=90000, retryMs=120;
const sequenceByRoom=new WeakMap();
const count=n=>Number.isSafeInteger(n)&&n>=0;
const noop=()=>{};

// Only the latest complete board draft is relevant. It never consumes a board
// revision, an undo slot or the classroom's durable point budget.
export class RoomInkPreview {
 constructor(room,{changed=noop,clearRevision=()=>0,now=Date.now,
  setTimer=(callback,delay)=>globalThis.setTimeout(callback,delay),
  clearTimer=id=>globalThis.clearTimeout(id)}={}){
  this.room=room;this.changed=changed;this.clearRevision=clearRevision;
  this.now=now;this.setTimer=setTimer;this.clearTimer=clearTimer;
  this.peers=new Map();this.remote=new Map();this.received=new Map();this.syncTimes=new Map();
  this.local=null;this.pending=new Set();this.lastMotion=-Infinity;
  this.off=room.onData({
   open:person=>this.open(person),
   close:person=>this.close(person),
   message:(person,msg)=>this.receive(person,msg)
  });
 }
 next(){
  const n=(sequenceByRoom.get(this.room)||0)+1;
  sequenceByRoom.set(this.room,n);return n;
 }
 open(person){
  if(this.disposed)return;
  this.peers.set(person.id,person);
  if(this.local)this.sendFrame(person.id);
  if(person.isTeacher)this.ask(person.id);
  this.schedule();
 }
 close(person){
  this.peers.delete(person.id);this.pending.delete(person.id);
  this.received.delete(person.id);this.syncTimes.delete(person.id);
  if(this.remote.delete(person.id))this.changed();
  this.schedule();
 }
 ask(id){
  this.room.sendData(id,{scope,op:'sync',epoch:this.clearRevision()});
 }
 sendFrame(id){
  if(!this.local||this.local.epoch!==this.clearRevision())return;
  const send=this.room.sendPreviewData||this.room.sendData;
  if(send.call(this.room,id,this.local))this.pending.delete(id);
  else this.pending.add(id);
 }
 schedule(){
  if(this.timer!==undefined){this.clearTimer(this.timer);this.timer=undefined;}
  if(this.disposed)return;
  const now=this.now();
  let next=Infinity;
  if(this.local&&this.peers.size)next=this.nextBeat;
  if(this.pending.size)next=Math.min(next,this.nextRetry??now+retryMs);
  for(const id of this.remote.keys())next=Math.min(next,this.received.get(id).seen+expiryMs);
  if(!Number.isFinite(next))return;
  this.timer=this.setTimer(()=>{this.timer=undefined;this.tick();},Math.max(1,next-now));
  this.timer?.unref?.();
 }
 tick(){
  if(this.disposed)return;
  const now=this.now();
  if(this.pending.size){
   this.lastMotion=now;
   for(const id of this.pending)this.sendFrame(id);
   this.nextRetry=now+retryMs;
  }
  if(this.local&&this.peers.size&&now>=this.nextBeat){
   if(this.local.epoch===this.clearRevision()){
    const beat={scope,op:'beat',seq:this.local.seq,epoch:this.local.epoch};
    for(const id of this.peers.keys()){
     if(!this.pending.has(id))(this.room.sendPreviewData||this.room.sendData).call(this.room,id,beat);
    }
   }
   this.nextBeat=now+heartbeatMs;
  }
  let removed=false;
  for(const id of this.remote.keys()){
   if(now-this.received.get(id).seen>=expiryMs){this.remote.delete(id);removed=true;}
  }
  if(removed)this.changed();this.schedule();
 }
 publish(action,phase='adjusted'){
  if(this.disposed||this.room.closed||this.room.self.isTeacher!==true)return false;
  if(!action||phase==='clear'){
   if(this.local){
    const packet={scope,op:'end',seq:this.next(),epoch:this.clearRevision()};
    this.local=null;this.pending.clear();this.lastMotion=-Infinity;
    for(const id of this.peers.keys())this.room.sendData(id,packet);
    this.schedule();
   }
   return true;
  }
  if(!validTidyInk(action))return false;
  const encoded=toWireAction(action),now=this.now();
  this.local={scope,op:'frame',seq:this.next(),epoch:this.clearRevision(),action:encoded};
  this.nextBeat=now+heartbeatMs;
  // Pen-up corrections go out immediately. On dense drafts coalesce motion
  // frames to avoid a full-board bitmap or a queue of obsolete packets.
  const interval=Math.max(34,Math.ceil(encoded.ink.length/96));
  if(phase==='drawing'&&now-this.lastMotion<interval){
   for(const id of this.peers.keys())this.pending.add(id);
   this.nextRetry=this.lastMotion+interval;
  }else{
   this.lastMotion=now;this.nextRetry=now+retryMs;
   for(const id of this.peers.keys())this.sendFrame(id);
  }
  this.schedule();return true;
 }
 receive(person,msg){
  if(this.disposed||this.room.closed||!msg)return;
  if(msg.kind==='ready'&&person.isTeacher){
   // The main board listener updates the clear epoch when its snapshot ends.
   queueMicrotask(()=>{if(!this.disposed)for(const peer of this.peers.values())if(peer.isTeacher)this.ask(peer.id);});
  }
  if(msg.scope!==scope||!count(msg.epoch)||msg.epoch!==this.clearRevision())return;
  const id=person.id,now=this.now();
  if(msg.op==='sync'){
   if(!this.room.self.isTeacher||!this.local)return;
   const last=this.syncTimes.get(id);
   if(last&&last.epoch===msg.epoch&&now-last.at<350)return;
   this.syncTimes.set(id,{at:now,epoch:msg.epoch});this.sendFrame(id);this.schedule();return;
  }
  if(person.isTeacher!==true||!count(msg.seq)||!msg.seq)return;
  const prior=this.received.get(id);
  if(prior&&msg.seq<prior.seq)return;
  if(msg.op==='beat'){
   if(prior?.seq===msg.seq&&prior.ended)return;
   if(prior?.seq===msg.seq&&this.remote.has(id)){prior.seen=now;this.schedule();}
   else this.ask(id);
   return;
  }
  if(prior?.seq===msg.seq&&(prior.ended||this.remote.has(id)))return;
  if(msg.op==='end'){
   this.received.set(id,{seq:msg.seq,seen:now,ended:true});
   if(this.remote.delete(id))this.changed();
   this.schedule();return;
  }
  if(msg.op!=='frame'||msg.action?.type!=='tidy-ink')return;
  const action=fromWireAction(msg.action);
  if(!action)return;
  this.received.set(id,{seq:msg.seq,seen:now,ended:false});
  this.remote.set(id,action);this.changed();this.schedule();
 }
 clear(){
  this.publish(null);
  if(this.remote.size){
   for(const id of this.remote.keys())this.received.get(id).ended=true;
   this.remote.clear();this.changed();
  }
  this.schedule();
 }
 dispose(){
  if(this.disposed)return;
  this.publish(null);this.disposed=true;this.off?.();
  if(this.timer!==undefined)this.clearTimer(this.timer);
  this.remote.clear();this.received.clear();this.peers.clear();this.syncTimes.clear();this.pending.clear();
 }
}
