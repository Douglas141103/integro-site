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
const message=document.getElementById('boxGateMessage');
const gate=document.getElementById('boxGate');
const phase=text=>{message.textContent=text;};
let unloaded=false;
function lock(){
 if(unloaded)return;unloaded=true;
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
 const user=await requireFamily();
 if(window.BoxI18n)await window.BoxI18n.ready;
 if(user){
  window.BoxStorage={getItem:k=>localStorage.getItem('box:'+user.id+':'+k),setItem:(k,v)=>localStorage.setItem('box:'+user.id+':'+k,v),removeItem:k=>localStorage.removeItem('box:'+user.id+':'+k)};
  window.BoxStorage.canPreviewCrystalStages = user.id === '17f975c7-065e-41ca-a959-47d916d77f78';
  supabase.auth.onAuthStateChange((event,session)=>{if(event==='SIGNED_OUT'||(session&&session.user.id!==user.id)||(!session&&event!=='INITIAL_SESSION'))lock();});
  phase('Preparando os seus mundos…');
  const {mountPlayerProfile}=await import('./player-profile.js?v=20261204-i18n');
  mountPlayerProfile(user);
  const {startPresence}=await import('./presence.js?v=20261031-catalogbots1');
  if(!unloaded)startPresence(user);
  await script('./classic-games.js?v=20261020-i18n1');
  await script('./robot-core.js?v=20261017-robot1');
  await script('./robot-game.js?v=20261017-robot1');
  await script('./craft.js?v=20261105-craft-villages1');
  if(unloaded)throw new Error('Sessão encerrada. Entre novamente.');
  phase('Montando as aventuras 3D…');
  await script('./egg.js?v=20261118-ovo-guardioes16');
  await script('./fruit.js?v=20261016-fruit-compact1');
  await script('./worlds.js?v=20261204-i18n');
  phase('Conectando amigos e salas…');
  await import('./multiplayer.js?v=20261103-original1');
  if(!unloaded)await import('./chat.js?v=20261016-intgem1');
  if(!unloaded)await import('./egg-cloud.js?v=20261116-egypt-music1');
  if(!unloaded){const {mountEggHud}=await import('./egg-hud.mjs?v=20261114-hud1');window.BoxEggHud=mountEggHud();}
  if(!unloaded){const {installGoSnake}=await import('./gosnake.js?v=20261013-snake1');installGoSnake();}
  if(!unloaded){const {installInterDance}=await import('./interdance.js?v=20261119-interdance-sol1');installInterDance();}
  if(!unloaded)await script('./bounce-core.js?v=20261014-bounce3');
  if(!unloaded)await script('./bounce-render.js?v=20261016-intgem1');
  if(!unloaded)await script('./bounce.js?v=20261016-intgem1');
  if(!unloaded){const {installRush}=await import('./rush.js?v=20261016-eggshop1');installRush();}
  if(!unloaded){const {installShark}=await import('./shark-loader.js?v=20261219-reef');installShark();}
  if(!unloaded){const {installTower}=await import('./tower-loader.js?v=20261022-tower2');installTower();}
  if(!unloaded){const {installDino}=await import('./dino/loader.mjs?v=20261204-i18n');installDino(supabase);}
  if(!unloaded){const {installEngole}=await import('./engole/loader.mjs?v=20261204-i18n');installEngole(supabase,user);}
  if(!unloaded){const {startUsage}=await import('./usage.js?v=20261105-engole1');startUsage();}
  if(!unloaded){const {installDescubra}=await import('./descubra-loader.js?v=20261204-i18n');installDescubra();}
  if(!unloaded)await script('./xadrez-loader.js?v=20261204-i18n');
  if(!unloaded)await script('./cristais/loader.js?v=20261204-i18n');
  if(!unloaded)await script('./damas/v1/loader.js');
  if(!unloaded)await script('./turbo/v2/loader.js');
  if(!unloaded)await script('./lume/loader.js?v=20261218-60').catch(()=>console.warn('Lume Dash indisponível'));
  if(!unloaded)await script('./cruzagrama/loader.js?v=20261219-cross').catch(()=>console.warn('Cruzagrama indisponível'));
  if(!unloaded)await script('./acertei/loader.js?v=20261219-guess').catch(()=>console.warn('Acertei ou Chutei? indisponível'));
  phase('Organizando seu catálogo…');
  if(!unloaded)await script('./catalog.js?v=20261219-guess');
  if(!unloaded){gate.setAttribute('aria-busy','false');document.body.classList.remove('box-locked');gate.hidden=true;const {startIntGem}=await import('./intgem.js?v=20261118-ovo-loja-artes1');await startIntGem({user});void window.BoxMultiplayer?.resumeDeparture();}
  let openLume=lumeLink;
  try{openLume ||= Date.now()-Number(sessionStorage.getItem(lumeKey))<900000;sessionStorage.removeItem(lumeKey)}catch{}
  let openShark=sharkLink;
  try{openShark ||= !lumeLink&&Date.now()-Number(sessionStorage.getItem(sharkKey))<900000;sessionStorage.removeItem(sharkKey)}catch{}
  let openCross=crossLink;
  try{openCross ||= !sharkLink&&!lumeLink&&Date.now()-Number(sessionStorage.getItem(crossKey))<900000;sessionStorage.removeItem(crossKey)}catch{}
  let openGuess=guessLink;
  try{openGuess ||= !sharkLink&&!lumeLink&&!crossLink&&Date.now()-Number(sessionStorage.getItem(guessKey))<900000;sessionStorage.removeItem(guessKey)}catch{}
  if(!unloaded&&openGuess&&window.BoxAcertei){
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
} catch(error){gate.dataset.state='error';gate.setAttribute('aria-busy','false');message.textContent=error.message||'Não foi possível verificar o acesso. Tente novamente.';document.getElementById('boxRetry').hidden=false;}
