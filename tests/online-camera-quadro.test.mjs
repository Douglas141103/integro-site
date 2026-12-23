import test from 'node:test';
import assert from 'node:assert/strict';
import {openPaperCamera} from '../aulas-online/camera-quadro.mjs';
import {DirectRoom} from '../aulas-online/direct-room.mjs';

test('paper capture requests only the rear lens, never audio or a front-camera fallback',async()=>{
 const calls=[];
 let stopped=0;
 const track={readyState:'live',stop(){stopped++;},getSettings:()=>({facingMode:'environment'})};
 const devices={async getUserMedia(constraints){
  calls.push(constraints);
  return {getTracks:()=>[track],getVideoTracks:()=>[track]};
 }};
 assert.equal(await openPaperCamera(devices),track);
 assert.equal(calls.length,1);
 assert.equal(calls[0].audio,false);
 assert.deepEqual(calls[0].video.facingMode,{exact:'environment'});
 assert.equal(stopped,0);
 track.getSettings=()=>({facingMode:'user'});
 await assert.rejects(openPaperCamera(devices),/traseira/);
 assert.equal(stopped,1);
 const denial=new DOMException('denied','NotAllowedError');
 await assert.rejects(openPaperCamera({async getUserMedia(){calls.push(null);throw denial;}}),denial);
 assert.equal(calls.length,3);
});

function setup(teacher){
 const events=[],transceivers=[],channels=[];
 const pc={
  createDataChannel(name){channels.push(name);return {readyState:'connecting'};},
  getTransceivers:()=>transceivers,
  addTransceiver(kind,options){
   const item={kind,...options,sender:{replaceTrack:async()=>{}}};transceivers.push(item);return item;
  },close(){}
 };
 const room=new DirectRoom({admission:{member_id:'a',isTeacher:teacher},mediaDevices:{},context:{},
  rtcFactory:()=>pc,call:async()=>({}),view:{
   participant(){},track:(id,slot)=>events.push(slot),closed(){},controls(){}
  }});
 room.interpreter={receive:()=>events.push('translated'),dispose(){},refresh(){}};
 room.paperCamera={receive:()=>events.push('paper'),hold:x=>events.push(x?'paused':'resumed'),dispose:()=>events.push('disposed')};
 const receive=(index,kind)=>pc.ontrack({transceiver:transceivers[index],track:{kind}});
 return {room,transceivers,events,channels,receive};
}

test('teacher video, screen, translation and the document camera use distinct channels',async()=>{
 const {room,transceivers,events,channels,receive}=setup(false);
 try{
  const peer=room.addPeer({id:'z',protocol:7,isTeacher:true});
  assert.deepEqual(peer.slots,['audio','camera','screen','interpreted','paper']);
  assert.deepEqual(transceivers.map(t=>t.kind),['audio','video','video','audio','video']);
  assert.equal(transceivers[4].direction,'recvonly');
  assert.ok(channels.includes('integro-translation-v1'));
  receive(1,'video');receive(2,'video');receive(3,'audio');receive(4,'video');
  receive(4,'audio');
  assert.deepEqual(events,['camera','screen','translated','paper']);
  await assert.rejects(room.setMedia('paper',true),/inválido/);
  room.holdMedia(true);room.holdMedia(false);
  assert.deepEqual(events.slice(-2),['paused','resumed']);
 }finally{await room.disconnect();}
 assert.equal(events.at(-1),'disposed');
});

test('only a teacher can originate paper, including from a second device',async()=>{
 for(const [local,remote,protocol,direction] of [
  [true,false,7,'sendonly'],[true,true,7,'sendrecv'],[false,false,7,null],
  [true,false,6,null],[false,true,6,null],[true,true,6,null]
 ]){
  const {room,transceivers,events,receive}=setup(local);
  try{
   const peer=room.addPeer({id:'z',isTeacher:remote,protocol});
   const index=peer.slots.indexOf('paper');
   assert.equal(transceivers[index]?.direction??null,direction);
   if(direction){
    receive(index,'video');
    assert.deepEqual(events,remote?['paper']:[]);
   }
   if(protocol===6)assert.equal(peer.slots.length,local===remote?3:4);
  }finally{await room.disconnect();}
 }
});

test('turning on the call camera cannot displace a paper capture on the same device',async()=>{
 const {room}=setup(true);let stopped=false;
 room.paperCamera.capturing=true;
 try{
  await assert.rejects(room.setMedia('camera',true,{stop(){stopped=true;}}),/Câmera Quadro/);
  assert.equal(stopped,true);
  assert.equal(room.localParticipant.isCameraEnabled,false);
 }finally{await room.disconnect();}
});
