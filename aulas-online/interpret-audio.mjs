import {lowDelay,preferVoice,makeTurnMeter,monitorSpeech,followPlayout} from './interpret-timing.mjs?v=20261214-2';
// One OpenAI connection per speaking device and destination language, not per listener.
export function route(settings,self,other,outgoing){
 if(!settings||!other||!(other.protocol>=4)||other.isTeacher===self.isTeacher)return '';
 const teacher=self.isTeacher?self.member_id:other.id;
 const student=self.isTeacher?other.id:self.member_id;
 const target=settings.choices[student];
 if(self.isTeacher!==outgoing&&settings.listenOnly?.[student])return '';
 if(teacher!==settings.host||!target||(self.isTeacher!==outgoing&&(!self.isTeacher?self:other).micBlocked))return '';
 return self.isTeacher===outgoing?target:settings.lang;
}

export function mountAudio(room,db,options){
 const senders=new Map(),receivers=new Map(),failures=new Set(),captions=new Map();
 const {client_id}=room.context;
 let active=true,talking=false;
 const risks=new Set(),reporting=new Map();
 function watchNetwork(key,receiver){
  return followPlayout(receiver,weak=>{
   if(weak)risks.add(key);else risks.delete(key);
   options.network?.(risks.size>0);
  });
 }
 function forgetReport(p){
  const timer=reporting.get(p);if(!timer)return;
  clearTimeout(timer);reporting.delete(p);options.delivering?.(p.person,false);
 }
 // Advisory display only. A peer's report cannot mute, pause, or initiate a channel.
 function report(p,busy){
  if(!busy){forgetReport(p);return;}
  if(!reporting.has(p))options.delivering?.(p.person,true);
  clearTimeout(reporting.get(p));
  reporting.set(p,setTimeout(()=>forgetReport(p),3300));
 }
 function observe(r,state,now){
  const {id}=r.peer.person;
  if(state.phase!==r.phase){r.phase=state.phase;options.turn?.(r.peer.person,r.phase);}
  if(state.onset!=null||state.tail!=null)options.delay?.(r.peer.person,state);
  const busy=Boolean(state.receiving&&!r.blocked&&!room.audioMuted&&options.volume()&&!r.track.muted&&r.track.readyState==='live');
  if(busy&&talking)extendCaption(id);
  if(busy!==r.reported||(busy&&now-r.sentAt>1500)){
   r.reported=busy;r.sentAt=now;
   if(r.peer.person.protocol>=6)notify(r.peer,{epoch:r.epoch,lang:r.lang,receiving:busy});
  }
 }
 function extendCaption(id){
  const entry=captions.get(id);if(!entry||entry.extended)return;
  clearTimeout(entry.timer);entry.extended=true;
  entry.timer=setTimeout(()=>clearCaption(id),8500);
 }

 const monitor=monitorSpeech(room,receivers,{
  priority:()=>options.priority?.()!==false,
  onSpeech(value){
   talking=value;
   if(value)for(const id of captions.keys())extendCaption(id);
   mix();options.speaking?.(value);
  },
  onTurn:observe
 });
 function status(){
  const channels=[...senders.values()];
  options.state?.(channels.filter(c=>c.ready).length,channels.length);
 }
 function unlive(r){
  r.live=false;r.measure=null;r.stopNetwork?.();r.stopNetwork=null;
  observe(r,{phase:'',receiving:false},performance.now());
  options.delay?.(r.peer.person,null);
 }

 const notify=(p,msg)=>(room.sendInterpretation||room.sendData).call(room,p.person.id,{kind:'class-interpret-v1',...msg});
 const live=c=>active&&senders.get(c.lang)===c;
 const incoming=p=>route(options.settings(),room.self,p.person,false);
 function mix(){
  for(const [id,r] of receivers){
   const cfg=options.settings();
   const taking=Boolean(r.live&&cfg&&r.lang===incoming(r.peer)&&r.epoch===cfg.epoch&&!r.peer.person.micBlocked&&!r.track.muted&&r.track.readyState==='live'&&!r.blocked&&options.volume()>0);
   const el=[...document.querySelectorAll('#audio audio')].find(a=>a.dataset.peer===id);
   if(el){
    el.volume=taking?options.original():1;
    // Some mobile browsers only implement muted, not programmatic volume.
    el.muted=Boolean(room.audioMuted||r.peer.person.micBlocked||(taking&&(options.original()===0||el.volume!==options.original()&&options.original()<0.5)));
   }
   // Keep both directions live. On devices with fixed volume the translation
   // stays audible, unless the listener explicitly selected silence.
   const gain=talking?(options.overlap?.()??.35):1;
   r.audio.volume=options.volume()*gain;
   r.audio.muted=!taking||room.audioMuted||gain===0;
  }
 }
 function play(){
  for(const r of receivers.values()){
   if(!r.live||room.audioMuted)continue;
   r.audio.muted=!!r.peer.person.micBlocked||!options.volume()||(talking&&options.overlap?.()===0);
   r.audio.play().then(()=>{r.blocked=false;mix();}).catch(()=>{r.blocked=true;mix();options.unlock(true);});
  }
  mix();
 }
 function receive(peer,track,receiver){
  lowDelay(receiver);
  const id=peer.person.id,old=receivers.get(id);
  if(old){
   old.track.onunmute=old.track.onmute=old.track.onended=null;
   unlive(old);clearCaption(id);old.audio.pause();old.audio.srcObject=null;
  }
  const audio=new Audio();
  audio.autoplay=true;audio.muted=true;audio.srcObject=new MediaStream([track]);
  const original=peer.pc?.getTransceivers?.()[0]?.receiver;
  const r={peer,audio,track,live:false,original,translated:receiver,phase:'',reported:false,sentAt:-Infinity};
  receivers.set(id,r);
  track.onunmute=mix;track.onmute=mix;track.onended=()=>{
   if(!active||receivers.get(id)!==r)return;
   unlive(r);mix();monitor.update();clearCaption(id);
  };
 }
 function clearCaption(id){
  options.activity?.(id,'',false);
  clearTimeout(captions.get(id)?.timer);captions.delete(id);options.caption(id,'');
 }
 const off=room.onData({
  open(){if(active)refresh();},
  message(person,msg){
   if(msg?.kind==='class-interpret-sync'){
    if(room.self.isTeacher||person.isTeacher)options.checkNow?.();
    return;
   }
   if(msg?.kind!=='class-interpret-v1')return;
   if(typeof msg.receiving==='boolean'){
    const p=room.peers.get(person.id),c=p?.interpreting;
    if(c&&live(c)&&c.peers.has(p)&&c.epoch===msg.epoch&&c.lang===msg.lang&&
       options.settings()?.epoch===msg.epoch&&route(options.settings(),room.self,p.person,true)===msg.lang)report(p,msg.receiving);
    return;
   }
   const r=receivers.get(person.id);
   if(!r||room.peers.get(person.id)!==r.peer||!msg.lang||msg.epoch!==options.settings()?.epoch||msg.lang!==incoming(r.peer))return;
   if(typeof msg.live==='boolean'||(!r.live&&typeof msg.delta==='string'&&msg.delta.trim())){
    const on=msg.live!==false,start=on&&!r.live;
    Object.assign(r,{live:on,lang:msg.lang,epoch:msg.epoch});
    if(start){r.measure=makeTurnMeter();r.stopNetwork=watchNetwork(r,r.translated);play();}
    else mix();
    if(!on){unlive(r);clearCaption(person.id);}
    monitor.update();
   }
   if(r.live&&typeof msg.delta==='string'&&msg.delta.length<=2500){
    if(msg.delta.trim())options.activity?.(person.id,r.lang,false);
    const prev=captions.get(person.id);clearTimeout(prev?.timer);
    const text=((prev?.text||'')+msg.delta).slice(-320);
    captions.set(person.id,{text,timer:setTimeout(()=>clearCaption(person.id),4000)});
    if(talking)extendCaption(person.id);
    options.caption(person.id,person.name+' · '+text);
   }
  },
  close(person){const r=receivers.get(person.id);if(r){unlive(r);mix();monitor.update();}clearCaption(person.id);if(active)refresh();}
 });
 function tick(ticket,stop){
  return db.rpc('online_translate_tick',{p_ticket:ticket,p_client:client_id,p_stop:stop}).abortSignal(AbortSignal.timeout(7500))
    .then(r=>!r.error&&r.data===true,()=>false);
 }
 function detach(c,p){
  c.peers.delete(p);
  if(p.interpreting===c){
   forgetReport(p);p.interpreting=null;options.activity?.(p.person.id,'',true);
   p.senders[3]?.replaceTrack(null).catch(()=>{});
   notify(p,{epoch:c.epoch,lang:c.lang,live:false});
  }
 }
 function stop(c){
  if(!live(c))return;
  senders.delete(c.lang);clearInterval(c.pulse);clearTimeout(c.timeout);clearTimeout(c.disconnected);
  for(const p of c.peers)detach(c,p);
  c.stopNetwork?.();c.pc.close();status();
  if(c.ticket)void tick(c.ticket,true);
 }
 function fail(c){
  if(!live(c))return;
  failures.add(c.lang);stop(c);options.error(true);
 }
 function attach(c,p){
  if(!c.track||!c.ready||p.interpreting===c||!p.senders[3])return;
  p.interpreting=c;
  p.senders[3].replaceTrack(c.track).then(()=>{
   if(live(c)&&p.interpreting===c){
    notify(p,{epoch:c.epoch,lang:c.lang,live:true});
    void preferVoice(p.senders[3]);
   }
  }).catch(()=>{if(p.interpreting===c)fail(c);});
 }
 async function open(c){
  try{
   const pc=c.pc;
   const input=pc.addTrack(c.mic,new MediaStream([c.mic]));
   // The source goes straight into the translation session, with no silence gate.
   for(const t of pc.getTransceivers?.()||[])lowDelay(t.receiver);
   const events=pc.createDataChannel('oai-events');
   events.onmessage=e=>{
    if(!live(c))return;
    let m;try{m=JSON.parse(e.data);}catch{return;}
    if(['session.closed','error','session.error'].includes(m.type))return fail(c);
    if(m.type==='session.output_transcript.delta'&&typeof m.delta==='string'){
     for(const p of c.peers){
      if(p.interpreting!==c)continue;
      if(m.delta.trim())options.activity?.(p.person.id,c.lang,true);
      notify(p,{epoch:c.epoch,lang:c.lang,delta:m.delta.slice(0,2500)});
     }
    }
   };
   events.onclose=()=>fail(c);
   const ready=()=>{
    if(!live(c)||!c.track||pc.connectionState!=='connected')return;
    clearTimeout(c.timeout);c.ready=true;status();if(input)void preferVoice(input);
    for(const p of c.peers)attach(c,p);
   };
   // Realtime sessions can expire independently of the classroom.
   pc.ontrack=e=>{
    if(!live(c)||e.track.kind!=='audio')return;
    if(c.track)c.track.onended=null;
    c.stopNetwork?.();c.stopNetwork=watchNetwork(c,e.receiver);
    c.track=e.track;c.track.onended=()=>fail(c);ready();
   };
   pc.onconnectionstatechange=()=>{
    clearTimeout(c.disconnected);
    if(pc.connectionState==='disconnected')c.disconnected=setTimeout(()=>fail(c),4000);
    else if(['failed','closed'].includes(pc.connectionState))fail(c);else ready();
   };
   c.timeout=setTimeout(()=>fail(c),36000);
   const offer=await pc.createOffer();await pc.setLocalDescription(offer);
   if(!live(c))return;
   const {answer,ticket}=await options.send({kind:'voice',lang:c.lang,offer:offer.sdp,epoch:c.epoch});
   if(!live(c)){void tick(ticket,true);return;}
   c.ticket=ticket;
   c.pulse=setInterval(async()=>{
    if(!await tick(ticket,false))fail(c);
    else if(live(c)&&c.ready)for(const p of c.peers)if(p.interpreting===c)notify(p,{epoch:c.epoch,lang:c.lang,live:true});
   },10000);
   await pc.setRemoteDescription({type:'answer',sdp:answer});
  }catch{fail(c);}
 }
 function refresh(){
  if(!active)return;
  const cfg=options.settings(),mic=room.tracks.audio,wanted=new Map();
  for(const [id,r] of receivers){
   if(room.peers.get(id)!==r.peer){
    unlive(r);r.audio.pause();r.audio.srcObject=null;receivers.delete(id);clearCaption(id);
   }else if(!cfg||cfg.epoch!==r.epoch||incoming(r.peer)!==r.lang||r.peer.channel.readyState!=='open'){
    if(r.live)unlive(r);if(captions.has(id))clearCaption(id);
   }
  }
  mix();monitor.update();
  if(cfg&&mic?.readyState==='live'&&!room.self.micBlocked){
   for(const p of room.peers.values()){
    const lang=route(cfg,room.self,p.person,true);
    if(!lang||!p.senders[3]||p.channel.readyState!=='open'||p.pc.connectionState!=='connected')continue;
    if(!wanted.has(lang))wanted.set(lang,new Set());
    wanted.get(lang).add(p);
   }
  }
  for(const c of senders.values()){
   const peers=wanted.get(c.lang);
   if(!peers||mic!==c.mic||c.epoch!==cfg.epoch){stop(c);continue;}
   for(const p of c.peers)if(!peers.has(p))detach(c,p);
   c.peers=peers;for(const p of peers)attach(c,p);
  }
  for(const l of failures)if(!wanted.has(l))failures.delete(l);
  if(!failures.size)options.error(false);
  for(const [lang,peers] of wanted){
   if(senders.has(lang)||failures.has(lang))continue;
   const c={mic,lang,peers,epoch:cfg.epoch,pc:new RTCPeerConnection()};
   senders.set(lang,c);status();void open(c);
  }
 }
 return {refresh,receive,play,mix(){mix();monitor.update();},retry(){failures.clear();refresh();},dispose(){
  off();monitor.dispose();for(const c of senders.values())stop(c);active=false;
  for(const p of reporting.keys())forgetReport(p);
  for(const r of receivers.values()){r.stopNetwork?.();r.track.onunmute=r.track.onmute=r.track.onended=null;r.audio.pause();r.audio.srcObject=null;}
  receivers.clear();for(const id of captions.keys())clearCaption(id);
 }};
}
