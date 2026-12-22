import {areas,visible,$,html,cfg,scale} from './base.js';
let answers={},list=[],at=-1,note='',busy=false,timer,device,request=crypto.randomUUID();
const storage='epb26-browser';
try{device=localStorage.getItem(storage)||document.cookie.match(/(?:^|; )epb26=([0-9a-f-]{36})/)?.[1]||crypto.randomUUID();
 localStorage.setItem(storage,device);document.cookie='epb26='+device+'; Path=/pesquisa-satisfacao/2026/; Max-Age=15552000; SameSite=Lax; Secure'}catch{device=crypto.randomUUID()}
async function api(p){
 const r=await fetch(cfg.url+'/rest/v1/rpc/epb26_familias',{method:'POST',keepalive:true,headers:{apikey:cfg.anonKey,'Content-Type':'application/json'},body:JSON.stringify({p}),signal:AbortSignal.timeout(18000)});
 if(!r.ok)throw Error();return r.json()
}
const btn=(id,label,cl='primary')=>'<button type="button" id="'+id+'" class="'+cl+'">'+label+'</button>';
function page(content,topic='',pct=0){
 $('warning').textContent='';$('progress').hidden=!topic;$('topic').textContent=topic;$('pct').textContent=pct+'%';
 $('track').setAttribute('aria-valuenow',pct);$('fluid').style.width=pct+'%';
 $('stage').innerHTML='<section>'+content+'</section>';
 let title=document.querySelector('h1');title.tabIndex=-1;title.focus({preventScroll:true});scrollTo(0,0)
}
function home(){
 page(`<div class="hero"><small>ESCUTA DAS FAMÍLIAS</small><h1>Pesquisa de satisfação <span>2026</span></h1><svg viewBox="0 0 140 130" aria-hidden="true"><circle cx="90" cy="49" r="32" fill="#ffae35"/><path d="M10 128Q63 24 151 66V146Z" fill="#139b48"/><path d="M26 133Q74 63 150 91L151 149Z" fill="#005943"/><path d="M18 76L48 54L78 76V118H18Z" fill="white"/><path d="M12 78L48 50L84 78" stroke="#ff4f31" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M38 118V88H58V118" fill="#005943"/></svg></div>
 <h2>Como foi o ano na Etelvina?</h2><p>Conte o que funcionou bem e o que a escola pode melhorar. Você verá uma pergunta por vez. Toque uma vez na opção desejada. A próxima pergunta aparece automaticamente.</p>
 ${btn('start','Participar da pesquisa &nbsp; →')}<p class="sub">Uma participação por responsável. Tenha seu telefone com DDD em mãos.</p>`);
 $('start').onclick=identify
}
function identify(){
 const field=(key,label,opts)=>`<fieldset id="${key}"><legend>${label}</legend><div class="picks">${opts.map(x=>`<label><input type="radio" name="${key}" value="${x}" required><span>${x}${key==='grade'?'º':''}</span></label>`).join('')}</div></fieldset>`;
 page(`<small>ANTES DE COMEÇAR</small><h1>Sobre sua família</h1><form id="identity">
 <label>Nome completo do responsável<input required name="name" autocomplete="name" maxlength="120" placeholder="Nome e sobrenome"></label>
 <label>Telefone com DDD<input required name="phone" autocomplete="tel-national" inputmode="tel" type="tel" maxlength="19" placeholder="(92) 99999-9999"></label>
 ${field('relation','Vínculo com o estudante',['Mãe','Pai','Avó ou avô','Outro responsável'])}
 ${field('grade','Ano escolar',['6','7','8','9'])}
 ${field('shift','Turno',['Matutino','Vespertino'])}
 <p id="integral" hidden>✓ 8º ano · Tempo integral</p>
 ${field('support','O estudante precisa de apoio educacional específico para participar das atividades escolares?',['Sim','Não','Prefiro não informar'])}
 <p class="sub">Essa escolha define as perguntas de inclusão. Não pedimos diagnóstico.</p>
 <details id="unlock"><summary>Recebi um código da direção</summary><label>Código de uso único<input name="ticket" maxlength="12" autocomplete="off"></label></details>
 <details><summary>Privacidade e uso das informações</summary><p>A Escola Municipal Etelvina Pereira Braga e o Instituto Integro usam as respostas para avaliar 2026 e planejar melhorias. A gestão autorizada vê indicadores e comentários, sem nome ou telefone no painel. Os comentários são classificados por tema no próprio sistema.</p><p>Para limitar repetições, o sistema utiliza códigos protegidos do nome e do telefone e identificadores aleatórios neste navegador para retomar a pesquisa. O código da rede, quando disponível, sinaliza acessos da mesma rede por até 30 dias. Os demais códigos e comentários são eliminados do banco após 180 dias. As avaliações permanecem para estatísticas. Procure a direção para dúvidas ou para compartilhar o aparelho.</p></details>
 <p class="sub">Ao participar, você aceita o aviso de privacidade. A escola registra o início e salva cada resposta. Se você parar, só as respostas salvas serão contadas no encerramento. O comentário só será enviado ao finalizar.</p>
 <button class="primary" id="begin">Aceito participar e começar →</button></form>`);
 const f=$('identity'),el=f.elements;
 $('grade').onchange=()=>{let full=el.grade.value==='8';$('shift').disabled=$('shift').hidden=full;$('integral').hidden=!full};
 for(let k of ['name','phone'])el[k].oninput=()=>el[k].setCustomValidity('');
 f.onsubmit=async e=>{
  e.preventDefault();if(busy)return;
  let v=Object.fromEntries(new FormData(f));if(v.grade==='8')v.shift='Integral';
  v.name=v.name.trim().replace(/\s+/g,' ');v.phone=v.phone.replace(/\D/g,'').replace(/^55(?=\d{10,11}$)/,'');
  if(!/^[a-z]{2,} .*[a-z]{2,}$/.test(v.name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z]+/g,' ').trim())){el.name.setCustomValidity('Informe nome e sobrenome.');el.name.reportValidity();return}
  if(!/^[1-9]\d[2-9]\d{7,8}$/.test(v.phone)){el.phone.setCustomValidity('Confira o telefone e o DDD.');el.phone.reportValidity();return}
  busy=true;$('warning').textContent='';$('begin').disabled=true;$('begin').textContent='Abrindo a pesquisa…';
  if(!otherFamily)remember();
  try{
   let r=await api({...v,device,request,action:'start',notice:'epb26-v2'});
   if(r.status==='duplicate'){
    $('unlock').open=true;$('warning').textContent='Já existe uma participação com estes dados ou navegador. Se este aparelho ou telefone é compartilhado, solicite um código à direção.';forget()
   }else if(r.status==='ready'){remember();enter(r)}
   else if(r.status==='closed')closed();
   else if(r.status==='done')success();
   else $('warning').textContent='Confira os dados acima.'
  }catch{$('warning').textContent='Sem conexão com a escola. Tente novamente.'}
  finally{busy=false;if($('begin')){$('begin').disabled=false;$('begin').textContent='Aceito participar e começar →';$('warning').scrollIntoView({block:'nearest'})}}
 }
}
const storeKey='epb26-progress';
let otherFamily=false,revision=0,pending=null,again,blockedUntil=0;
function remember(){try{localStorage.setItem(storeKey,JSON.stringify({request,until:Date.now()+180*86400000}))}catch{}}
function forget(){try{if(JSON.parse(localStorage.getItem(storeKey))?.request===request)localStorage.removeItem(storeKey)}catch{}}
function enter(r){
 list=visible(r.grade,r.support?'Sim':'Não');answers=r.answers;revision=r.revision;
 at=list.findIndex(q=>!answers[q.id]);if(at<0)at=list.length;
 if(list[at]?.id==='c2')info();else show()
}
function savedText(t){if($('sync'))$('sync').textContent=t}
async function flush(packet){
 if(packet!==pending)return;
 clearTimeout(again);
 try{
  const r=await api(packet);
  if(packet!==pending)return;
  if(r.status==='closed')return closed();
  if(r.status==='done')return success();
  if(r.status==='saved'){pending=null;savedText('✓ Progresso salvo');return}
  pending=null;recover();
 }catch{
  if(packet!==pending)return;
  savedText('Sem conexão. Aguarde o salvamento antes de sair.');
  again=setTimeout(()=>flush(packet),3000)
 }
}
function recover(){
 busy=true;clearTimeout(timer);page('<h1>Vamos retomar?</h1><p>O progresso mudou. Reabra a pesquisa para continuar da última resposta salva.</p>'+btn('reload','Retomar pesquisa'));
 $('reload').onclick=()=>location.reload()
}
window.addEventListener('online',()=>{if(pending)flush(pending)});
function protect(ms){blockedUntil=performance.now()+ms}
function protectedTap(){return performance.now()<blockedUntil}
const law=`<small>INFORMAÇÃO ÀS FAMÍLIAS</small><h1>Celular na escola</h1>
<p><b>Lei Federal nº 15.100/2025.</b> Os estudantes não podem usar celulares nas aulas, nos recreios e nos intervalos. Há exceções para atividades pedagógicas orientadas, acessibilidade, inclusão, saúde, direitos fundamentais e situações de perigo, necessidade ou força maior.</p>
<p><b>Manaus · Lei nº 1.487/2010 e Decreto nº 803/2011.</b> Durante as aulas, celulares sem uso escolar devem permanecer desligados, respeitadas as exceções legais.</p>
<p><b>Resolução nº 038/CME/2025.</b> A regra vale para toda a rotina escolar. O Conselho Municipal recomenda evitar que a escola assuma a guarda habitual dos aparelhos. A proposta de armários é uma consulta às famílias.</p>
<details><summary>Consultar os textos oficiais</summary><p><a href="https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2025/lei/l15100.htm" target="_blank" rel="noopener">Lei federal</a> · <a href="https://www.manaus.am.gov.br/semef/wp-content/uploads/sites/7/2023/04/DOM-2651-24.03.2011-CAD1.pdf#page=9" target="_blank" rel="noopener">Decreto municipal</a> · <a href="https://www.manaus.am.gov.br/semed/wp-content/uploads/sites/3/2025/08/038_CME_2025_RES_USO_DOS_DISPOS_ELETRONICOS_DOM-6111-15.07.2025-CAD-1.pdf" target="_blank" rel="noopener">Resolução municipal</a></p></details>`;
const back=btn('back','← &nbsp; Voltar','back');
function info(){page(law+btn('next','Continuar →')+back,areas.c,percent());$('next').onclick=()=>{if(!protectedTap())show()};$('back').onclick=()=>{if(!protectedTap()){at--;show()}}}
function percent(){return Math.round(Object.keys(answers).length*100/(list.length+1))}
function show(){
 clearTimeout(timer);if(at>=list.length)return finish();
 const q=list[at],isRate=q.opts===scale;
 page(`<div id="cue" role="status">${at?'Agora':'Para começar'} · ${q.short}</div>
 <h1 class="question">${q.title}</h1>${q.hint?'<p class="hint">'+q.hint+'</p>':''}
 <div class="options ${isRate?'rate':''}">${q.opts.map((label,i)=>`<button aria-pressed="${answers[q.id]===i+1}" data-v="${i+1}">${isRate?face(i):''}<span>${label}</span><i></i></button>`).join('')}</div>
 <div class="row actions">${at?back:''}<span class="sub" id="sync">${pending?'Salvando…':revision?'✓ Progresso salvo':'Toque uma vez para responder'}</span></div>`,areas[q.key],percent());
 protect(390);
 const section=$('stage').firstElementChild;section.classList.add('arriving');
 if($('back'))$('back').onclick=()=>{if(busy||protectedTap())return;if(q.id==='c2')return info();at--;show()};
 document.querySelectorAll('[data-v]').forEach(b=>b.onclick=()=>{
  if(busy||protectedTap())return;
  busy=true;answers[q.id]=Number(b.dataset.v);
  document.querySelectorAll('[data-v]').forEach(x=>{x.setAttribute('aria-pressed',x===b);x.disabled=true});
  section.classList.add('chosen');
  $('cue').textContent='✓ Você escolheu '+q.opts[answers[q.id]-1];
  if($('back'))$('back').disabled=true;
  $('fluid').style.width=percent()+'%';$('pct').textContent=percent()+'%';
  savedText('Salvando…');
  pending={action:'save',device,request,revision:++revision,answers:{...answers}};
  flush(pending);
  timer=setTimeout(()=>{busy=false;at++;protect(390);if(q.id==='c1')info();else show()},580)
 });
}
function face(i){return '<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="14"/><path d="M11 12v1 M21 12v1 '+['M10 23Q16 15 22 23','M11 21h10','M10 19Q16 26 22 19','M9 18H23Q16 31 9 18Z'][i]+'"/></svg>'}
function finish(){
 page(`<small>ÚLTIMA ETAPA</small><h1>Sugestões ou críticas</h1><p>O que você gostaria de dizer à escola?</p>
 <label>Comentário opcional<textarea id="note" maxlength="2000" rows="5" placeholder="Escreva aqui, se desejar.">${html(note)}</textarea></label>
 <p class="sub">Evite nomes, telefones e informações de saúde. Se preferir, deixe o campo em branco.</p>
 ${btn('send','Finalizar pesquisa ✓')}<div class="row actions">${back}<span id="sync" class="sub">${pending?'Salvando…':'✓ Progresso salvo'}</span></div>`,'Conclusão',percent());
 $('note').oninput=e=>note=e.target.value;
 $('back').onclick=()=>{if(!protectedTap()){at--;show()}};$('send').onclick=send
}
function success(){
 clearTimeout(timer);clearTimeout(again);pending=null;forget();try{localStorage.setItem('epb26-done','1')}catch{}
 answers={};note='';page('<div class="success">✓</div><h1>Obrigado por participar!</h1><p>Sua avaliação foi recebida. Sua opinião ajuda a Etelvina a planejar o próximo ano.</p>','Concluído',100)
}
async function send(){
 if(busy||protectedTap())return;busy=true;$('back').disabled=$('send').disabled=$('note').disabled=true;$('send').textContent='Enviando…';$('warning').textContent='';
 try{
  let {status}=await api({device,request,action:'finish',revision:++revision,answers,note});
  if(status==='done')return success();
  if(status==='closed')return closed();
  recover()
 }catch{$('warning').textContent='Não foi possível confirmar o envio. Verifique a conexão e tente novamente.'}
 finally{busy=false;if($('send')){$('back').disabled=$('send').disabled=$('note').disabled=false;$('send').textContent='Finalizar pesquisa ✓';$('warning').scrollIntoView({block:'nearest'})}}
}
function closed(){
 clearTimeout(timer);clearTimeout(again);pending=null;forget();
 page('<h1>Pesquisa encerrada</h1><p>A escola já encerrou esta coleta. As respostas salvas até o encerramento foram preservadas.</p>')
}
async function start(){
 try{
  let session,done;try{session=JSON.parse(localStorage.getItem(storeKey));done=localStorage.getItem('epb26-done')}catch{}
  if(session?.until>Date.now()){
   request=session.request;
   let r=await api({action:'resume',device,request});
   if(r.status==='closed')return closed();
   if(r.status==='done')return success();
   if(r.status==='ready'){
    page('<small>PROGRESSO SALVO</small><h1>Continue de onde parou</h1><p>Há uma pesquisa iniciada neste navegador. Você pode retomar a partir da próxima pergunta.</p>'+btn('resume','Continuar pesquisa →')+btn('other','Sou outro responsável','back'));
    $('resume').onclick=()=>enter(r);$('other').onclick=()=>{otherFamily=true;request=crypto.randomUUID();identify()};return
   }
   forget();request=crypto.randomUUID()
  }
  let r=await api({action:'status'});if(r.status!=='open')return closed();
  if(done){page('<h1>Este navegador já participou.</h1><p>Se outro responsável precisa utilizar este aparelho, solicite à direção um código de uso único.</p>'+btn('other','Sou outro responsável'));$('other').onclick=identify}else home()
 }catch{page('<h1>Não foi possível abrir a pesquisa</h1><p>Verifique a conexão e tente novamente.</p>'+btn('retry','Tentar novamente'));$('retry').onclick=start}
}
start()
