(()=>{
 'use strict';
 const lobby=document.getElementById('lobby'),home=document.getElementById('brandHome');
 if(!lobby||!home||!window.BoxStorage||window.BoxLume)return;
 const card=document.createElement('article');card.className='card';
 card.innerHTML='<div class="card-body"><h3>Lume Dash</h3><p>Deslize por 60 labirintos, colete cristais e escape da serpente de rubi.</p><button id="playLume" class="btn">Jogar Lume</button></div>';
 const desc={en:'Dash through 60 mazes, collect crystals and escape the ruby serpent.',de:'Sause durch 60 Labyrinthe, sammle Kristalle und entkomme der Rubinschlange.'}[window.BoxI18n?.language];
 if(desc)card.querySelector('p').textContent=desc;
 lobby.querySelector('.cards').prepend(card);
 const app=document.createElement('section');app.id='lumeApp';app.hidden=true;app.setAttribute('aria-label','Lume Dash');
 app.style.cssText='position:fixed;inset:0;z-index:20000;background:#031221';document.body.append(app);const css=document.createElement('style');css.textContent='body.lume-playing #boxChat,body.lume-playing #boxOnline{display:none!important}';document.head.append(css);
 let frame=null,opening=false,closed=false,previousOverflow='';
 function hide(){if(app.hidden)return;app.hidden=true;frame?.remove();frame=null;document.body.style.overflow=previousOverflow;document.body.classList.remove('lume-playing');}
 function exit(){hide();home.click();document.getElementById('playLume')?.focus();}
 async function open(){
  if(opening||closed||!app.hidden)return;opening=true;
  try{
   await window.BoxMultiplayer?.disconnect();if(closed)return;
   home.click();for(const id of ['lobby','play','posterView','footer'])document.getElementById(id)?.classList.add('hidden');
   previousOverflow=document.body.style.overflow;document.body.style.overflow='hidden';app.hidden=false;document.body.classList.add('lume-playing');
   frame=document.createElement('iframe');frame.title='Lume Dash';frame.allow='fullscreen';frame.allowFullscreen=true;
   frame.style.cssText='width:100%;height:100%;border:0;display:block';frame.src='./lume/index.html?v=20261218-60';app.replaceChildren(frame);
  }catch{exit();}finally{opening=false;}
 }
 function receive(event){if(event.origin===location.origin&&frame&&event.source===frame.contentWindow&&event.data?.type==='integro-lume-exit')exit();}
 window.addEventListener('message',receive);home.addEventListener('click',hide,{capture:true});card.querySelector('button').onclick=open;
 window.BoxLume={open,hide,stop(){closed=true;hide();window.removeEventListener('message',receive);home.removeEventListener('click',hide,true);}};
})();
