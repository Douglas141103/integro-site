'use strict';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const brl = cents => (Number(cents)/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const localDate = iso => new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Manaus',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit'}).format(new Date(iso));
const catalog = [
 [
  "prato",
  "Prato completo",
  "Pratos"
 ],
 [
  "prato_simples",
  "Prato simples",
  "Pratos"
 ],
 [
  "kikao",
  "Kikão",
  "Lanches"
 ],
 [
  "salgado",
  "Salgado grande",
  "Lanches"
 ],
 [
  "copo_salgados",
  "Copo de salgados",
  "Lanches"
 ],
 [
  "pipoca",
  "Pipoca",
  "Lanches"
 ],
 [
  "chocolate",
  "Bolo de chocolate",
  "Doces"
 ],
 [
  "bolo_simples",
  "Bolo simples",
  "Doces"
 ],
 [
  "pudim",
  "Pudim",
  "Doces"
 ],
 [
  "coca",
  "Coca-Cola 1 L",
  "Bebidas"
 ],
 [
  "bare",
  "Baré 1 L",
  "Bebidas"
 ],
 [
  "refri",
  "Refrigerante 250 ml",
  "Bebidas"
 ],
 [
  "agua",
  "Água 350 ml",
  "Bebidas"
 ],
 ["brigadeiro","Brigadeiro","Doces"],
 ["refri_2l","Refrigerante 2 L","Bebidas"],
 ["pizza","Mini pizza","Lanches"]
];
const preview = catalog.map(([icone,nome,categoria])=>({id:icone,icone,nome,categoria,ativo:true}));
const cats=['Todos','Pratos','Lanches','Doces','Bebidas'];
const mode=new URLSearchParams(location.search).get('app');
if(mode==='caixa'||mode==='admin') $('#downloads').hidden=true;
const base='festivalEPB2026.';
const pendingPrefix=base+'venda.';
const read=(s,k,other)=>{try{return JSON.parse(s.getItem(k))??other}catch{return other}};
const session=sessionStorage;
let role=session.getItem(base+'perfil')||'', key=session.getItem(base+'acesso')||'';
let page=new URLSearchParams(location.search).get('aba')==='retirada'?'retirada':mode==='admin'?'admin':'caixa', category='Todos', adminTab='painel', products=preview;
let cart=read(session,base+'carrinho',{}), station=false, cash=false, checkout=false, busy=false;
let received='', dashboard=null, lookup=null, last=read(session,base+'ultima',null), refreshId=0;
let printerOn=true, changingPrinter=false, terminalCode='', terminalKey='', terminalReady;
const terminalSlot=base+'terminal';
const handoffSlot=base+'entrega';
let handoff=read(session,handoffSlot,null);
function identifyTerminal(){
 if(terminalReady)return terminalReady;
 terminalReady=(async()=>{
  const saved=session.getItem(terminalSlot);
  const navigation=performance.getEntriesByType?.('navigation')[0]?.type;
  const outstanding=Object.keys(localStorage).filter(k=>k.startsWith(pendingPrefix))
   .map(k=>read(localStorage,k,null)?.terminal).filter(Boolean);
  let candidate=saved||uniqueId();
  if(navigator.locks){
   const claim=id=>new Promise((resolve,reject)=>{
    navigator.locks.request(base+id,{ifAvailable:true},lock=>{
     resolve(Boolean(lock));if(lock)return new Promise(()=>{});
    }).catch(reject);
   });
   let claimed=false;
   if(!saved){
    for(const previous of new Set(outstanding)){
     if(await claim(previous)){candidate=previous;claimed=true;break;}
    }
   }
   if(!claimed&&!await claim(candidate)){candidate=uniqueId();await claim(candidate);}
  }else if(saved && navigation==='navigate'){candidate=uniqueId();}
  else if(!saved&&outstanding.length){candidate=outstanding[0];}
  if(saved && saved!==candidate){
   handoff=null;session.removeItem(handoffSlot);cart={};session.removeItem(base+'carrinho');last=null;session.removeItem(base+'ultima');
  }
  session.setItem(terminalSlot,candidate);terminalKey=candidate;
  return candidate;
 })().catch(e=>{terminalReady=null;throw e;});
 return terminalReady;
}
async function loadCatalog(access=key){
 const data=['caixa','devolucao'].includes(page)?{terminal:await identifyTerminal()}:{};
 return rpc('catalogo',data,access);
}
function handoffQuantity(count){
 return '<span class="handoff-quantity"><b>'+count+'</b> <small>'+(count===1?'ficha':'fichas')+'</small></span>';
}
function handoffRow(line,validated=[]){
 const normalize=name=>String(name).trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const name=normalize(line.nome);
 const printed=catalog.find(([,label])=>normalize(label)===name);
 const current=products.find(p=>normalize(p.nome)===name);
 const thumbnail=printed
  ? '<img class="handoff-ticket" src="assets/fichas/'+printed[0]+'.webp" alt="">'
  : current?image(current.icone,'handoff-item'):'<span aria-hidden="true"></span>';
 const left=line.qtd-validated.length;
 const codes=validated.map(x=>'<small class="sku">'+esc(x.codigo)+'</small>').join('');
 return '<div class="handoff-row">'+thumbnail+'<div><strong>'+esc(line.nome)+'</strong><small>'+validated.length+' de '+line.qtd+' validadas</small>'+codes+'</div>'+(left?handoffQuantity(left):'<b class="validated">Concluído</b>')+'</div>';
}
function showHandoff(){
 if(!handoff||!key||page!=='caixa')return;
 const lines=handoff.fichas;
 const count=lines.reduce((n,x)=>n+x.qtd,0);
 const rows=lines.map(x=>handoffRow(x)).join('');
 modal('<h2 id="deliveryTitle">Entregar fichas de reserva</h2><p class="small">'+(handoff.terminal_codigo?'Terminal '+esc(handoff.terminal_codigo)+' · ':'')+'Venda '+esc(handoff.codigo)+'</p>'+movimentos.captureControls()+'<div class="handoff-list">'+rows+'</div><div class="handoff-footer"><div class="row"><strong>Faltam validar</strong><span id="movRemaining">'+handoffQuantity(count)+'</span></div>'+(handoff.troco!=null?'<p>Troco <strong>'+brl(handoff.troco)+'</strong></p>':'')+'<button class="primary wide" data-action="entregue" disabled>Continuar a venda</button></div>');
 $('#modal').setAttribute('aria-labelledby','deliveryTitle');$('.dialoghead').hidden=true;movimentos.mountHandoff();
}
function finishHandoff(){
 if(!movimentos.done())return;movimentos.leave();
 handoff=null;session.removeItem(handoffSlot);$('.dialoghead').hidden=false;$('#modal').removeAttribute('aria-labelledby');close();message();render();
}
const statusName={reserva:'Ficha de reserva',fila:'Na fila',enviando:'Em envio',enviada:'Enviada à impressora',conferir:'Conferir impressão'};
const image=(id,cls='')=>'<img class="'+cls+'" alt="" src="assets/'+((['pizza','laranja'].includes(id)||catalog.some(x=>x[0]===id))?id:'prato')+'.webp">';
const units=()=>Object.values(cart).reduce((a,b)=>a+b.qtd,0);
const total=()=>Object.values(cart).reduce((a,b)=>a+b.qtd*b.preco,0);
function message(t='',kind=''){ $('#notice').innerHTML=t?'<div class="banner '+kind+'">'+esc(t)+'</div>':''; }
function modal(html){$('#dialogBody').innerHTML=html;if(!$('#modal').open)$('#modal').showModal();}
const close=()=>$('#modal').close();
function cents(v){const s=String(v).trim().replace(',','.');return /^\d+(\.\d{1,2})?$/.test(s)?Math.round(Number(s)*100):NaN;}
async function rpc(action,data={},access=key,qr=false){
 let response;
 const controller=typeof AbortController==='function'?new AbortController():null;
 const timer=setTimeout(()=>controller?.abort(),16000);
 try{response=await fetch(qr?FESTIVAL_CONFIG.api.replace(/[^/]+$/,qr==='devolucao'?'etelvina_devolucao_2026':'etelvina_conferencia_qr_2026'):FESTIVAL_CONFIG.api,{method:'POST',headers:{'Content-Type':'application/json',apikey:FESTIVAL_CONFIG.key},body:JSON.stringify({p_chave:access,p_acao:action,p_dados:data}),signal:controller?.signal});}catch{throw Error('Sem resposta do festival. Confira a conexão com a internet.');}finally{clearTimeout(timer);}
 const answer=await response.json();
 if(!response.ok){const e=Error(answer.message?.includes('unique constraint')?'Já existe um produto com esse nome.':answer.message||'Falha ao comunicar com o festival.');e.definitive=response.status<500 && ['P0001','23505','23514','22P02','22003'].includes(answer.code);throw e;}
 return answer;
}
function accessCode(value){return value.replace(/\s+/gu,'').toLowerCase();}
function login(target=page){
 const adminAccess=mode==='admin'||target==='admin';
 modal('<h2>Acesso ao festival</h2><p class="muted">Digite o código de 6 caracteres '+(adminAccess?'de Administração':mode==='caixa'?'de Caixa e retirada':'da sua equipe')+'.</p><form id="loginForm"><label class="field">Código de acesso<input id="loginCode" type="password" required autocomplete="off" autocapitalize="none" spellcheck="false"></label><div class="formerr" role="alert"></div><button class="primary wide">Entrar</button></form>');
 $('#loginForm').onsubmit=async e=>{e.preventDefault();const btn=e.submitter;btn.disabled=true;try{
  const code=accessCode($('#loginCode').value);
  if(!/^[a-z0-9]{6}$/.test(code))throw Error('Digite os 6 caracteres do código de acesso do festival.');
  const {perfil}=await rpc('entrar',{},code);
  if(perfil==='impressora'||(target==='admin'&&perfil!=='admin')||(mode==='caixa'&&perfil!=='caixa'))throw Error('Para esta tela, use o código de '+(adminAccess?'Administração':'Caixa e retirada')+'.');
  const info=await loadCatalog(code);
  key=code;role=perfil;session.setItem(base+'acesso',code);session.setItem(base+'perfil',role);products=info.produtos;station=info.estacao;printerOn=info.impressao_ligada!==false;terminalCode=info.terminal_codigo||'';
  close();message();render();showHandoff();await refresh();
 }catch(err){$('.formerr').textContent=err.message;}finally{btn.disabled=false;}};
}
function logout(){
 if(busy||movimentos.working())return;movimentos.leave();
 if(page==='retirada')conferencia.leave();
 key='';role='';session.removeItem(base+'acesso');session.removeItem(base+'perfil');cart={};session.removeItem(base+'carrinho');last=null;session.removeItem(base+'ultima');products=preview;printerOn=true;dashboard=null;lookup=null;checkout=false;cash=false;received='';refreshId++;message();render();
}
function nav(){
 const areas=mode==='caixa'?[['caixa','Caixa'],['devolucao','Devolução'],['retirada','Retirada']]:mode==='admin'?[['admin','Administração'],['retirada','Retirada']]:[['caixa','Caixa'],['devolucao','Devolução'],['retirada','Retirada'],['admin','Administração']];
 $('#nav').innerHTML=areas.map(([id,n])=>'<button data-page="'+id+'" class="'+(page===id?'on':'')+'">'+n+'</button>').join('');
 $('#access').textContent=key?'Sair':'Entrar';$('#access').onclick=()=>key?logout():login();
 const titles={devolucao:'Devolução de fichas',caixa:'Caixa do festival',retirada:'Conferir ficha',admin:'Administração'};
 $('#intro').innerHTML='<div class="intro"><div><div class="over">Festival de Fim de Ano</div><h1>'+titles[page]+(['caixa','devolucao'].includes(page)&&key&&terminalCode?' · Terminal '+esc(terminalCode):'')+'</h1></div><span class="badge">3 de dezembro de 2026</span></div>';
}
function pending(){return Object.keys(localStorage).filter(k=>k.startsWith(pendingPrefix)).map(k=>read(localStorage,k,null)).filter(x=>x&&(!x.terminal||x.terminal===terminalKey));}
function printStatus(){
 if(!printerOn)return 'Impressão desligada · use as fichas de reserva';
 return station?'Estação de impressão conectada':'Estação desconectada · as fichas aguardam na fila';
}
function printControl(){
 const terminals=dashboard?.terminais||[];
 const button=(on,code,label)=>'<button class="secondary" data-printer="'+(on?'on':'off')+'" '+(code?'data-terminal="'+esc(code)+'" ':'')+(changingPrinter?'disabled':'')+'>'+label+'</button>';
 const rows=terminals.map(t=>'<div class="row"><div><strong>Terminal '+esc(t.codigo)+'</strong><small>'+(t.online?'Ativo agora':'Sem atividade recente')+' · Impressão '+(t.ligada?'ligada':'desligada')+'</small></div>'+button(!t.ligada,t.codigo,t.ligada?'Desligar impressão':'Ligar impressão')+'</div>').join('');
 return '<section class="pane inside"><h2>Impressão por terminal</h2><div class="list">'+(rows||'<p class="small">Os terminais aparecem quando a equipe abre o caixa e entra com o código.</p>')+'</div><div class="divider"></div><strong>Todos os terminais</strong><p class="small">Novos caixas começam com a impressão '+(printerOn?'ligada':'desligada')+'.</p><div class="actions">'+button(true,null,'Ligar todos')+button(false,null,'Desligar todos')+'</div></section>';
}
async function changePrinterMode(ligada,codigo){
 if(changingPrinter||role!=='admin')return;
 changingPrinter=true;render();
 try{
  await rpc('configurar_impressao',codigo?{ligada,codigo}:{ligada});
  message('Impressão '+(ligada?'ligada':'desligada')+(codigo?' no terminal '+codigo:' em todos os terminais')+'.','success');
 }catch(e){message(e.message,'error');}
 finally{await refresh();changingPrinter=false;render();}
}
function order(){
 const list=Object.entries(cart),count=units(),amount=total(),wait=pending();
 const issue=cartIssue();
 const lines=list.map(([id,x])=>'<div class="row"><div><strong>'+esc(x.nome)+'</strong><small>'+brl(x.preco)+' cada</small></div><div class="counter"><button aria-label="Diminuir '+esc(x.nome)+'" data-change="-1" data-id="'+esc(id)+'">−</button><b>'+x.qtd+'</b><button aria-label="Adicionar '+esc(x.nome)+'" data-change="1" data-id="'+esc(id)+'">+</button></div></div>').join('');
 const empty='<div class="empty"><strong>O pedido está vazio</strong><p class="small">Toque em um produto do cardápio para começar.</p></div>';
 let footer='<button class="primary wide" data-action="checkout" '+(!count||busy||wait.length||issue||(key&&!terminalCode)?'disabled':'')+'>Ir para pagamento</button>';
 if(checkout && count && !wait.length && !issue){footer='<p class="small">Após receber o pagamento, toque na forma utilizada.</p><div class="pay compact"><button data-pay="Pix">Pix</button><button data-pay="Cartão">Cartão</button><button data-pay="Dinheiro" class="'+(cash?'on':'')+'">Dinheiro</button></div>';
 if(cash)footer+='<form id="cashForm" class="cash"><label class="field">Valor recebido (R$)<input id="received" inputmode="decimal" required placeholder="0,00" value="'+esc(received)+'"></label><div class="between"><span>Troco</span><b id="change">'+brl(Math.max(0,(cents(received)||0)-amount))+'</b></div><button class="primary wide compact">Concluir em dinheiro</button></form>';}
 if(wait.length){footer='<p class="small">Há uma venda aguardando confirmação. Recupere o resultado antes de iniciar outra cobrança.</p>'+wait.map(x=>'<button class="secondary wide compact" data-recover="'+esc(x.id)+'">Confirmar registro · '+esc(x.metodo)+'</button>').join('');}
 const lastLine=last?'<div class="divider"></div><small>Última venda · '+esc(last.codigo)+'</small><p class="small">'+brl(last.total)+(last.troco!=null?' · Troco '+brl(last.troco):'')+' · '+esc(statusName[last.estado]||last.estado)+'</p>':'';
 return '<div class="orderhead"><h2>Pedido atual</h2><span>'+count+' '+(count===1?'unidade':'unidades')+'</span></div><div class="inside">'+(lines||empty)+(issue?'<p class="formerr">'+esc(issue)+'</p>':'')+'<div class="divider"></div><div class="total">Total <b>'+brl(amount)+'</b></div>'+footer+(key?'<p id="printStatus" class="station '+(station&&printerOn?'ready':'')+'">'+printStatus()+'</p>':'')+lastLine+'</div>';
}
function productCard(p){
 const empty=p.estoque===0, inactive=Boolean(key)&&!p.liberado;
 const tag=empty?'<span class="soldtag">Esgotado</span>':'';
 const price=p.preco!=null?brl(p.preco):key?'Preço a definir':'Entrar para ver preço';
 const count=cart[p.id]&&!empty?'<span class="count">'+cart[p.id].qtd+'</span>':'';
 return '<button class="food'+(empty?' soldout':'')+'" data-add="'+esc(p.id)+'" '+(inactive?'disabled':'')+'>'+image(p.icone)+tag+count+'<strong>'+esc(p.nome)+'</strong><span class="bottom">'+price+(inactive?'':'<span class="plus">+</span>')+'</span></button>';
}
function cartIssue(){
 if(!key)return '';
 for(const [id,line] of Object.entries(cart)){
   const p=products.find(x=>x.id===id);
   if(p?.estoque!=null && line.qtd>p.estoque)return p.nome+' tem '+p.estoque+' unidade(s) disponível(is). Reduza a quantidade no pedido.';
   if(!p?.liberado || p.preco!==line.preco)return 'O preço ou a disponibilidade de '+line.nome+' mudou. Remova o item e confira o cardápio.';
 }
 return '';
}
function cardList(){return products.filter(p=>p.ativo&&(category==='Todos'||p.categoria===category)).map(productCard).join('');}
function shop(){
 return '<div class="layout"><section><div class="filters" aria-label="Filtrar cardápio">'+cats.map(c=>'<button class="'+(category===c?'on':'')+'" data-category="'+c+'">'+c+'</button>').join('')+'</div><div class="cards">'+cardList()+'</div></section><aside id="order" class="pane order">'+order()+'</aside></div>'+(units()?'<button class="mobiletotal" data-action="order">Ver pedido · '+brl(total())+'</button>':'');
}
function editCart(id,delta){
 if(!key){login();return;}if(busy||pending().length)return;
 const p=products.find(x=>x.id===id);
 if(delta>0 && p?.estoque!=null && (cart[id]?.qtd||0)>=p.estoque){message('Estoque disponível de '+p.nome+': '+p.estoque+' unidade(s).','error');return;}
 if(delta>0&&(!p?.liberado)){message('Cadastre o preço de venda deste produto na administração.');return;}
 if(delta>0 && units()>=300){message('Esta venda já tem 300 unidades.');return;}
 const q=(cart[id]?.qtd||0)+delta;
 if(q<=0)delete cart[id];else cart[id]={nome:p?.nome||cart[id].nome,qtd:q,preco:p?.preco??cart[id].preco};
 session.setItem(base+'carrinho',JSON.stringify(cart));checkout=false;cash=false;received='';message();render();
}
function uniqueId(){
 if(crypto.randomUUID)return crypto.randomUUID();
 const bytes=crypto.getRandomValues(new Uint8Array(16));bytes[6]=(bytes[6]&15)|64;bytes[8]=(bytes[8]&63)|128;
 const h=Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
 return [h.slice(0,8),h.slice(8,12),h.slice(12,16),h.slice(16,20),h.slice(20)].join('-');
}
async function sell(method,again=null){
 if(busy||handoff)return;if(!key){login();return;}
 if(!again&&!terminalCode){message('Aguarde a identificação do terminal.','error');await refresh();return;}
 const tender=method==='Dinheiro'?cents(received):null;
 if(!again && (!units()||pending().length))return;
 if(!again && cartIssue()){checkout=false;message(cartIssue(),'error');render();return;}
 if(!again&&method==='Dinheiro'&&(!Number.isSafeInteger(tender)||tender<total())){message('Informe um valor recebido igual ou superior ao total.','error');return;}
 const req=again||{id:uniqueId(),terminal:terminalKey,metodo:method,recebido:tender,itens:Object.entries(cart).map(([id,v])=>({id,qtd:v.qtd,preco:v.preco}))};
 busy=true;
 try{
  localStorage.setItem(pendingPrefix+req.id,JSON.stringify(req));
  render();
  const result=await rpc('vender',req);
  if(result.estado==='reserva'){handoff=result;session.setItem(handoffSlot,JSON.stringify(result));}
  last=result;session.setItem(base+'ultima',JSON.stringify(result));
  cart={};session.removeItem(base+'carrinho');checkout=false;cash=false;received='';
  localStorage.removeItem(pendingPrefix+req.id);
  message('Venda registrada · '+brl(result.total)+(result.troco!=null?' · Troco '+brl(result.troco):'')+(result.estado==='reserva'?' · Entregue as fichas de reserva.':' · Ficha '+result.codigo+'.'),'success');
 }catch(e){if(e.definitive){localStorage.removeItem(pendingPrefix+req.id);checkout=false;cash=false;
   if(/preço alterado|indisponível/.test(e.message)){try {const info=await loadCatalog();products=info.produtos;
    for(const [id,line] of Object.entries(cart)){const p=products.find(x=>x.id===id);if(!p?.liberado)delete cart[id];else line.preco=p.preco;}
    session.setItem(base+'carrinho',JSON.stringify(cart));
   }catch{/* O carrinho permanece disponível para conferência após reconectar. */}}message(e.message+' Confira o pedido.','error');}else message(e.message+' Confira o registro pendente antes de cobrar novamente.','error');}
 finally{busy=false;render();showHandoff();}await refresh();
}
function gate(){return '<section class="pane inside gate"><h2>'+ (page==='admin'?'Acesso da administração':'Acesso da equipe')+'</h2><p class="muted">'+(page==='admin'?'Entre para cadastrar preços, acompanhar as vendas e consultar o lucro bruto.':'Entre para conferir o código e registrar a retirada.')+'</p><div class="actions"><button class="primary" data-action="login">Entrar com código</button></div></section>';}
function metric(n,v){return '<div class="metric"><span>'+n+'</span><b>'+v+'</b></div>';}
function refundHistory(rows){
 if(!rows.length)return '';
 return '<section class="pane inside"><h2>Devoluções do caixa</h2>'+rows.map(r=>'<div class="row"><div><strong>Terminal '+esc(r.terminal)+'</strong><small>'+localDate(r.data)+' · '+r.fichas+' ficha(s) · '+esc(r.forma==='Original'?'Pagamento original':r.forma)+'</small></div><b>− '+brl(r.total)+'</b></div>').join('')+'</section>';
}
function admin(){
 if(role!=='admin')return gate();
 const tabs='<div class="tabs"><button data-tab="painel" class="'+(adminTab==='painel'?'on':'')+'">Painel de vendas</button><button data-tab="produtos" class="'+(adminTab==='produtos'?'on':'')+'">Produtos</button></div>';
 if(adminTab==='produtos')return tabs+'<section class="pane inside"><div class="between"><h2>Produtos do festival</h2><div class="actions"><button class="secondary" data-relatorio="produtos">Imprimir estoque</button><button class="primary" data-edit="novo">Cadastrar produto</button></div></div><div class="tablewrap"><table><thead><tr><th>Produto</th><th>Preço de compra</th><th>Preço de venda</th><th>Estoque (un.)</th><th>Lucro por unidade</th><th>Situação</th><th></th></tr></thead><tbody>'+products.map(p=>'<tr><td>'+image(p.icone)+esc(p.nome)+'</td><td>'+(p.custo==null?'A definir':brl(p.custo))+'</td><td>'+(p.preco==null?'A definir':brl(p.preco))+'</td><td>'+(p.estoque==null?'Não informado':p.estoque)+'</td><td>'+(p.custo!=null&&p.preco!=null?brl(p.preco-p.custo):'—')+'</td><td>'+(!p.ativo?'Pausado':p.estoque===0?'Esgotado':p.liberado?'À venda':'Preço a definir')+'</td><td><button class="secondary" data-edit="'+p.id+'">Editar</button></td></tr>').join('')+'</tbody></table></div></section>';
 const d=dashboard;if(!d)return tabs+'<p>Carregando vendas…</p>';
 const ranking=d.ranking.map(x=>'<div class="row"><strong>'+esc(x.nome)+'</strong><span>'+x.qtd+' un. · '+brl(x.total)+'</span></div>').join('');
 const hist=d.recentes.map(x=>'<tr><td>'+localDate(x.data)+'</td><td>'+esc(x.terminal||'—')+'</td><td class="sku">'+esc(x.codigo)+'</td><td>'+esc(x.metodo)+'</td><td>'+brl(x.total)+'</td><td>'+esc(statusName[x.estado])+'</td></tr>').join('');
 return tabs+'<div class="actions"><button class="primary" data-relatorio="vendas">Imprimir relatório de vendas</button></div><div class="cardsadmin">'+metric('Vendas brutas',brl(d.total))+metric('Devoluções',brl(d.estornos||0))+metric('Avarias',brl(d.total_avarias||0))+metric('Faturamento líquido',brl(d.total_liquido??d.total))+metric('Custo dos itens vendidos',d.custo==null?'A apurar':brl(d.custo))+metric('Lucro bruto',d.lucro==null?'A apurar':brl(d.lucro))+metric('Vendas',d.vendas)+'</div>'+(d.sem_custo?'<div class="banner">'+d.sem_custo+' venda(s) com custo pendente. Cadastre os custos em Produtos para apurar o lucro.</div>':'')+graficoHorario(d.horas||[])+quadroAvarias(d)+refundHistory(d.ultimas_devolucoes||[])+'<div class="twopanels"><section class="pane inside"><h2>Saldo por forma de pagamento</h2><div class="list">'+['Pix','Cartão','Dinheiro'].map(k=>'<div class="row"><span>'+k+'</span><strong>'+brl((d.metodos[k]||0)-(d.saidas_metodo?.[k]||0))+'</strong></div>').join('')+'</div></section><section class="pane inside"><h2>Produtos vendidos</h2><div class="list">'+(ranking||'<p class="muted">Os itens aparecerão após a primeira venda.</p>')+'</div></section></div>'+printControl()+'<section class="pane inside"><h2>Impressão das fichas</h2><p class="station '+(station?'ready':'')+'">'+(station?'Estação conectada':'Estação desconectada')+' · '+d.fila+' na fila · '+d.conferir+' para conferir</p>'+d.pendencias.map(code=>'<div class="row"><strong class="sku">'+esc(code)+'</strong><button class="secondary" data-resolve="'+esc(code)+'">Conferir envio</button></div>').join('')+'</section><section class="pane inside history"><h2>Últimas vendas</h2>'+(hist?'<div class="tablewrap"><table><thead><tr><th>Data e hora · Manaus</th><th>Terminal</th><th>Código</th><th>Pagamento</th><th>Total</th><th>Impressão</th></tr></thead><tbody>'+hist+'</tbody></table></div>':'<p class="muted compact">Nenhuma venda registrada.</p>')+'</section>';
}
function productForm(id){
 const p=products.find(x=>x.id===id)||{nome:'',categoria:'Lanches',icone:'kikao',ativo:true};
 const options=(pairs,choose)=>pairs.map(([v,n])=>'<option value="'+esc(v)+'" '+(choose===v?'selected':'')+'>'+esc(n)+'</option>').join('');
 modal('<h2>'+(p.id?'Editar produto':'Cadastrar produto')+'</h2><form id="productForm"><label class="field">Nome<input name="nome" required maxlength="48" value="'+esc(p.nome)+'"></label><div class="twofields"><label class="field">Categoria<select name="categoria">'+options(cats.slice(1).map(c=>[c,c]),p.categoria)+'</select></label><label class="field">Ícone<select name="icone">'+options(catalog.map(([v,n])=>[v,n]),p.icone)+'</select></label></div><div class="twofields"><label class="field">Preço de compra unitário (R$)<input name="custo" inputmode="decimal" value="'+(p.custo!=null?(p.custo/100).toFixed(2).replace('.',','):'')+'" placeholder="0,00"></label><label class="field">Preço de venda (R$)<input name="preco" inputmode="decimal" value="'+(p.preco!=null?(p.preco/100).toFixed(2).replace('.',','):'')+'" placeholder="0,00"></label></div><label class="field">Quantidade em estoque<input type="number" min="0" max="2147483647" step="1" inputmode="numeric" name="estoque" value="'+(p.estoque??'')+'" placeholder="Não informado" '+(p.id&&p.estoque==null?'':'required')+'><small>Informe o saldo atual. Zero marca o produto como esgotado.</small></label><label><input type="checkbox" name="ativo" '+(p.ativo?'checked':'')+'> Disponível para venda</label><div class="formerr" role="alert"></div><button class="primary wide">Salvar produto</button></form>');
 $('#productForm').onsubmit=async e=>{e.preventDefault();const form=e.target,btn=e.submitter,data=Object.fromEntries(new FormData(form));data.id=p.id||null;data.ativo=form.ativo.checked;data.custo=data.custo.trim()===''?null:cents(data.custo);data.preco=data.preco.trim()===''?null:cents(data.preco);
 const stock=data.estoque===''?null:Number(data.estoque);
 if(stock!=null && (!Number.isSafeInteger(stock)||stock<0||stock>2147483647)){$('.formerr').textContent='Informe um estoque inteiro e não negativo.';return;}
 if(p.id && stock===(p.estoque??null))delete data.estoque;
 else {data.estoque=stock;data.estoque_anterior=p.estoque??null;}
 if(!data.nome.trim()||(data.custo!==null&&!Number.isSafeInteger(data.custo))||(data.preco!==null&&(!Number.isSafeInteger(data.preco)||data.preco<=0))||Math.max(data.custo,data.preco)>10000000){$('.formerr').textContent='Confira o nome e os valores. O custo pode ser zero e o preço deve ser positivo.';return;}
 btn.disabled=true;try{await rpc('produto',data);close();message('Produto salvo.','success');await refresh();}catch(e){$('.formerr').textContent=e.message;if(/estoque mudou/i.test(e.message))await refresh();}finally{btn.disabled=false;}};
}
function checkPage(){
 if(!key)return gate();
 let list='';if(lookup){let n=0;const retired=new Set(lookup.retiradas||[]),refunded=new Set(lookup.devolvidas||[]);for(const x of lookup.itens){for(let i=0;i<x.qtd;i++){n++;list+='<div class="unit">'+image(x.icone)+'<div><b>'+esc(x.nome)+'</b><div class="small">Unidade '+String(n).padStart(3,'0')+'</div></div>'+(refunded.has(n)?'<small>Devolvida</small>':retired.has(n)?'<small>Retirada</small>':'<button class="secondary" data-redeem="'+n+'">Dar baixa</button>')+'</div>';}}}
 return conferencia.html()+'<section class="pane inside lookup"><h2>Conferência manual</h2><form id="lookupForm"><label class="field">Código da venda para consultar ou da ficha para dar baixa<input name="codigo" required maxlength="22" autocomplete="off" autocapitalize="characters" placeholder="Código impresso em cinza" value="'+esc(lookup?.codigo||'')+'"></label><button class="primary">Conferir código</button></form>'+(lookup?'<div class="divider"></div><strong class="sku">'+esc(lookup.codigo)+'</strong><p class="small">'+localDate(lookup.data)+'</p><div class="list">'+list+'</div>':'')+'</section>';
}
let orderObserver;
function render(){
 nav();$('#view').innerHTML=page==='caixa'?shop():page==='admin'?admin():page==='devolucao'?movimentos.html():checkPage();
 if(page==='retirada'&&key)conferencia.mount();
 if(page==='devolucao'&&key)movimentos.mount();
 orderObserver?.disconnect();
 const jump=$('.mobiletotal'),panel=$('#order');
 if(jump&&panel&&typeof IntersectionObserver==='function'){
  orderObserver=new IntersectionObserver(entries=>{jump.hidden=entries[0].isIntersecting;},{threshold:0.25});
  orderObserver.observe(panel);
 }
}
async function refresh(){
 if(!key)return;const serial=++refreshId,active=key;
 try{const [info,d,receipt]=await Promise.all([loadCatalog(),page==='admin'&&role==='admin'?rpc('painel'):Promise.resolve(null),page==='caixa'&&last&&!['enviada','reserva'].includes(last.estado)?rpc('consultar',{codigo:last.codigo}):Promise.resolve(null)]);
 if(serial!==refreshId||active!==key)return;const changed=terminalCode!==(info.terminal_codigo||'')||JSON.stringify(products)!==JSON.stringify(info.produtos)||station!==info.estacao||printerOn!==(info.impressao_ligada!==false)||(receipt&&last?.estado!==receipt.estado);
 if(receipt&&last?.codigo===receipt.codigo){last.estado=receipt.estado;session.setItem(base+'ultima',JSON.stringify(last));}
 products=info.produtos;station=info.estacao;printerOn=info.impressao_ligada!==false;terminalCode=info.terminal_codigo||'';if(d)dashboard=d;
 const printLine=$('#printStatus');
 if(printLine && checkout){printLine.textContent=printStatus();printLine.className='station '+(station&&printerOn?'ready':'');}
 if(checkout && cartIssue() && !busy){checkout=false;cash=false;}
 if(changed && page==='caixa' && checkout && !busy && !$('#modal').open && $('.cards'))$('.cards').innerHTML=cardList();
 if(handoff&&!$('#modal').open)showHandoff();
 if(d||changed){if(!busy&&!$('#modal').open && (page==='admin'||(page==='caixa'&&!checkout)))render();}
 }catch(e){if(serial===refreshId)message(e.message,'error');}
}
document.addEventListener('click',async event=>{
 const b=event.target.closest('button');if(!b||b.disabled||busy)return;const a=b.dataset;
 if(a.action==='entregue'){finishHandoff();return;}
 if(handoff&&page==='caixa'&&key)return;
 if(a.page){if(movimentos.working())return;movimentos.leave();if(page==='retirada')conferencia.leave();page=a.page;lookup=null;message();render();await refresh();}
 else if(a.category){category=a.category;render();}
 else if(a.add){editCart(a.add,1);}
 else if(a.change){editCart(a.id,Number(a.change));}
 else if(a.action==='login'){login();}
 else if(a.action==='order'){$('#order').scrollIntoView({behavior:'smooth',block:'start'});}
 else if(a.action==='checkout'){checkout=true;cash=false;received='';render();$('#order').scrollIntoView({block:'nearest'});}
 else if(a.pay==='Dinheiro'){cash=true;render();$('#received').focus();}
 else if(a.pay){await sell(a.pay);}
 else if(a.recover){const req=read(localStorage,pendingPrefix+a.recover,null);if(req)await sell(req.metodo,req);}
 else if(a.relatorio){imprimirRelatorio(a.relatorio);}
 else if(a.printer){await changePrinterMode(a.printer==='on',a.terminal);}
 else if(a.tab){adminTab=a.tab;render();await refresh();}
 else if(a.edit){productForm(a.edit);}
 else if(a.redeem){b.disabled=true;try{lookup=await rpc('retirar',{codigo:lookup.codigo,unidade:Number(a.redeem)});message('Retirada registrada.','success');render();}catch(e){message(e.message,'error');b.disabled=false;}}
 else if(a.resolve){const code=a.resolve;modal('<h2>Conferir impressão</h2><p>Confira na Epson se a ficha '+esc(code)+' já saiu. Reenviar cria outra via com o mesmo código.</p><div class="actions"><button class="primary" id="printed">Já saiu</button><button class="secondary" id="resend">Não saiu · reenviar</button></div><p class="formerr"></p>');
 for(const [sel,destino] of [['#printed','enviada'],['#resend','fila']])$(sel).onclick=async()=>{try{await rpc('resolver',{codigo:code,destino});close();await refresh();}catch(e){$('.formerr').textContent=e.message;}};}
});
document.addEventListener('submit',async e=>{
 if(e.target.id==='cashForm'){e.preventDefault();await sell('Dinheiro');}
 if(e.target.id==='lookupForm'){e.preventDefault();const codigo=new FormData(e.target).get('codigo').trim();if(codigo.includes('-')){await conferencia.scan(codigo,true);return;}try{lookup=await rpc('consultar',{codigo});message();render();}catch(err){lookup=null;render();message(err.message,'error');}}
});
document.addEventListener('input',e=>{if(e.target.id==='received'){received=e.target.value;$('#change').textContent=brl(Math.max(0,(cents(received)||0)-total()));}});
$('#modal').oncancel=e=>{if(handoff&&page==='caixa'&&key)e.preventDefault();};
const movimentos=criarMovimentos();
render();refresh();
let refreshTick=0;
setInterval(()=>{
 refreshTick++;
 if(!document.hidden&&(!$('#modal').open||handoff)&&(page==='caixa'||refreshTick%3===0))refresh();
},5000);
