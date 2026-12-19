import {Round,count} from './engine.mjs';
import {Scene} from './art.mjs';
const $=s=>document.querySelector(s),canvas=$('#world'),scene=new Scene(canvas),modal=$('#modal');
if(window===parent||!parent.BoxLume||!parent.BoxStorage){
 location.replace('../jogar.html?jogo=lume-dash');
}else{
 const lang=parent.BoxI18n?.language||'pt';
 document.documentElement.lang=lang;
 const tr=(pt,en,de)=>lang==='en'?en:lang==='de'?de:pt;
 const zone=[tr('Ruínas de Jade','Jade Ruins','Jaderuinen'),tr('Gruta Violeta','Violet Grotto','Violette Grotte'),tr('Templo das Marés','Tidal Temple','Gezeitentempel')];
 const phase=tr('Fase','Level','Level'),menu=tr('Menu inicial','Main menu','Hauptmenü'),again=tr('Tentar de novo','Try again','Erneut versuchen');
 const intro=tr('Deslize até a parede, siga os cristais e chegue ao portal antes da serpente.','Dash from wall to wall. Follow the crystals to the portal before the serpent catches you.','Gleite von Wand zu Wand. Folge den Kristallen zum Portal und entkomme der Schlange.');
 const train=tr('Treino','Practice','Übung'),levels=tr('Fases','Levels','Level'),best=tr('Recorde','Best time','Bestzeit');
 const label=n=>phase+' '+String(n).padStart(2,'0');
 let prefs={unlocked:1,chosen:1,times:{},sound:true};
 try{
   const obj=JSON.parse(parent.BoxStorage.getItem('lume-dash-v1'));
   if(obj&&obj.times&&Number.isInteger(obj.unlocked)&&obj.unlocked<=count&&obj.chosen>=1&&obj.chosen<=obj.unlocked)prefs={...prefs,...obj};
 }catch{}
 function save(){try{parent.BoxStorage.setItem('lume-dash-v1',JSON.stringify(prefs))}catch{}}
 const time=n=>n.toLocaleString(lang,{minimumFractionDigits:1,maximumFractionDigits:1})+' s';
 let level=prefs.chosen,practice=false,r,state='home',sound,raf=0,prev=0,t=0,touch=null,delay=0;
 function audio(){
   if(!prefs.sound)return;
   try{sound??=new AudioContext();if(sound.state==='suspended')sound.resume().catch(()=>{})}catch{}
 }
 function beep(hz,duration=.11,volume=.04,offset=0,end=hz,type='sine'){
   if(!sound||!prefs.sound)return;
   const start=sound.currentTime+offset,o=sound.createOscillator(),g=sound.createGain();
   o.type=type;o.frequency.setValueAtTime(hz,start);o.frequency.exponentialRampToValueAtTime(end,start+duration);
   g.gain.setValueAtTime(.0001,start);g.gain.linearRampToValueAtTime(volume,start+.009);g.gain.exponentialRampToValueAtTime(.0001,start+duration);
   o.connect(g).connect(sound.destination);o.start(start);o.stop(start+duration+.02);
 }
 function effect(kind,p){
   if(kind!=='dash')scene.burst(p,kind);
   if(kind==='dash')beep(350,.105,.036,0,95,'triangle');
   if(kind==='gem')beep([523,659,784,988,1047,988,784,659][r.gems%8],.12,.036);
   if(kind==='star'||kind==='ice')[784,1047,1568].forEach((v,i)=>beep(v,.23,.055,i*.052));
   if(kind==='win')[523,659,784,1047,1318,1568].forEach((v,i)=>beep(v,.41,.08,i*.087));
   if(kind==='caught'||kind==='thorn')beep(255,.55,.13,0,49,'triangle');
 }
 function soundLabel(){
   $('#sound use').setAttribute('href',prefs.sound?'#volume':'#mute');
   $('#sound').setAttribute('aria-label',prefs.sound?tr('Silenciar','Mute','Ton aus'):tr('Ativar som','Sound on','Ton an'));
 }
 function toggleSound(){prefs.sound=!prefs.sound;save();soundLabel();audio();beep(740)}
 function home(){
   state='home';modal.close();cancelAnimationFrame(raf);$('#hud').hidden=true;$('#menu').hidden=false;
   $('#chapter').textContent=label(level)+' / '+count;
   $('#zone').textContent=zone[Math.floor((level-1)/6)];
   $('#summary').textContent=practice?tr('Explore sem a serpente. Os espinhos ainda machucam. Jogue no modo normal para liberar novas fases.','Explore without the serpent. Avoid thorns. Play in normal mode to unlock levels.','Übe ohne Schlange. Meide Dornen. Schalte Level im normalen Modus frei.'):intro;
   $('#mode').textContent=practice?tr('✓ Treino','✓ Practice','✓ Übung'):train;
   $('#mode').setAttribute('aria-pressed',practice);
   $('#start span').textContent=practice?tr('Treinar','Practice','Üben'):tr('Jogar','Play','Spielen');
   $('#select span').textContent=levels;
   $('#record').textContent=prefs.times[level]?best+' · '+time(prefs.times[level]):tr('Deslize na tela ou use as setas e WASD','Swipe or use arrow keys and WASD','Wischen oder Pfeiltasten und WASD nutzen');
   soundLabel();
 }
 function button(name,fn,primary=false){
   const b=document.createElement('button');b.textContent=name;b.onclick=fn;
   if(primary)b.className='primary';return b;
 }
 function show(title,sub,body,actions,extra){
   const panel=$('#panel');panel.replaceChildren();
   const add=(tag,txt)=>{const el=document.createElement(tag);el.textContent=txt;panel.append(el)};
   add('small',sub);add('h2',title);if(extra)panel.append(extra);if(body)add('p',body);
   actions.forEach(([name,fn],i)=>panel.append(button(name,fn,!i&&!extra?.classList.contains('levels'))));
   if(!modal.open)modal.showModal();
   panel.querySelector('.chosen,button.primary')?.focus({preventScroll:true});
 }
 function select(){
   state='select';
   const grid=document.createElement('div');grid.className='levels';
   for(let i=1;i<=count;i++){
     const b=button(i,()=>{level=i;prefs.chosen=i;save();home()});
     b.disabled=i>prefs.unlocked;
     if(b.disabled)b.innerHTML='<svg><use href="#lock"/></svg>';
     b.setAttribute('aria-label',label(i));b.classList.toggle('passed',!!prefs.times[i]);
     b.classList.toggle('chosen',i===level);grid.append(b);
   }
   show(levels,'Lume Dash',tr('Complete cada fase no modo normal para liberar a próxima.','Complete a level in normal mode to unlock the next.','Schließe ein Level im normalen Modus ab, um das nächste freizuschalten.'),[[tr('Voltar','Back','Zurück'),home]],grid);
 }
 function begin(){
   cancelAnimationFrame(raf);modal.close();audio();beep(520,.14,.05,0,790);
   $('#hud').hidden=false;$('#menu').hidden=true;state='play';delay=0;touch=null;
   r=new Round(level,practice,effect);scene.set(r);
   $('#phase').textContent=label(level);
   prev=performance.now();raf=requestAnimationFrame(frame);
 }
 function finish(){
   state='result';
   if(r.done==='win'){
     const record=!practice&&(!prefs.times[level]||prefs.times[level]>r.time);
     if(!practice){
       if(record)prefs.times[level]=r.time;
       prefs.unlocked=Math.max(prefs.unlocked,Math.min(count,level+1));
       prefs.chosen=Math.min(count,level+1);save();
     }
     const award=document.createElement('div');award.className='award';award.textContent='★'.repeat(r.stars);
     const last=level===count;
     const head=practice?tr('Treino concluído','Practice complete','Übung geschafft'):last?tr('Templos conquistados!','Temples conquered!','Alle Tempel geschafft!'):tr('Fase concluída!','Level complete!','Level geschafft!');
     const choices=[];
     if(!last&&!practice)choices.push([tr('Próxima fase','Next level','Nächstes Level'),()=>{level++;begin()}]);
     if(practice)choices.push([tr('Jogar valendo','Play for real','Normal spielen'),()=>{practice=false;begin()}]);
     choices.push([tr('Jogar de novo','Replay','Nochmal spielen'),begin],[menu,()=>{level=prefs.chosen;home()}]);
     show(head,label(level),r.gems+' '+tr('cristais','crystals','Kristalle')+'  ·  '+time(r.time)+(record?'\n'+tr('Novo recorde!','New best time!','Neue Bestzeit!'):''),choices,award);
   }else{
     const thorn=r.done==='thorn';
     show(thorn?tr('Espinhos!','Thorns!','Dornen!'):tr('A serpente chegou!','Caught!','Erwischt!'),label(level),
       thorn?tr('Evite os caminhos sem cristais.','Avoid paths without crystals.','Meide Wege ohne Kristalle.'):tr('Deslize na próxima direção antes de tocar a parede para virar mais rápido.','Swipe before you hit a wall to turn faster.','Wische vor der Wand, um schneller abzubiegen.'),
       [[again,begin],...(practice?[]:[[train,()=>{practice=true;begin()}]]),[menu,home]]);
   }
 }
 function pause(){
   if(state!=='play'||r.done)return;
   state='paused';touch=null;cancelAnimationFrame(raf);
   show(tr('Pausa','Paused','Pause'),label(level),tr('Siga os cristais. Os azuis congelam a serpente. Evite os espinhos vermelhos.','Follow the crystals. Blue ones freeze the serpent. Avoid the red thorns.','Folge den Kristallen. Blaue frieren die Schlange ein. Meide rote Dornen.'),
    [[tr('Continuar','Resume','Weiter'),resume],[tr('Reiniciar','Restart','Neustart'),begin],[prefs.sound?tr('Silenciar','Mute','Ton aus'):tr('Ativar som','Sound on','Ton an'),()=>{toggleSound();state='play';pause()}],[menu,home]]);
 }
 function resume(){
   modal.close();audio();state='play';prev=performance.now();raf=requestAnimationFrame(frame);
 }
 function put(id,txt){const e=$(id);if(e.textContent!==txt)e.textContent=txt}
 function frame(now){
   if(state!=='play')return;
   const dt=Math.max(0,Math.min(.075,(now-prev)/1000));prev=now;t+=dt;r.tick(dt);scene.draw(dt,t);
   put('#clock',time(r.time));put('#stars','★'.repeat(r.stars)+'☆'.repeat(3-r.stars));
   put('#collected',r.gems+'/'+r.target);$('#fill').style.width=(100*r.progress/(r.path.length-1))+'%';
   let hint='';
   if(!r.started)hint=tr('Deslize para a direita','Swipe right','Nach rechts wischen')+(level===2?' · '+tr('Gelo congela a serpente','Ice freezes the serpent','Eis stoppt die Schlange'):level===3?' · '+tr('Evite os espinhos','Avoid thorns','Meide Dornen'):'');
   else if(practice)hint=train;
   else if(r.ice>0)hint='❄ '+time(r.ice);
   else if(r.gap<4&&!r.done)hint=tr('Corra!','Run!','Schnell!');
   put('#hint',hint);
   if(r.done){delay+=dt;if(delay>(r.done==='win'?.64:.37)){finish();return}}
   raf=requestAnimationFrame(frame);
 }
 const keys={ArrowRight:0,ArrowDown:1,ArrowLeft:2,ArrowUp:3,d:0,s:1,a:2,w:3};
 addEventListener('keydown',e=>{
   if(e.ctrlKey||e.altKey||e.metaKey||e.repeat)return;
   if(state==='play'){
     const d=keys[e.key]??keys[e.key.toLowerCase()];
     if(typeof d==='number'){e.preventDefault();r.input(d)}
     else if(['Escape','p','P',' '].includes(e.key)){e.preventDefault();pause()}
   }else if(state==='home'&&e.key==='Enter'&&document.activeElement===document.body)begin();
 });
 modal.oncancel=e=>{e.preventDefault();if(state==='paused')resume();else home()};
 canvas.onpointerdown=e=>{
   if(!e.isPrimary||state!=='play')return;
   canvas.setPointerCapture(e.pointerId);touch=[e.clientX,e.clientY,e.pointerId];audio();
 };
 function swipe(e){
   if(!touch||touch[2]!==e.pointerId||state!=='play')return;
   const x=e.clientX-touch[0],y=e.clientY-touch[1];
   if(Math.max(Math.abs(x),Math.abs(y))<14)return;
   r.input(Math.abs(x)>Math.abs(y)?x<0?2:0:y<0?3:1);touch=null;
 }
 canvas.onpointermove=swipe;canvas.onpointerup=e=>{swipe(e);touch=null};canvas.onpointercancel=()=>touch=null;
 canvas.oncontextmenu=e=>e.preventDefault();
 addEventListener('blur',pause);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
 $('#pauseBtn').setAttribute('aria-label',tr('Pausar','Pause','Pause'));$('#pauseBtn').onclick=pause;
 $('#start').onclick=begin;$('#select').onclick=select;$('#mode').onclick=()=>{practice=!practice;home()};
 $('#exit').onclick=()=>parent.postMessage({type:'integro-lume-exit'},location.origin);
 $('#sound').onclick=toggleSound;
 home();
}
