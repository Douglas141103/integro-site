(()=>{
 'use strict';
 const lobby=document.getElementById('lobby'),home=document.getElementById('brandHome');
 if(!lobby||!home||!window.BoxStorage||window.BoxCruzagrama)return;
 const card=document.createElement('article');card.className='card';
 card.innerHTML='<div class="card-body"><h3>Cruzagrama</h3><p>Arraste blocos de letras e cruze palavras em 60 fases de conhecimentos gerais, história e geografia.</p><button id="playCruzagrama" class="btn">Jogar Cruzagrama</button></div>';
 const desc={en:'Drag letter blocks and connect Portuguese words in 60 levels of general knowledge, history and geography.',de:'Verschiebe Buchstabenblöcke und verbinde portugiesische Wörter in 60 Rätseln zu Allgemeinwissen, Geschichte und Geografie.'}[window.BoxI18n?.language];
 if(desc)card.querySelector('p').textContent=desc;
 lobby.querySelector('.cards').prepend(card);
 const app=document.createElement('section');app.id='cruzagramaApp';app.hidden=true;app.setAttribute('aria-label','Cruzagrama');
 app.style.cssText='position:fixed;inset:0;z-index:20000;background:#031221';document.body.append(app);const css=document.createElement('style');css.textContent='body.cruzagrama-playing #boxChat,body.cruzagrama-playing #boxOnline{display:none!important}';document.head.append(css);
 let frame=null,opening=false,closed=false,previousOverflow='';
 function hide(){if(app.hidden)return;app.hidden=true;frame?.remove();frame=null;document.body.style.overflow=previousOverflow;document.body.classList.remove('cruzagrama-playing');}
 function exit(){hide();home.click();document.getElementById('playCruzagrama')?.focus();}
 async function open(){
  if(opening||closed||!app.hidden)return;opening=true;
  try{
   await window.BoxMultiplayer?.disconnect();if(closed)return;
   home.click();for(const id of ['lobby','play','posterView','footer'])document.getElementById(id)?.classList.add('hidden');
   previousOverflow=document.body.style.overflow;document.body.style.overflow='hidden';app.hidden=false;document.body.classList.add('cruzagrama-playing');
   frame=document.createElement('iframe');frame.title='Cruzagrama';frame.allow='fullscreen';frame.allowFullscreen=true;
   frame.style.cssText='width:100%;height:100%;border:0;display:block';frame.src='./cruzagrama/index.html?v=20261219-cross';app.replaceChildren(frame);
  }catch{exit();}finally{opening=false;}
 }
 function receive(event){if(event.origin===location.origin&&frame&&event.source===frame.contentWindow&&event.data?.type==='integro-cruzagrama-exit')exit();}
 window.addEventListener('message',receive);home.addEventListener('click',hide,{capture:true});card.querySelector('button').onclick=open;
 window.BoxCruzagrama={open,hide,stop(){closed=true;hide();window.removeEventListener('message',receive);home.removeEventListener('click',hide,true);}};
})();
