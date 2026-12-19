import {packs,colors,question,answer,grade} from './rules.mjs';
import {createView,choreography} from './view.mjs';

if(parent===window||!parent.BoxAcertei||!parent.BoxStorage){
 location.replace('../jogar.html?jogo=acertei');
}else{
 const $=s=>document.querySelector(s),root=$('#app'),dialog=$('dialog'),storage=parent.BoxStorage,key='acertei-v1';
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const paths={
  back:'M21 12H4m7-7-7 7 7 7',right:'m9 5 7 7-7 7',left:'m15 5-7 7 7 7',play:'M6 4v16l13-8z',
  star:'m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8-6.2-3.2L5.8 21 7 14.2 2 9.3l6.9-1z',
  volume:'M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8m3-11q7 7 0 14',mute:'M3 9h4l5-4v14l-5-4H3zM16 9l6 6m0-6-6 6',
  help:'M9 9a3 3 0 1 1 5 2.3c-1.3 1-2 1.2-2 2.7m0 3v.1M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0',
  rounds:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  replay:'M3 11a9 9 0 1 1 2 7M3 4v7h7',
  rotate:'M3 12c0-5 18-5 18 0s-18 5-18 0m4 4-4-4 4-4M15 4l3 4-4 2',
  plus:'M4 12h16M12 4v16',minus:'M4 12h16',check:'m4 12 5 5 11-11',
  target:'M12 2a10 10 0 1 0 .01 0M12 7a5 5 0 1 0 .01 0m0 5h.1',pause:'M8 5v14M16 5v14',
  cube:'m12 2 9 5v10l-9 5-9-5V7zm0 20V12m-9-5 9 5 9-5'
 };
 const svg=(k,cls='')=>`<svg aria-hidden="true" class="${cls}" viewBox="0 0 24 24" fill="${['star','play'].includes(k)?'currentColor':'none'}" stroke="currentColor" stroke-width="${k==='pause'?4:2.2}" stroke-linejoin="round" stroke-linecap="round"><path d="${paths[k]}"/></svg>`;
 const btn=(text,cmd,cls='soft',label='',disabled=false)=>`<button type="button" data-cmd="${cmd}" class="${cls}" ${label?'aria-label="'+label+'"':''} ${disabled?'disabled':''}>${text}</button>`;
 const circle=(i,cmd,label)=>btn(svg(i),cmd,'round',label);
 const num=n=>String(n).padStart(2,'0');
 const stars=n=>'<span class="stars" role="img" aria-label="'+n+' de 3 estrelas">'+[1,2,3].map(i=>svg('star',i>n?'off':'')).join('')+'</span>';
 const read=()=>{try{return JSON.parse(storage.getItem(key))||{}}catch{return {}}};
 let state=read(),sound=state.sound!==false,records=state.records||{},audio,screen='',current=0,pack=0,serial=0;
 let raf,draw,canvas=document.createElement('canvas'),loading,mode='',held,drag,round,anim,time,yaw,pitch,spinning,phase,guess,reveal,lastBeat,now;
 canvas.tabIndex=0;canvas.setAttribute('aria-label','Caixa em 3D. Arraste ou use as setas para girar.');
 const save=change=>{try{storage.setItem(key,JSON.stringify({...read(),...change}))}catch{}};
 const done=()=>Object.keys(records).length,points=()=>Object.values(records).reduce((a,b)=>a+b.stars,0);
 const next=()=>{const i=Array.from({length:80},(_,i)=>i).find(i=>!records[i]);return i??0};
 function soundfx(notes,length=.16,volume=.065){
  if(!sound)return;
  try{
   audio??=new AudioContext();if(audio.state==='suspended')audio.resume();
   notes.forEach((freq,i)=>{
    const osc=audio.createOscillator(),gain=audio.createGain(),t=audio.currentTime+i*.089;
    osc.frequency.setValueAtTime(freq,t);
    gain.gain.setValueAtTime(.0001,t);gain.gain.linearRampToValueAtTime(volume,t+.012);gain.gain.exponentialRampToValueAtTime(.0001,t+length);
    osc.connect(gain).connect(audio.destination);osc.start(t);osc.stop(t+length);
   });
  }catch{}
 }
 function endHold(){clearTimeout(held);held=null}
 function clear(){
  serial++;cancelAnimationFrame(raf);endHold();drag=null;dialog.close();mode='';phase='';window.scrollTo(0,0);
 }
 function top(text,cmd,info=''){
  return '<header>'+btn(svg('back')+text,cmd,'back')+info+'<div class="push"></div>'+circle(sound?'volume':'mute','sound',sound?'Desligar som':'Ligar som')+circle(screen==='game'?'pause':'help',screen==='game'?'pause':'help',screen==='game'?'Pausar':'Como jogar')+'</header>';
 }
 function menu(){
  clear();screen='menu';records=read().records||records;current=next();
  root.innerHTML=`<section class="wrap menu">${top('Integro Box','exit')}
   <div class="hero"><div class="art"><img src="../assets/catalog-v1/acertei.webp" alt="Acertei ou Chutei?" width="1536" height="1024"></div>
   <section class="board"><div><span class="small accent">Desafio de estimativa</span><h1>${done()===80?'Você completou as 80!':done()?'Vamos continuar?':'Quantas peças tem?'}</h1>
   <p class="sub">Gire a caixa, dê seu palpite e confira a contagem.</p></div>
   <div class="stats"><div class="row"><span>${done()} de 80 rodadas</span><b>${svg('star')} ${points()} / 240</b></div>
   <div class="meter"><i style="width:${done()*1.25}%"></i></div></div>
   ${btn(svg('play')+(done()===80?'Jogar de novo':done()?'Continuar · '+num(current+1):'Jogar agora'),'start'+current,'cta')}
   ${btn(svg('rounds')+'Escolher rodada','choose')}</section></div></section>`;
 }
 function select(p){
  clear();screen='levels';pack=Math.max(0,Math.min(7,p));
  records=read().records||records;const n=pack*10;
  root.innerHTML=`<section class="wrap levels">${top('Início','menu','<div class="mini">'+svg('star')+points()+' / 240</div>')}
   <h1>Escolha uma rodada</h1><div class="tabs">${packs.map((s,i)=>btn(i+1,'pack'+i,pack===i?'on':'','Grupo '+(i+1)+' · '+s)).join('')}</div>
   <div class="board"><div class="page">${btn(svg('left'),'pack'+(pack-1),'round','Grupo anterior',pack===0)}
   <div><span class="small accent">Grupo ${pack+1} de 8</span><h2>${packs[pack]}</h2></div>${btn(svg('right'),'pack'+(pack+1),'round','Próximo grupo',pack===7)}</div>
   <div class="grid">${Array.from({length:10},(_,k)=>{
    const i=n+k,r=records[i];
    return btn('<span class="number">'+num(i+1)+'</span>'+stars(r?.stars||0),'start'+i,'cell'+(r?' done':i===next()?' next':''),'Rodada '+(i+1)+(r?', '+r.stars+' estrelas':', não jogada'));
   }).join('')}</div></div></section>`;
 }
 function modal(id,heading,html){
  mode=id;dialog.dataset.mode=id;drag=null;endHold();cancelAnimationFrame(raf);
  dialog.innerHTML='<h2 id="dialog-title">'+heading+'</h2>'+html;
  if(!dialog.open)dialog.showModal();dialog.scrollTop=0;
 }
 function resume(){
  mode='';dialog.close();now=performance.now();wake();
 }
 function pause(){
  modal('pause','Jogo pausado','<p>Rodada '+num(current+1)+' · '+packs[pack]+'</p>'+btn(svg('play')+'Continuar','resume','cta')+btn('Como jogar','help')+btn('Escolher rodada','choose')+btn('Voltar ao início','menu'));
 }
 function help(){
  modal('help','Como jogar',`<div class="legend">${svg('cube')}<p>Leia a pergunta. Conte todas as peças ou só as da cor ou forma indicada.</p></div>
   <div class="legend">${svg('rotate')}<p>Arraste a caixa para os lados ou para cima para enxergar por outros ângulos.</p></div>
   <div class="legend">${svg('target')}<p>Digite seu palpite ou segure + ou −. Confirme para ver a contagem.</p></div>
   <p>O acerto exato vale 3 estrelas. Quanto mais perto, mais estrelas. Vale o melhor resultado de cada rodada.</p>`+btn('Entendi','resume','cta'));
 }
 async function start(i){
  clear();screen='loading';current=i;pack=Math.floor(i/10);const id=serial;
  root.innerHTML='<div class="loading"><div class="spinner"></div><h2>Preparando a caixa…</h2></div>';
  try{
   loading??=createView(canvas);
   const [render,{default:levels}]=await Promise.all([loading,import('./rounds/'+pack+'.mjs')]);
   if(id!==serial)return;
   draw=render;round=levels[i%10];anim=choreography(round);
  }catch{
   loading=null;
   root.innerHTML='<div class="loading">Não foi possível carregar a rodada.'+btn('Tentar de novo','start'+i,'cta')+btn('Voltar','menu')+'</div>';return;
  }
  screen='game';guess=0;phase='fall';
  const chip=round.mode==='color'?'<i class="swatch" style="background:'+colors[round.pick]+'"></i>':'';
  root.innerHTML=`<section class="mission">
   ${top('Início','menu','<span class="mini">'+svg('star')+points()+' / 240</span>')}
   <div class="title"><span class="small">Rodada ${num(i+1)} / 80 · ${packs[pack]}</span><h1>${chip}${question(round)}</h1></div>
   <div class="vessel"><div class="tip"></div></div>
   <div class="board controls"></div><div class="aux"></div></section>`;
  $('.vessel').prepend(canvas);form();reset();
 }
 function form(){
  $('.controls').innerHTML=`<label for="guess" class="control-label">Seu palpite</label><div class="stepper">
  ${btn(svg('minus'),'minus','step','Diminuir palpite')}<input id="guess" class="guess" inputmode="numeric" pattern="[0-9]*" maxlength="2" placeholder="?" autocomplete="off" enterkeyhint="done" aria-label="Seu palpite, de 1 a 99">
  ${btn(svg('plus'),'plus','step plus','Aumentar palpite')}</div>${btn('Confirmar palpite '+svg('check'),'submit','cta','',true)}`;
  const field=$('#guess');field.value=guess||'';
  field.onfocus=()=>field.select();
  field.oninput=()=>{field.value=field.value.replace(/[^0-9]/g,'').slice(0,2);guess=Number(field.value);sync()};
  field.onkeydown=e=>{if(e.key==='Enter'){field.blur();submit()}else if(['ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();increment(e.key==='ArrowUp'?1:-1)}};
  for(const b of document.querySelectorAll('.step')){
   b.onpointerdown=e=>{
    if(e.button!==0||held)return;
    e.preventDefault();b.setPointerCapture(e.pointerId);
    const d=b.dataset.cmd==='plus'?1:-1;let count=0;
    const repeat=()=>{increment(d);if(b.disabled){endHold();return}held=setTimeout(repeat,count++===0?380:count>14?48:100)};
    repeat();
   };
   b.onpointerup=b.onpointercancel=b.onlostpointercapture=endHold;
   b.oncontextmenu=e=>e.preventDefault();
  }
 }
 function increment(d){
  if(!$('#guess'))return;
  guess=Math.max(1,Math.min(99,guess+d));$('#guess').value=guess;
  sync();soundfx([300+guess*5],.08,.03);
 }
 function sync(){
  const c=$('[data-cmd=submit]');if(!c)return;
  c.disabled=!guess||phase==='fall';$('[data-cmd=minus]').disabled=guess<=1;$('[data-cmd=plus]').disabled=guess>=99;
 }
 function setAux(){
  $('.aux').innerHTML=btn(svg('replay')+'Rever queda','replay','')+btn(svg('rotate')+(spinning?'Parar giro':'Giro automático'),'spin','');
 }
 function reset(){
  phase='fall';yaw=-.43;pitch=.43;time=reduced?3.3:0;spinning=false;lastBeat=-1;reveal=-1;
  $('.tip').innerHTML=svg('cube')+'Observe as peças caindo';setAux();sync();
  now=performance.now();wake();
 }
 function wake(){
  if(screen!=='game'||mode)return;
  cancelAnimationFrame(raf);raf=requestAnimationFrame(frame);
 }
 function frame(timestamp){
  if(screen!=='game'||mode)return;
  const dt=Math.max(0,Math.min((timestamp-now)/1000,.09));now=timestamp;
  if(phase==='fall'){
   time+=dt;
   if(time>.48&&time<1.62&&Math.floor(time*6)>lastBeat){lastBeat=Math.floor(time*6);soundfx([225+lastBeat*23],.12,.035)}
   if(time>=3.21){phase='guess';sync();$('.tip').innerHTML=svg('rotate')+'Arraste para girar a caixa'}
  }
  if(spinning)yaw+=dt*.49;
  if(phase==='count'){
   reveal+=dt;
   const n=anim.count(reveal);
   if(n!==lastBeat){lastBeat=n;$('.count').textContent=n;if(n)soundfx([300+8*n],.09,.035)}
  }
  draw(anim.frame(time,yaw,pitch,reveal));
  if(phase==='count'&&reveal>=anim.duration){finish();return}
  if(phase==='fall'||phase==='count'||spinning)raf=requestAnimationFrame(frame);
 }
 function submit(){
  if(phase!=='guess'||guess<1||guess>99||mode)return;
  endHold();spinning=false;drag=null;phase='count';lastBeat=-1;reveal=reduced?anim.duration:0;
  $('.controls').innerHTML='<span class="control-label">Conferindo as peças</span><div class="count">0</div>'+btn('Ver resultado','skip');
  $('.tip').textContent='Seu palpite foi '+guess;$('.aux').innerHTML='';
  now=performance.now();wake();
 }
 function finish(){
  phase='result';cancelAnimationFrame(raf);
  const total=answer(round),r=grade(total,guess);
  records=read().records||records;
  if(!records[current]||records[current].diff>r.diff)records[current]={...r,guess};
  save({records});$('header .mini').innerHTML=svg('star')+points()+' / 240';
  soundfx(r.exact?[523,659,784,1047,1319]:r.stars?[523,659,784]:[440,330],.32);
  $('.controls').innerHTML='<span class="control-label">Total correto</span><div class="count">'+total+'</div>'+btn('Ver resultado','result','cta');
  $('.tip').textContent='Seu palpite foi '+guess;
  result();
 }
 function result(){
  const total=answer(round),r=grade(total,guess),all=done()===80;
  const message=r.exact?'Na mosca!':r.stars===2?'Quase lá!':r.stars===1?'Foi perto!':'Valeu o chute!';
  const diff=r.diff+' peça'+(r.diff===1?'':'s')+(guess<total?' a menos.':' a mais.');
  const nextRound=current===79?next():current+1;
  modal('result',message,stars(r.stars)+`<div class="scoreboard"><div>Seu palpite<b class="score">${guess}</b></div><div>Quantidade certa<b class="score">${total}</b></div></div><p>${r.exact?'Você acertou a quantidade exata.':'Você estimou '+diff}</p>`+
   (all?'<p class="all">Você jogou as 80 rodadas!<br>'+points()+' estrelas de 240 · '+Object.values(records).filter(x=>x.exact).length+' acertos exatos</p>':'')+
   (all?btn('Ver as 80 rodadas','choose','cta'):btn('Próxima rodada '+svg('right'),'start'+nextRound,'cta'))+
   btn('Conferir as peças','resume')+btn('Escolher outra rodada','choose','plain')+btn('Início','menu','plain'));
 }
 canvas.onpointerdown=e=>{
  if(drag||e.button!==0||phase==='count'||phase==='result')return;
  canvas.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,y:e.clientY,yaw,pitch};
  if(spinning){spinning=false;setAux()}
 };
 canvas.onpointermove=e=>{
  if(!drag||drag.id!==e.pointerId)return;
  yaw=drag.yaw+(e.clientX-drag.x)*5/canvas.clientWidth;
  pitch=Math.max(.03,Math.min(1.565,drag.pitch+(e.clientY-drag.y)*3/canvas.clientWidth));wake();
 };
 canvas.onpointerup=canvas.onpointercancel=()=>drag=null;
 canvas.onkeydown=e=>{
  const dir={ArrowLeft:[-.24,0],ArrowRight:[.24,0],ArrowUp:[0,.14],ArrowDown:[0,-.14]}[e.key];
  if(!dir||!['fall','guess'].includes(phase))return;
  e.preventDefault();yaw+=dir[0];pitch=Math.min(1.565,Math.max(.03,pitch+dir[1]));wake();
 };
 new ResizeObserver(()=>wake()).observe(canvas);
 dialog.oncancel=e=>{e.preventDefault();resume()};
 window.addEventListener('blur',endHold);
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&screen==='game'&&!mode&&phase!=='result')pause()});
 document.addEventListener('click',e=>{
  const b=e.target.closest('[data-cmd]');if(!b||b.disabled)return;
  const cmd=b.dataset.cmd;
  if(['plus','minus'].includes(cmd)){if(e.detail===0)increment(cmd==='plus'?1:-1);return}
  if(cmd!=='sound')soundfx([480],.1,.04);
  if(cmd.startsWith('start')){start(+cmd.slice(5));return}
  if(cmd.startsWith('pack')){select(+cmd.slice(4));return}
  switch(cmd){
   case 'exit':parent.postMessage({type:'integro-acertei-exit'},location.origin);break;
   case 'sound':sound=!sound;save({sound});soundfx([523,784]);b.innerHTML=svg(sound?'volume':'mute');b.setAttribute('aria-label',sound?'Desligar som':'Ligar som');break;
   case 'menu':menu();break;
   case 'help':help();break;
   case 'resume':resume();break;
   case 'pause':pause();break;
   case 'choose':select(Math.floor(current/10));break;
   case 'spin':spinning=!spinning;setAux();now=performance.now();wake();break;
   case 'replay':reset();break;
   case 'submit':submit();break;
   case 'skip':reveal=anim.duration;wake();break;
   case 'result':result();break;
  }
 });
 menu();
}
