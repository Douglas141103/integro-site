import {filmPlayer} from './fracao.mjs?v=20261228-mmc1';
// Original arrangements, rendered once per device. No downloads, microphones or media tracks.
export const rate=24000;
const tau=Math.PI*2;
export function score(mode){
 const cafe=mode==='pause',beat=60/(cafe?108:88);
 const backing=cafe?[
  [36,52,55,59,62],[33,49,55,58,64],[38,53,57,60,64],[31,53,57,59,64],
  [40,55,59,62,66],[33,55,58,61,64],[38,53,57,60,64],[31,53,57,59,62],
  [29,52,55,57,60],[34,50,56,60,65],[40,55,59,62,66],[33,52,55,58,61],
  [38,53,57,60,64],[31,53,57,59,64],[36,52,55,57,62],[31,53,57,59,62]
 ]:[
  [38,54,57,61,64],[33,52,57,59,61],[35,54,57,62,66],[31,50,54,57,59],
  [40,55,59,62,66],[42,57,61,64,69],[31,54,57,59,62],[33,52,57,59,64],
  [35,54,57,62,66],[30,54,57,61,64],[31,54,57,59,62],[38,54,57,61,64],
  [40,55,59,62,66],[33,52,57,59,62],[31,54,57,59,62],[33,52,57,61,64]
 ];
 const melody=cafe?[
  [76,79,81,83],[82,81,79,76],[77,76,74,72],[71,74,76,79],
  [78,79,83,86],[85,82,81,79],[77,81,76,74],[71,74,79,77],
  [76,77,81,84],[86,84,80,77],[79,83,78,76],[73,76,79,82],
  [81,77,76,74],[71,74,76,79],[76,74,72,69],[71,74,77,74]
 ]:[
  [69,74,76,78],[76,73],[71,74,78,81],[79,74],
  [71,74,76,78],[76,73],[71,74,78,79],[76,69],
  [78,81,83,81],[78,76],[79,78,74,71],[69,74],
  [76,79,78,74],[71,69],[67,71,74,78],[76,73]
 ];
 const mix=new Float32Array(Math.round(backing.length*4*beat*rate)),cache=new Map();
 let seed=537;
 function sample(voice,n){
  const key=voice+n;
  if(cache.has(key))return cache.get(key);
  const seconds={keys:2.6,guitar:.98,lead:1.8,bass:1.2,brush:.13,rim:.14}[voice];
  const a=new Float32Array(Math.round(seconds*rate)),f=440*2**((n-69)/12);
  for(let i=0;i<a.length;i++){
   const t=i/rate,x=tau*t*f,s=Math.sin,e=Math.exp;
   let v;
   switch(voice){
    case 'bass': v=(s(x)+.34*s(2*x)+.12*s(3*x)*e(-10*t))*e(-2.8*t);break;
    case 'guitar':v=(s(x+.6*e(-18*t)*s(2*x))+.32*s(2.003*x)+.19*s(3*x)+.08*s(4*x))*e(-4.8*t);break;
    case 'keys':v=(.72*s(x+.44*e(-6*t)*s(2*x))+.32*s(x*1.002)+.13*s(2.001*x))*e(-1.65*t);break;
    case 'lead':v=(s(x)+.3*s(2.001*x)*e(-4*t)+(cafe ? .16 : .09)*s(3.998*x)*e(-8*t))*e(-(cafe?3.6:2.25)*t);break;
    case 'rim':v=(s(1780*tau*t)+.54*s(830*tau*t))*e(-54*t);break;
    case 'brush':{
     const prev=seed/4294967296;
     seed=(Math.imul(1664525,seed)+1013904223)>>>0;
     v=(seed/4294967296-prev)*e(-31*t);break;
    }
   }
   a[i]=v*Math.min(1,t/(voice==='keys' ? .015 : .004),(seconds-t)/.09);
  }
  cache.set(key,a);return a;
 }
 function note(at,n,voice,vol,len=4){
  const a=sample(voice,n),start=Math.round(at*beat*rate);
  const count=Math.min(a.length,Math.round(len*beat*rate));
  for(let i=0;i<count;i++)mix[(start+i)%mix.length]+=a[i]*vol*Math.min(1,(count-i)/900);
 }
 backing.forEach(([bass,...ch],i)=>{
  const b=i*4;
  note(b,bass,'bass',.104,1.6);note(b+2,cafe?bass+7:bass+12,'bass',.074,1.55);
  if(cafe){
   for(const pos of [0,1.5,2.5,3.5])ch.forEach((n,j)=>note(b+pos+j*.013,n,'guitar',pos===0 ? .045 : .032,pos===1.5 ? .53 : .84));
   for(const pos of [.75,2.75])note(b+pos,0,'rim',.026);
   for(let j=0;j<8;j++)note(b+.5*j,0,'brush',j%2 ? .051 : .018);
  }else{
   ch.forEach((n,j)=>note(b+.025*j,n,'keys',.043));
   [0,2,1,3].forEach((j,k)=>note(b+.5+k,nUp(ch[j]),'guitar',.024));
   if(i%4!==3)for(const pos of [1,3])note(b+pos,0,'brush',.021);
  }
  const starts=cafe?(i%2?[.5,1.25,2,3]:[0,.75,1.5,3]):(i%2?[0,1.5]:[0,1,1.5,2.5]);
  melody[i].forEach((n,j)=>{
   note(b+starts[j],n,'lead',cafe ? .073 : .067);
   note(b+starts[j]+.75,n,'lead',.011);
  });
 });
 function nUp(n){return n<61?n+12:n;}
 // Short, wrapped reflections preserve the tail on the loop boundary.
 const dry=mix.slice();
 for(const [sec,gain] of [[.079,.09],[.126,.065],[.233,.05]]){
  const offset=Math.round(rate*sec);
  for(let i=0;i<mix.length;i++)mix[(i+offset)%mix.length]+=gain*dry[i];
 }
 return mix;
}
export function tick(n){
 const out=new Float32Array(n===0?11040:4320);
 const f=n===0?1046.5:n<=3?880:659.25;
 for(let i=0;i<out.length;i++){
  const t=i/rate,x=tau*t*f;
  const overtone=n===0 ? .52*Math.sin(x*1.5)+.24*Math.sin(x*2):.22*Math.sin(x*2.003);
  out[i]=.185*(Math.sin(x)+overtone)*Math.min(1,t/.004,(out.length-i)/720)*Math.exp(-(n===0?5:19)*t);
 }
 return out;
}

// Render the two loops away from the call UI. Transfer each buffer just once.
if(typeof WorkerGlobalScope!=='undefined' && self instanceof WorkerGlobalScope){
 self.onmessage=({data})=>{
  const pcm=score(data);
  self.postMessage(pcm,[pcm.buffer]);
 };
}

const manaus=new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Manaus',hourCycle:'h23',hour:'2-digit',minute:'2-digit',second:'2-digit'});
export function timeLabel(){
 return `<span class="tx-time"><span>Manaus</span><time aria-label="Hora de Manaus">${manaus.format(new Date())}</time></span>`;
}
export function soundButton(){
 return `<button type="button" class="tx-sound" aria-label="Ativar sons das animações">
 <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">
 <path d="M3 9h4l5-4v14l-5-4H3z"/><path class="tx-waves" d="M16 8q4 4 0 8M19 5q7 7 0 14"/>
 <path class="tx-cross" d="M16 9l6 6m0-6-6 6"/></svg><span>Ativar som</span></button>`;
}

// A single local output shared by the agenda and the call, independent of the microphone.
export function sceneAudio(doc){
 const win=doc.defaultView;
 let context,active,roomMode=null,count=10,roomMuted=false,quiet=false,beatTimer;
 const film=filmPlayer(doc,refresh,()=>{quiet=true;sync();});
 const loops=new Map();
 const Context=win.AudioContext||win.webkitAudioContext;
 function renderLoop(name){
  if(!loops.has(name))loops.set(name,new Promise(resolve=>{
   let worker;
   const fallback=()=>{worker?.terminate();resolve(score(name));};
   try{
    worker=new win.Worker(import.meta.url,{type:'module'});
    worker.onmessage=e=>{worker.terminate();resolve(e.data);};
    worker.onerror=fallback;
    worker.postMessage(name);
   }catch{fallback();}
  }).then(toBuffer));
  return loops.get(name);
 }
 function toBuffer(pcm){
  const result=context.createBuffer(1,pcm.length,rate);
  result.copyToChannel(pcm,0);return result;
 }
 function stop(){
  const old=active;active=null;
  if(!old?.src)return;
  const now=context.currentTime;
  old.gain.gain.cancelScheduledValues(now);
  old.gain.gain.setTargetAtTime(0,now,.008);
  old.src.stop(now+.04);
 }
 function play(key,buffer,repeat){
  if(active?.key!==key||active.src||context.state!=='running')return;
  const src=context.createBufferSource(),gain=context.createGain();
  src.buffer=buffer;src.loop=repeat;src.connect(gain);gain.connect(context.destination);
  if(repeat){
   gain.gain.setValueAtTime(0,context.currentTime);
   gain.gain.linearRampToValueAtTime(1,context.currentTime+.09);
  }
  src.onended=()=>{src.disconnect();gain.disconnect();};
  Object.assign(active,{src,gain});src.start();
 }
 function sync(){
  const mode=roomMode??(doc.querySelector('.tx-preview[open]')?'wait':null);
  const enabled=!quiet&&!roomMuted&&context?.state==='running';
  for(const button of doc.querySelectorAll('.tx-sound')){
   const text=!Context?'Sem suporte':roomMuted?'Sala sem som':enabled?'Silenciar':'Ativar som';
   button.disabled=!Context||roomMuted;
   button.dataset.on=enabled?'yes':'no';
   button.querySelector('span').textContent=text;
   button.setAttribute('aria-label',roomMuted?'Ative o áudio nas opções da sala':(enabled?'Silenciar as músicas e a contagem':'Ativar as músicas e a contagem'));
   button.title=roomMuted?'Ative o áudio nas opções da sala':(enabled?'Silenciar as músicas e a contagem':'Ativar as músicas e a contagem');
  }
  if(film.update(roomMode,Boolean(enabled))){stop();return;}
  if(!enabled||!mode||mode==='live'||doc.hidden){stop();return;}
  const key=mode==='count'?'count'+count:mode;
  if(key===active?.key)return;
  stop();
  active={key};
  if(mode==='count')play(key,toBuffer(tick(count)),false);
  else renderLoop(mode).then(buf=>play(key,buf,true)).catch(()=>{stop();quiet=true;sync();});
 }
 function unlock(){
  if(!Context||quiet||roomMuted)return;
  try{
   if(!context||context.state==='closed'){
    context=new Context();
    context.onstatechange=sync;
   }
   if(context.state!=='running')context.resume().then(sync,()=>sync());
  }catch{quiet=true;}
  sync();
 }
 function updateTime(){
  clearTimeout(beatTimer);
  if(doc.hidden)return;
  const now=new Date();
  for(const time of doc.querySelectorAll('[data-manaus-clock],.tx-scene[data-mode=wait] .tx-time time,.tx-preview[open] .tx-time time')){
   time.textContent=manaus.format(now);
  }
  if(roomMode||doc.querySelector('#workspace:not([hidden]),#classroom:not([hidden]),.tx-preview[open]'))beatTimer=win.setTimeout(updateTime,1010-now.getMilliseconds());
 }
 function refresh(){
  updateTime();
  if(!context&&Context&&!quiet&&!doc.hidden&&!roomMode&&doc.querySelector('.tx-preview[open]'))unlock();
  else sync();
 }
 doc.addEventListener('click',event=>{
  if(event.target.closest('.tx-sound')){
   quiet=Boolean(!quiet&&context?.state==='running');
   if(quiet)sync();else unlock();
  }else if(event.target.closest('[data-action=start],[data-action=join],#retry-room,.tx-preview summary,[data-tx],#sound,#mute-sound')){
   unlock();
  }
 },true);
 doc.addEventListener('toggle',e=>{if(e.target.matches?.('.tx-preview'))refresh();},true);
 doc.addEventListener('visibilitychange',refresh);
 win.addEventListener('pagehide',()=>{film.clear();stop();clearTimeout(beatTimer);});
 win.addEventListener('pageshow',refresh);
 return {
  refresh,
  scene(mode,left,muted){
   roomMode=mode;count=left;roomMuted=!!muted;refresh();
  },
  mute(value){roomMuted=value;if(!value&&!quiet)unlock();else sync();}
 };
}
