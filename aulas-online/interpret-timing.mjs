// Keep audio on live WebRTC tracks. A target is a hint, not a guaranteed playout time.
export function lowDelay(receiver,ms=20){
 if(!receiver)return;
 try{
  if('jitterBufferTarget' in receiver){receiver.jitterBufferTarget=ms;return;}
 }catch{}
 try{if('playoutDelayHint' in receiver)receiver.playoutDelayHint=ms/1000;}catch{}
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

// The receiver still owns playout. Ask for less buffering only after two clean
// windows. With loss or jitter, back off until packets arrive regularly again.
export function playoutPolicy(){
 let prev,good=0,target=20;
 return stats=>{
  const {packetsReceived:received,packetsLost:lost,jitter,ssrc}=stats;
  if(![received,lost,jitter].every(Number.isFinite))return;
  const old=prev;prev={received,lost,ssrc};
  if(!old||old.ssrc!==ssrc||received<old.received){good=0;target=20;return target;}
  const packets=received-old.received,missing=Math.max(0,lost-old.lost);
  if(packets+missing<12)return;
  const loss=missing/(packets+missing);
  if(loss>.035||jitter>.045){good=0;target=40;}
  else if(loss<.01&&jitter<.015){if(++good>=2)target=0;}
  else {good=0;target=20;}
  return target;
 };
}

export function followPlayout(receiver,onRisk){
 lowDelay(receiver);
 if(!receiver?.getStats)return ()=>{};
 const policy=playoutPolicy();
 let done=false,busy=false,target=20;
 async function read(){
  if(busy||done)return;
  busy=true;
  try{
   const stats=await receiver.getStats();
   if(done)return;
   for(const s of stats.values()){
    if(s.type!=='inbound-rtp'||(s.kind&&s.kind!=='audio'))continue;
    const ms=policy(s);
    if(ms!=null&&ms!==target){target=ms;lowDelay(receiver,ms);onRisk(ms===40);}
    break;
   }
  }catch{/* Keep browser defaults where receiver statistics are unavailable. */}
  finally{busy=false;}
 }
 const timer=setInterval(read,2500);void read();
 return ()=>{done=true;clearInterval(timer);if(target===40)onRisk(false);};
}

// Require two consecutive samples but keep the first time. Do not interpret a
// tap on a headset as the start of a sentence. last is the last voiced sample,
// not the end of the hangover used to keep the indicator stable between words.
function detector(threshold){
 let first=null,last=-Infinity;
 return (now,value)=>{
  if(value<threshold){first=null;return {last};}
  first??=now;
  if(now-first<60)return {last};
  const start=now-last>330?first:undefined;
  last=now;
  return {start,last};
 };
}

// Both clocks are local to the listener. Observe each speaker independently.
// A turn is a pair of bursts separated from other turns by quiet on both tracks.
export function makeTurnMeter(){
 let source,voice,previous,first,heard,priorSound,restUntil;
 function reset(){
  source=detector(.018);voice=detector(.012);previous=priorSound=restUntil=-Infinity;
  first=heard=null;
 }
 reset();
 return (now,original,translated)=>{
  if(now-previous>500)reset();
  // During connection, the first media packet of the translated track may
  // arrive well after the source. Keep sensing the original in the meantime.
  if(!Number.isFinite(original)&&!Number.isFinite(translated))return {phase:''};
  previous=now;
  const a=source(now,Number.isFinite(original)?original:0),b=voice(now,Number.isFinite(translated)?translated:0);
  const result={phase:''};
  if(a.start!==undefined&&first!==null&&heard===null&&a.start-priorSound>2000){
   // A second question before an answer makes the pairing ambiguous.
   first=null;
  }else if(a.start!==undefined&&first===null&&a.start-priorSound>=900){
   first=a.start;heard=null;restUntil=-Infinity;
  }
  priorSound=Math.max(a.last,b.last);
  const sinceSource=now-a.last,sinceVoice=now-b.last;
  if(first!==null&&heard===null){
   if(sinceSource>6500||now-first>15000)first=null;
   else if(b.start!==undefined){
    if(b.start-first>=100){heard=b.start;result.onset=heard-first;}
    else first=null;
   }
  }
  if(heard!==null&&now-priorSound>=900){
   // Do not invent a zero when the last original phrase has no matching output.
   if(Number.isFinite(original)&&Number.isFinite(translated)&&b.last>=a.last&&b.last-a.last<=15000)result.tail=b.last-a.last;
   first=heard=null;restUntil=now+1250;
  }
  if(sinceSource<350)result.phase='talk';
  else if(sinceVoice<900)result.phase='voice';
  else if(first!==null&&heard===null)result.phase='wait';
  else if(now<restUntil)result.phase='pause';
  result.receiving=sinceVoice<550;
  return result;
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
    const measure=r.measure;
    if(!measure||!r.translated)return;
    const [a,b]=await Promise.all([level(r.original),level(r.translated)]);
    if(current!==revision||!r.live||r.measure!==measure)return;
    options.onTurn(r,measure(now,a,b),now);
   });
   const value=await voice;
   if(current===revision&&source===mic)setSpeaking(Boolean(measuring&&options.priority()&&gate(now,value??0)));
   await Promise.all(remote);
  }finally{pending=false;}
 }
 function update(){
  const any=[...receivers.values()].some(r=>r.live);
  if(!any||room.audioMuted){
   if(timer)for(const r of receivers.values())if(r.live){
    r.measure=makeTurnMeter();options.onTurn(r,{phase:'',receiving:false},performance.now());
   }
   reset();return;
  }
  if(source!==room.tracks.audio){reset();source=room.tracks.audio;}
  if(!options.priority()){gate=makeSpeechGate();setSpeaking(false);}
  if(!timer){timer=setInterval(sample,80);void sample();}
 }
 return {update,dispose:reset};
}
