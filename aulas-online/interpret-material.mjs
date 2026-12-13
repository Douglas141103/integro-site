// Local reading copies only. Do not modify shared board state, answers or files.
export function mountMaterial(root,notebookOpen,send){
 const doc=root.ownerDocument,book=doc.querySelector('#deliveries'),panel=root.querySelector('#board-panel');
 const box=doc.createElement('details');box.className='it-paper';box.hidden=true;
 box.innerHTML='<summary>Traduzir quadro · Translate board</summary><p>Uma imagem da folha atual será enviada à OpenAI. Confira números e fórmulas no original.</p><button type="button">Traduzir página atual · Translate page</button><div role="status" dir="auto"></div>';
 panel.append(box);
 const boardButton=box.querySelector('button'),result=box.querySelector('div');
 let lang='',epoch='',version=0,busy=false;
 const cache=new Map(),pending=new Set(),queue=new Set(),bad=new Set();
 const selector='.chat-message:not(.mine) > p,.live-prompt,.live-option,.live-answer-list li > span:last-child';
 const bookSelector='.notebook-page[open] p,.submission > p,.submission .feedback p,.submission h3';
 const source=node=>[...node.childNodes].filter(n=>!n.classList?.contains('it-copy')).map(n=>n.textContent).join('').trim();
 let timer;
 function schedule(){if(!lang)return;clearTimeout(timer);timer=setTimeout(scan,260);}
 function scan(){
  if(!lang)return;
  const nodes=[...root.querySelectorAll(selector)];
  if(book&&!book.hidden&&notebookOpen())nodes.push(...book.querySelectorAll(bookSelector));
  const inChat=root.querySelector('#chat-messages'),bottom=inChat&&inChat.scrollHeight-inChat.scrollTop-inChat.clientHeight<80;
  for(const el of nodes){
   if(el.closest('.chat-message')&&!el.closest('#chat-messages'))continue;
   const s=source(el);
   if(!s||s.length>6500||!/[\p{L}]{2}/u.test(s))continue;
   if(cache.has(s)){
    const translated=cache.get(s),current=el.querySelector('.it-copy');
    if(translated===s||current?.textContent===translated)continue;
    const span=doc.createElement('span');span.className='it-copy';span.lang=lang;span.dir='auto';span.textContent=translated;
    current?.remove();el.append(span);
   }else if(!bad.has(s)&&!pending.has(s))queue.add(s);
  }
  if(bottom)inChat.scrollTop=inChat.scrollHeight;
  if(!busy&&queue.size)void next();
 }
 const retry=doc.createElement('button');retry.type='button';retry.className='secondary it-retry';retry.hidden=true;
 retry.textContent='Tradução de texto pendente · Tentar novamente / Retry';
 root.querySelector('#room-stage').before(retry);
 retry.onclick=()=>{bad.clear();retry.hidden=true;scan();};
 async function next(){
  const v=version,lines=[];let size=0;busy=true;
  for(const s of queue){
   if(lines.length>=24||size+s.length>6500)break;
   queue.delete(s);pending.add(s);lines.push(s);size+=s.length;
  }
  try{
   const res=await send({epoch,lang,kind:'text',lines});
   if(version===v)lines.forEach((s,i)=>cache.set(s,res.lines[i]));
  }catch{if(version===v){lines.forEach(s=>bad.add(s));retry.hidden=false;}}
  finally{if(version===v){lines.forEach(s=>pending.delete(s));busy=false;schedule();}}
 }
 boardButton.onclick=async()=>{
  if(!lang||boardButton.disabled)return;
  const v=version;boardButton.disabled=true;result.textContent='Traduzindo… / Translating…';
  try{
   const page=root.querySelector('#board-canvas'),copy=doc.createElement('canvas');
   const ratio=Math.min(1,1400/Math.max(page.width,page.height));
   copy.width=page.width*ratio;copy.height=page.height*ratio;
   const ctx=copy.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,copy.width,copy.height);ctx.drawImage(page,0,0,copy.width,copy.height);
   let image=copy.toDataURL('image/jpeg',.82);if(image.length>650000)image=copy.toDataURL('image/jpeg',.56);
   const res=await send({epoch,lang,kind:'board',image});
   if(v===version){result.lang=lang;result.textContent=res.lines[0]||'Sem texto legível.';}
  }catch{if(v===version)result.textContent='Não foi possível traduzir esta folha. Tente novamente.';}
  finally{if(v===version)boardButton.disabled=false;}
 };
 const obs=new MutationObserver(schedule);
 function set(language='',key=''){
  if(lang===language&&key===epoch)return;
  version++;lang=language;epoch=key;obs.disconnect();clearTimeout(timer);
  cache.clear();pending.clear();queue.clear();bad.clear();busy=false;retry.hidden=true;
  box.open=false;box.hidden=!lang;boardButton.disabled=false;result.textContent='';
  for(const el of [root,book])el?.querySelectorAll('.it-copy').forEach(n=>n.remove());
  if(!lang)return;
  for(const el of [root.querySelector('#chat-messages'),root.querySelector('#live-activities'),book]){
   if(el)obs.observe(el,{childList:true,subtree:true,attributes:true,attributeFilter:['open','hidden']});
  }
  schedule();
 }
 return {set,dispose(){set();box.remove();retry.remove();}};
}
