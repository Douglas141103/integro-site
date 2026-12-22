import {areas,qs,scale,$,html,cfg} from './base.js';
const panel=$('panel'),nav=[...document.querySelectorAll('nav button')];
let api,data,topics,page='overview',seq=0,segment='',tag='',timer,filters={grade:'',shift:''};
const icons={
 grid:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
 list:'<path d="M9 6h12M9 12h12M9 18h12M2 6l1.5 1.5L6 4.5M2 12l1.5 1.5L6 10.5M2 18l1.5 1.5L6 16.5"/>',
 phone:'<rect x="6" y="2" width="12" height="20" rx="3"/><path d="M11 18h2M10 5h4"/>',
 chat:'<path d="M5 4h14a3 3 0 013 3v8a3 3 0 01-3 3H9l-6 4V7a3 3 0 012-3Z M8 9h9M8 13h6"/>',
 settings:'<circle cx="9" cy="8" r="4"/><path d="M2 20v-1a7 6 0 0114 0v1M16 4a4 4 0 010 8m2 2q4 1 4 6"/>',
 refresh:'<path d="M20 4v6h-6M4 20v-6h6M4 9a8.5 8.5 0 0116 1M20 15a8.5 8.5 0 01-16-1"/>',
 more:'<path stroke-width="3.6" d="M5 12h.01M12 12h.01M19 12h.01"/>',
 external:'<path d="M14 3h7v7M21 3 10 14M9 4H5a2 2 0 00-2 2v13a2 2 0 002 2h13a2 2 0 002-2v-4"/>',
 print:'<path d="M6 8V3h12v5M6 17H2V8h20v9h-4M6 14h12v7H6zM18 11h1"/>',
 logout:'<path d="M10 4H4v16h6m0-8h12m-5-5 5 5-5 5"/>',
 sliders:'<path d="M3 7h4m4 0h10M3 17h10m4 0h4"/><circle cx="9" cy="7" r="2.5"/><circle cx="15" cy="17" r="2.5"/>',
 down:'<path d="m6 9 6 6 6-6"/>',right:'<path d="M5 12h14m-6-6 6 6-6 6"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
 trend:'<path d="M3 17l6-6 4 4 8-9m-7 0h7v7"/>',
 copy:'<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H3V3h12v2"/>'
};
const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24">'+icons[k]+'</svg>';
document.querySelectorAll('[data-icon]').forEach(el=>el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon)));
const sum=v=>v.reduce((s,n)=>s+n,0),pct=(v,n)=>n?(100*v/n).toLocaleString('pt-BR',{maximumFractionDigits:1})+'%':'—';
const total=v=>sum(v.slice(0,4)),pos=v=>v[2]+v[3],ratio=v=>total(v)?pos(v)/total(v):0;
const aggregate=rows=>rows.reduce((a,row)=>a.map((n,i)=>n+row.v[i]),[0,0,0,0]);
const rows=()=>qs.map(q=>({...q,v:data.stats[q.id]})).filter(q=>q.v&&sum(q.v));
const sections=()=>Object.keys(areas).filter(k=>k!=='c').map(k=>({key:k,short:areas[k],v:aggregate(rows().filter(x=>x.key===k))})).filter(x=>total(x.v));
const count=(n,s,p)=>n.toLocaleString('pt-BR')+' '+(n===1?s:p);
const chevron='<span class="chev">'+icon('down')+'</span>';
const colors=['#ff7e76','#ffb85a','#79baff','#55db98'];
const order=[3,2,1,0];
const dot=i=>'<i class="dot d'+i+'"></i>';
const legend=()=>'<div class="legend">'+order.map(i=>'<span>'+dot(i)+scale[i]+'</span>').join('')+'</div>';
function strip(v){
 return '<div class="strip" aria-hidden="true">'+order.map(i=>'<i class="d'+i+'" style="width:'+100*v[i]/total(v)+'%"></i>').join('')+'</div>';
}
function dist(v){
 return '<div class="breakdown">'+order.map(i=>'<div><span>'+dot(i)+scale[i]+'</span><b>'+v[i]+'</b><span>'+pct(v[i],total(v))+'</span></div>').join('')+'</div>';
}
function rating(x,detail=false){
 const v=x.v,n=total(v);
 return `<details class="rating" id="rating-${detail?x.id:x.key}">
 <summary><div><div class="row"><b>${detail?x.title:x.short}</b><strong title="Bom + Ótimo">${pct(pos(v),n)}${chevron}</strong></div>${strip(v)}</div></summary>
 <div class="expanded">${dist(v)}<div class="row"><span>${count(n,'avaliação','avaliações')}</span>${detail?'':'<button class="link" data-section="'+x.key+'">Ver perguntas '+icon('right')+'</button>'}</div></div></details>`;
}
function bars(list,base){
 const max=base||Math.max(1,...list.map(x=>x.n));
 return list.map(x=>`<div class="line"><div class="row"><span>${html(x.label)}</span><b>${x.n}${base?' <em>· '+pct(x.n,base)+'</em>':''}</b></div><div class="strip"><i style="width:${100*x.n/max}%"></i></div></div>`).join('');
}
function progress(expanded=false){
 const a=data.progress;if(!a)return '';
 const stops=Object.entries(data.stops||{}).map(([key,n])=>({label:key==='p'?'Professores e inclusão':areas[key],n})).sort((a,b)=>b.n-a.n);
 return `<section class="flow"><details id="progress" ${expanded?'open':''}>
 <summary><div class="row"><h2>Participação</h2><strong>${pct(a.finished,a.started)}${chevron}</strong></div>
 <div class="strip"><i style="width:${a.started?100*a.finished/a.started:0}%"></i></div>
 <div class="row muted"><span><b>${a.finished}</b> de <b>${a.started}</b> concluídas</span><span>${a.pending} em andamento</span></div></summary>
 <div class="counts">${[['Iniciadas',a.started],['Concluídas',a.finished],['Em andamento',a.pending],['Sem respostas',a.empty_count],['Parciais encerradas',a.kept]].map(([l,n])=>'<div><span>'+l+'</span><b>'+n+'</b></div>').join('')}</div>
 <p class="muted">A abertura do questionário após a identificação conta como início. No encerramento, só as escolhas salvas das participações incompletas entram nos resultados.</p>
 ${stops.length?'<h3>Onde as famílias pararam</h3>'+bars(stops)+'<p class="muted">Última área respondida por quem ainda não concluiu.</p>':''}
 </details></section>`;
}
function hero(v){
 let n=total(v),start=0;
 const gradient=order.map(i=>{const prev=start;start+=100*v[i]/n;return colors[i]+' '+prev+'% '+start+'%'}).join();
 return `<section class="hero"><div class="row"><h2>Satisfação geral</h2><span class="respondents">${icon('settings')}${count(data.total,'participação','participações')}</span></div>
 <div class="chart"><div class="donut" style="background:conic-gradient(${gradient})"><div><strong>${pct(pos(v),n)}</strong><span>Bom + Ótimo</span></div></div>${dist(v)}</div>
 <details id="method"><summary>${count(n,'avaliação','avaliações')} nas 25 questões comuns${chevron}</summary><p>Somamos as escolhas Bom e Ótimo e dividimos pelo total de avaliações recebidas nos cinco blocos comuns. Uma família pode avaliar vários itens. Inclusão, tempo integral e celulares têm resultados próprios.</p></details></section>`;
}
function insights(){
 let ranked=rows().filter(x=>'gpmls'.includes(x.key)&&total(x.v)>=5).sort((a,b)=>ratio(b.v)-ratio(a.v));
 let hints=[];
 if(data.total>=5&&ranked.length>=2){
 let hi=ranked[0],lo=ranked.at(-1);
 if(ratio(hi.v)>ratio(lo.v)){
 hints.push('<b>Maior aprovação</b><br>'+areas[hi.key]+' · '+hi.short+' teve '+pct(pos(hi.v),total(hi.v))+' de avaliações positivas.');
 hints.push('<b>Ponto para investigar</b><br>'+areas[lo.key]+' · '+lo.short+' teve '+pct(lo.v[0]+lo.v[1],total(lo.v))+' de avaliações Ruim ou Regular.');
 }else hints.push('Os itens comuns têm a mesma proporção de Bom e Ótimo.');
 let split=ranked.filter(x=>x.v[0]/total(x.v)>=.2&&x.v[3]/total(x.v)>=.2);
 if(split.length)hints.push('<b>Opiniões divididas</b><br>Ao menos 20% marcaram Ruim e 20% marcaram Ótimo em '+split.map(x=>x.short).join(', ')+'.');
 let ti=rows().filter(x=>x.key==='t'&&['t3','t4','t5','t6','t7','t8'].includes(x.id)).sort((a,b)=>ratio(a.v)-ratio(b.v));
 if(ti.length>1&&ti.every(x=>total(x.v)>=5)&&ratio(ti[0].v)<ratio(ti.at(-1).v))hints.push('<b>Oficinas</b><br>A aprovação varia de '+pct(pos(ti[0].v),total(ti[0].v))+' em '+ti[0].short+' a '+pct(pos(ti.at(-1).v),total(ti.at(-1).v))+' em '+ti.at(-1).short+'.');
 }else hints.push('A comparação requer ao menos dois itens com cinco respostas cada.');
 return '<section class="insights"><h2>'+icon('trend')+' Destaques</h2>'+hints.map(x=>'<p>'+x+'</p>').join('')+'</section>';
}
function overview(){
 const a=sections().sort((a,b)=>ratio(b.v)-ratio(a.v)),v=aggregate(a.filter(x=>'gpmls'.includes(x.key)));
 return `<div class="overview">${hero(v)}${progress()}
 <section class="areas"><h2>Satisfação por área</h2><p class="muted">Toque em uma área para ver as notas.</p>${legend()}${a.map(x=>rating(x)).join('')}<p class="muted foot">Inclusão aparece a partir de cinco respostas. Tempo integral é exclusivo do 8º ano.</p></section>
 ${insights()}</div>
 <div class="cols"><section><h2>Participação por ano</h2>${bars([6,7,8,9].map(g=>({label:g+'º ano',n:data.grades[g]||0})),data.total)}</section>
 <section><h2>Participações por dia</h2><div class="scroll">${bars(data.days.map(d=>({label:d.day.split('-').reverse().join('/'),n:d.n})))}</div></section></div>`;
}
function questions(){
 return `<section class="questions"><div class="row wrap"><h2>Por pergunta</h2><select id="area" aria-label="Filtrar área"><option value="">Todas as áreas</option>${Object.keys(areas).filter(k=>k!=='c').map(k=>'<option value="'+k+'" '+(segment===k?'selected':'')+'>'+areas[k]+'</option>').join('')}</select></div>
 <p class="muted">O percentual mostra a soma de Bom e Ótimo. Toque na pergunta para ver a distribuição.</p>${legend()}
 ${sections().filter(x=>!segment||x.key===segment).map(x=>'<h3>'+x.short+'</h3>'+rows().filter(y=>y.key===x.key).map(y=>rating(y,true)).join('')).join('')||'<p>Dados insuficientes para esta área e estes filtros.</p>'}
 <p class="muted foot">Inclusão requer pelo menos cinco respostas no recorte.</p></section>`;
}
function phones(){
 if(!data.stats.c1)return '<section>Ainda não há respostas sobre celulares neste recorte.</section>';
 return rows().filter(x=>x.key==='c').map(x=>`<section><small>${x.short.toUpperCase()}</small><h2>${x.title}</h2>
 ${bars(x.opts.map((label,i)=>({label,n:x.v[i]})),sum(x.v))}
 ${x.id==='c1'?'':'<p><b>'+pct(x.v[0]+x.v[1],sum(x.v))+'</b> concordam total ou parcialmente.</p>'}</section>`).join('')
}
function qualitative(){
 const notes=topics.notes.filter(n=>!tag||n.tags.includes(tag));
 return `<section><h2>Sugestões e críticas</h2><p>${count(topics.total,'comentário','comentários')} na edição completa.</p>
 ${topics.total?`<div class="themes">${topics.topics.map(t=>`<button class="theme" data-tag="${html(t.label)}" aria-pressed="${t.label===tag}"><span class="row"><b>${html(t.label)}</b><strong>${t.n} · ${pct(t.n,topics.total)}</strong></span><span class="strip"><i style="width:${100*t.n/topics.total}%"></i></span><span class="signals"><span>Pedidos <b>${t.sug}</b></span><span>Críticas <b>${t.crit}</b></span><span>Elogios <b>${t.praise}</b></span></span></button>`).join('')}</div>
 <p class="muted">A classificação é automática. Um comentário pode abordar vários temas ou conter mais de um tipo de opinião. Confira o texto antes de decidir.</p></section>
 <section class="private" id="comments"><div class="row wrap"><h2>Comentários (${notes.length})</h2>
 <select id="tag" aria-label="Filtrar tema"><option value="">Todos os temas</option>${topics.topics.map(t=>'<option '+(t.label===tag?'selected':'')+'>'+html(t.label)+'</option>').join('')}</select></div>
 <p class="muted">Apenas para a gestão. Os textos ficam fora da impressão.</p>
 ${notes.map(n=>'<blockquote>'+html(n.text)+'<div class="muted">'+html(n.tags.join(' · '))+'</div></blockquote>').join('')}`:'<p>Ainda não há comentários.</p>'}</section>`;
}
function manage(){
 return `<section><h2>Participação das famílias</h2><p>Pesquisa ${data.active?'aberta':'fechada'} · ${data.all} participações contabilizadas.</p>
 <div class="share"><img width="150" src="qr.svg" alt="Código QR para as famílias"><div><a href="./" target="_blank">Abrir pesquisa</a> <button id="copy">${icon('copy')}Copiar link</button> <a href="qr.svg" download="Etelvina-2026.svg">Baixar QR</a></div></div>
 <h3>Controle de repetições</h3><p>A pesquisa bloqueia novas participações quando o telefone ou o navegador já foi usado. Famílias na mesma rede podem responder normalmente.</p>
 <p>${data.exceptions} registros liberados com código nesta edição.</p>
 ${data.role==='coordenacao'?'':'<div class="private"><p>Se confirmar que pessoas diferentes usam o mesmo telefone ou navegador, entregue o código apenas ao responsável. Ele libera uma nova participação por 30 minutos e só funciona uma vez.</p><button id="ticket">Gerar código de uso único</button><output id="code"></output><hr><button id="toggle" class="primary">'+(data.active?'Fechar pesquisa':'Abrir pesquisa')+'</button></div>'}
 </section>`
}
const fullPage=()=>['manage','notes'].includes(page);
function navigate(target,area=''){
 page=target;segment=area;tag='';$('actions').open=false;closeFilters();scrollTo(0,0);load();
}
function closeFilters(){
 $('filters').hidden=true;$('filter').setAttribute('aria-expanded','false');
}
function toggleFilters(){
 if(!$('filters').hidden)return closeFilters();
 for(const key of ['grade','shift'])$(key).value=filters[key];
 $('filters').hidden=false;$('filter').setAttribute('aria-expanded','true');
}
function render(preserve=false){
 const full=fullPage(),selected=Object.values(filters).filter(Boolean).length;
 const open=preserve?[...panel.querySelectorAll('details[open]')].map(el=>el.id):[];
 const focused=preserve?document.activeElement.closest('details')?.id:null;
 $('filter').hidden=full;$('filter').classList.toggle('selected',!!selected);
 $('filter').innerHTML=icon('sliders')+'Filtros'+(selected?' ('+selected+')':'');
 $('status').hidden=false;$('status').textContent=data.active?'Aberta':'Fechada';$('status').classList.toggle('closed',!data.active);
 let time=new Date().toLocaleTimeString('pt-BR',{timeZone:'America/Manaus',hour:'2-digit',minute:'2-digit'});
 const slice=[filters.grade?filters.grade+'º ano':'',filters.shift].filter(Boolean).join(' · ');
 $('meta').innerHTML=icon('clock')+'<span>'+(full?'Edição completa · ':slice?html(slice)+' · ':'Atualizado às ')+time+'</span>';
 const empty=!full&&!data.total;
 panel.innerHTML=empty?((page==='overview'?progress():'')+'<section><h2>'+(data.all?'Sem respostas neste recorte':'Aguardando a primeira participação')+'</h2><p>'+(data.all?'Experimente outro filtro.':'Os gráficos aparecerão com as respostas das famílias. Acesse Gestão para ver o link e o QR Code.')+'</p></section>'):
 (page==='manage'?progress(true):'')+({overview,questions,phones,notes:qualitative,manage})[page]();
 for(const id of open)if(id&&$(id))$(id).open=true;
 if(focused)$(focused)?.querySelector('summary')?.focus({preventScroll:true});
 panel.querySelectorAll('[data-section]').forEach(b=>b.onclick=()=>navigate('questions',b.dataset.section));
 panel.querySelectorAll('[data-tag]').forEach(b=>b.onclick=()=>{tag=b.dataset.tag===tag?'':b.dataset.tag;render();$('comments').scrollIntoView({block:'start'})});
 if($('area'))$('area').onchange=e=>{segment=e.target.value;render();$('area').focus({preventScroll:true})};
 if($('tag'))$('tag').onchange=e=>{tag=e.target.value;render();$('comments').scrollIntoView({block:'start'});$('tag').focus({preventScroll:true})};
 if($('copy'))$('copy').onclick=async e=>{const button=e.currentTarget,u=new URL('./',location.href).href;try{await navigator.clipboard.writeText(u);button.textContent='Link copiado ✓'}catch{prompt('Copie o link',u)}};
 if($('toggle'))$('toggle').onclick=()=>{if(confirm(data.active?'Encerrar a pesquisa? As respostas parciais serão preservadas e contabilizadas até a última escolha salva. Mesmo que a pesquisa seja reaberta, esses registros ficarão fechados.':'Abrir a pesquisa para novas participações?'))load(data.active?'close':'open')};
 if($('ticket'))$('ticket').onclick=async()=>{let b=$('ticket');b.disabled=true;try{let t=await call({action:'ticket'});if($('code'))$('code').textContent='Código de uso único · '+t.ticket}catch{$('msg').textContent='Falha ao gerar o código.'}finally{b.disabled=false}};
}
async function call(p){let r=await api.rpc('epb26_gestao',{p});if(r.error)throw r.error;return r.data}
function login(){
 seq++;clearInterval(timer);data=topics=null;panel.innerHTML='';$('tools').hidden=$('controls').hidden=$('status').hidden=true;
 $('msg').innerHTML='<section class="login"><div class="mark">'+icon('grid')+'</div><h2>Área da gestão</h2><p>Entre com a conta autorizada da escola para acompanhar a pesquisa.</p><a class="primary" href="/portal/index.html?next=/pesquisa-satisfacao/2026/gestao.html">Entrar no Portal Integro '+icon('right')+'</a></section>';
}
async function load(action='report',quiet=false){
 const rev=++seq;
 nav.forEach(b=>b.setAttribute('aria-pressed',b.dataset.page===page));
 const full=fullPage();
 $('refresh').classList.add('loading');
 if(!quiet){$('msg').textContent='';panel.innerHTML='<section class="loading-card" role="status">Carregando resultados…</section>';$('meta').textContent='';$('filter').hidden=full}
 try{
  let [d,t]=await Promise.all([call({action,...(full?{}:filters)}),page==='notes'?call({action:'themes'}):null]);
  if(seq!==rev)return;data=d;topics=t;
  $('msg').textContent='';$('controls').hidden=$('tools').hidden=false;render(quiet)
 }catch(e){
  if(seq!==rev)return;
  if(e.code==='42501'||e.code==='PGRST301'){login();$('msg').insertAdjacentHTML('afterbegin','<p class="error">Sessão expirada ou perfil sem acesso a esta escola.</p>');return}
  $('msg').innerHTML=(quiet?'Sem atualização. Exibindo os dados anteriores.':'Não foi possível carregar os resultados.')+' <button id="retry">Tentar novamente</button>';
  $('retry').onclick=()=>load()
 }finally{if(seq===rev)$('refresh').classList.remove('loading')}
}
async function boot(){
 if(!window.supabase||!cfg){$('msg').textContent='Falha de conexão. Recarregue a página.';return}
 api=window.supabase.createClient(cfg.url,cfg.anonKey);
 for(const [id,values] of Object.entries({grade:[6,7,8,9],shift:['Matutino','Vespertino','Integral']})){
  for(let v of values)$(id).add(new Option(v+(id==='grade'?'º ano':''),v));
 }
 nav.forEach(b=>b.onclick=()=>navigate(b.dataset.page));
 $('filter').onclick=toggleFilters;
 $('clear').onclick=()=>{filters={grade:'',shift:''};segment='';closeFilters();load()};
 $('apply').onclick=()=>{filters={grade:$('grade').value,shift:$('shift').value};closeFilters();load()};
 $('refresh').onclick=()=>load('report',page==='overview');
 $('print').onclick=()=>{$('actions').open=false;print()};
 $('exit').onclick=async()=>{login();await api.auth.signOut()};
 document.addEventListener('click',e=>{if(!e.target.closest('#actions'))$('actions').open=false});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'){$('actions').open=false;closeFilters()}});
 let collapsed=[];
 window.addEventListener('beforeprint',()=>{collapsed=[...panel.querySelectorAll('details:not([open])')];collapsed.forEach(d=>d.open=true)});
 window.addEventListener('afterprint',()=>collapsed.forEach(d=>d.open=false));
 api.auth.onAuthStateChange(ev=>{if(ev==='SIGNED_OUT')login()});
 if(!(await api.auth.getSession()).data.session)return login();
 await load();if(data)timer=setInterval(()=>{if(!document.hidden&&page==='overview'&&data&&!$('refresh').classList.contains('loading'))load('report',true)},60000)
}
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
boot().catch(login)
