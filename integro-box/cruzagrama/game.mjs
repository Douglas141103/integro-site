import {levels} from './levels.mjs';
import {analyze,assist,home,initial,move,valid,group} from './engine.mjs';

if(window===parent||!parent.BoxCruzagrama||!parent.BoxStorage){
 location.replace('../jogar.html?jogo=cruzagrama');
}else{
const $=q=>document.querySelector(q),app=$('#app'),dlg=$('dialog');
const titles=['Conhecimentos gerais','História','Geografia'];
const icons={
 back:'M20 12H4m7-7-7 7 7 7',next:'m9 5 7 7-7 7',play:'M6 4v16l13-8z',pause:'M7 5v14m10-14v14',
 help:'M9 9a3 3 0 1 1 5 2.3c-1.3 1-2 1.2-2 2.7m0 3v.1M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0',
 sound:'M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8m3-11q7 7 0 14',mute:'M3 9h4l5-4v14l-5-4H3zM16 9l6 6m0-6-6 6',
 star:'m12 2 3 6 7 1-5 5 1.2 7-6.2-3.3L5.8 21 7 14 2 9l7-1z',time:'M12 7v6l4 2M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0',
 undo:'M4 10h11a6 6 0 0 1 0 12h-5M9 5l-5 5 5 5',shape:'M3 9h6V3h6v6h6v6h-6v6H9v-6H3z',
 hint:'M9 18h6m-5 3h4m-5-6c0-2-4-3-4-7a7 7 0 0 1 14 0c0 4-4 5-4 7z',
 fit:'M4 3h8v4a3 3 0 1 1 0 6v7H4v-6a3 3 0 1 0 0-6zm13 15 2 2 4-5',
 check:'m5 12 4 4 10-10',shuffle:'M3 6h2c6 0 8 12 14 12h2m-4-4 4 4-4 4M3 18h2c2 0 3-1 4-2m6-9 6-1-4-4m4 4-4 4'
};
const ico=k=>`<svg aria-hidden="true" viewBox="0 0 24 24" fill="${['play','star'].includes(k)?'currentColor':'none'}" stroke="currentColor" stroke-width="${k==='pause'?4:2.3}" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[k]}"/></svg>`;
const btn=(text,cmd,cls='soft',label='')=>`<button class="${cls}" data-do="${cmd}" ${label?'aria-label="'+label+'"':''}>${text}</button>`;
const round=(icon,cmd,label)=>btn(ico(icon),cmd,'round',label);
const badge=t=>`<i class="badge t${t}" aria-hidden="true"></i>`;
const pad=n=>String(n).padStart(2,'0');
const clock=ms=>pad(Math.floor(ms/60000))+':'+pad(Math.floor(ms/1000)%60);
const key='cruzagrama-v1';
let storage,save={},revision;
try{storage=parent.BoxStorage||localStorage;save=JSON.parse(storage.getItem(key))||{}}catch{}
let best=save.best||{},sound=save.sound!==false,records=save.records||{},last=levels[save.last]?save.last:0;
let stage,level,theme,pos,result,ghost,helpers,history=[],elapsed,started,active=false,drag,chosen,mode,context,toastTimer;
function store(settingsOnly=false){
 try{
  const saved=JSON.parse(storage.getItem(key))||{};
  const fresh=saved.records||{},scores=saved.best||{};
  if(settingsOnly){storage.setItem(key,JSON.stringify({...saved,sound}));return}
  if(active){
   if((fresh[stage]?.revision||0)!==revision)return;
   revision++;
   fresh[stage]={...records[stage],revision};
  }else{
   delete fresh[stage];
   const a=scores[stage],b=best[stage];
   if(!a||(!b.assist&&a.assist)||(b.assist===a.assist&&b.ms<a.ms))scores[stage]=b;
  }
  best=scores;records=fresh;
  storage.setItem(key,JSON.stringify({best,sound,records,last}));
 }catch{}
}
function notify(text){clearTimeout(toastTimer);$('#toast').textContent=text;toastTimer=setTimeout(()=>$('#toast').textContent='',2400)}
function beep(notes){
 if(!sound)return;
 try{
  context??=new AudioContext();context.resume();
  notes.forEach((n,i)=>{
   const osc=context.createOscillator(),gain=context.createGain(),t=context.currentTime+i*.095;
   osc.frequency.value=n;osc.type='sine';osc.connect(gain).connect(context.destination);
   gain.gain.setValueAtTime(.001,t);gain.gain.linearRampToValueAtTime(.09,t+.015);gain.gain.exponentialRampToValueAtTime(.001,t+.27);osc.start(t);osc.stop(t+.29);
  })
 }catch{}
}
const count=t=>levels.filter((_,i)=>best[i]&&(t===undefined||Math.floor(i/20)===t)).length;
const top=(text,cmd)=>`<div class="top">${btn(ico('back')+text,cmd,'back')}${round(sound?'sound':'mute','sound',sound?'Desligar som':'Ligar som')}${round('help','help','Como jogar')}</div>`;
function screen(html){app.innerHTML=html;window.scrollTo(0,0)}
function menu(){
 active=false;
 const pending=Object.keys(records).map(Number);
 const next=records[last]?last:pending.length?pending[0]:levels.findIndex((l,i)=>!best[i]);
 screen(top('Integro Box','exit')+`<div class="welcome"><div class="hero"><img alt="Cruzagrama" src="../assets/catalog-v1/cruzagrama.webp" width="1536" style="height:auto"></div>
 <section class="menu"><div class="row"><h2>Escolha o tema</h2><span class="pill">${ico('star')}${count()} / 60</span></div>
 ${titles.map((s,t)=>btn(badge(t)+`<span><b>${s}</b><em><span class="meter"><i style="width:${count(t)*5}%"></i></span>${count(t)} de 20</em></span>`+ico('next'),'theme'+t,'choice t'+t)).join('')}
 ${btn(ico('play')+(records[next]?'Continuar':next===-1?'Jogar de novo':'Jogar')+' <span>· '+levels[Math.max(0,next)].name+'</span>','start'+Math.max(0,next),'gold')}</section></div>`);
}
function select(t){
 active=false;theme=t;
 screen(`<div class="select t${t}">${top('Temas','menu')}<div class="banner">${badge(t)}<div><small>${count(t)} de 20 fases concluídas</small><h1>${titles[t]}</h1></div></div><section class="levels">`+
 levels.slice(t*20,t*20+20).map((l,n)=>{
  const i=t*20+n,s=best[i],r=records[i];
  return btn(`<i>${pad(n+1)}</i><span>${l.name}<small>${r?'Continuar · '+clock(r.elapsed):s?'✓ '+clock(s.ms)+(s.assist?' · com ajuda':'') : l.words.length+' palavras'}</small></span>`,'start'+i,'level'+(r?' active':s?' done':''));
 }).join('')+'</section></div>');
}
function time(){return elapsed+(started==null?0:performance.now()-started)}
function tick(){if(active&&$('#time'))$('#time').textContent=clock(time())}
setInterval(tick,250);
function snapshot(){
 if(!active)return;
 records[stage]={pos,elapsed:time(),ghost,helpers};store();
}
function stop(){
 if(!active||started==null)return;
 elapsed=time();started=null;drag=null;chosen=null;snapshot();
}
function resume(){dlg.close();if(active){started=performance.now();render()}}
function modal(name,heading,html){
 mode=name;
 if(active){stop();render()}
 dlg.innerHTML='<h2 id="heading">'+heading+'</h2>'+html;
 if(!dlg.open)dlg.showModal();
}
function start(i,replay=false){
 stage=last=i;theme=Math.floor(i/20);level=levels[i];history=[];drag=chosen=null;
 try{const latest=JSON.parse(storage.getItem(key));if(latest){records=latest.records||{};best=latest.best||{}}}catch{}
 const r=records[i];revision=r?.revision||0;
 const existing=!replay&&valid(level,r?.pos)&&!analyze(level,r.pos).win;
 pos=existing?r.pos:initial(level,i+1);elapsed=existing?r.elapsed:0;helpers=existing?r.helpers:0;ghost=existing?r.ghost:false;
 active=true;started=performance.now();
 screen(`<section class="play"><div class="head">
 <div class="row">${btn(ico('back')+'Fases','back','back')}<span class="time">${ico('time')}<span id="time"></span></span><span class="pill" id="score"></span>${round('pause','pause','Pausar')}</div>
 <small>${titles[theme]} · Fase ${pad(i%20+1)}</small><h1>${level.name}</h1></div>
 <div class="frame"><div class="board" tabindex="0" role="group" aria-label="Tabuleiro. Arraste os blocos ou use espaço para escolher e as setas para mover."></div></div>
 <div class="pistas"></div>
 <div class="controls"><div class="status" aria-live="polite"></div><div class="tools">
 ${[['undo','Desfazer'],['shape','Molde'],['fit','Encaixar'],['hint','Pistas']].map(([icon,label])=>btn(ico(icon)+label,icon,'tool')).join('')}</div></div></section>`);
 render();tick();snapshot();
 const board=$('.board');
 board.onpointerdown=down;board.onpointermove=slide;board.onpointerup=drop;
 board.onpointercancel=()=>{drag=chosen=null;render()};
 board.onkeydown=keys;
}
function clueList(){
 return level.words.map(([word,text],i)=>{
  const done=result.hits.has(i);
  return btn(`<b>${done?'✓':i+1}</b><span>${text}<small>${done?word:word.length+' letras'}</small></span>`,'clue'+i,'clue'+(done?' found':''));
 }).join('');
}
function clues(){modal('clues','Pistas · '+level.name,'<p>Toque em uma pista para ver a primeira letra.</p>'+clueList()+btn('Voltar ao jogo','resume','gold'))}
const coord=(x,y)=>`style="--x:${x};--y:${y}"`;
function render(){
 result=analyze(level,pos);
 const board=$('.board');
 let html=ghost?[...analyze(level,home(level)).map.keys()].map(k=>`<i class="slot" ${coord(k%32,Math.floor(k/32))}></i>`).join(''):'';
 level.blocks.forEach(([,,cells],i)=>{
  const [x,y]=pos[i];
  html+=`<div data-i="${i}" class="piece ${chosen===i?'selected':''}" style="left:${x*10}%;top:${y*100/12}%">`;
  for(const [a,b] of cells)for(const [da,db,d] of [[1,0,'h'],[0,1,'v']])if(cells.some(([u,v])=>u===a+da&&v===b+db))html+=`<i class="bridge ${d}" ${coord(a,b)}></i>`;
  for(const [a,b,c] of cells)html+=`<span class="tile ${cells.some(([u,v])=>u===a&&v===b+1)?"above":""} ${cells.some(([u,v])=>u===a&&v===b-1)?"below":""} ${result.marked.has(x+a+(y+b)*32)?'good':''}" ${coord(a,b)}>${c}</span>`;
  html+='</div>';
 });
 board.innerHTML=html;
 $('#score').innerHTML=ico('check')+result.hits.size+' / '+level.words.length;
 $('.pistas').innerHTML='<h3>Pistas</h3>'+clueList();
 $('[data-do=undo]').disabled=!history.length;
 $('[data-do=shape]').classList.toggle('on',ghost);
 $('[data-do=shape]').setAttribute('aria-pressed',String(ghost));
 $('.status').textContent=result.hits.size===level.words.length?'Una as palavras e evite sobras nas laterais.':chosen!=null?'Toque no destino da letra selecionada.':ghost?'Encaixe os blocos nos espaços pontilhados.':result.hits.size?'Segure uma palavra verde para movê-la inteira.':'Arraste os blocos e cruze as palavras do tema.';
}
function commit(next){
 const before=result.hits;
 if(next&&JSON.stringify(next)!==JSON.stringify(pos)){
  history.push(pos);if(history.length>100)history.shift();pos=next;
 }
 chosen=null;render();
 if(result.win){win();return}
 const formed=[...result.hits].filter(i=>!before.has(i));
 if(formed.length){beep([523,659,784]);notify(formed.map(i=>level.words[i][0]).join(' · ')+' ✓')}
 else if(next)beep([340]);
 snapshot();
}
let offset=[0,0];
function down(e){
 if(!active||drag||dlg.open||e.button!==0)return;
 const board=$('.board'),r=board.getBoundingClientRect(),unit=r.width/10,piece=e.target.closest('.piece');
 const x=Math.floor((e.clientX-r.left)/unit),y=Math.floor((e.clientY-r.top)/unit);
 if(!piece){
  if(chosen!==null){
   const next=move(level,pos,new Set([chosen]),x-offset[0]-pos[chosen][0],y-offset[1]-pos[chosen][1]);
   if(!next)notify('Escolha um espaço livre.');
   commit(next);
  }
  return;
 }
 const i=Number(piece.dataset.i);
 board.setPointerCapture(e.pointerId);
 offset=[x-pos[i][0],y-pos[i][1]];
 drag={i,p:e.pointerId,x:e.clientX,y:e.clientY,unit,ids:new Set([i]),moved:false,same:chosen===i};
 chosen=i;render();
 const current=drag;
 setTimeout(()=>{
  if(drag!==current||drag.moved)return;
  const set=group(result.joins,i);
  if(set.size>1){
   drag.ids=set;beep([620]);$('.status').textContent='Mova a palavra inteira.';
   set.forEach(j=>$('[data-i="'+j+'"]').classList.add('selected'));
  }
 },320);
}
function slide(e){
 if(!drag||drag.p!==e.pointerId)return;
 const d=drag,dx=e.clientX-d.x,dy=e.clientY-d.y;
 if(!d.moved&&Math.hypot(dx,dy)<5)return;
 d.moved=true;
 const a=Math.round(dx/d.unit),b=Math.round(dy/d.unit);
 d.next=move(level,pos,d.ids,a,b);
 document.querySelectorAll('.trace').forEach(s=>s.remove());
 for(const j of d.ids){
  const el=$('[data-i="'+j+'"]');
  el.classList.add('drag');el.classList.toggle('invalid',!d.next);
  el.style.transform='translate('+dx+'px,'+dy+'px)';
  if(d.next)for(const [x,y] of level.blocks[j][2])$('.board').insertAdjacentHTML('afterbegin','<i class="slot trace" '+coord(x+d.next[j][0],y+d.next[j][1])+'></i>');
 }
}
function drop(e){
 if(!drag||drag.p!==e.pointerId)return;
 slide(e);const d=drag;drag=null;
 if(!d.moved){chosen=d.same?null:d.i;render();return}
 if(!d.next)notify('Esse bloco precisa de espaço livre.');
 commit(d.next);
}
function keys(e){
 const delta={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];
 if(!delta&&e.key!==' ')return;
 e.preventDefault();
 if(!delta||chosen==null){chosen=chosen==null?0:(chosen+1)%pos.length;offset=level.blocks[chosen][2][0];render();return}
 const i=chosen;
 commit(move(level,pos,new Set([i]),...delta));
 if(active){chosen=i;render()}
}
function win(){
 elapsed=Math.round(time());active=false;started=null;tick();
 $('#time').textContent=clock(elapsed);
 delete records[stage];const old=best[stage];
 if(!old||(!helpers&&old.assist)||(!helpers===!old.assist&&elapsed<old.ms))best[stage]={ms:elapsed,assist:!!helpers};
 last=stage;store();beep([523,659,784,1046,1318]);
 const final=count()===60;
 const next=stage%20<19?stage+1:levels.findIndex((_,i)=>!best[i]);
 modal('win',final?'60 fases concluídas!':'Cruzagrama completo!',badge(theme)+
 `<h3>${level.name} · ${clock(elapsed)}</h3><div class="words">${level.words.map(([word])=>'<b>'+word+'</b>').join('')}</div>
 <p>${helpers?'Com ajuda':'Sem ajuda'} · ${count(theme)} de 20 em ${titles[theme].toLowerCase()}</p>`+
 (next>=0&&!final?btn('Próxima fase'+ico('next'),'start'+next,'gold'):btn('Escolher tema','menu','gold'))+
 btn('Jogar de novo','restart')+btn('Ver fases','back'));
}
function pause(){
 modal('pause','Partida pausada',`<p>${level.name} · ${clock(elapsed)}</p>`+btn(ico('play')+'Continuar','resume','gold')+btn('Como jogar','help')+btn(sound?'Desligar som':'Ligar som','sound')+btn('Recomeçar','reset')+btn('Salvar e sair','menu'));
}
function help(){
 modal('help','Como jogar',`<div class="demo"><b>LU</b> + <b>A</b> ${ico('next')} <b>LUA</b></div><p>Arraste os blocos para formar palavras do tema, da esquerda para a direita ou de cima para baixo. As letras não levam acentos.</p><p>Uma palavra certa fica verde. Segure para movê-la inteira. Cruze todas em um só conjunto, sem letras sobrando.</p><p>Use <b>Pistas</b> para ler as perguntas. <b>Molde</b> mostra o desenho. <b>Encaixar</b> coloca um bloco no lugar certo e pode afastar os que estão no caminho.</p>`+btn('Entendi','resume','gold'));
}
document.addEventListener('click',e=>{
 const cmd=e.target.closest('[data-do]')?.dataset.do;if(!cmd||drag)return;
 if(cmd!=='sound')beep([435]);
 if(cmd.startsWith('clue')){
  const i=+cmd.slice(4),[word,text]=level.words[i];
  if(result.hits.has(i))return;
  helpers++;modal('clue','Primeira letra',`<p>${text}</p><h2>${word[0]} ${'• '.repeat(word.length-1)}</h2>`+btn('Ver pistas','hint')+btn('Voltar ao jogo','resume','gold'));return;
 }
 if(cmd.startsWith('theme')){select(+cmd.slice(5));return}
 if(cmd.startsWith('start')){dlg.close();start(+cmd.slice(5));return}
 switch(cmd){
 case 'exit':
  if(parent!==window&&parent.BoxCruzagrama)parent.postMessage({type:'integro-cruzagrama-exit'},location.origin);
  else location.assign('../index.html#cruzagrama');break;
 case 'menu':stop();dlg.close();menu();break;
 case 'back':stop();dlg.close();select(theme);break;
 case 'sound':sound=!sound;store(true);beep([523,784]);if(active)pause();else if($('.select'))select(theme);else menu();break;
 case 'pause':pause();break;
 case 'resume':resume();break;
 case 'help':help();break;
 case 'hint':clues();break;
 case 'shape':ghost=!ghost;if(ghost)helpers++;render();snapshot();break;
 case 'fit':helpers++;ghost=true;commit(assist(level,pos));break;
 case 'undo':if(history.length){pos=history.pop();chosen=null;render();snapshot()}break;
 case 'reset':modal('reset','Recomeçar a fase?','<p>O tempo e as jogadas desta tentativa serão zerados.</p>'+btn('Recomeçar','restart','gold')+btn('Cancelar','pause'));break;
 case 'restart':dlg.close();start(stage,true);break;
 }
});
dlg.oncancel=e=>{e.preventDefault();if(mode==='win'){dlg.close();select(theme)}else resume()};
document.addEventListener('visibilitychange',()=>{if(document.hidden&&active&&!dlg.open)pause()});
window.addEventListener('pagehide',()=>{if(started!=null)stop()});
window.addEventListener('resize',()=>{if(drag){drag=chosen=null;render()}});
menu();
}
