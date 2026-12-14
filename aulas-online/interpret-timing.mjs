// Keep audio on live WebRTC tracks. A target is a hint, not a guaranteed playout time.
export function lowDelay(receiver){
 if(!receiver)return;
 try{
  if('jitterBufferTarget' in receiver){receiver.jitterBufferTarget=20;return;}
 }catch{}
 try{if('playoutDelayHint' in receiver)receiver.playoutDelayHint=.020;}catch{}
}

// Give the translated voice precedence over the camera and screen share when
// the browser exposes per-sender bandwidth priorities. Never await on the audio path.
export async function preferVoice(sender){
 try{
  const params=sender.getParameters?.(),enc=params?.encodings?.[0];
  if(!enc||!('priority' in enc)||enc.priority==='high')return;
  enc.priority='high';
  if('networkPriority' in enc)enc.networkPriority='high';
  await sender.setParameters(params);
 }catch{/* Optional hints can be refused while negotiating or changing devices. */}
}

// Use local, monotonic time on the receiving device for both signals. Only measure
// the first burst after silence. No assumptions about clocks on the other phone.
export function makeOnsetMeter(){
 let last=-Infinity,first=null,prior=-Infinity;
 return (now,original,translated)=>{
  if(!Number.isFinite(original)||!Number.isFinite(translated))return;
  if(now-prior>750)first=null;
  prior=now;
  if(first!==null&&now-first>15000)first=null;
  if(original>=.018&&now-last>=1600&&first===null)first=now;
  if(original>=.018||translated>=.012)last=now;
  if(translated>=.012&&first!==null){
   const delay=now-first;first=null;
   if(delay>=100)return delay;
  }
 };
}

// Fast attack, slow release. Avoid switching volume on each syllable or single click.
export function makeSpeechGate(){
 let onset=null,last=-Infinity,speaking=false,previous=-Infinity;
 return (now,level)=>{
  if(now-previous>550){onset=null;speaking=false;}
  previous=now;
  if(level>=(speaking ? .013 : .028)){
   onset??=now;last=now;
   if(now-onset>=70)speaking=true;
  }else if(!speaking||now-last>=330){onset=null;speaking=false;}
  return speaking;
 };
}

async function level(trackEnd,local=false){
 if(!trackEnd)return;
 try{
  if(!local&&trackEnd.getSynchronizationSources){
   const sample=trackEnd.getSynchronizationSources()[0];
   if(Number.isFinite(sample?.audioLevel))
    return performance.now()-sample.timestamp<400?sample.audioLevel:0;
  }
  if(!trackEnd.getStats)return;
  const stats=await trackEnd.getStats();
  for(const s of stats.values()){
   if(s.type!==(local?'media-source':'inbound-rtp')||(s.kind&&s.kind!=='audio'))continue;
   if(Number.isFinite(s.audioLevel))return s.audioLevel;
  }
 }catch{/* Stats are optional, including during device changes. */}
}

// Never record, pause or queue audio. Sampling is enabled only for live translations.
export function monitorSpeech(room,receivers,options){
 let timer,revision=0,gate=makeSpeechGate(),speaking=false,source=null,pending=false;
 function setSpeaking(next){
  if(speaking===next)return;
  speaking=next;options.onSpeech(next);
 }
 function reset(){
  revision++;clearInterval(timer);timer=null;
  source=null;gate=makeSpeechGate();setSpeaking(false);
 }
 async function sample(){
  if(pending)return;
  pending=true;
  const current=revision;
  try{
   const now=performance.now(),mic=room.tracks.audio;
   const watch=[...receivers.values()].filter(r=>r.live&&!r.peer.person.micBlocked);
   const local=watch.find(r=>r.peer.senders?.[0]?.track===mic)?.peer.senders?.[0];
   const measuring=mic?.readyState==='live'&&!room.self.micBlocked&&options.priority();
   const voice=measuring&&local?level(local,true):null;
   const remote=watch.map(async r=>{
    if(!r.measure||!r.original||!r.translated)return;
    const [a,b]=await Promise.all([level(r.original),level(r.translated)]);
    if(current!==revision||!r.live||!r.measure)return;
    const ms=r.measure(now,a,b);
    if(ms!==undefined&&now-r.measuredAt>=6000){r.measuredAt=now;options.onDelay(r.peer.person,ms);}
   });
   const value=await voice;
   if(current===revision&&source===mic)setSpeaking(Boolean(measuring&&options.priority()&&gate(now,value??0)));
   await Promise.all(remote);
  }finally{pending=false;}
 }
 function update(){
  const any=[...receivers.values()].some(r=>r.live);
  if(!any||room.audioMuted){reset();return;}
  if(source!==room.tracks.audio){reset();source=room.tracks.audio;}
  if(!options.priority())setSpeaking(false);
  if(!timer){timer=setInterval(sample,100);void sample();}
 }
 return {update,dispose:reset};
}
