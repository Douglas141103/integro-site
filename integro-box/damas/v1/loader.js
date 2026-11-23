(()=>{
 'use strict';
 const lobby=document.getElementById('lobby'),home=document.getElementById('brandHome');
 if(!lobby||!home||!window.BoxStorage||window.BoxDamas)return;
 const card=document.createElement('article');card.className='card';
 card.innerHTML='<div class="card-body"><h3>Damas · Duelo das Rainhas</h3><p>Capture na diagonal, coroe suas peças e desafie o computador ou outra pessoa no mesmo aparelho.</p><button id="playDamas" class="btn">Jogar Damas</button></div>';
 lobby.querySelector('.cards').prepend(card);
 const app=document.createElement('section');app.id='damasApp';app.hidden=true;app.setAttribute('aria-label','Damas · Duelo das Rainhas');
 app.style.cssText='position:fixed;inset:0;z-index:20000;background:#121b24';document.body.append(app);const css=document.createElement('style');css.textContent='body.damas-playing #boxChat,body.damas-playing #boxOnline{display:none!important}';document.head.append(css);
 let frame=null,opening=false,closed=false,previousOverflow='';
 function hide(){if(app.hidden)return;app.hidden=true;frame?.remove();frame=null;document.body.style.overflow=previousOverflow;document.body.classList.remove('damas-playing');}
 function exit(){hide();home.click();document.getElementById('playDamas')?.focus();}
 async function open(){
  if(opening||closed||!app.hidden)return;opening=true;
  try{
   await window.BoxMultiplayer?.disconnect();if(closed)return;
   home.click();for(const id of ['lobby','play','posterView','footer'])document.getElementById(id)?.classList.add('hidden');
   previousOverflow=document.body.style.overflow;document.body.style.overflow='hidden';app.hidden=false;document.body.classList.add('damas-playing');
   frame=document.createElement('iframe');frame.title='Damas 3D · Duelo das Rainhas';frame.allow='fullscreen';frame.allowFullscreen=true;
   frame.style.cssText='width:100%;height:100%;border:0;display:block';frame.src='./damas/v1/index.html';app.replaceChildren(frame);
  }catch{exit();}finally{opening=false;}
 }
 function receive(event){if(event.origin===location.origin&&frame&&event.source===frame.contentWindow&&event.data?.type==='integro-damas-exit')exit();}
 window.addEventListener('message',receive);home.addEventListener('click',hide,{capture:true});card.querySelector('button').onclick=open;
 window.BoxDamas={open,hide,stop(){closed=true;hide();window.removeEventListener('message',receive);home.removeEventListener('click',hide,true);}};
})();
