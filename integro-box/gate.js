import {supabase,requireFamily} from './access.js?v=20261204-i18n';
// Old game links must enter through the catalog before any game installer runs.
const gameAnchors=new Set(['#interdance','#interdace','#gosnake','#interball','#fruitbox','#egggame','#fuitcort','#integrocraft','#blueworld','#blue-world','#shark','#tower','#descubra']);
if(gameAnchors.has(location.hash))history.replaceState(history.state,'',location.pathname+location.search);
// Keep only explicit game links across the sign-in redirect.
const sharkLink=new URLSearchParams(location.search).get('jogo')==='shark';
const sharkKey='box-shark-request';
if(sharkLink){try{sessionStorage.setItem(sharkKey,String(Date.now()));sessionStorage.removeItem('box-lume-request')}catch{}}
const lumeLink=new URLSearchParams(location.search).get('jogo')==='lume-dash';
const lumeKey='box-lume-request';
if(lumeLink){try{sessionStorage.removeItem(sharkKey);sessionStorage.setItem(lumeKey,String(Date.now()))}catch{}}
const crossLink=new URLSearchParams(location.search).get('jogo')==='cruzagrama';
const crossKey='box-cruzagrama-request';
try{
 if(crossLink){sessionStorage.removeItem(sharkKey);sessionStorage.removeItem(lumeKey);sessionStorage.setItem(crossKey,String(Date.now()))}
 else if(sharkLink||lumeLink)sessionStorage.removeItem(crossKey);
}catch{}
const guessLink=new URLSearchParams(location.search).get('jogo')==='acertei';
const guessKey='box-acertei-request';
try{
 if(guessLink){for(const key of [sharkKey,lumeKey,crossKey])sessionStorage.removeItem(key);sessionStorage.setItem(guessKey,String(Date.now()))}
 else if(sharkLink||lumeLink||crossLink)sessionStorage.removeItem(guessKey);
}catch{}
const engoleLink=new URLSearchParams(location.search).get('jogo')==='engole-engole';
const engoleKey='box-engole-request';
try{
 if(engoleLink){for(const key of [sharkKey,lumeKey,crossKey,guessKey])sessionStorage.removeItem(key);sessionStorage.setItem(engoleKey,String(Date.now()))}
 else if(sharkLink||lumeLink||crossLink||guessLink)sessionStorage.removeItem(engoleKey);
}catch{}
const cubeLink=new URLSearchParams(location.search).get('jogo')==='o-cubo';
const cubeKey='box-cubo-request';
try{
 if(cubeLink){for(const key of [sharkKey,lumeKey,crossKey,guessKey,engoleKey])sessionStorage.removeItem(key);sessionStorage.setItem(cubeKey,String(Date.now()))}
 else if(sharkLink||lumeLink||crossLink||guessLink||engoleLink)sessionStorage.removeItem(cubeKey);
}catch{}
const eggLink=new URLSearchParams(location.search).get('jogo')==='pegue-o-ovo';
const eggKey='box-egg-request';
try {
 if(eggLink){
  for(const key of [sharkKey,lumeKey,crossKey,guessKey,engoleKey,cubeKey])sessionStorage.removeItem(key);
  sessionStorage.setItem(eggKey,String(Date.now()));
 }else if(sharkLink||lumeLink||crossLink||guessLink||engoleLink||cubeLink)sessionStorage.removeItem(eggKey);
}catch{}
const message=document.getElementById('boxGateMessage');
const gate=document.getElementById('boxGate');
const meter=gate.querySelector('.ib-meter'),percent=gate.querySelector('.ib-percent');
const retry=document.getElementById('boxRetry');
retry.href=location.pathname+location.search;
let slowTimer;
function watchConnection(){
 clearTimeout(slowTimer);
 retry.hidden=true;
 slowTimer=setTimeout(()=>{if(!unloaded&&!gate.hidden)retry.hidden=false;},15000);
}
function progress(completed,total){
 const value=Math.floor(100*completed/total);
 meter.setAttribute('aria-valuenow',String(value));
 gate.style.setProperty('--completed',value+'%');
 percent.textContent=value+'%';
 watchConnection();
}
function revealCatalog(){
 clearTimeout(slowTimer);
 retry.hidden=true;
 message.textContent='Mundo pronto';
 gate.dataset.state='ready';
 gate.setAttribute('aria-busy','false');
 document.body.classList.remove('box-locked');
 gate.inert=true;
 const hide=()=>{gate.hidden=true;};
 if(!window.matchMedia||window.matchMedia('(prefers-reduced-motion: reduce)').matches)hide();
 else setTimeout(hide,425);
}
let unloaded=false;
function lock(){
 if(unloaded)return;unloaded=true;clearTimeout(slowTimer);
 document.body.classList.add('box-locked');
 window.BoxEggHud?.stop();
 window.BoxIntGem?.stop();
 window.BoxChat?.stop();
 window.BoxPresence?.stop();
 window.BoxGoSnake?.stop();
 window.BoxRush?.stop();
 window.BoxShark?.stop();
 window.BoxDino?.stop();
 window.BoxEngole?.stop();
 window.BoxCubo?.stop();
 window.BoxTower?.stop();
 window.BoxCristais?.stop();
 window.BoxXadrez?.stop();
 window.BoxDamas?.stop();
 window.BoxTurbo?.stop();
 window.BoxLume?.stop();
 window.BoxCruzagrama?.stop();
 window.BoxAcertei?.stop();
 window.BoxDescubra?.stop();
 window.BoxBounce?.stop();
 window.BoxInterDance?.stop();
 window.BoxRobot?.stop();
 window.BoxBlueWorld?.stop();
 window.BoxCraft?.stop?.();
 window.BoxEggCloud?.stop();
 window.BoxUsage?.stop();
 window.BoxMultiplayer?.disconnect();
 location.replace('./entrar.html');
}
function script(src){return new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=src;s.onload=resolve;s.onerror=()=>reject(new Error('Não foi possível carregar os jogos. Recarregue a página.'));document.body.append(s);});}
try {
 watchConnection();
 const user=await requireFamily();
 if(window.BoxI18n)await window.BoxI18n.ready;
 if(user){
  window.BoxStorage={getItem:k=>localStorage.getItem('box:'+user.id+':'+k),setItem:(k,v)=>localStorage.setItem('box:'+user.id+':'+k,v),removeItem:k=>localStorage.removeItem('box:'+user.id+':'+k)};
  window.BoxStorage.canPreviewCrystalStages = user.id === '17f975c7-065e-41ca-a959-47d916d77f78';
  supabase.auth.onAuthStateChange((event,session)=>{if(event==='SIGNED_OUT'||(session&&session.user.id!==user.id)||(!session&&event!=='INITIAL_SESSION'))lock();});
  // Progress counts resolved startup steps, not elapsed time or downloaded bytes.
  // Keep the original order: several installers use globals provided by earlier ones.
  const stages=[
   ['Preparando os seus mundos…',[
    async()=>{const {mountPlayerProfile}=await import('./player-profile.js?v=20261204-i18n');if(!unloaded)mountPlayerProfile(user);},
    async()=>{const {startPresence}=await import('./presence.js?v=20261031-catalogbots1');if(!unloaded)startPresence(user);},
    async()=>{await script('./classic-games.js?v=20261020-i18n1');},
    async()=>{await script('./robot-core.js?v=20261017-robot1');},
    async()=>{await script('./robot-game.js?v=20261017-robot1');},
    async()=>{await script('./craft.js?v=20261105-craft-villages1');}
   ]],
   ['Montando as aventuras 3D…',[
    async()=>{await script('./egg.js?v=20261226-virada27');},
    async()=>{await script('./fruit.js?v=20261016-fruit-compact1');},
    async()=>{await script('./worlds.js?v=20261204-i18n');}
   ]],
   ['Conectando amigos e salas…',[
    async()=>{await import('./multiplayer.js?v=20261103-original1');},
    async()=>{await import('./chat.js?v=20261016-intgem1');},
    async()=>{await import('./egg-cloud.js?v=20261226-virada27');},
    async()=>{const {mountEggHud}=await import('./egg-hud.mjs?v=20261114-hud1');if(!unloaded)window.BoxEggHud=mountEggHud();}
   ]],
   ['Carregando Integro Box',[
    async()=>{const {installGoSnake}=await import('./gosnake.js?v=20261013-snake1');if(!unloaded)installGoSnake();},
    async()=>{const {installInterDance}=await import('./interdance.js?v=20261119-interdance-sol1');if(!unloaded)installInterDance();},
    async()=>{await script('./bounce-core.js?v=20261014-bounce3');},
    async()=>{await script('./bounce-render.js?v=20261016-intgem1');},
    async()=>{await script('./bounce.js?v=20261016-intgem1');},
    async()=>{const {installRush}=await import('./rush.js?v=20261016-eggshop1');if(!unloaded)installRush();},
    async()=>{const {installShark}=await import('./shark-loader.js?v=20261219-reef');if(!unloaded)installShark();},
    async()=>{const {installTower}=await import('./tower-loader.js?v=20261022-tower2');if(!unloaded)installTower();},
    async()=>{const {installDino}=await import('./dino/loader.mjs?v=20261204-i18n');if(!unloaded)installDino(supabase);},
    async()=>{const {installEngole}=await import('./engole/loader.mjs?v=20261226-v2');if(!unloaded)installEngole(supabase,user);},
    async()=>{const {startUsage}=await import('./usage.js?v=20261105-engole1');if(!unloaded)startUsage();},
    async()=>{const {installDescubra}=await import('./descubra-loader.js?v=20261204-i18n');if(!unloaded)installDescubra();},
    async()=>{await script('./xadrez-loader.js?v=20261204-i18n');},
    async()=>{await script('./cristais/loader.js?v=20261204-i18n');},
    async()=>{await script('./damas/v1/loader.js');},
    async()=>{await script('./turbo/v2/loader.js');},
    async()=>{await script('./lume/loader.js?v=20261218-60').catch(()=>console.warn('Lume Dash indisponível'));},
    async()=>{await script('./cruzagrama/loader.js?v=20261219-cross').catch(()=>console.warn('Cruzagrama indisponível'));},
    async()=>{await script('./cubo/loader.js?v=20261226-cubo4').catch(()=>console.warn('O Cubo indisponível'));},
    async()=>{await script('./acertei/loader.js?v=20261219-guess').catch(()=>console.warn('Acertei ou Chutei? indisponível'));}
   ]],
   ['Organizando seu catálogo…',[
    async()=>{await script('./catalog.js?v=20261226-virada27');}
   ]],
  ];
  let completed=1; // Access, including the language preference.
  const total=completed+stages.reduce((sum,[,tasks])=>sum+tasks.length,0);
  progress(completed,total);
  for(const [label,tasks] of stages){
   if(unloaded)break;
   message.textContent=label;
   for(const task of tasks){
    if(unloaded)break;
    await task();
    if(!unloaded)progress(++completed,total);
   }
  }
  if(!unloaded){
   revealCatalog();
   try{
    const {startIntGem}=await import('./intgem.js?v=20261118-ovo-loja-artes1');
    if(!unloaded)await startIntGem({user});
   }catch(error){console.warn('IntGem indisponível',error);}
   if(!unloaded)void window.BoxMultiplayer?.resumeDeparture();
  }
  let openLume=lumeLink;
  try{openLume ||= Date.now()-Number(sessionStorage.getItem(lumeKey))<900000;sessionStorage.removeItem(lumeKey)}catch{}
  let openShark=sharkLink;
  try{openShark ||= !lumeLink&&Date.now()-Number(sessionStorage.getItem(sharkKey))<900000;sessionStorage.removeItem(sharkKey)}catch{}
  let openCross=crossLink;
  try{openCross ||= !sharkLink&&!lumeLink&&Date.now()-Number(sessionStorage.getItem(crossKey))<900000;sessionStorage.removeItem(crossKey)}catch{}
  let openGuess=guessLink;
  try{openGuess ||= !sharkLink&&!lumeLink&&!crossLink&&Date.now()-Number(sessionStorage.getItem(guessKey))<900000;sessionStorage.removeItem(guessKey)}catch{}
  let openEngole=engoleLink;
  try{openEngole ||= !sharkLink&&!lumeLink&&!crossLink&&!guessLink&&Date.now()-Number(sessionStorage.getItem(engoleKey))<900000;sessionStorage.removeItem(engoleKey)}catch{}
  let openCube=cubeLink;
  try{openCube ||= !sharkLink&&!lumeLink&&!crossLink&&!guessLink&&!engoleLink&&Date.now()-Number(sessionStorage.getItem(cubeKey))<900000;sessionStorage.removeItem(cubeKey)}catch{}
  let openEgg=eggLink;
  try{openEgg ||= Date.now()-Number(sessionStorage.getItem(eggKey))<900000;sessionStorage.removeItem(eggKey)}catch{}
  if(!unloaded&&openEgg&&window.BoxEgg){
   const url=new URL(location.href);url.searchParams.delete('jogo');history.replaceState(history.state,'',url);
   document.getElementById('playEggGame')?.click();
  }else if(!unloaded&&openCube&&window.BoxCubo){
   const url=new URL(location.href);url.searchParams.delete('jogo');history.replaceState(history.state,'',url);
   document.getElementById('playCubo')?.click();
  }else if(!unloaded&&openEngole&&window.BoxEngole){
   const url=new URL(location.href);url.searchParams.delete('jogo');history.replaceState(history.state,'',url);
   document.getElementById('playEngole')?.click();
  }else if(!unloaded&&openGuess&&window.BoxAcertei){
   const url=new URL(location.href);url.searchParams.delete('jogo');history.replaceState(history.state,'',url);
   document.getElementById('playAcertei')?.click();
  }else if(!unloaded&&openCross&&window.BoxCruzagrama){
   const url=new URL(location.href);url.searchParams.delete('jogo');history.replaceState(history.state,'',url);
   document.getElementById('playCruzagrama')?.click();
  }else if(!unloaded&&openShark&&window.BoxShark){
   const url=new URL(location.href);url.searchParams.delete('jogo');history.replaceState(history.state,'',url);
   document.getElementById('playShark')?.click();
  }else if(!unloaded&&openLume&&window.BoxLume){
   const url=new URL(location.href);url.searchParams.delete('jogo');history.replaceState(history.state,'',url);
   document.getElementById('playLume')?.click();
  }
  document.getElementById('boxLogout').onclick=async()=>{await window.BoxEggCloud?.flush();await window.BoxUsage?.stop();
 window.BoxMultiplayer?.disconnect();await supabase.auth.signOut();lock();};
 }
} catch(error){
 clearTimeout(slowTimer);
 if(gate.dataset.state==='ready')console.error('Integro Box',error);
 else if(!unloaded){
  gate.dataset.state='error';
  gate.setAttribute('aria-busy','false');
  message.textContent=(error instanceof TypeError||!error?.message)
    ? 'Não foi possível verificar o acesso. Tente novamente.' : error.message;
  retry.hidden=false;
 }
}
