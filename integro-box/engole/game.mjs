import {growthGuide} from './guide.mjs?v=20261112-update1';
import {Match,COLORS,DURATION,applySnapshot} from './core.mjs';
import {renderer} from './render.mjs?v=20261112-update1';
import {Rooms,message} from './network.mjs';
export function createGame(app,{client,user,exit,storage}){
 app.innerHTML=`<header class="eg-top"><button data-action="exit">← Catálogo</button><span class="eg-game-title">ENGOLE ENGOLE</span><span class="eg-brand">INTEGRO BOX</span><button data-action="pause" hidden>Pausar</button><button data-action="leave" hidden>Sair da sala</button></header>
 <div class="eg-message" role="status" aria-live="polite"></div>
 <main class="eg-menu"><img class="eg-art" src="./engole/capa-v1.webp" alt="Engole Engole: um buraco divertido engolindo uma cidade"><div><span class="eg-kicker">UMA CIDADE. UMA FOME ENORME.</span><h1>Pequeno no início.<br>Gigante no final.</h1><p>Comece pelos cones e lixeiras. Cresça para engolir carros, prédios e até os outros jogadores!</p><span class="eg-badge">2 minutos por partida</span> <span class="eg-badge">Até 8 pessoas</span><div class="eg-actions"><button class="eg-primary" data-action="solo">Jogar solo</button><button data-action="create">Criar sala</button></div><form class="eg-join-form"><label for="eg-code-input">Tem um convite? Digite o código da sala</label><div class="eg-join"><input id="eg-code-input" name="code" maxlength="16" autocomplete="off" placeholder="Código de 12 letras/números" required aria-label="Código da sala"><button type="submit">Entrar</button></div></form><p class="eg-help"><span class="eg-desktop">Use WASD, as setas ou arraste na cidade.</span><span class="eg-mobile">Arraste o dedo para movimentar o buraco.</span> Solo tem 5 adversários controlados pelo jogo. Nas salas, todos são pessoas convidadas.</p></div></main>
 <section class="eg-room" hidden><span class="eg-kicker">SALA POR CONVITE</span><h2>Chame sua turma</h2><p>Compartilhe este código com quem tem acesso ao Integro Box.</p><div class="eg-code"></div><div class="eg-actions"><button data-action="copy">Copiar código</button><button class="eg-primary" data-action="start">Iniciar partida</button></div><p class="eg-room-status" role="status"></p><ul class="eg-roster"></ul><p class="eg-help">De 2 a 8 jogadores. O anfitrião inicia a rodada e mantém esta tela aberta. Ao sair, a sala é encerrada. Convites expiram em 30 minutos.</p></section>
 <section class="eg-stage" hidden><canvas tabindex="0" aria-label="Cidade do Engole Engole. Mova com as setas, WASD ou arraste."></canvas><div class="eg-hud"><div class="eg-pill eg-clock">2:00</div><div class="eg-pill">PONTOS <strong class="eg-score">0</strong><br><small class="eg-size">Tamanho 18</small></div></div><div class="eg-rank" aria-label="Placar da partida"></div><div class="eg-stick"><span></span></div><div class="eg-growth"><strong class="eg-growth-label"></strong><progress max="100" value="0" aria-label="Crescimento até o próximo tipo de objeto"></progress><small class="eg-growth-next"></small></div><div class="eg-alert" role="status" aria-live="polite"></div><div class="eg-gain" aria-hidden="true"></div><div class="eg-tip">Siga o alvo amarelo · arraste ou use WASD</div><div class="eg-overlay" hidden><div class="eg-modal"></div></div></section>`;
 const $=s=>app.querySelector(s),menu=$('.eg-menu'),roomPanel=$('.eg-room'),stage=$('.eg-stage'),canvas=$('canvas'),overlay=$('.eg-overlay'),modal=$('.eg-modal');
 const draw=renderer(canvas),keys=new Set();let mode='menu',world=null,online=false,visible=false,raf=0,timer=0,last=0,clock=0,lastSend=0,lastState=0,ending=false,busy=false,pointer=null,stick={x:0,y:0},epoch=0,activeRoom=null,previousScore=0,gainUntil=0;
 const rooms=new Rooms(client,user,{room:roomChanged,state:receive,input:(id,v)=>{if(online&&rooms.isHost&&world&&mode==='play')world.input(id,v);},error:fail});
 function say(s=''){$('.eg-message').textContent=s;}
 function name(p){return p.id===user.id?'Você':p.bot?'Bot '+p.slot:'Jogador '+(p.slot+1);}
 function notify(){window.dispatchEvent(new Event('box-room-change'));}
 function state(m){mode=m;menu.hidden=m!=='menu';roomPanel.hidden=m!=='room';stage.hidden=!['play','countdown','pause','result'].includes(m);$('[data-action="pause"]').hidden=online||!['play','pause'].includes(m);$('[data-action="leave"]').hidden=!online;notify();}
 function resetInput(){keys.clear();pointer=null;stick={x:0,y:0};$('.eg-stick span').style.transform='';}
 function vector(){let x=0,y=0;if(keys.size){x=Number(keys.has('arrowright')||keys.has('d'))-Number(keys.has('arrowleft')||keys.has('a'));y=Number(keys.has('arrowdown')||keys.has('s'))-Number(keys.has('arrowup')||keys.has('w'));}else({x,y}=stick);const n=Math.max(1,Math.hypot(x,y));return{x:x/n,y:y/n};}
 function stopLoop(){cancelAnimationFrame(raf);clearInterval(timer);resetInput();}
 const t=source=>window.BoxI18n?.t(source)??source;
 function hud(selector,source){
  const el=$(selector),value=t(String(source));
  if(!el.hasAttribute('translate'))el.setAttribute('translate','no');
  if(el.textContent!==value)el.textContent=value;
 }
 let lastRanking='';
 function scoreboard(){
  const sorted=[...world.players].sort((a,b)=>b.score-a.score||a.slot-b.slot);
  const signature=JSON.stringify(sorted.map(p=>[p.id,p.score,name(p)]));
  if(signature!==lastRanking){
   lastRanking=signature;
   $('.eg-rank').replaceChildren(...sorted.map((p,i)=>{
    const row=document.createElement('div'),player=document.createElement('span'),score=document.createElement('b');
    player.textContent=(i+1)+'. '+t(name(p));player.setAttribute('translate','no');player.style.color=COLORS[p.slot];score.textContent=p.score;
    row.append(player,score);return row;
   }));
  }
  const me=world.players.find(p=>p.id===user.id);
  hud('.eg-score',me?.score||0);
  hud('.eg-size',me?.respawn>0?'Voltando à cidade…':'Tamanho '+Math.round(me?.r||18));
  const remaining=Math.max(0,Math.ceil(DURATION-world.time));
  hud('.eg-clock',Math.floor(remaining/60)+':'+String(remaining%60).padStart(2,'0'));
  const guide=growthGuide(world,me);
  if(guide){
   hud('.eg-growth-label','Já pode engolir '+guide.available);
   $('.eg-growth progress').value=Math.round(guide.progress*100);
   hud('.eg-growth-next',guide.next?'Próximo tamanho: '+guide.next:'Tamanho para todos os objetos!');
   hud('.eg-alert',me.respawn>0?'Voltando em '+Math.ceil(me.respawn)+'…':me.immune>0?'Proteção · '+Math.ceil(me.immune)+' s':guide.danger?'Cuidado: um buraco maior está perto!':'');
   if(me.score>previousScore){hud('.eg-gain','+'+(me.score-previousScore)+' pontos');gainUntil=world.time+1.2;}
   $('.eg-gain').hidden=world.time>gainUntil;previousScore=me.score;
  }
  $('.eg-clock').classList.toggle('urgent',remaining<=15);
 }
 function frame(t){if(!visible||!world)return;const dt=Math.min(.05,(t-last)/1000||.016);last=t;if(mode==='play'){if(!online){world.input(user.id,vector());world.step(dt);if(world.done)finish();}else if(!rooms.isHost&&t-lastSend>100){rooms.send('input',vector());lastSend=t;}if(online&&!rooms.isHost&&Date.now()-lastState>12000){fail(Error('connection_lost'));return;}}draw.paint(world,user.id,dt);scoreboard();raf=requestAnimationFrame(frame);}
 function loop(){draw.resize();cancelAnimationFrame(raf);last=performance.now();raf=requestAnimationFrame(frame);canvas.focus({preventScroll:true});}
 function solo(){previousScore=0;gainUntil=0;void rooms.leave();online=false;activeRoom=null;ending=false;world=new Match(Math.floor(Math.random()*2147483646),[{id:user.id,slot:0},...Array.from({length:5},(_,i)=>({id:'bot-'+i,slot:i+1,bot:true}))]);overlay.hidden=true;say();state('play');loop();}
 function roomChanged(r){
  if(!visible)return;activeRoom=r;if(world&&rooms.isHost)world.players=world.players.filter(p=>r.players.some(q=>q.id===p.id));
  $('.eg-code').textContent=r.code.match(/.{1,4}/g).join(' ');const start=$('[data-action="start"]');start.hidden=!rooms.isHost;start.disabled=r.players.length<2;
  $('.eg-room-status').textContent=r.players.length+'/8 jogadores • '+(rooms.isHost?'Você é o anfitrião.':'Aguardando o anfitrião iniciar.');
  $('.eg-roster').replaceChildren(...Array.from({length:8},(_,i)=>{const p=r.players.find(p=>p.slot===i),li=document.createElement('li');li.style.setProperty('--player',COLORS[i]);li.textContent=p?name(p)+(p.id===r.owner?' • Anfitrião':''):'Vaga disponível';return li;}));
  if(r.phase==='playing'&&!world)beginRoom(r);
  if(r.phase==='ended'&&world&&mode!=='result')finish();notify();
 }
 function beginRoom(r){
  previousScore=0;gainUntil=0;
  ending=false;world=new Match(r.seed,r.players);clock=Date.parse(r.startedAt)-rooms.offset;lastState=Date.now();overlay.hidden=false;state('countdown');loop();
  timer=setInterval(()=>{
   if(!visible||!world)return;const now=Date.now(),remaining=Math.ceil((clock-now)/1000);
   if(remaining>0){modal.replaceChildren();const p=document.createElement('p'),num=document.createElement('div');p.textContent='A cidade está servida!';num.className='eg-big';num.textContent=remaining;modal.append(p,num);return;}
   if(mode==='countdown'){overlay.hidden=true;state('play');last=performance.now();}
   if(rooms.isHost&&mode==='play'){
    const elapsed=Math.min(DURATION,(now-clock)/1000),delta=Math.min(.25,elapsed-world.time);world.input(user.id,vector());for(let d=0;d<delta;d+=.025)world.step(Math.min(.025,delta-d));world.time=Math.max(world.time,elapsed);if(world.time>=DURATION)world.done=true;
    rooms.send('state',world.snapshot());if(world.done)finish();
   }else if(rooms.isHost&&mode==='result')rooms.send('state',world.snapshot());
  },125);
 }
 function receive(s){if(!world||rooms.isHost||!online||!activeRoom)return;const roster=new Map(activeRoom.players.map(p=>[p.id,p.slot]));if(!Array.isArray(s?.players)||s.players.some(p=>roster.get(p.id)!==p.slot))return;if(applySnapshot(world,s)){lastState=Date.now();if(world.done&&mode!=='result')finish();}}
 function finish(){if(ending)return;ending=true;state('result');overlay.hidden=false;modal.replaceChildren();const sorted=[...world.players].sort((a,b)=>b.score-a.score||a.slot-b.slot),me=sorted.find(p=>p.id===user.id),h=document.createElement('h2'),p=document.createElement('p'),list=document.createElement('ol'),again=document.createElement('button');h.textContent=sorted[0]?.id===user.id?'Você engoliu a vitória!':'Cidade devorada!';p.textContent=(sorted.findIndex(p=>p.id===user.id)+1)+'º lugar • '+(me?.score||0)+' pontos';for(const player of sorted){const li=document.createElement('li');li.textContent=name(player)+' — '+player.score+' pontos';list.append(li);}again.className='eg-primary';again.textContent=online?'Voltar e criar outra sala':'Jogar novamente';again.onclick=()=>online?leave():solo();modal.append(h,p,list,again);if(!online){try{const best=Number(storage?.getItem('engole-best')||0);storage?.setItem('engole-best',String(Math.max(best,me?.score||0)));}catch{}}else if(rooms.isHost){rooms.send('state',world.snapshot());void rooms.rpc('end').catch(()=>{});}}
 async function leave(){epoch++;stopLoop();world=null;activeRoom=null;online=false;overlay.hidden=true;state('menu');say();await rooms.leave();}
 async function fail(e){if(!visible)return;const text=message(e);await leave();say(text);}
 async function enter(action,code){if(busy)return;busy=true;const token=++epoch;online=true;world=null;stopLoop();say('Conectando à sala…');for(const b of menu.querySelectorAll('button'))b.disabled=true;try{await rooms.enter(action,code);if(!visible||token!==epoch){await rooms.leave();return;}say();if(!world)state('room');roomChanged(rooms.room);}catch(e){if(visible&&token===epoch){online=false;state('menu');say(message(e));}}finally{busy=false;for(const b of menu.querySelectorAll('button'))b.disabled=false;}}
 function pause(){if(online||!world)return;if(mode==='pause'){overlay.hidden=true;state('play');return;}if(mode!=='play')return;resetInput();state('pause');overlay.hidden=false;modal.innerHTML='<h2>Pausa para respirar</h2><p>A cidade espera por você.</p><button class="eg-primary">Continuar</button>';modal.querySelector('button').onclick=pause;}
 app.addEventListener('click',async e=>{const action=e.target.closest('[data-action]')?.dataset.action;if(action==='exit')exit();if(action==='solo')solo();if(action==='create')void enter('create');if(action==='leave')void leave();if(action==='pause')pause();if(action==='copy'){try{await navigator.clipboard.writeText(activeRoom.code);say('Código copiado!');}catch{say('Selecione o código acima e copie para compartilhar.');}}if(action==='start'){const b=e.target;b.disabled=true;try{await rooms.start();}catch(e){say(message(e));}finally{b.disabled=false;}}});
 $('.eg-join-form').onsubmit=e=>{e.preventDefault();const code=$('#eg-code-input').value.replace(/[^a-zA-Z0-9]/g,'').toUpperCase();if(code.length!==12){say('Digite os 12 caracteres do convite.');return;}void enter('join',code);};
 document.addEventListener('keydown',e=>{if(!visible||e.target.matches('input,textarea'))return;const k=e.key.toLowerCase();if(k==='escape'){pause();return;}if(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'].includes(k)&&mode==='play'){e.preventDefault();keys.add(k);}});
 document.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));window.addEventListener('blur',()=>{resetInput();if(!online&&mode==='play')pause();});document.addEventListener('visibilitychange',()=>{if(document.hidden){resetInput();if(!online&&mode==='play')pause();}});
 canvas.addEventListener('pointerdown',e=>{if(mode!=='play')return;pointer={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);canvas.focus({preventScroll:true});});canvas.addEventListener('pointermove',e=>{if(pointer?.id!==e.pointerId)return;const x=(e.clientX-pointer.x)/45,y=(e.clientY-pointer.y)/45,n=Math.max(1,Math.hypot(x,y));stick={x:x/n,y:y/n};$('.eg-stick span').style.transform=`translate(${stick.x*27}px,${stick.y*27}px)`;});for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,resetInput);
 window.addEventListener('resize',()=>{if(visible&&!stage.hidden)draw.resize();});
 window.addEventListener('pagehide',()=>void rooms.leave());
 return{open(){visible=true;state('menu');say();},hide(){visible=false;epoch++;stopLoop();world=null;activeRoom=null;online=false;mode='menu';void rooms.leave();},get mode(){return mode;},get room(){return activeRoom;}};
}
