import {areas,visible,$,html,cfg,scale} from './base.js';
let profile={},answers={},list=[],at=-1,note='',ticket='',busy=false,timer,device,request=crypto.randomUUID();
const storage='epb26-browser';
try{device=localStorage.getItem(storage)||document.cookie.match(/(?:^|; )epb26=([0-9a-f-]{36})/)?.[1]||crypto.randomUUID();
 localStorage.setItem(storage,device);document.cookie='epb26='+device+'; Path=/pesquisa-satisfacao/2026/; Max-Age=15552000; SameSite=Lax; Secure'}catch{device=crypto.randomUUID()}
async function api(p){
 const r=await fetch(cfg.url+'/rest/v1/rpc/epb26_familias',{method:'POST',headers:{apikey:cfg.anonKey,'Content-Type':'application/json'},body:JSON.stringify({p}),signal:AbortSignal.timeout(18000)});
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
 <h2>Como foi o ano na Etelvina?</h2><p>Conte o que funcionou bem e o que a escola pode melhorar. Você verá uma pergunta por vez. Toque em uma resposta para avançar.</p>
 ${btn('start','Participar da pesquisa &nbsp; →')}<p class="sub">Uma participação por responsável. Tenha seu telefone com DDD em mãos.</p>`);
 $('start').onclick=identify
}
function identify(){
 const field=(key,label,opts)=>'<label>'+label+'<select required name="'+key+'"><option value="">Selecione</option>'+opts.map(x=>'<option>'+x+'</option>').join('')+'</select></label>';
 page(`<small>ANTES DE COMEÇAR</small><h1>Sobre sua família</h1><form id="identity">
 <label>Nome completo do responsável<input required name="name" autocomplete="name" maxlength="120" placeholder="Nome e sobrenome"></label>
 <label>Telefone com DDD<input required name="phone" autocomplete="tel-national" inputmode="tel" type="tel" maxlength="19" placeholder="(92) 99999-9999"></label>
 ${field('relation','Vínculo com o estudante',['Mãe','Pai','Avó ou avô','Outro responsável'])}
 <div class="pair">${field('grade','Ano escolar',['6','7','8','9'])}${field('class','Turma','ABCDEF'.split(''))}</div>
 ${field('shift','Turno',['Matutino','Vespertino','Integral'])}
 ${field('support','O estudante precisa de apoio educacional específico para participar das atividades escolares?',['Sim','Não','Prefiro não informar'])}
 <p class="sub">Essa resposta define as perguntas sobre inclusão. Não pedimos diagnóstico.</p>
 <details><summary>Privacidade e uso das informações</summary><p>A Escola Municipal Etelvina Pereira Braga e o Instituto Integro usam as respostas para avaliar 2026 e planejar melhorias. A gestão autorizada vê indicadores e comentários, sem nome ou telefone no painel. Os comentários são classificados por tema no próprio sistema.</p><p>Para limitar repetições, o sistema usa um identificador aleatório salvo neste navegador e códigos protegidos derivados do nome e telefone. Um código da rede (IP), quando disponível, sinaliza acessos da mesma rede por até 30 dias. Não bloqueamos apenas pelo IP. Os demais códigos e comentários são eliminados após 180 dias. As avaliações permanecem para estatísticas. Procure a direção para dúvidas, solicitações ou se precisar compartilhar o aparelho.</p></details>
 <label class="check"><input required type="checkbox" name="accepted"> Li o aviso de privacidade e concordo em participar.</label>
 <button class="primary">Começar avaliação &nbsp; →</button></form>`);
 const f=$('identity'),el=f.elements;
 for(const [k,v] of Object.entries(profile))if(el[k]&&k!=='accepted')el[k].value=v;
 el.accepted.checked=!!profile.accepted;
 for(const o of el.grade.options)if(o.value){o.value=o.value;o.textContent=o.value+'º ano'}
 function adjust(){let t=el.grade.value==='8';el.shift.lastElementChild.disabled=!t;el.shift.disabled=t;if(t)el.shift.value='Integral';else if(el.shift.value==='Integral')el.shift.value=''}
 el.grade.onchange=adjust;adjust();
 f.onsubmit=e=>{
 e.preventDefault();const v=Object.fromEntries(new FormData(f));v.shift=el.shift.value;
 v.name=v.name.trim().replace(/\s+/g,' ');v.phone=v.phone.replace(/\D/g,'').replace(/^55(?=\d{10,11}$)/,'');
 if(!/^[a-z]{2,} .*[a-z]{2,}$/.test(v.name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z]+/g,' ').trim())){el.name.focus();$('warning').textContent='Informe nome e sobrenome do responsável.';el.name.setCustomValidity('Informe nome e sobrenome.');el.name.reportValidity();el.name.oninput=()=>el.name.setCustomValidity('');return}
 if(!/^[1-9]\d[2-9]\d{7,8}$/.test(v.phone)){el.phone.setCustomValidity('Confira o telefone e o DDD.');el.phone.reportValidity();el.phone.oninput=()=>el.phone.setCustomValidity('');return}
 profile=v;list=visible(v.grade,v.support);answers=Object.fromEntries(list.filter(q=>answers[q.id]).map(q=>[q.id,answers[q.id]]));at=0;show()
 }
}
const law=`<small>INFORMAÇÃO ÀS FAMÍLIAS</small><h1>Celular na escola</h1>
<p><b>Lei Federal nº 15.100/2025.</b> Os estudantes não podem usar celulares nas aulas, nos recreios e nos intervalos. Há exceções para atividades pedagógicas orientadas, acessibilidade, inclusão, saúde, direitos fundamentais e situações de perigo, necessidade ou força maior.</p>
<p><b>Manaus · Lei nº 1.487/2010 e Decreto nº 803/2011.</b> Durante as aulas, celulares sem uso escolar devem permanecer desligados, respeitadas as exceções legais.</p>
<p><b>Resolução nº 038/CME/2025.</b> A regra vale para toda a rotina escolar. O Conselho Municipal recomenda evitar que a escola assuma a guarda habitual dos aparelhos. A proposta de armários é uma consulta às famílias.</p>
<details><summary>Consultar os textos oficiais</summary><p><a href="https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2025/lei/l15100.htm" target="_blank" rel="noopener">Lei federal</a> · <a href="https://www.manaus.am.gov.br/semef/wp-content/uploads/sites/7/2023/04/DOM-2651-24.03.2011-CAD1.pdf#page=9" target="_blank" rel="noopener">Decreto municipal</a> · <a href="https://www.manaus.am.gov.br/semed/wp-content/uploads/sites/3/2025/08/038_CME_2025_RES_USO_DOS_DISPOS_ELETRONICOS_DOM-6111-15.07.2025-CAD-1.pdf" target="_blank" rel="noopener">Resolução municipal</a></p></details>`;
const back=btn('back','← &nbsp; Voltar','back');
function info(){page(law+btn('next','Continuar →')+back,areas.c,percent());$('next').onclick=show;$('back').onclick=()=>{at--;show()}}
function percent(){return Math.round(Object.keys(answers).length*100/(list.length+1))}
function show(){
 clearTimeout(timer);if(at<0)return identify();if(at>=list.length)return finish();
 let q=list[at],isRate=q.opts===scale;
 page(`<h1 class="question">${q.title}</h1>${q.hint?'<p class="hint">'+q.hint+'</p>':''}
 <div class="options ${isRate?'rate':''}">${q.opts.map((label,i)=>`<button aria-pressed="${answers[q.id]===i+1}" data-v="${i+1}">${isRate?face(i):''}<span>${label}</span><i></i></button>`).join('')}</div>${back}`,areas[q.key],percent());
 $('back').onclick=()=>{if(q.id==='c2')return info();at--;show()};
 document.querySelectorAll('[data-v]').forEach(b=>b.onclick=()=>{
 if(busy)return;busy=true;answers[q.id]=Number(b.dataset.v);
 document.querySelectorAll('[data-v]').forEach(x=>x.setAttribute('aria-pressed',x===b));$('back').disabled=true;
 $('fluid').style.width=percent()+'%';$('pct').textContent=percent()+'%';
 timer=setTimeout(()=>{busy=false;at++;if(q.id==='c1')info();else show()},310)
 });
}
function face(i){return '<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="14"/><path d="M11 12v1 M21 12v1 '+['M10 23Q16 15 22 23','M11 21h10','M10 19Q16 26 22 19','M9 18H23Q16 31 9 18Z'][i]+'"/></svg>'}
function finish(){
 page(`<small>ÚLTIMA ETAPA</small><h1>Sugestões ou críticas</h1><p>O que você gostaria de dizer à escola?</p>
 <label>Comentário opcional<textarea id="note" maxlength="2000" rows="5" placeholder="Escreva aqui, se desejar.">${html(note)}</textarea></label>
 <p class="sub">Evite nomes, telefones e informações de saúde. Se preferir, deixe o campo em branco.</p>
 <details id="unlock"><summary>Recebi um código da direção</summary><label>Código de uso único<input id="ticket" maxlength="12" autocomplete="off" value="${html(ticket)}"></label></details>
 ${btn('send','Enviar avaliação ✓')}${back}`,'Conclusão',percent());
 $('note').oninput=e=>note=e.target.value;$('ticket').oninput=e=>ticket=e.target.value;
 $('back').onclick=()=>{at--;show()};$('send').onclick=send
}
async function send(){
 if(busy)return;busy=true;$('back').disabled=$('send').disabled=$('note').disabled=$('ticket').disabled=true;$('send').textContent='Enviando…';$('warning').textContent='';
 try{let {status}=await api({...profile,device,request,action:'send',answers,note,ticket,notice:'epb26-v1'});
 if(status==='ok'){try{localStorage.setItem('epb26-done','1')}catch{}profile={};answers={};note=ticket='';page('<div class="success">✓</div><h1>Obrigado por participar!</h1><p>Sua avaliação foi recebida. Sua opinião ajuda a Etelvina a planejar o próximo ano.</p>','Concluído',100);return}
 if(status==='duplicate'){$('unlock').open=true;$('warning').textContent='Já existe uma participação com estes dados ou navegador. Se você ainda não respondeu, solicite um código à direção.'}
 else if(status==='closed')closed();else $('warning').textContent='Confira os dados de identificação antes de enviar.';
 }catch{$('warning').textContent='Não foi possível confirmar o envio. Verifique a conexão e tente de novo. Suas respostas estão nesta tela.'}
 finally{busy=false;if($('send')){$('back').disabled=$('send').disabled=$('ticket').disabled=$('note').disabled=false;$('send').textContent='Enviar avaliação ✓';if($('warning').textContent)$('warning').scrollIntoView({block:'nearest'})}}
}
function closed(){page('<h1>Pesquisa fechada</h1><p>A escola não está recebendo respostas neste momento.</p>')}
async function start(){
 try{let r=await api({action:'status'});if(r.status!=='open')return closed();let done;try{done=localStorage.getItem('epb26-done')}catch{}
 if(done){page('<h1>Este navegador já participou.</h1><p>Se outro responsável precisa utilizar este aparelho, solicite à direção um código de uso único. Você poderá informá-lo antes do envio.</p>'+btn('other','Sou outro responsável'));$('other').onclick=identify}else home()
 }catch{page('<h1>Não foi possível abrir a pesquisa</h1><p>Verifique a conexão e tente novamente.</p>'+btn('retry','Tentar novamente'));$('retry').onclick=start}
}
start()
