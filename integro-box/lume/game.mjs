import {Round,count,restore,perWorld,worldOf} from './engine.mjs?v=60a';
import {Scene} from './art.mjs?v=60a';
const $=s=>document.querySelector(s),canvas=$('#world'),scene=new Scene(canvas),modal=$('#modal');
if(window===parent||!parent.BoxLume||!parent.BoxStorage){
 location.replace('../jogar.html?jogo=lume-dash');
}else{
 const lang=parent.BoxI18n?.language||'pt';
 document.documentElement.lang=lang;
 const tr=(pt,en,de)=>lang==='en'?en:lang==='de'?de:pt;
 const zone=[tr('Ruínas de Jade','Jade Ruins','Jaderuinen'),tr('Gruta Violeta','Violet Grotto','Violette Grotte'),tr('Templo das Marés','Tidal Temple','Gezeitentempel'),
   tr('Forja de Lava','Lava Forge','Lavaschmiede'),tr('Selva Esmeralda','Emerald Jungle','Smaragdwald'),
   tr('Picos de Gelo','Ice Peaks','Eisgipfel'),tr('Vale das Rosas','Rose Valley','Rosental'),
   tr('Céu de Ametista','Amethyst Sky','Amethysthimmel'),tr('Dunas de Ouro','Golden Dunes','Goldene Dünen'),
   tr('Santuário do Sol','Sun Sanctuary','Sonnentempel')];
 const hues=[0,92,28,199,-59,19,144,70,220,-15];
 const worldName=i=>tr('Mundo','World','Welt')+' '+(i+1)+' / '+zone.length;
 const icon=(id)=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>';
 const closeText=tr('Fechar','Close','Schließen'),guideText=tr('Como jogar','How to play','Spielanleitung');
 let page=0;
 const pad=n=>String(n).padStart(2,'0');
 const phase=tr('Fase','Level','Level'),menu=tr('Menu inicial','Main menu','Hauptmenü'),again=tr('Tentar de novo','Try again','Erneut versuchen');
 const intro=tr('Siga a trilha de cristais, pegue as três estrelas e alcance o portal antes da serpente.','Follow the crystals, collect three stars and reach the portal before the serpent catches you.','Folge den Kristallen, sammle drei Sterne und erreiche das Portal vor der Schlange.');
 const train=tr('Treino','Practice','Übung'),levels=tr('Fases','Levels','Level'),best=tr('Recorde','Best time','Bestzeit');
 const label=n=>phase+' '+String(n).padStart(2,'0');
 let prefs=restore();
 try{prefs=restore(JSON.parse(parent.BoxStorage.getItem('lume-dash-v1')))}catch{}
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
   $('#chapter').textContent=label(level);
   $('#zone').textContent=zone[worldOf(level)];
   $('#total span').textContent=(Object.keys(prefs.times).length*3)+' / '+count*3;
   $('#mode span').textContent=practice?'✓ '+train:train;
   $('#mode').setAttribute('aria-pressed',practice);
   $('#start span').textContent=practice?tr('Treinar','Practice','Üben'):tr('Jogar','Play','Spielen');
   $('#select span').textContent=levels;
   $('#record').textContent=practice?tr('Sem serpente e sem salvar recordes','No serpent or saved records','Ohne Schlange und Bestzeiten'):
     prefs.times[level]?best+' · '+time(prefs.times[level]):tr('Deslize na tela ou use as setas e WASD','Swipe or use the arrow keys or WASD','Wischen, Pfeiltasten oder WASD');
   $('#guide').setAttribute('aria-label',guideText);
   soundLabel();
 }
 function button(name,fn,primary=false){
   const b=document.createElement('button');b.textContent=name;b.onclick=fn;
   if(primary)b.className='primary';return b;
 }
 function newPanel(title,sub,style){
   modal.className=style;
   const panel=$('#panel');panel.replaceChildren();
   const close=button('',()=>state==='paused'?resume():home());
   close.className='icon close';close.innerHTML=icon('cross');close.setAttribute('aria-label',closeText);panel.append(close);
   const kicker=document.createElement('small');kicker.textContent=sub;
   const heading=document.createElement('h2');heading.id='dialogTitle';heading.textContent=title;
   panel.append(kicker,heading);return panel;
 }
 function present(){
   if(!modal.open)modal.showModal();
   const focus=modal.querySelector('.chosen,.primary,.nav:not(:disabled)')||modal.querySelector('button');
   focus?.focus({preventScroll:true});modal.scrollTop=0;
 }
 function show(title,sub,body,actions,extra){
   const won=state==='result'&&r.done==='win';
   const panel=newPanel(title,sub,won?'success':state==='paused'?'break':'loss');
   if(extra)panel.append(extra);
   else{
     const stamp=document.createElement('div');stamp.className='stamp';stamp.innerHTML=icon(state==='paused'?'pause':'fail');
     panel.prepend(stamp);
   }
   const summary=document.createElement('p');summary.textContent=body;panel.append(summary);
   if(!won){
     const status=document.createElement('div');status.className='readout';
     status.innerHTML=icon('gem')+r.gems+' / '+r.target+icon('time')+time(r.time);panel.append(status);
   }
   const controls=document.createElement('div');controls.className='actions';
   actions.forEach(([name,fn],i)=>{
     const b=button(name,fn,!i);
     const sym=name===menu?'home':name===train?'train':name===again?'again':
         i===0?'play':state==='paused'&&i===2?(prefs.sound?'volume':'mute'):'again';
     b.insertAdjacentHTML('afterbegin',icon(sym));controls.append(b);
   });
   panel.append(controls);present();
 }
 function guide(){
   state='guide';
   const panel=newPanel(guideText,'Lume Dash','guide');
   const tips=[
    ['play',tr('Deslize em qualquer direção ou use as setas e WASD. Lume só para na parede.','Swipe or use the arrow keys or WASD. Lume stops at walls.','Wische oder nutze Pfeiltasten oder WASD. Lume hält an Wänden an.')],
    ['gem',intro],
    ['fail',tr('Evite espinhos vermelhos. O cristal azul congela a serpente por alguns segundos.','Avoid red thorns. Blue crystals briefly freeze the serpent.','Meide rote Dornen. Blaue Kristalle frieren die Schlange kurz ein.')],
    ['train',tr('No treino, explore sem a serpente. Para liberar fases, jogue no modo normal.','Practice without the serpent. Play in normal mode to unlock levels.','Übe ohne Schlange. Schalte Level im normalen Modus frei.')]];
   for(const [sym,txt] of tips){
     const line=document.createElement('p');line.innerHTML=icon(sym);line.append(txt);panel.append(line);
   }
   panel.append(button(tr('Entendi','Got it','Verstanden'),home,true));present();
 }
 function select(i=worldOf(level)){
   if(i<0||i>=zone.length)return;
   page=i;state='select';
   const panel=newPanel(zone[i],worldName(i),'atlas');
   modal.style.setProperty('--angle',hues[i]+'deg');
   const offset=i*perWorld;
   const road=document.createElement('div');road.className='road';
   road.innerHTML='<svg class="trail" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M16 32Q32 15 50 22T84 32C99 41 99 62 84 72Q66 89 50 82T16 72"/></svg>';
   for(let j=0;j<perWorld;j++){
     const n=offset+j+1,record=prefs.times[n];
     const b=button('',()=>{level=n;prefs.chosen=n;save();home();$('#start').focus({preventScroll:true})});
     b.disabled=n>prefs.unlocked;
     b.className='node'+(record?' passed':'')+(n===level?' chosen':'');
     b.style.left=[16,50,84,84,50,16][j]+'%';
     b.style.top=[32,22,32,72,82,72][j]+'%';
     b.setAttribute('aria-label',label(n)+(record?' · '+time(record):''));
     b.innerHTML='<b>'+pad(n)+'</b>'+(record?'<em>★★★</em><span>'+time(record)+'</span>':b.disabled?icon('lock'):'');
     road.append(b);
   }
   let x0=null;
   road.onpointerdown=e=>{x0=e.clientX};
   road.onpointerup=e=>{if(x0!==null&&Math.abs(x0-e.clientX)>54)select(i+Math.sign(x0-e.clientX));x0=null};
   const pager=document.createElement('div');pager.className='pager';
   for(const d of [-1,1]){
     const bt=button('',()=>select(i+d));bt.className='icon nav';
     bt.disabled=!zone[i+d];bt.innerHTML=icon('back');
     bt.setAttribute('aria-label',d<0?tr('Mundo anterior','Previous world','Vorige Welt'):tr('Próximo mundo','Next world','Nächste Welt'));
     pager.append(bt);
     if(d===-1)for(let k=0;k<zone.length;k++){
       const dot=button('',()=>select(k));dot.className='dot';dot.setAttribute('aria-label',worldName(k)+' '+zone[k]);
       dot.setAttribute('aria-current',String(k===i));pager.append(dot);
     }
   }
   const note=document.createElement('p');
   note.textContent=offset>=prefs.unlocked?tr('Conclua a fase ','Complete level ','Schließe Level ')+offset+tr(' para abrir este mundo.',' to open this world.',' ab, um diese Welt zu öffnen.'):
     tr('Selecione uma fase para jogar.','Choose a level to play.','Wähle ein Level.');
   panel.append(road,pager,note);present();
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
     const award=document.createElement('div');award.className='award';award.innerHTML=icon('star').repeat(r.stars);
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
   if(state==='select'&&['ArrowLeft','ArrowRight'].includes(e.key)){
     e.preventDefault();select(page+(e.key==='ArrowRight'?1:-1));
   }else if(state==='play'){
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
 $('#start').onclick=begin;$('#select').onclick=()=>select();$('#guide').onclick=guide;$('#mode').onclick=()=>{practice=!practice;home()};
 $('#exit').onclick=()=>parent.postMessage({type:'integro-lume-exit'},location.origin);
 $('#sound').onclick=toggleSound;
 for(let n=0;n<28;n++){
   const mote=document.createElement('i');
   mote.style.cssText='left:'+((n*61.63)%100)+'%;top:'+((n*37.42)%100)+'%;animation-delay:-'+(n*.83)+'s';
   $('.motes').append(mote);
 }
 home();
}
