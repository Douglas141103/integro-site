(()=>{
 'use strict';
 const lobby=document.getElementById('lobby'),home=document.getElementById('brandHome');
 if(!lobby||!home||!window.BoxStorage||window.BoxAcertei)return;
 const card=document.createElement('article');card.className='card';
 card.innerHTML='<div class="card-body"><h3>Acertei ou Chutei?</h3><p>Gire a caixa em 3D e dê seu palpite em 80 rodadas. Quantas peças há lá dentro?</p><button id="playAcertei" class="btn">Jogar Acertei ou Chutei?</button></div>';
 const desc={en:'Rotate the 3D box and make a guess in 80 rounds. How many pieces are inside?',de:'Drehe die 3D-Box und schätze in 80 Runden, wie viele Teile darin sind.'}[window.BoxI18n?.language];
 if(desc)card.querySelector('p').textContent=desc;
 lobby.querySelector('.cards').prepend(card);
 const app=document.createElement('section');app.id='acerteiApp';app.hidden=true;app.setAttribute('aria-label','Acertei ou Chutei?');
 app.style.cssText='position:fixed;inset:0;z-index:20000;background:#031221';document.body.append(app);const css=document.createElement('style');css.textContent='body.acertei-playing #boxChat,body.acertei-playing #boxOnline{display:none!important}';document.head.append(css);
 let frame=null,opening=false,closed=false,previousOverflow='';
 function hide(){if(app.hidden)return;app.hidden=true;frame?.remove();frame=null;document.body.style.overflow=previousOverflow;document.body.classList.remove('acertei-playing');}
 function exit(){hide();home.click();document.getElementById('playAcertei')?.focus();}
 async function open(){
  if(opening||closed||!app.hidden)return;opening=true;
  try{
   await window.BoxMultiplayer?.disconnect();if(closed)return;
   home.click();for(const id of ['lobby','play','posterView','footer'])document.getElementById(id)?.classList.add('hidden');
   previousOverflow=document.body.style.overflow;document.body.style.overflow='hidden';app.hidden=false;document.body.classList.add('acertei-playing');
   frame=document.createElement('iframe');frame.title='Acertei ou Chutei?';frame.allow='fullscreen';frame.allowFullscreen=true;
   frame.style.cssText='width:100%;height:100%;border:0;display:block';frame.src='./acertei/index.html?v=20261219-guess';app.replaceChildren(frame);
  }catch{exit();}finally{opening=false;}
 }
 function receive(event){if(event.origin===location.origin&&frame&&event.source===frame.contentWindow&&event.data?.type==='integro-acertei-exit')exit();}
 window.addEventListener('message',receive);home.addEventListener('click',hide,{capture:true});card.querySelector('button').onclick=open;
 window.BoxAcertei={open,hide,stop(){closed=true;hide();window.removeEventListener('message',receive);home.removeEventListener('click',hide,true);}};
})();
