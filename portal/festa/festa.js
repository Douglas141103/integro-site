const cfg=window.INTEGRO_SUPABASE, $=id=>document.getElementById(id);
const manage=new URLSearchParams(location.search).has('gestao');
const store={
  get(key){try{return JSON.parse(localStorage.getItem('lucilene56.'+key))}catch{return null}},
  set(key,val){localStorage.setItem('lucilene56.'+key,JSON.stringify(val))},
  drop(key){localStorage.removeItem('lucilene56.'+key)}
};
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const photo=(id,cls='')=>'<img class="'+cls+'" src="./arte/'+encodeURIComponent(id)+'.webp" alt="">';
const foams={none:'Sem espuma',lime:'Espuma de limão',ginger:'Espuma de gengibre'};
const cocktail=id=>['gin','mule','fusion','redmix'].includes(id);
const stages=['Recebido','Em preparo','Pronto para retirar','Entregue'];
let session, data, guest='',tab='Pedidos',modal=null,busy=false,reading=false,generation=0,stamp='',connected=false;
let device=store.get('device'), pending=store.get('pending');
function note(msg){$('service').textContent=msg;$('service').hidden=!msg}
const screen=$('screen'),dialog=$('dialog'),confirm=$('confirm');
function rand(n){return Array.from(crypto.getRandomValues(new Uint8Array(n)),b=>b.toString(16).padStart(2,'0')).join('')}
function uuid(){const a=rand(16);return a.slice(0,8)+'-'+a.slice(8,12)+'-4'+a.slice(13,16)+'-a'+a.slice(17,20)+'-'+a.slice(20)}
async function api(action,arg={},token=manage?'':device){
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),14000);
 try{
   const headers={apikey:cfg.anonKey,'Content-Type':'application/json'};
   if(manage){const {data:{session:s}}=await session.auth.getSession();if(!s)throw Error('Entre no Portal como administrador para abrir a gestão da festa.');headers.Authorization='Bearer '+s.access_token}
   const res=await fetch(cfg.url+'/rest/v1/rpc/festa_lucilene_api',{method:'POST',headers,signal:ctrl.signal,body:JSON.stringify({action,token:token||'',arg})});
   const value=await res.json();if(!res.ok)throw Object.assign(Error(value.message||'O servidor não confirmou a operação.'),{definite:res.status>=400&&res.status<500});return value;
 }catch(e){if(e.name==='AbortError'||e instanceof TypeError)throw Error('Sem resposta do bar. Confira a internet e tente novamente.');throw e}finally{clearTimeout(timer)}
}
function pairing(){
 $('mode').textContent='Ativação';
 screen.innerHTML='<section class="panel entry"><h1>Conectar tablet</h1><p>Use o código do posto de convidados ou do bar. Este tablet lembrará o acesso.</p><form id="pair"><label for="code">Código do tablet</label><input id="code" autocomplete="off" autocapitalize="characters" maxlength="16" required placeholder="XXXX XXXX XXXX"><button class="primary">Conectar</button></form></section>';
 $('pair').onsubmit=async e=>{e.preventDefault();if(busy)return;busy=true;const btn=e.target.querySelector('button');btn.disabled=true;try{
   const code=$('code').value.toUpperCase().replace(/[^0-9A-F]/g,'');if(code.length!==12)throw Error('Digite os 12 caracteres do código.');
   let draft=store.get('pair');if(draft?.code!==code){draft={code,secret:rand(32)};store.set('pair',draft)}
   await api('pair',{secret:draft.secret},code);device=draft.secret;store.set('device',device);store.drop('pair');note('');await refresh(true)
 }catch(e){note(e.message)}finally{btn.disabled=false;busy=false}};
}
function openModal(title,body,label,fn){
 delete dialog.dataset.drink;modal=fn;$('dialog-body').innerHTML='<h2>'+esc(title)+'</h2>'+body;
 dialog.querySelector('.feedback').textContent='';confirm.disabled=busy;confirm.hidden=!fn;confirm.textContent=label||'Confirmar';dialog.showModal();
}
dialog.querySelector('[data-close]').onclick=()=>{if(!busy)dialog.close()};
dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault()});
$('dialog-form').onsubmit=async e=>{e.preventDefault();if(!modal||busy)return;busy=true;confirm.disabled=true;generation++;
 try{await modal();dialog.close();await refresh(true)}catch(err){dialog.querySelector('.feedback').textContent=err.message;render()}finally{busy=false;confirm.disabled=false}};
function people(pick){return '<div class="grid">'+data.guests.map(g=>'<button class="person '+(pick&&guest===g.id?'selected':'')+'" '+(pick?'data-person="'+g.id+'" aria-pressed="'+(guest===g.id)+'"':'data-showguest="'+g.id+'"')+'><span class="seal">'+esc(g.name.slice(0,1))+'</span>'+esc(g.name)+'</button>').join('')+'</div>'}
const clock=new Intl.DateTimeFormat('pt-BR',{hour:'2-digit',minute:'2-digit',hour12:false});
let audio=null;
const heard=new Set(store.get('ready-alerts')||[]);
function readyAlert(){
 if(data?.kind!=='guest'||document.hidden||audio?.state!=='running')return;
 const ready=data.orders.filter(o=>o.stage===2&&!heard.has(o.num));
 if(!ready.length)return;
 const now=audio.currentTime;
 for(let repeat=0;repeat<3;repeat++)playReadyChime(now+repeat*1.4);
 ready.forEach(o=>heard.add(o.num));store.set('ready-alerts',[...heard]);
}
function playReadyChime(at){
 [660,880,1046].forEach((hz,i)=>{
   const osc=audio.createOscillator(),gain=audio.createGain(),start=at+i*.2;
   osc.frequency.value=hz;
   gain.gain.setValueAtTime(.001,start);gain.gain.exponentialRampToValueAtTime(.24,start+.018);
   gain.gain.exponentialRampToValueAtTime(.001,start+.32);
   osc.connect(gain);gain.connect(audio.destination);
   osc.onended=()=>{osc.disconnect();gain.disconnect()};
   osc.start(start);osc.stop(start+.34);
 });
}
function showSoundControl(){
 const button=document.querySelector('[data-sound]');
 if(button)button.hidden=audio?.state==='running';
}
function unlockSound(){
 if(data?.kind!=='guest'||audio?.state==='running')return;
 const Context=window.AudioContext||window.webkitAudioContext;
 if(!Context)return;
 try{
   if(!audio){audio=new Context();audio.onstatechange=()=>{showSoundControl();readyAlert()};}
   audio.resume().then(()=>{showSoundControl();readyAlert()}).catch(()=>{});
 }catch{}
}
document.addEventListener('click',unlockSound,true);
function orderBoard(bar){
 const orders=data.orders;
 const title=bar?'Pedidos em aberto':'Pedidos deste tablet';
 const header='<div class="title board-title"><h2>'+title+' <span class="count">'+orders.length+'</span></h2>'+
   (bar?'':'<button data-sound '+(audio?.state==='running'?'hidden':'')+'>Ativar aviso sonoro</button>')+'</div>';
 if(!orders.length)return header+'<p class="empty">Nenhum pedido aguardando entrega.</p>';
 return header+'<div class="tickets order-board">'+orders.map(o=>{
   const ready=o.stage===2;
   return '<article class="ticket order-ticket'+(ready?' ready':'')+'"><div class="ticket-heading"><strong class="stage">'+stages[o.stage]+'</strong><small>#'+o.num+' · Pedido às <time datetime="'+esc(o.created)+'">'+clock.format(new Date(o.created))+'</time></small></div>'+
     '<div class="order-main">'+photo(o.art,'bar-img')+'<div><h3>'+esc(o.guest)+'</h3><b>'+esc(o.qty+' × '+o.drink)+'</b></div></div>'+
     (cocktail(o.art)?'<p class="foam">'+esc(foams[o.foam]||foams.none)+'</p>':'')+
     (bar?'<p class="soft">'+esc(o.recipe)+'</p><button class="primary" data-advance="'+o.num+'" data-stage="'+o.stage+'">'+['Começar preparo','Marcar pronto','Entregue'][o.stage]+'</button>':'')+'</article>';
 }).join('')+'</div>';
}
function guestScreen(){
 const retry=pending?'<div class="panel status">Há um pedido aguardando confirmação. <button data-retry>Tentar confirmar</button></div>':'';
 const person=data.guests.find(g=>g.id===guest);
 const pick=person?
   '<div class="title"><div><small>Pedido de '+esc(person.name)+'</small><h1>Escolha a bebida</h1></div><button data-change>Trocar convidado</button></div><div class="drinks">'+
   data.drinks.map(d=>'<button class="drink'+(d.enabled?'':' sold-out')+'" data-drink="'+d.id+'" '+(d.enabled?'':'disabled')+'>'+photo(d.art)+'<span class="details"><b>'+esc(d.name)+'</b>'+(d.enabled?'':'<strong class="sold-label">Esgotada</strong>')+'<small>'+esc(d.recipe)+'</small></span></button>').join('')+'</div>':
   '<div class="title"><h1>Quem vai pedir?</h1></div>'+people(true);
 return retry+pick+orderBoard(false);
}
function barScreen(){
 let body='';
 if(tab==='Pedidos'){
  body=orderBoard(true);
 }else if(tab==='Cardápio'){
  body='<div class="title"><h2>Disponibilidade das bebidas</h2><button class="primary" data-beer>Cadastrar cerveja</button></div><div class="catalog-manage">'+data.drinks.map(d=>'<button class="avail'+(d.enabled?'':' sold-out')+'" data-stock="'+d.id+'">'+photo(d.art)+'<span>'+esc(d.name)+'<br><small>'+ (d.enabled?'Disponível':'Esgotada')+'</small></span></button>').join('')+'</div>';
 }else if(tab==='Convidados'){
  body='<div class="title"><h2>Convidados</h2><button class="primary" data-add>Cadastrar convidado</button></div>'+people(false);
 }else{
  body='<div class="panel"><h2>Conectar outro tablet</h2><p>Gere um código para o posto desejado. Cada código ativa um aparelho e vale por 24 horas.</p><div class="actions"><button data-issue="guest">Tablet dos convidados</button><button data-issue="bar">Tablet do bar</button></div></div><a class="link" href="./Bar_da_Lucilene.apk" download>Baixar o aplicativo Android</a>';
 }
 return '<div class="title"><h1>Balcão do bar</h1></div><nav>'+['Pedidos','Cardápio','Convidados',...(data.manager?['Tablets']:[])].map(s=>'<button data-tab="'+s+'" aria-pressed="'+(s===tab)+'">'+s+'</button>').join('')+'</nav>'+body;
}
function render(){if(!data)return;$('mode').textContent=data.manager?'Gestão da festa':data.kind==='guest'?'Tablet dos convidados':'Tablet do bar';screen.innerHTML=data.kind==='guest'?guestScreen():barScreen()}
async function refresh(force=false){
 if(!manage&&!device)return;if(!force&&(busy||reading))return;const seq=++generation;reading=true;
 try{const state=await api('state',{show_sold_out:true});if(seq!==generation)return;connected=true;
 const key=JSON.stringify(state);data=state;if(key!==stamp||force){stamp=key;render()}
 readyAlert();
 const activeDrink=dialog.open && dialog.dataset.drink;
 if(activeDrink && !busy && !pending && !state.drinks.some(d=>d.id===activeDrink && d.enabled)){
   dialog.close();openModal('Bebida esgotada','<p>O bar marcou esta bebida como esgotada. Escolha outra no cardápio.</p>',null,null);
 }
 note('');
 }catch(e){if(seq!==generation)return;connected=false;note(e.message);if(!data){
 screen.innerHTML='<div class="panel"><button data-refresh>Tentar novamente</button> '+(manage?'<a href="../index.html" class="link">Entrar no Portal</a>':'<button data-reset>Usar outro código</button>')+'</div>'}}
 finally{reading=false}
}
async function sendOrder(order){
 pending=order;store.set('pending',order);
 try{await api('order',order)}catch(e){if(e.definite){pending=null;store.drop('pending')}throw e}
 pending=null;store.drop('pending');guest='';
}
function chooseDrink(id){
 if(pending){openModal('Confirmar pedido pendente','<p>Reenvie a confirmação para consultar o mesmo pedido.</p>','Tentar confirmar',()=>sendOrder(pending));return}
 if(!guest){openModal('Escolha seu nome','<p>Toque no botão com o seu nome antes de escolher a bebida.</p>',null,null);return}
 const d=data.drinks.find(d=>d.id===id),g=data.guests.find(g=>g.id===guest);let qty=1,foam='none';
 const options=cocktail(d.art)?'<fieldset><legend>Espuma</legend><div class="row">'+Object.entries(foams).map(([key,label])=>'<button type="button" data-foam="'+key+'" aria-pressed="'+(key===foam)+'">'+label+'</button>').join('')+'</div></fieldset>':'';
 openModal('Confirmar pedido','<div class="confirmdrink">'+photo(d.art)+'<div><b>'+esc(d.name)+'</b><p>'+esc(d.recipe)+'</p></div></div><p>Para <b>'+esc(g.name)+'</b></p>'+options+'<label>Quantidade</label><div class="quantity"><button type="button" data-delta="-1" aria-label="Diminuir">−</button><output id="qty">1</output><button type="button" data-delta="1" aria-label="Aumentar">+</button></div>','Enviar ao bar',()=>sendOrder(pending||{request:uuid(),guest:g.id,drink:d.id,qty,foam}));
 dialog.dataset.drink=d.id;
 dialog.querySelectorAll('[data-foam]').forEach(btn=>btn.onclick=()=>{foam=btn.dataset.foam;dialog.querySelectorAll('[data-foam]').forEach(opt=>opt.setAttribute('aria-pressed',String(opt===btn)))});
 dialog.querySelectorAll('[data-delta]').forEach(b=>b.onclick=()=>{$('qty').value=qty=Math.max(1,Math.min(8,qty+Number(b.dataset.delta)))});
}
screen.onclick=async e=>{
 const b=e.target.closest('button');if(!b)return;const k=b.dataset;
 if('refresh'in k)return refresh(true);
 if('reset'in k){store.drop('device');device=null;note('');pairing();return}
 if('tab'in k){tab=k.tab;return render()}if('change'in k){guest='';return render()}
 if('person'in k){guest=k.person;return render()}
 if(busy && ('issue'in k||'advance'in k))return;
 if('drink'in k)return chooseDrink(k.drink);
 if('retry'in k)return chooseDrink();
 if('showguest'in k){const g=data.guests.find(g=>g.id===k.showguest);return openModal(g.name,'<p>Convidado cadastrado para pedir no tablet da festa.</p>',null,null)}
 if('add'in k)return openModal('Cadastrar convidado','<label for="guest-name">Nome do convidado</label><input id="guest-name" required maxlength="48">','Cadastrar',()=>api('guest',{name:$('guest-name').value.trim()}));
 if('beer'in k){
 let art=data.art[0].id;
 openModal('Cadastrar cerveja','<label for="brand-name">Marca da cerveja</label><input id="brand-name" required maxlength="60"><label>Imagem no cardápio</label><div class="photos">'+data.art.map(a=>'<button type="button" data-art="'+a.id+'" aria-pressed="'+(a.id===art)+'">'+photo(a.id)+esc(a.label)+'</button>').join('')+'</div>','Disponibilizar',()=>api('beer',{name:$('brand-name').value.trim(),art}));
 dialog.querySelectorAll('[data-art]').forEach(btn=>btn.onclick=()=>{art=btn.dataset.art;dialog.querySelectorAll('[data-art]').forEach(v=>v.setAttribute('aria-pressed',String(v===btn)))});return;
 }
 if('stock'in k){const d=data.drinks.find(d=>d.id===k.stock);return openModal(d.name,'<p>'+ (d.enabled?'Marcar como esgotada? Ela ficará em preto e branco no cardápio e os convidados não poderão pedi-la.':'Houve reposição? A bebida voltará a aparecer em cores e poderá ser pedida.')+'</p>',d.enabled?'Marcar como esgotada':'Marcar como disponível',()=>api('availability',{id:d.id,enabled:!d.enabled}))}
 if('advance'in k||'issue'in k){
 busy=true;b.disabled=true;generation++;
 try{if('advance'in k)await api('advance',{num:Number(k.advance),stage:Number(k.stage)});
 else{const {code}=await api('issue',{kind:k.issue});openModal(k.issue==='bar'?'Ativar tablet do bar':'Ativar tablet dos convidados','<p>Digite este código no aplicativo.</p><p class="code">'+esc(code.match(/.{4}/g).join(' '))+'</p>',null,null)}
 await refresh(true)}catch(err){note(err.message)}finally{busy=false;b.disabled=false;confirm.disabled=false}
 }
};
async function boot(){
 if(manage){try{const {createClient}=await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');session=createClient(cfg.url,cfg.anonKey)}catch{note('Não foi possível abrir a sessão do Portal. Recarregue a página.');return}}
 if(manage||device)await refresh(true);else pairing();
 setInterval(()=>{if(!document.hidden&&(manage||device))refresh()},3000);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});window.addEventListener('online',()=>refresh(true));window.addEventListener('offline',()=>{connected=false;note('Sem internet. O bar precisa de conexão para confirmar os pedidos.')});
}boot();
