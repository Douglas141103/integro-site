import {renderPanel} from './menus.mjs';
import {createSharkCages,CAGE_ICON} from './cages.mjs';
import {bindSharkCamera,MAX_ZOOM} from './camera.mjs';
import {SharkScene} from './scene.mjs';
import {clean,REGIONS,MAX_LEVEL,needXP,lengthFor,purchase,applyCageCatch} from './rules.mjs';
const KEY='shark-ocean-v1';
export function createSharkGame(app,onExit,{cageRPC=async()=>{throw Error('Aguarde a conexão com sua conta.');}}={}){
 const $=id=>app.querySelector('#'+id);let p=clean(null),scene=null,active=false,mode='home',raf=0,last=0,saveAt=0,hudAt=0,toastTill=0,cageRefreshAt=0,stored=true,keys=new Set(),joystick={x:0,z:0},audio=null,savedHealth=3;
 try{p=clean(window.BoxStorage.getItem(KEY));}catch{stored=false;}
 app.innerHTML=`<canvas id="sharkCanvas" tabindex="0" aria-label="Oceano 3D. WASD ou setas para nadar; E sobe, Q desce; espaço dá impulso."></canvas>
 <div id="sharkLabels" aria-hidden="true"></div>
 <header class="shark-top"><div class="shark-evolution"><div class="shark-level"><span id="sharkLevel">1</span><div class="shark-progress"><div class="shark-progress-heading"><small>EVOLUÇÃO</small><span id="sharkLength"></span></div><strong id="sharkTitle" class="shark-sr-only">Filhote das marés</strong><div class="shark-xp"><i id="sharkXPBar"></i></div><div class="shark-stats"><span id="sharkXP"></span><b id="sharkEatLimit" class="shark-edible"></b></div></div></div></div>
 <div class="shark-tools"><span class="shark-wallet" title="Moedas"><i class="sk-coin">✦</i> <b id="sharkCoins">0</b></span><button data-panel="shop" aria-label="Abrir loja" title="Loja"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14l1 12H4L5 8Zm3 0V6a4 4 0 0 1 8 0v2"/></svg></button><button id="sharkPause" aria-label="Pausar e abrir menu" title="Pausar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14"/></svg></button></div></header>
 <div class="shark-zone"><small>VOCÊ ESTÁ EM</small><b id="sharkRegion"></b><span id="sharkDestination"><i>↑</i><b></b></span></div>
 <div class="shark-vitals"><span id="sharkHealth" aria-label="Vidas"></span><span id="sharkShield"></span><span id="sharkDepth"></span></div>
 <div class="shark-lower"><div class="shark-pad"><div id="sharkJoystick" aria-label="Controle de direção: arraste para nadar"><i id="sharkStick"></i><span>▲</span></div><small>WASD / SETAS</small></div><div class="shark-controls"><div class="shark-depth-controls"><button data-hold="up" aria-label="Subir na água">↑<small>SUBIR · E</small></button><button data-hold="down" aria-label="Mergulhar">↓<small>DESCER · Q</small></button></div><button id="sharkBoost" data-hold="boost">»<small>IMPULSO</small><i id="sharkEnergy"></i></button></div></div>
 <button id="sharkCageOpen" class="shark-cage-open" data-panel="cages" aria-label="Gaiolas de pesca" title="Gaiolas de pesca">${CAGE_ICON}<span id="sharkCageCount">5×</span></button>
 <button id="sharkFishing" class="shark-fishing" hidden><span id="sharkFishingProgress"></span><strong id="sharkFishingAction">Resgatar comida</strong></button>
 <button class="shark-minimap" data-panel="map" aria-label="Abrir mapa das seis regiões"><canvas id="sharkMapMini" width="210" height="140"></canvas><span>MAPA · <b id="sharkDiscoveries">1/6</b></span></button>
 <div class="shark-camera-controls" role="group" aria-label="Controles da câmera"><button id="sharkCameraToggle" aria-label="Mostrar controles da câmera" aria-expanded="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h5l2-3h4l2 3h5v13H3z"/><circle cx="12" cy="13" r="4"/></svg></button><div id="sharkCameraOptions" hidden><button id="sharkZoomOut" aria-label="Afastar câmera" title="Afastar câmera">−</button><button id="sharkEye" aria-label="Visão do tubarão" title="Visão do tubarão" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg></button><button id="sharkZoomIn" aria-label="Aproximar câmera" title="Aproximar câmera">+</button></div><span id="sharkCameraLabel" class="shark-sr-only">Câmera</span></div>
 <div id="sharkToast" role="status" aria-live="polite"></div><div id="sharkModal"><section id="sharkSheet" role="dialog" aria-modal="true" aria-labelledby="sharkHeading" tabindex="-1"></section></div>`;
 const canvas=$('sharkCanvas'),sheet=$('sharkSheet'),held=new Set(),labelPool=[];for(let i=0;i<12;i++){const label=document.createElement('span');label.className='shark-fish-label';$('sharkLabels').append(label);labelPool.push(label);}
 const cages=createSharkCages({rpc:cageRPC,storage:window.BoxStorage,onError:message=>toast(message,true),position:()=>ensureScene()?scene.cagePosition():null,onCatch:cast=>{if(scene)scene.catchCage(cast);else applyCageCatch(p,cast);save();if(!stored)throw Error('Não foi possível salvar a pesca. Libere espaço no navegador e tente novamente.');},onChange:data=>{const a=data.active;scene?.setFishing(a);$('sharkCageCount').textContent=a?a.levels.length+'/'+a.capacity:data.cages.reduce((sum,c)=>sum+c.uses_left,0)||'+';$('sharkFishing').hidden=!a;if(a){$('sharkFishingProgress').textContent=a.levels.length+'/'+a.capacity+' peixes';$('sharkFishingAction').textContent=a.levels.length===a.capacity?'Resgatar comida':'Gaiola pescando…';$('sharkFishing').disabled=cages.busy||a.levels.length<a.capacity;}},onDone:(cast,operation)=>{if(operation==='place'||cast)window.setTimeout(()=>{if(!active)return;resume();if(cast&&!cast.uses_left){show('cages');toast('Esta gaiola completou 5 pescas. Escolha outra na loja.',true);}},0);}});
 $('sharkFishing').onclick=()=>void cages.collect();
 function save(){try{window.BoxStorage.setItem(KEY,JSON.stringify(p));stored=true;}catch{stored=false;}}
 function clearInput(){keys.clear();held.clear();joyPointer=null;joystick={x:0,z:0};cameraControls.clear();$('sharkStick').style.transform='translate(-50%,-50%)';}
 function sound(f=440,d=.09){if(!p.sound||!audio||audio.state!=='running')return;try{const o=audio.createOscillator(),g=audio.createGain();o.type='sine';o.frequency.setValueAtTime(f,audio.currentTime);o.frequency.exponentialRampToValueAtTime(f*1.3,audio.currentTime+d);g.gain.setValueAtTime(.035,audio.currentTime);g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+d);o.connect(g);g.connect(audio.destination);o.start();o.stop(audio.currentTime+d);}catch{}}
 function startAudio(){if(!p.sound)return;try{audio ||= new (window.AudioContext||window.webkitAudioContext)();void audio.resume().catch(()=>{});}catch{}}
 function toast(text,important=false){const now=performance.now();if(!important&&now<toastTill-1200)return;$('sharkToast').textContent=text;$('sharkToast').classList.add('visible');toastTill=now+(important?4000:1700);}
 function event(type,text){if(['region','evolve','mission','hurt','respawn','cage'].includes(type)){toast(text,true);save();sound(type==='hurt'?150:740,.25);}else{toast(text);sound(type==='pearl'?920:560);}}
 function ensureScene(){if(scene)return true;try{scene=new SharkScene(canvas,p,event,level=>cages.capture(level));scene.setFishing(cages.state.active);scene.health=savedHealth;return true;}catch(error){console.error('Shark renderer:',error);show('error');return false;}}
 function cameraHUD(){if(!scene)return;$('sharkZoomOut').disabled=scene.zoom>=MAX_ZOOM;$('sharkZoomIn').disabled=scene.zoom<=0;$('sharkEye').setAttribute('aria-pressed',String(scene.firstPerson));$('sharkCameraLabel').textContent=scene.firstPerson?'Visão do tubarão':scene.zoom>1.8?'Visão ampla':'Câmera';}
 function hud(){cameraHUD();
  const level=p.level,max=level===MAX_LEVEL;$('sharkLevel').textContent=level;$('sharkTitle').textContent=level<10?'Filhote das marés':level<25?'Caçador dos recifes':level<45?'Guardião do oceano':'Lenda das profundezas';$('sharkXP').textContent=max?'Evolução máxima':`${p.xp} / ${needXP(level)} XP`;$('sharkXPBar').style.width=(max?100:p.xp/needXP(level)*100)+'%';$('sharkLength').textContent=lengthFor(level).toFixed(1)+' m';$('sharkEatLimit').textContent=`✓ até ${level-1}`;$('sharkEatLimit').setAttribute('aria-label',`Pode comer peixes até evolução ${level-1}`);$('sharkCoins').textContent=new Intl.NumberFormat('pt-BR',{notation:p.coins>=10000?'compact':'standard',maximumFractionDigits:1}).format(p.coins);$('sharkRegion').textContent=REGIONS[scene?.region||0].name;$('sharkDiscoveries').textContent=p.discovered.length+'/6';
  if(!scene||mode)return;$('sharkHealth').textContent='♥'.repeat(scene.health)+'♡'.repeat(3-scene.health);$('sharkHealth').setAttribute('aria-label',`${scene.health} de 3 vidas`);$('sharkShield').textContent=p.shields?`◌ ${p.shields}`:'';$('sharkDepth').textContent=Math.round(108-scene.position.y)+' m ↓';$('sharkEnergy').style.width=scene.stamina+'%';const dest=scene.waypoint===null?null:REGIONS[scene.waypoint];
  const route=$('sharkDestination');route.hidden=!dest;
  if(dest){
   const dx=dest.x-scene.position.x,dz=dest.z-scene.position.z;
   route.querySelector('i').style.transform='rotate('+(Math.atan2(dx,-dz)+scene.yaw)+'rad)';
   route.querySelector('b').textContent=dest.name+' · '+Math.round(Math.hypot(dx,dz))+' m';
  }
  scene.map($('sharkMapMini'));const labels=scene.labels();labelPool.forEach((e,i)=>{const l=labels[i];e.hidden=!l||!!mode;if(l){e.textContent=(l.edible?'✓ ':l.level===level?'= ':'⚠ ')+l.level;e.classList.toggle('danger',l.level>level);e.classList.toggle('neutral',l.level===level);e.style.transform=`translate(${l.x}px,${l.y}px) translate(-50%,-100%)`;}});
 }

 let stack=[],tab=0;
 function back(){
  if(cages.busy)return;
  if(mode==='home')return exit();
  const prev=stack.pop();
  if(prev)show(prev,true);else if(mode==='error')show('home');else resume();
 }
 function show(panel,returning=false){
  if(panel==='home'||panel==='pause')stack=[];
  else if(!returning&&mode!==panel&&mode)stack.push(mode);
  const scroll=panel===mode?sheet.scrollTop:0;
  mode=panel;clearInput();app.classList.add('shark-menu');app.classList.toggle('shark-home',panel==='home');
  $('sharkModal').hidden=false;$('sharkToast').classList.remove('visible');save();
  sheet.dataset.screen=panel;sheet.innerHTML=renderPanel(panel,p,stored,tab);
  if(panel==='cages')cages.mount($('sharkCageContent'));
  sheet.scrollTop=scroll;sheet.focus({preventScroll:true});hud();
 }
 function resume(){if(cages.busy)return;if(!ensureScene())return;stack=[];mode='';app.classList.remove('shark-menu','shark-home');$('sharkModal').hidden=true;clearInput();startAudio();scene.resize();canvas.focus({preventScroll:true});if(scene.flat&&!scene.introduced){toast('Modo leve ativo · Arraste o controle para nadar.',true);scene.introduced=true;}else if(p.eaten===0&&!p.algaeEaten)toast('Coma algas brilhantes ou peixes com número verde. Basta encostar!',true);}
 function frame(now){if(!active)return;const dt=Math.min(.04,(now-last)/1000||0);last=now;
  if(scene&&!mode){const input={x:joystick.x+(keys.has('d')||keys.has('arrowright')?1:0)-(keys.has('a')||keys.has('arrowleft')?1:0),z:joystick.z+(keys.has('w')||keys.has('arrowup')?1:0)-(keys.has('s')||keys.has('arrowdown')?1:0),y:(held.has('up')||keys.has('e')?1:0)-(held.has('down')||keys.has('q')?1:0),boost:held.has('boost')||keys.has(' ')||keys.has('shift')};scene.update(dt,input,!mode&&!cages.busy);}
  if(now-cageRefreshAt>15000){cageRefreshAt=now;void cages.refresh();}
  if(!mode&&now-hudAt>90){hud();hudAt=now;}if(now-saveAt>6000){save();saveAt=now;}if(now>toastTill)$('sharkToast').classList.remove('visible');raf=requestAnimationFrame(frame);
 }
 function hide(){if(!active)return;active=false;save();cancelAnimationFrame(raf);clearInput();app.hidden=true;document.body.classList.remove('shark-playing');if(scene){savedHealth=scene.health;scene.dispose();scene=null;}if(audio?.state==='running')void audio.suspend().catch(()=>{});}
 function exit(){hide();if(document.fullscreenElement===app)void document.exitFullscreen?.().catch(()=>{});onExit();}
 function open(){if(active)return;active=true;app.hidden=false;document.body.classList.add('shark-playing');show('home');void cages.refresh();last=performance.now();raf=requestAnimationFrame(frame);}
 app.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.hasAttribute('data-back'))return back();if(b.dataset.tab!==undefined){tab=Number(b.dataset.tab);show('shop');return;}if(b.hasAttribute('data-exit')){exit();return;}if(b.hasAttribute('data-resume')){resume();return;}if(b.dataset.panel){show(b.dataset.panel);return;}if(b.dataset.buy){const result=purchase(p,b.dataset.buy);save();scene?.applyStyle();show('shop');toast(result.message,true);return;}if(b.dataset.destination!==undefined){if(!ensureScene())return;scene.waypoint=Number(b.dataset.destination);resume();toast('Destino: '+REGIONS[scene.waypoint].name,true);return;}if(b.hasAttribute('data-sound')){p.sound=!p.sound;if(p.sound){startAudio();sound();}save();show(mode);return;}if(b.hasAttribute('data-full')){if(document.fullscreenElement)void document.exitFullscreen().catch(()=>{});else if(!app.requestFullscreen)toast('Tela cheia não está disponível neste navegador.',true);else void app.requestFullscreen().catch(()=>toast('Tela cheia não está disponível neste navegador.',true));return;}if(b.hasAttribute('data-retry')){p.quality='low';if(scene){scene.dispose();scene=null;}resume();}});
 $('sharkPause').onclick=()=>{if(mode==='pause')resume();else show('pause');};
 sheet.addEventListener('change',e=>{if(e.target.id==='sharkQuality'){p.quality=e.target.value;save();if(scene&&!scene.flat){savedHealth=scene.health;scene.dispose();scene=null;}toast('Qualidade atualizada para o próximo mergulho.',true);}});
 const joy=$('sharkJoystick');let joyPointer=null;
 function joyMove(e){if(joyPointer!==e.pointerId)return;const rect=joy.getBoundingClientRect(),dx=e.clientX-rect.left-rect.width/2,dy=e.clientY-rect.top-rect.height/2,limit=rect.width*.32,n=Math.max(1,Math.hypot(dx,dy)/limit);joystick={x:dx/n/limit,z:-dy/n/limit};$('sharkStick').style.transform=`translate(calc(-50% + ${dx/n}px),calc(-50% + ${dy/n}px))`;}
 joy.addEventListener('pointerdown',e=>{if(mode)return;e.preventDefault();joyPointer=e.pointerId;joy.setPointerCapture(e.pointerId);joyMove(e);});joy.addEventListener('pointermove',joyMove);for(const ev of ['pointerup','pointercancel','lostpointercapture'])joy.addEventListener(ev,e=>{if(e.pointerId===joyPointer){joyPointer=null;joystick={x:0,z:0};$('sharkStick').style.transform='translate(-50%,-50%)';}});
 app.querySelectorAll('[data-hold]').forEach(b=>{b.addEventListener('pointerdown',e=>{if(mode)return;e.preventDefault();b.setPointerCapture(e.pointerId);held.add(b.dataset.hold);});for(const ev of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(ev,()=>held.delete(b.dataset.hold));});
 const cameraControls=bindSharkCamera(canvas,{enabled:()=>active&&!mode&&!cages.busy,getScene:()=>scene,onChange:()=>{cameraHUD();save();}});
 $('sharkCameraToggle').onclick=()=>{const expanded=$('sharkCameraToggle').getAttribute('aria-expanded')!=='true';$('sharkCameraToggle').setAttribute('aria-expanded',String(expanded));$('sharkCameraOptions').hidden=!expanded;};
 $('sharkZoomOut').onclick=()=>cameraControls.zoomBy(.2);$('sharkZoomIn').onclick=()=>cameraControls.zoomBy(-.2);$('sharkEye').onclick=()=>{if(!scene||mode)return;scene.setZoom(scene.firstPerson?1:0);cameraHUD();save();};

 document.addEventListener('keydown',e=>{if(!active||e.target.closest?.('input,select,textarea,[contenteditable=true],#boxChat'))return;const key=e.key.toLowerCase();if(!mode&&['+','=','-','_'].includes(key)){e.preventDefault();cameraControls.zoomBy(key==='-'||key==='_'?.2:-.2);return;}if(key==='escape'){e.preventDefault();if(!e.repeat){if(mode)back();else show('pause');}return;}if(key==='tab'&&mode){const list=[...sheet.querySelectorAll('button:not(:disabled),select')].filter(el=>!el.closest('[hidden]'));if(list.length&&(e.shiftKey&&(document.activeElement===list[0]||document.activeElement===sheet)||!e.shiftKey&&document.activeElement===list.at(-1))){e.preventDefault();(e.shiftKey?list.at(-1):list[0]).focus();}return;}if(!mode&&['w','a','s','d','q','e','arrowup','arrowdown','arrowleft','arrowright',' ','shift'].includes(key)){e.preventDefault();keys.add(key);}if(!e.repeat&&!mode&&key==='m')show('map');if(!e.repeat&&!mode&&key==='b')show('shop');});document.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
 const pause=()=>{clearInput();if(active&&!mode)show('pause');};window.addEventListener('blur',pause);document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});window.addEventListener('resize',()=>scene?.resize());window.addEventListener('pagehide',save);canvas.addEventListener('webglcontextlost',e=>{if(active&&scene){e.preventDefault();show('error');}});
 return {open,hide,pause,save,state:()=>({active,mode,stored,fishing:cages.state.active,progress:JSON.parse(JSON.stringify(p)),joints:scene?.player.joints,health:scene?.health,zoom:scene?.zoom,firstPerson:scene?.firstPerson}),stop:hide};
}
