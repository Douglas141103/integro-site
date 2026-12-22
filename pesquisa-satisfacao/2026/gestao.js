import {areas,qs,scale,colors,$,html,cfg} from './base.js';
const panel=$('panel'),filters=['grade','shift'],nav=[...document.querySelectorAll('nav button')];
let api,data,topics,page='overview',seq=0,segment='',tag='',timer;
const sum=v=>v.reduce((s,n)=>s+n,0),pct=(v,n)=>n?(100*v/n).toLocaleString('pt-BR',{maximumFractionDigits:1})+'%':'—';
const total=v=>sum(v.slice(0,4)),pos=v=>v[2]+v[3],ratio=v=>total(v)?pos(v)/total(v):0;
const aggregate=rows=>rows.reduce((a,row)=>a.map((n,i)=>n+row.v[i]),[0,0,0,0]);
const rows=()=>qs.map(q=>({...q,v:data.stats[q.id]})).filter(q=>q.v);
const sections=()=>Object.keys(areas).filter(k=>k!=='c').map(k=>({key:k,short:areas[k],v:aggregate(rows().filter(x=>x.key===k))})).filter(x=>total(x.v));
const card=(title,n,sub)=>'<section><small>'+title+'</small><strong class="num">'+n+'</strong><span class="sub">'+sub+'</span></section>';
const legend=()=>'<div class="legend">'+scale.map((s,i)=>'<span><i style="background:'+colors[i]+'"></i>'+s+'</span>').join('')+'</div>';
function strip(v){
 return '<div class="strip" aria-label="'+scale.map((x,i)=>x+' '+v[i]).join(', ')+'">'+colors.map((c,i)=>'<i style="width:'+100*v[i]/total(v)+'%;background:'+c+'" title="'+scale[i]+' · '+v[i]+'"></i>').join('')+'</div>'
}
function rating(x,detail=false){
 let n=total(x.v);
 return `<div class="rating"><div class="row"><b>${detail?x.title:x.short} <span class="sub">· ${n} respostas</span></b><strong>${pct(pos(x.v),n)}</strong></div>${strip(x.v)}<div class="legend">${scale.map((s,i)=>'<span><i style="background:'+colors[i]+'"></i>'+s+' <b>'+x.v[i]+'</b> · '+pct(x.v[i],n)+'</span>').join('')}</div></div>`
}
function bars(list,base){
 let max=Math.max(1,...list.map(x=>x.n));
 return list.map(x=>`<div class="line"><div class="row"><span>${html(x.label)}</span><b>${x.n}${base?' · '+pct(x.n,base):''}</b></div><div class="strip"><i style="width:${100*x.n/(base||max)}%"></i></div></div>`).join('')
}
function progress(){
 const a=data.progress;
 if(!a)return '';
 const stops=Object.entries(data.stops||{}).map(([key,n])=>({label:key==='p'?'Professores e inclusão':areas[key],n})).sort((a,b)=>b.n-a.n);
 return `<section class="flow"><h2>Andamento da pesquisa</h2>
 <div class="counts"><div>Iniciadas<b>${a.started}</b></div><div>Concluídas<b>${a.finished}</b></div><div>Em andamento<b>${a.pending}</b></div><div>Parciais encerradas<b>${a.kept}</b></div><div>Sem respostas<b>${a.empty_count}</b></div></div>
 <p class="sub">A identificação registra o início. Enquanto a pesquisa está aberta, as respostas em andamento ficam fora das notas. Ao encerrar, entram apenas os itens respondidos. Cada percentual usa o total de respostas daquele item.</p>
 ${stops.length?'<details><summary>Última área respondida nas participações incompletas</summary>'+bars(stops)+'<p class="sub">Indica onde a pessoa parou. O motivo da interrupção é desconhecido.</p></details>':''}</section>`
}
function overview(){
 let a=sections(),core=a.filter(x=>'gpmls'.includes(x.key)),v=aggregate(core),n=total(v);
 let ranked=rows().filter(x=>'gpmls'.includes(x.key)&&total(x.v)>=5).sort((a,b)=>ratio(b.v)-ratio(a.v));
 let hints=[];
 if(data.total>=5&&ranked.length>=2){
 let hi=ranked[0],lo=ranked.at(-1);
 if(ratio(hi.v)>ratio(lo.v)){
 hints.push('<b>Maior aprovação entre as questões comuns</b><br>'+areas[hi.key]+' · '+hi.short+' recebeu '+pct(pos(hi.v),total(hi.v))+' de Bom ou Ótimo.');
 hints.push('<b>Ponto para investigar</b><br>'+areas[lo.key]+' · '+lo.short+' recebeu '+lo.v[0]+' avaliações Ruim e '+lo.v[1]+' Regular. São '+pct(lo.v[0]+lo.v[1],total(lo.v))+' das respostas ao item.');
 }else hints.push('Os itens comuns têm a mesma proporção de Bom e Ótimo.');
 let split=ranked.filter(x=>x.v[0]/total(x.v)>=.2&&x.v[3]/total(x.v)>=.2);
 if(split.length)hints.push('<b>Opiniões divididas</b><br>Ao menos 20% marcaram Ruim e 20% marcaram Ótimo em '+split.map(x=>x.short).join(', ')+'.');
 let ti=rows().filter(x=>x.key==='t'&&['t3','t4','t5','t6','t7','t8'].includes(x.id)).sort((a,b)=>ratio(a.v)-ratio(b.v));
 if(ti.length>1&&ti.every(x=>total(x.v)>=5)&&ratio(ti[0].v)<ratio(ti.at(-1).v))hints.push('<b>Oficinas</b><br>A aprovação varia de '+pct(pos(ti[0].v),total(ti[0].v))+' em '+ti[0].short+' a '+pct(pos(ti.at(-1).v),total(ti.at(-1).v))+' em '+ti.at(-1).short+'.');
 }else hints.push('A comparação requer ao menos dois itens com cinco respostas cada.');
 let angle=0,gradient=colors.map((c,i)=>{let prev=angle;angle+=100*v[i]/n;return c+' '+prev+'% '+angle+'%'}).join();
 return `<div class="cards">${card('PARTICIPAÇÕES',data.total,'de '+data.all+' no total')}${card('SATISFAÇÃO',pct(pos(v),n),'Bom + Ótimo')}${card('ATENÇÃO',pct(v[1],n),'Regular')}${card('INSATISFAÇÃO',pct(v[0],n),'Ruim')}</div>
 <div class="cols"><section><h2>Avaliação por área</h2><p class="sub">As porcentagens em destaque somam Bom e Ótimo.</p>${a.map(x=>rating(x)).join('')}<p class="sub">Inclusão aparece a partir de cinco respostas. Tempo integral se aplica ao 8º ano.</p></section>
 <div class="stack"><section><h2>Distribuição geral</h2><div class="donut" style="background:conic-gradient(${gradient})"><div><b>${pct(pos(v),n)}</b><span>positivas</span></div></div>
 ${legend()}<p class="sub">${n} avaliações nas 25 questões comuns. Inclusão, tempo integral e celulares são analisados em separado.</p></section>
 <section class="insights"><h2>O que chama atenção</h2>${hints.map(x=>'<p>'+x+'</p>').join('')}<span class="sub">São padrões das respostas recebidas. As causas precisam ser verificadas com as famílias.</span></section></div></div>
 <div class="cols"><section><h2>Participação por ano</h2>${bars([6,7,8,9].map(g=>({label:g+'º ano',n:data.grades[g]||0})),data.total)}</section>
 <section><h2>Última resposta por dia</h2><div class="scroll">${bars(data.days.map(d=>({label:d.day.split('-').reverse().join('/'),n:d.n})))}</div></section></div>`
}
function questions(){
 return `<section><div class="row wrap"><h2>Respostas por pergunta</h2><select id="area" aria-label="Filtrar área"><option value="">Todas as áreas</option>${Object.keys(areas).filter(k=>k!=='c').map(k=>'<option value="'+k+'" '+(segment===k?'selected':'')+'>'+areas[k]+'</option>').join('')}</select></div>
 <p>À direita, a soma de Bom e Ótimo. Abaixo de cada barra, quantidade e percentual por opção.</p>
 ${sections().filter(x=>!segment||x.key===segment).map(x=>'<h3>'+x.short+'</h3>'+rows().filter(y=>y.key===x.key).map(y=>rating(y,true)).join('')).join('')||'<p>Dados insuficientes para esta área e estes filtros.</p>'}
 <p class="sub">A área de inclusão requer no mínimo cinco respostas no recorte selecionado.</p></section>`
}
function phones(){
 if(!data.stats.c1)return '<section>Ainda não há respostas sobre celulares neste recorte.</section>';
 return rows().filter(x=>x.key==='c').map(x=>`<section><small>${x.short.toUpperCase()}</small><h2>${x.title}</h2>
 ${bars(x.opts.map((label,i)=>({label,n:x.v[i]})),sum(x.v))}
 ${x.id==='c1'?'':'<p><b>'+pct(x.v[0]+x.v[1],sum(x.v))+'</b> concordam total ou parcialmente.</p>'}</section>`).join('')
}
function qualitative(){
 const notes=topics.notes.filter(n=>!tag||n.tags.includes(tag));
 return `<section><h2>Sugestões e críticas</h2><p>${topics.total} comentários na edição inteira. A análise automática identifica termos ligados a cada tema e sinais de pedidos, críticas ou elogios. Um texto pode entrar em mais de uma coluna ou tema. Confira o contexto antes de decidir.</p>
 ${topics.total?`<div class="scroll"><table><thead><tr><th>Tema</th><th>Menções</th><th>Pedidos</th><th>Críticas</th><th>Elogios</th></tr></thead><tbody>${topics.topics.map(t=>`<tr><td>${html(t.label)}</td><td><b>${t.n}</b> · ${pct(t.n,topics.total)}</td><td>${t.sug}</td><td>${t.crit}</td><td>${t.praise}</td></tr>`).join('')}</tbody></table></div>
 <h3>Leitura dos comentários</h3><p class="sub">Uso restrito à gestão. Os textos originais são omitidos na impressão.</p>
 <select id="tag" aria-label="Filtrar tema"><option value="">Todos os temas</option>${topics.topics.map(t=>'<option '+(t.label===tag?'selected':'')+'>'+html(t.label)+'</option>').join('')}</select>
 <div class="private">${notes.map(n=>'<blockquote>'+html(n.text)+'<div class="sub">'+html(n.tags.join(' · '))+'</div></blockquote>').join('')}</div>`:'<p>Ainda não há comentários.</p>'}</section>`
}
function manage(){
 return `<section><h2>Participação das famílias</h2><p>Pesquisa ${data.active?'aberta':'fechada'} · ${data.all} participações contabilizadas.</p>
 <div class="row wrap"><img width="142" src="qr.svg" alt="Código QR para as famílias"><div><a href="./" target="_blank">Abrir pesquisa</a> <button id="copy">Copiar link</button> <a href="qr.svg" download="Etelvina-2026.svg">Baixar QR</a></div></div>
 <h3>Controle de repetições</h3><p>Nome completo, telefone e navegador são conferidos no envio. ${data.networks} redes com mais de uma participação identificadas nos últimos 30 dias. O compartilhamento de uma rede não é prova de repetição.</p>
 <p>${data.exceptions} registros liberados com código nesta edição.</p>
 ${data.role==='coordenacao'?'':'<div class="private"><p>Se confirmar um caso de homônimo, telefone ou aparelho compartilhado, entregue o código apenas ao responsável. Ele libera uma nova participação por 30 minutos e só funciona uma vez.</p><button id="ticket">Gerar código de uso único</button><output id="code"></output><hr><button id="toggle" class="primary">'+(data.active?'Fechar pesquisa':'Abrir pesquisa')+'</button></div>'}
 </section>`
}
function render(){
 nav.forEach(b=>b.setAttribute('aria-pressed',b.dataset.page===page));
 const full=['manage','notes'].includes(page);
 document.querySelectorAll('.filters label,#clear').forEach(x=>x.hidden=full);
 $('meta').textContent=(data.active?'Aberta':'Fechada')+' · '+(full?'Edição completa':filters.map(k=>$(k).selectedOptions[0].textContent).join(' / ')+' · '+data.total+' respostas')+' · Atualizado às '+new Date().toLocaleTimeString('pt-BR',{timeZone:'America/Manaus'});
 panel.innerHTML=(page==='overview'||page==='manage'?progress():'')+((!full&&!data.total)?'<section><h2>'+(data.all?'Sem respostas neste recorte':'Aguardando a primeira participação')+'</h2><p>'+(data.all?'Experimente outro filtro.':'Os gráficos aparecerão com as respostas das famílias. Use a aba Participação para acessar o link e o QR Code.')+'</p></section>':({overview,questions,phones,notes:qualitative,manage})[page]());
 if($('area'))$('area').onchange=e=>{segment=e.target.value;render()};
 if($('tag'))$('tag').onchange=e=>{tag=e.target.value;render()};
 if($('copy'))$('copy').onclick=async()=>{let u=new URL('./',location.href).href;try{await navigator.clipboard.writeText(u);$('copy').textContent='Link copiado'}catch{prompt('Copie o link',u)}};
 if($('toggle'))$('toggle').onclick=()=>{if(confirm(data.active?'Encerrar a pesquisa? As respostas parciais serão preservadas e contabilizadas até a última escolha salva. Mesmo que a pesquisa seja reaberta, esses registros ficarão fechados.':'Abrir a pesquisa para novas participações?'))load(data.active?'close':'open')};
 if($('ticket'))$('ticket').onclick=async()=>{let b=$('ticket');b.disabled=true;try{let t=await call({action:'ticket'});if($('code'))$('code').textContent='Código de uso único · '+t.ticket}catch{$('msg').textContent='Falha ao gerar o código.'}finally{b.disabled=false}};
}
async function call(p){let r=await api.rpc('epb26_gestao',{p});if(r.error)throw r.error;return r.data}
function login(){seq++;clearInterval(timer);data=topics=null;panel.innerHTML='';$('tools').hidden=$('controls').hidden=true;$('msg').innerHTML='<section><h2>Área da gestão</h2><p>Entre com a conta autorizada da escola para consultar as respostas.</p><a class="link primary" href="/portal/index.html?next=/pesquisa-satisfacao/2026/gestao.html">Entrar no Portal Integro →</a></section>'}
async function load(action='report'){
 const rev=++seq;$('msg').textContent='Atualizando…';
 const full=['manage','notes'].includes(page);
 if(action!=='report'||page!== 'overview')panel.innerHTML='';
 try{
 const d=await call({action,...(full?{}:Object.fromEntries(filters.map(k=>[k,$(k).value])))});
 const t=page==='notes'?await call({action:'themes'}):null;
 if(seq!==rev)return;data=d;topics=t;
 $('msg').textContent='';$('controls').hidden=$('tools').hidden=false;render()
 }catch(e){if(seq!==rev)return;panel.innerHTML='';if(e.code==='42501'||e.code==='PGRST301'){login();$('msg').insertAdjacentHTML('afterbegin','<p class="error">Sessão expirada ou perfil sem acesso a esta escola.</p>');return}
 $('msg').innerHTML='Não foi possível carregar os resultados. <button id="retry">Tentar novamente</button>';$('retry').onclick=()=>location.reload()}
}
async function boot(){
 if(!window.supabase||!cfg){$('msg').textContent='Falha de conexão. Recarregue a página.';return}
 api=window.supabase.createClient(cfg.url,cfg.anonKey);
 for(const [id,values] of Object.entries({grade:[6,7,8,9],shift:['Matutino','Vespertino','Integral']})){
 for(let v of values)$(id).add(new Option(v+(id==='grade'?'º ano':''),v));$(id).onchange=()=>load()
 }
 nav.forEach(b=>b.onclick=()=>{page=b.dataset.page;tag='';load()});
 $('clear').onclick=()=>{filters.forEach(k=>$(k).value='');segment='';load()};$('refresh').onclick=()=>load();
 $('print').onclick=()=>print();$('exit').onclick=async()=>{login();await api.auth.signOut()};
 api.auth.onAuthStateChange(ev=>{if(ev==='SIGNED_OUT')login()});
 if(!(await api.auth.getSession()).data.session)return login();
 await load();if(data)timer=setInterval(()=>{if(!document.hidden&&page==='overview'&&data)load()},60000)
}
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
boot().catch(login)
