// Janela exclusiva do encontro de 28/12. Horário de Manaus, inclusive para acessos de outro fuso.
const lesson='84bf3e79-0f25-463b-833a-bc25095abf09';
const end=Date.parse('2026-12-28T12:45:00-04:00'),start=end-600000;
export function hasFilm(id){return id===lesson;}
export function filmTime(now){return now>=start&&now<end?(now-start)/1000:null;}
// Offsets of the encoded keyframes in the 600 s film.
const cuts=[0,65,125,185,245,305,365,425,485,545,600];
export function chapter(t){return cuts.findIndex((offset,i)=>offset<=t&&t<cuts[i+1]);}
const url=i=>new URL('./mmc-20261228/mmc-'+i+'.mp4',import.meta.url).href;
export function filmPlayer(doc,refresh,blocked){
 const win=doc.defaultView;
 let part=-1,nextFile,activeFile;
 let host,video,expand,playButton,timer,failed=false,busy=false;
 function discard(item){
  item?.abort.abort();
  if(item?.src)win.URL.revokeObjectURL(item.src);
 }
 function prepare(i){
  if(i>9||nextFile?.i===i||!win.fetch)return;
  discard(nextFile);
  const item=nextFile={i,abort:new AbortController()};
  win.fetch(url(i),{signal:item.abort.signal}).then(r=>{
   if(!r.ok)throw Error();
   return r.blob();
  }).then(blob=>{
   if(item===nextFile&&!item.abort.signal.aborted)item.src=win.URL.createObjectURL(blob);
  }).catch(()=>{});
 }
 function clear(){
  win.clearTimeout(timer);
  if(!video)return;
  video.pause();
  video.removeAttribute('src');video.load();video.remove();
  expand.remove();playButton.remove();
  host.classList.remove('mmc-active');
  discard(activeFile);discard(nextFile);
  part=-1;nextFile=activeFile=null;
  host=null;video=null;busy=false;
 }
 function align(v){
  const t=filmTime(Date.now());
  if(v!==video||t===null||!v.readyState||v.seeking)return;
  if(part!==chapter(t))return;
  const pos=t-cuts[part]+(part===0 ? .166 : 0);
  if(Math.abs(v.currentTime-pos)>.85)v.currentTime=pos;
 }
 async function play(v){
  if(busy||v!==video)return;
  busy=true;
  try{
   await v.play();
   if(video===v)playButton.hidden=true;
  }catch(e){
   if(v!==video||doc.hidden||e.name==='AbortError')return;
   if(!v.muted&&e.name==='NotAllowedError'){
    v.muted=true;blocked();
    try{await v.play();if(v===video)playButton.hidden=true;return;}catch{}
   }
   if(video===v)playButton.hidden=false;
  }finally{if(video===v)busy=false;}
 }
 function attach(el){
  host=el;
  const v=video=doc.createElement('video');
  v.playsInline=true;v.muted=true;v.preload='auto';v.className='mmc-video';
  v.setAttribute('aria-label','Soma e subtração de frações pelo MMC, com exemplos e exercícios');
  v.disablePictureInPicture=true;
  expand=doc.createElement('button');expand.type='button';expand.className='mmc-expand';
  expand.textContent='Ampliar vídeo';
  expand.onclick=async()=>{
   try{
    if(v.requestFullscreen)await v.requestFullscreen();
    else if(v.webkitEnterFullscreen)v.webkitEnterFullscreen();
   }catch{if(v.webkitEnterFullscreen)v.webkitEnterFullscreen();}
  };
  expand.hidden=!(v.requestFullscreen||v.webkitEnterFullscreen);
  playButton=doc.createElement('button');playButton.type='button';playButton.hidden=true;
  playButton.className='mmc-play';playButton.textContent='Reproduzir revisão';
  playButton.onclick=()=>{align(v);play(v);};
  v.onloadedmetadata=()=>align(v);
  v.onplaying=()=>{if(v===video){playButton.hidden=true;align(v);}};
  v.onended=()=>{if(v===video&&Date.now()>=end-1500){failed=true;refresh();}};
  v.onerror=()=>{
   if(video!==v)return;
   if(activeFile){
    const old=activeFile;activeFile=null;
    v.src=url(part);discard(old);busy=false;play(v);return;
   }
   failed=true;refresh();
  };
  host.classList.add('mmc-active');host.append(v,expand,playButton);

 }
 function update(roomMode,enabled){
  win.clearTimeout(timer);
  const now=Date.now();
  if(failed||now>=end||doc.hidden||(roomMode&&roomMode!=='wait')){clear();return false;}
  const el=doc.querySelector(roomMode?'.tx-scene[data-mode="wait"][data-mmc]':'.tx-preview[open] .tx-lobby[data-mmc]');
  if(host&&host!==el)clear();
  if(!el)return false;
  if(now<start){timer=win.setTimeout(refresh,Math.min(start-now,2147483647));return false;}
  if(!video)attach(el);
  const v=video;
  const t=(now-start)/1000,idx=chapter(t);
  const changed=part!==idx;
  if(changed){
   part=idx;
   const old=activeFile;
   activeFile=nextFile?.i===idx&&nextFile.src?nextFile:null;
   if(nextFile!==activeFile)discard(nextFile);
   nextFile=null;
   v.src=activeFile?.src||url(idx);
   discard(old);busy=false;
  }
  if(cuts[idx+1]-t<15)prepare(idx+1);
  if(v.muted===enabled)v.muted=!enabled;
  align(v);
  if((changed||(v.paused&&!v.ended))&&playButton.hidden)play(v);
  timer=win.setTimeout(refresh,Math.max(10,Math.min(1000,start+cuts[idx+1]*1000-now)));
  return true;
 }
 return {update,clear};
}
