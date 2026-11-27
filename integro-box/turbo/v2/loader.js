(()=>{
 'use strict';
 const lobby=document.getElementById('lobby'),home=document.getElementById('brandHome');
 if(!lobby||!home||!window.BoxStorage||window.BoxTurbo)return;
 const card=document.createElement('article');card.className='card';
 card.innerHTML='<div class="card-body"><h3>Turbo 3D · Grande Prêmio</h3><p>Dispute 12 corridas ou explore a Cidade Costeira. Desça do carro e descubra a pé as ruas, os moradores e as missões da cidade.</p><button id="playTurbo" class="btn">Jogar Turbo</button></div>';
 lobby.querySelector('.cards').prepend(card);
 const app=document.createElement('section');app.id='turboApp';app.hidden=true;app.setAttribute('aria-label','Turbo 3D · Grande Prêmio');
 app.style.cssText='position:fixed;inset:0;z-index:20000;background:#121b24';document.body.append(app);const css=document.createElement('style');css.textContent='body.turbo-playing #boxChat,body.turbo-playing #boxOnline{display:none!important}';document.head.append(css);
 let frame=null,opening=false,closed=false,previousOverflow='';
 function hide(){if(app.hidden)return;app.hidden=true;frame?.remove();frame=null;document.body.style.overflow=previousOverflow;document.body.classList.remove('turbo-playing');}
 function exit(){hide();home.click();document.getElementById('playTurbo')?.focus();}
 async function open(){
  if(opening||closed||!app.hidden)return;opening=true;
  try{
   await window.BoxMultiplayer?.disconnect();if(closed)return;
   home.click();for(const id of ['lobby','play','posterView','footer'])document.getElementById(id)?.classList.add('hidden');
   previousOverflow=document.body.style.overflow;document.body.style.overflow='hidden';app.hidden=false;document.body.classList.add('turbo-playing');
   frame=document.createElement('iframe');frame.title='Turbo 3D · Grande Prêmio';frame.allow='fullscreen';frame.allowFullscreen=true;
   frame.style.cssText='width:100%;height:100%;border:0;display:block';frame.src='./turbo/v2/index.html';app.replaceChildren(frame);
  }catch{exit();}finally{opening=false;}
 }
 function receive(event){if(event.origin===location.origin&&frame&&event.source===frame.contentWindow&&event.data?.type==='integro-turbo-exit')exit();}
 window.addEventListener('message',receive);home.addEventListener('click',hide,{capture:true});card.querySelector('button').onclick=open;
 window.BoxTurbo={open,hide,stop(){closed=true;hide();window.removeEventListener('message',receive);home.removeEventListener('click',hide,true);}};
})();
