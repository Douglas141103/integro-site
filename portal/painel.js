(() => {
 'use strict';
 const $=id=>document.getElementById(id);
 const nomes={
   financas:'Finanças e Investimentos',tecnologia:'Tecnologia e Desenvolvimento',
   juridico:'Apoio Jurídico e Governança',qualidade:'Qualidade e Melhoria Contínua',
   pedagogico:'Coordenação Pedagógica',secretaria_geral:'Secretaria-Geral'
 };
 const escopos={
   financas:'Caixa, orçamento, risco, liquidez e alternativas de investimento.',
   tecnologia:'Sistemas e produtos digitais, desenvolvimento, operação e testes.',
   juridico:'Contratos, documentação e governança. Prepara subsídios para a análise jurídica profissional.',
   qualidade:'Verifica entregas e evidências, registra falhas e acompanha as correções.',
   pedagogico:'Aprendizagem, acompanhamento dos alunos e práticas de ensino. Vinculada diretamente à Direção.',
   secretaria_geral:'Acompanha prazos, dependências entre as áreas e documentos que seguem para decisão da Direção.'
 };
 const setores={...nomes,direcao:'Direção'};
 const revisores={pendente:'Na fila',analisando:'Em análise',duvida:'Aguardando esclarecimento',respondendo:'Preparando resposta',pausado:'Revisão pausada',sem_cota:'Aguardando crédito',conforme:'Conferido',superado:'Encerrado pela devolução',ajuste:'Devolvido para ajuste'};
 function caminho(a){
   if(a==='pedagogico'||a==='secretaria_geral')return ['direcao'];
   if(a==='qualidade')return ['secretaria_geral','direcao'];
   if(a==='juridico')return ['qualidade','secretaria_geral','direcao'];
   return ['qualidade','juridico','secretaria_geral','direcao'];
 }
 function pronto(p){return ['entregue','conselho'].includes(p.estado)&&p.tramite?.pode_decidir===true;}
 function emRevisao(p){return p.tramite?.etapa==='revisao';}
 function duvida(p){return p.estado==='aguardando_esclarecimento'||['duvida','respondendo'].includes(p.tramite?.estado);}
 function destinatarioPendente(t){
   if(!t||t.etapa!=='revisao')return null;
   if(['duvida','respondendo'].includes(t.estado))return t.destinatario||(Object.hasOwn(t,'destinatario')?null:'direcao');
   if(['sem_cota','pausado'].includes(t.estado)&&t.destinatario===t.responsavel&&t.responsavel!==t.revisor)return t.destinatario;
   return null;
 }
 function revisorDe(t){return t?.revisor||t?.responsavel;}
 function situacaoTecnica(p,fila=p.tramite?.execucao){
   if(!fila||!['aceito','em_aplicacao','finalizado'].includes(p.estado))return null;
   if(p.estado==='finalizado'||fila.estado==='concluido')return {titulo:'Execução encerrada',passo:'Consultar o registro da conclusão.'};
   if(fila.estado==='fora_escopo')return {titulo:'Triagem encerrada',passo:'Consultar o encaminhamento da triagem.'};
   if(fila.estado==='aguardando_insumo')return {titulo:'Aguardando insumo',passo:fila.dependencia||'Consultar a informação solicitada na execução técnica.'};
   const triagem=fila.estado==='triagem';
   if(!triagem&&!['pronto','executando'].includes(fila.estado))return null;
   if(fila.em_atendimento===true)return {
     titulo:triagem?'Em triagem técnica':'Em atendimento pelo executor',
     passo:triagem?'O executor está conferindo o escopo aprovado.':'O executor está aplicando ou verificando o trabalho autorizado.',
     ativo:true
   };
   return {titulo:triagem?'Aguardando triagem técnica':'Aguardando executor',passo:triagem?'Aguardar um executor para conferir o escopo aprovado.':'Aguardar um executor para continuar a aplicação.'};
 }
 const acoesExecucao={iniciar:'Início da execução',progresso:'Entrega parcial',aguardar:'Dependência registrada',insumo:'Informação recebida',liberar:'Trabalho devolvido à fila',fora_escopo:'Encaminhamento da triagem',concluir:'Release técnico'};
 function encaminhamento(p){
   const t=p.tramite,autor=nomes[p.area];
   if(p.estado==='aguardando_esclarecimento')return ['Direção','Responder à dúvida para '+autor+' continuar a produção.'];
   if(emRevisao(p)){
     const dest=destinatarioPendente(t),revisor=setores[revisorDe(t)],comQuem=setores[dest||revisorDe(t)];
     if(t.estado==='sem_cota')return [comQuem,'Aguardar crédito para retomar '+(dest?'a resposta.':'a revisão.')];
     if(t.estado==='pausado')return [comQuem,'Retomar '+(dest?'a resposta interrompida.':'a revisão interrompida.')];
     if(dest)return [comQuem,(t.estado==='respondendo'?'Concluir a resposta':'Responder à dúvida')+' e devolver a '+revisor+' para continuar a revisão.'];
     return [comQuem,t.estado==='analisando'?'Concluir o parecer sobre esta versão.':'Analisar a versão e registrar o parecer.'];
   }
   if(p.estado==='conselho')return ['Conselho','Aguardar análise do Conselho e registrar a deliberação.'];
   if(p.estado==='entregue'&&t?.pode_decidir)return ['Direção','Analisar a proposta e registrar a decisão.'];
   if(p.estado==='entregue')return ['Em verificação','Consultar a tramitação desta versão.'];
   if(p.estado==='recusado'||p.estado==='finalizado')return ['Encerrado',estados[p.estado]+'. Nenhuma ação pendente.'];
   const tecnica=situacaoTecnica(p);
   if(tecnica)return [tecnica.titulo,tecnica.passo];
   if(p.estado==='aceito')return ['Direção','Registrar o início da aplicação.'];
   if(p.estado==='em_aplicacao')return ['Sem atendimento técnico confirmado','Registrar o resultado da aplicação.'];
   if(p.estado==='pausado'||p.estado==='aguardando_cota')return [autor,p.estado==='pausado'?'Retomar a etapa interrompida.':'Aguardar crédito para continuar a redação.'];
   return [autor||'Área de origem',p.fase==='redigir'?'Redigir a versão '+p.versao+' para conferência.':p.fase==='revisar'?'Conferir e entregar a versão '+p.versao+'.':p.fase==='pesquisar'?'Pesquisar os fundamentos do documento.':'Preparar o plano de trabalho.'];
 }
 function situacao(p){const [comQuem,proximo]=encaminhamento(p);return comQuem+' · '+proximo;}
 function corresponde(p,s){
   if(!s)return true;
   if(s==='entregue')return p.estado==='entregue'&&pronto(p);
   if(s==='duvida')return duvida(p);
   if(s==='revisao_interna')return emRevisao(p);
   if(s==='interrompido')return ['pausado','aguardando_cota'].includes(p.estado)||['sem_cota','pausado'].includes(p.tramite?.estado);
   return p.estado===s;
 }
 const fases={planejar:'Pensando no pedido',pesquisar:'Pesquisando na internet',redigir:'Escrevendo',revisar:'Revisando a proposta',finalizado:'Finalizado'};
 const estados={aguardando_esclarecimento:'Aguardando esclarecimento',producao:'Em produção',entregue:'Aguardando decisão',conselho:'Em análise do conselho',aceito:'Aceito',em_aplicacao:'Em aplicação',finalizado:'Finalizado',recusado:'Recusado',pausado:'Pausado',aguardando_cota:'Aguardando crédito'};
 const eventos={aberto:'Demanda registrada',planejar:'Planejamento concluído',pesquisar:'Pesquisa concluída',redigir:'Rascunho concluído',entregue:'PDF revisado entregue',comentario:'Comentário',revisao:'Revisão solicitada',retomar:'Trabalho retomado',...estados,};
 Object.assign(eventos,{orientacao_complementar:'Tabela de correções da versão',parecer_juridico:'Parecer jurídico',parecer_anterior:'Parecer anterior',encaminhamento_institucional:'Encaminhamento institucional',revisao_encaminhada:'Devolução à autoria',pendencia_documental:'Pendência documental registrada',pendencia_esclarecida:'Pendência documental esclarecida',desmembramento_pedagogico:'Parte pedagógica vinculada a outro protocolo',duvida:'Dúvida da área responsável',esclarecimento:'Resposta da Direção',
   consulta_setor:'Dúvida encaminhada à área técnica',consulta_respondida:'Resposta da área técnica registrada',retorno_autoria:'Nova versão aberta pela devolução à autoria',tramite_retomado:'Revisão retomada',tramite_duvida:'Dúvida na revisão',tramite_resposta:'Esclarecimento da Direção',tramite_ajuste:'Documento devolvido para ajuste',
   tramite_conforme:'Parecer registrado',pronto_direcao:'Documento encaminhado à Direção',vinculo:'Protocolo vinculado'});
 for(const [k,v] of Object.entries(acoesExecucao))eventos['execucao_'+k]=v;
 Object.assign(eventos,{inicio_tecnico:'Aplicação técnica iniciada',release_tecnico:'Release técnico emitido',insumo_execucao:'Informação recebida pela execução'});
 eventos.entregue='PDF revisado entregue';eventos.revisao_coordenacao='Coordenação abriu uma nova versão';
 eventos.resposta_comentario='Coordenação respondeu ao comentário';
 const atendimento={recebido:'Recebido · aguardando leitura',lido:'Lido pela coordenação',analisando:'Analisando o comentário',escrevendo:'Escrevendo a resposta',respondido:'Respondido',pausado:'Atendimento pausado',sem_cota:'Aguardando crédito'};
 const hour=v=>new Intl.DateTimeFormat('pt-BR',{hour:'2-digit',minute:'2-digit',second:'2-digit',timeZone:'America/Manaus'}).format(new Date(v));
 function chave(p){return JSON.stringify([p.estado,p.fase,p.versao,p.atualizado,p.executando,p.comentarios_chave,p.tramite]);}
 const cores=['#327458','#ac803c','#66859a','#756183'],categorias=['Respostas','Propostas','Revisões','Pareceres'];
 const dt=v=>new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short',timeZone:'America/Manaus'}).format(new Date(v));
 const usd=v=>'US$ '+Number(v).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:4});
 const el=(tag,txt,cls)=>{const n=document.createElement(tag);if(txt!=null)n.textContent=txt;if(cls)n.className=cls;return n;};
 const btn=(label,fn,cls='plain')=>{const b=el('button',label,cls);b.type='button';b.onclick=fn;return b;};
 let db,profile,model,view='inicio',area='financas',detail=null,detailKey='',detailSeq=0,latest='',loading=false,source=null,mutation=null;
 const form=$('demand-form'), dlg=$('protocol-dialog');
 async function rpc(name,params={}){const r=await db.rpc(name,params);if(r.error)throw Error(r.error.message||'Falha na comunicação.');return r.data;}
 function status(t){$('panel-note').textContent=t||'';}
 function route(v,write=true){
   view=['inicio','salas','protocolos','reunioes'].includes(v)?v:'inicio';
   ['inicio','salas','protocolos','reunioes'].forEach(k=>{$('view-'+k).hidden=k!==view;});
   document.querySelectorAll('[data-view]').forEach(b=>{if(b.dataset.view===view)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});
   if(write) history.replaceState(null,'','#'+view+(view==='salas'?'-'+area:''));
   if(model)render();
   if(view==='salas'&&$('work-memory').open)void carregarMemoria();
 }
 function choose(a){if(area!==a){$('work-memory').open=false;$('work-lessons').replaceChildren();}area=a;route('salas');}
 function stateFor(a){
   const chat=model.sala.filter(s=>s.area===a), all=model.protocolos.filter(p=>p.area===a), run=all.find(p=>p.estado==='producao'&&p.executando);
   const comments=(model.comentarios||[]).filter(c=>c.area===a);
   const working=comments.filter(c=>['lido','analisando','escrevendo'].includes(c.estado)).map(c=>atendimento[c.estado]+' · protocolo nº '+c.numero);
   const revisoes=model.protocolos.filter(p=>emRevisao(p)&&revisorDe(p.tramite)===a);
   const perguntas=model.protocolos.filter(p=>destinatarioPendente(p.tramite)===a);
   const respostas=perguntas.filter(p=>p.tramite.estado==='respondendo').map(p=>'Respondendo a '+setores[revisorDe(p.tramite)]+' · protocolo nº '+p.numero);
   const analises=revisoes.filter(p=>p.tramite.estado==='analisando').map(p=>'Revisando o protocolo nº '+p.numero);
   const abertas=all.filter(p=>['aceito','em_aplicacao'].includes(p.estado)).map(p=>({p,tecnica:situacaoTecnica(p)}));
   const aplicacoes=abertas.filter(({tecnica})=>tecnica?.ativo).map(({p,tecnica})=>tecnica.titulo+' · protocolo nº '+p.numero);
   const now=[...aplicacoes,...respostas,...analises,...working,...(run?[fases[run.fase]+' · '+run.titulo]:[]),...chat.map(c=>(c.fase==='redigir'?'Escrevendo na reunião':'Pensando na reunião')+' · '+c.titulo)];
   if(now.length)return {text:now.join(' / '),active:true};
   if(perguntas.length){
     const p=perguntas[0],status=p.tramite.estado==='duvida'?'Dúvida recebida de '+setores[revisorDe(p.tramite)]:situacao(p);
     return {text:status+' · protocolo nº '+p.numero,active:false};
   }
   const consulta=revisoes.find(p=>destinatarioPendente(p.tramite));
   if(consulta)return {text:'Aguardando '+setores[destinatarioPendente(consulta.tramite)]+' · protocolo nº '+consulta.numero,active:false};
   const espera=all.find(p=>p.estado==='aguardando_esclarecimento');
   if(espera)return {text:'Aguardando esclarecimento · protocolo nº '+espera.numero,active:false};
   if(revisoes.length)return {text:situacao(revisoes[0])+' · protocolo nº '+revisoes[0].numero,active:false};
   const pendencias=abertas.filter(({p,tecnica})=>p.estado==='em_aplicacao'||tecnica);
   if(pendencias.length)return {text:pendencias.map(({p,tecnica})=>{
     const motivo=p.tramite?.execucao?.estado==='aguardando_insumo'?p.tramite.execucao.dependencia:null;
     return (tecnica?.titulo||encaminhamento(p)[0])+' · protocolo nº '+p.numero+(motivo?' · '+motivo:'');
   }).join(' / '),active:false};
   const dependencia=all.find(p=>emRevisao(p)||['entregue','conselho'].includes(p.estado));
   if(dependencia)return {text:'Protocolo nº '+dependencia.numero+' · '+situacao(dependencia),active:false};
   if(comments.length)return {text:atendimento[comments[0].estado]+' · protocolo nº '+comments[0].numero,active:false};
   const queue=all.filter(p=>p.estado==='producao').length;
   if(queue)return {text:queue+' '+(queue===1?'trabalho na fila':'trabalhos na fila'),active:false};
   const stopped=all.find(p=>['pausado','aguardando_cota'].includes(p.estado));
   return {text:stopped?estados[stopped.estado]+' · '+stopped.titulo:'Disponível',active:false};
 }
 function meter(){
   const c=model.cota,box=$('usage');box.replaceChildren();
   if(!c){box.append(el('p','Nenhum ciclo de crédito ativo.'));return;}
   const ratio=c.limite>0?Number(c.usado)/Number(c.limite):0, pct=(ratio*100).toLocaleString('pt-BR',{maximumFractionDigits:2})+'%';
   const grid=el('div',null,'usage-grid'), arc=el('div',null,'meter'),canvas=el('canvas');canvas.width=308;canvas.height=174;canvas.setAttribute('aria-hidden','true');arc.append(canvas,el('b',pct));
   const ctx=canvas.getContext('2d');if(ctx){ctx.scale(2,2);ctx.lineWidth=11;
    function stroke(a,b,color){if(b<=a)return;ctx.strokeStyle=color;ctx.beginPath();ctx.arc(77,78,65,Math.PI*(1+a),Math.PI*(1+b));ctx.stroke();}
    const part=Math.min(1,ratio);stroke(0,1,'#e2eae0');stroke(0,part,cores[0]);stroke(part,Math.min(1,part+Number(c.reserva)/Number(c.limite)),cores[1]);}
   const dl=el('dl');for(const [k,v] of [['Uso registrado',c.usado],['Em reserva',c.reserva],['Limite do ciclo',c.limite]]){const row=el('div');row.append(el('dt',k),el('dd',usd(v)));dl.append(row);}
   grid.append(arc,dl);box.append(grid,el('p','Estimativa do Painel e das reuniões · ciclo até '+dt(c.vence)+'.','metric-foot'));
 }
 function producao(){
   const box=$('production');box.replaceChildren();let max=1;const series=model.producao.map(r=>{const counts=[r.respostas,r.propostas,r.revisoes,r.pareceres||0].map(Number);max=Math.max(max,counts.reduce((a,b)=>a+b,0));return {r,counts};});
   for(const {r,counts} of series){const total=counts.reduce((a,b)=>a+b,0),label=el('div',null,'prod-label'),bar=el('div',null,'bar-track');label.append(el('strong',nomes[r.area]),el('span',String(total)));bar.setAttribute('role','img');bar.setAttribute('aria-label',counts.map((n,i)=>n+' '+categorias[i]).join(', '));
    counts.forEach((n,i)=>{const part=el('i');part.style.width=(100*n/max)+'%';part.style.background=cores[i];bar.append(part);});
    box.append(label,bar,el('p',counts.map((n,i)=>n+' '+categorias[i].toLowerCase()).join(' · '),'metric-foot'));}
   const legend=el('div',null,'legend');categorias.forEach((v,i)=>{const t=el('span',v);t.style.setProperty('--color',cores[i]);legend.append(t);});box.append(legend);
 }
 function list(id,rows){
   const box=$(id);box.replaceChildren();
   if(!rows.length){box.append(el('p','Nenhum protocolo nesta seleção.','quiet'));return;}
   for(const p of rows){
    const b=btn('',()=>openDetail(p.id),'protocol-row'),left=el('span');
    left.append(el('small','#'+String(p.numero).padStart(4,'0')+' · Autoria: '+nomes[p.area]+' · v'+p.versao),el('strong',p.titulo));
    if(['aceito','em_aplicacao'].includes(p.estado))left.append(el('small','Etapa do protocolo: '+estados[p.estado]));
    const c=(model.comentarios||[]).find(c=>c.id===p.id);
    if(c)left.append(el('small',atendimento[c.estado]));
    const [comQuem,proximo]=encaminhamento(p);
    left.append(el('small','Próximo passo: '+proximo));
    b.append(left,el('span','Com quem está: '+comQuem,'pill '+(emRevisao(p)?'revisao_interna':p.estado)));box.append(b);
   }
 }
 function render(){
   const rows=model.protocolos;
   if(view==='inicio'){
    const n=rows.filter(p=>p.estado==='entregue'&&pronto(p)).length;
    $('decision-count').textContent=n===0?'Nenhuma proposta aguarda decisão':n===1?'1 proposta aguarda sua decisão':n+' propostas aguardam sua decisão';
    meter();producao();$('room-cards').replaceChildren();
    const activity=$('panel-activity');activity.replaceChildren();
    for(const e of model.atividade||[]){const b=btn('',()=>openDetail(e.protocolo),'activity-item');b.append(el('strong',eventos[e.tipo]||e.tipo),el('span','#'+e.numero+' · '+e.titulo),el('small',dt(e.criado)));activity.append(b);}
    if(!activity.childElementCount)activity.append(el('p','As movimentações dos protocolos aparecerão aqui.','quiet'));
    for(const a of Object.keys(nomes)){const s=stateFor(a),card=el('article',null,'area-card');card.append(el('h3',nomes[a]),el('p',escopos[a]),el('p',s.text,'state'+(s.active?' active':'')),btn('Abrir sala →',()=>choose(a)));$('room-cards').append(card);}
   }
   if(view==='salas'){
    document.querySelectorAll('[data-area]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.area===area)));
    $('work-name').textContent=nomes[area];$('work-scope').textContent=escopos[area];
    const s=stateFor(area);$('work-status').textContent=s.text;$('work-status').className='state'+(s.active?' active':'');
    list('work-list',rows.filter(p=>p.area===area));
    const revisoes=rows.filter(p=>emRevisao(p)&&revisorDe(p.tramite)===area);
    $('review-inbox').hidden=!revisoes.length;
    if(revisoes.length)list('review-list',revisoes);
    if($('question-inbox')){
      const perguntas=rows.filter(p=>destinatarioPendente(p.tramite)===area);
      $('question-inbox').hidden=!perguntas.length;
      if(perguntas.length)list('question-list',perguntas);
    }
   }
   if(view==='protocolos'){const a=$('protocol-area').value,s=$('protocol-status').value;list('protocol-list',rows.filter(p=>(!a||p.area===a)&&corresponde(p,s)));}
   const active=model.sala.map(s=>nomes[s.area]+' · '+(s.fase==='redigir'?'Escrevendo':'Pensando'));
   const live=$('meeting-live');if(live){live.hidden=!active.length;live.textContent=active.join(' / ');}
 }
 function citations(node,refs){
   if(!refs.length)return;
   const walker=document.createTreeWalker(node,NodeFilter.SHOW_TEXT),nodes=[];while(walker.nextNode())nodes.push(walker.currentNode);
   for(const t of nodes){if(!/\[\d+\]/.test(t.data))continue;
    const f=document.createDocumentFragment();let off=0;
    for(const m of t.data.matchAll(/\[(\d+)\]/g)){f.append(t.data.slice(off,m.index));const ref=refs[Number(m[1])-1];f.append(ref?link(ref,m[0]):m[0]);off=m.index+m[0].length;}f.append(t.data.slice(off));t.replaceWith(f);}
 }
 function link(f,label){let url;try{url=new URL(f.url);}catch{return document.createTextNode(label);}
   if(!['https:','http:'].includes(url.protocol))return document.createTextNode(label);
   const a=el('a',label);a.href=url.href;a.target='_blank';a.rel='noopener noreferrer';return a;}
 function section(label,body){const d=el('details');d.append(el('summary',label),body);return d;}
 function article(text,refs=[]){const n=SalaEditor.render(text);citations(n,refs);return n;}
 function arquivo(p,e,label,original=false,despacho=null){
   return btn(label,async ev=>{
     const b=ev.currentTarget;b.disabled=true;
     try{
       let blob;
       if(despacho&&!original){
         blob=await SalaPDF.formatado({titulo:p.titulo,area:p.area,numero:p.numero,versao:e.versao,fontes:e.fontes,data:dt(e.criado)},e.texto+'\n\n## Identificação do despacho\n'+identificacao(despacho));
       }else if(!e.modelo&&!original){
         const data=new Intl.DateTimeFormat('pt-BR',{dateStyle:'long',timeZone:'America/Manaus'}).format(new Date(e.criado));
         blob=await SalaPDF.formatado({titulo:p.titulo,area:p.area,numero:p.numero,versao:e.versao,fontes:e.fontes,data},e.texto);
       }else{
         const bytes=await rpc('painel_pdf',{p_id:p.id,p_versao:e.versao});
         if(!bytes)throw Error('PDF indisponível.');
         blob=new Blob([Uint8Array.from(atob(bytes),c=>c.charCodeAt(0))],{type:'application/pdf'});
       }
       SalaPDF.download(blob,'Protocolo-'+p.numero+'-v'+e.versao+(original?'-original':'')+'.pdf');
     }catch(err){dlg.querySelector('.dialog-error').textContent=err.message;}finally{b.disabled=false;}
   });
 }
 function renderConversa(d,p,despachos){
   const rows=d.conversa||[],box=$('pd-thread-list');$('pd-thread').hidden=!rows.length;
   if(!rows.length){box.replaceChildren();return;}
   const current=rows.find(c=>c.estado!=='respondido')||rows[0];
   $('pd-thread-status').textContent=nomes[p.area]+' · '+atendimento[current.estado];
   box.replaceChildren(...rows.map(c=>{
     const item=el('article',null,'comment-item');
     item.append(el('strong',c.autor||'Direção'),el('small',' · '+dt(c.recebido)+' · v'+c.versao),article(c.comentario));
     const stages=el('ul',null,'comment-stages');
     for(const [key,label] of [['recebido','Recebido'],['lido','Lido'],['analisando','Em análise'],['escrevendo','Escrevendo'],['respondido','Respondido']]){
       if(c[key])stages.append(el('li',label+' '+hour(c[key])));
     }
     item.append(stages);
     if(c.resposta){const reply=el('div',null,'comment-reply');reply.append(el('strong',nomes[p.area]),article(c.resposta));item.append(reply);}
     else {item.append(el('p',c.erro||atendimento[c.estado],'state'+(['lido','analisando','escrevendo'].includes(c.estado)?' active':'')));
       if(['sem_cota','pausado'].includes(c.estado))item.append(btn('Retomar atendimento',async ev=>{const b=ev.currentTarget;b.disabled=true;
         try{await rpc('painel_comentario_retomar',{p_mov:c.id});await refresh();}catch(e){dlg.querySelector('.dialog-error').textContent=e.message;}finally{b.disabled=false;}}));}
     if(c.ajuste){
       const doc=d.entregas.find(e=>e.versao===c.revisao);
       if(doc)item.append(arquivo(p,doc,'Baixar nova versão · v'+doc.versao+' (PDF)',false,despachos.find(x=>x.tipo==='entregue'&&x.versao===doc.versao)));
       else item.append(el('p',c.revisao?'Nova versão v'+c.revisao+' · '+(estados[p.estado]||'Em preparação'):'Alteração registrada para a próxima versão.','state'));
     }
     return item;
   }));
 }
 const etapasExecucao=['em_aplicacao','finalizado'];
 const setoresDespacho=setores;
 function identificacao(doc){
   return [setoresDespacho[doc.setor],doc.responsavel,'Assinatura institucional '+doc.assinatura,'Registro '+doc.codigo.toUpperCase(),'Movimentação em '+dt(doc.ocorrido)+' · Emitido em '+dt(doc.emitido)+' (Manaus)'].filter(Boolean).join('\n');
 }
 function renderDespachos(p,docs){
   const panel=el('section',null,'dispatches');panel.setAttribute('aria-label','Despachos e execução');
   panel.append(el('h3','Despachos e execução'));
   for(const doc of docs){
     const row=el('article',null,'dispatch');
     const setor=setoresDespacho[doc.setor],codigo=doc.codigo.toUpperCase();
     row.append(el('strong',doc.titulo),el('small',setor+' · '+dt(doc.ocorrido)+' · v'+doc.versao));
     if(doc.tipo==='em_aplicacao'||doc.tipo==='finalizado')row.append(article(doc.texto));
     row.append(el('small','Assinatura institucional · '+doc.assinatura+(doc.responsavel?' · '+doc.responsavel:'')),el('small','Registro '+codigo));
     row.append(btn(doc.tipo==='finalizado'?'Baixar release de execução (PDF)':'Baixar despacho (PDF)',async ev=>{
       const b=ev.currentTarget;b.disabled=true;
       try{
         const corpo='# '+doc.titulo+'\n'+p.titulo+'\n\n'+doc.texto+'\n\n## Identificação do despacho\n'+identificacao(doc);
         const blob=await SalaPDF.formatado({area:doc.setor,numero:p.numero,versao:doc.versao,titulo:doc.titulo,data:dt(doc.emitido)},corpo);
         SalaPDF.download(blob,'Protocolo-'+p.numero+'-'+doc.tipo+'-v'+doc.versao+'-'+codigo+'.pdf');
       }catch(err){dlg.querySelector('.dialog-error').textContent=err.message;}finally{b.disabled=false;}
     }));
     panel.append(row);
   }
   return panel;
 }

 function mostrarCaminho(){
   if(form.elements.operacao_dados?.checked||form.elements.area.value==='secretaria_geral'){
    $('demand-route').textContent='O Jurídico emite o parecer. A Secretaria-Geral libera ou veta a proposta.';return;
   }
   $('demand-route').textContent='Após a entrega, o documento segue para '+caminho(form.elements.area.value).map(k=>setores[k]).join(' › ')+'.';
 }
 let memoriaSeq=0;
 async function carregarMemoria(){
   const seq=++memoriaSeq,aberta=area,box=$('work-lessons');
   box.replaceChildren(el('p','Consultando correções…','quiet'));
   try{
     const rows=await rpc('painel_memoria_area',{p_area:aberta});
     if(seq!==memoriaSeq||aberta!==area)return;
     box.replaceChildren();
     if(!rows.length){box.append(el('p','Esta área ainda não tem correções registradas.','quiet'));return;}
     for(const row of rows){
       const item=el('article',null,'dispatch');
       item.append(el('small','Protocolo nº '+row.numero+' · v'+row.versao+' · '+dt(row.criado)),article(row.correcao),btn('Ver protocolo',()=>openDetail(row.protocolo)));
       box.append(item);
     }
   }catch(e){if(seq===memoriaSeq&&aberta===area)box.textContent=e.message;}
 }
 const respostasPendentes=new Map();
 function pendenciasDocumentais(p,rows){
   const grupo=el('section');
   grupo.append(el('h3','Pendências documentais'),el('p','As respostas ficam no protocolo. A tramitação da versão atual segue independentemente dessas pendências.','quiet'));
   for(const row of rows){
     const item=el('article',null,'comment-item');
     item.append(el('strong',setores[row.area]+' · versão '+row.versao),article(row.pergunta));
     if(row.resposta){
       item.append(el('b','Esclarecimento registrado'),article(row.resposta));
       if(row.respondido)item.append(el('small',dt(row.respondido)));
     }else if(['diretor','integro_admin'].includes(profile.role)){
       const f=el('form'),label=el('label','Esclarecimento da Direção'),input=el('textarea'),send=el('button','Registrar esclarecimento'),erro=el('p',null,'return-error');
       input.id='pendencia-'+row.id;input.rows=2;input.maxLength=2400;input.required=true;label.htmlFor=input.id;
       input.value=respostasPendentes.get(row.id)||'';input.oninput=()=>respostasPendentes.set(row.id,input.value);
       erro.setAttribute('role','alert');f.append(label,input,send,erro);
       f.onsubmit=async e=>{
         e.preventDefault();const texto=input.value.trim();if(!texto){erro.textContent='Informe o esclarecimento.';return;}
         send.disabled=true;
         try{await rpc('painel_esclarecer_pendencia',{p_id:p.id,p_pendencia:row.id,p_texto:texto});respostasPendentes.delete(row.id);
           if(dlg.open&&detail===p.id)await openDetail(p.id,false);}
         catch(ex){erro.textContent=ex.message;}finally{send.disabled=false;}
       };item.append(f);
     }
     grupo.append(item);
   }
   return grupo;
 }
 function renderTramite(d,p){
   const panel=$('pd-route'),t=d.tramite||p.tramite;
   const revisor=revisorDe(t),dest=destinatarioPendente(t);
   panel.replaceChildren();
   const [holder,next]=encaminhamento({...p,tramite:t});
   const summary=el('dl',null,'route-summary');
   for(const [name,value] of [['Com quem está',holder],['Próximo passo',next]]){
     const item=el('div');item.append(el('dt',name),el('dd',value));summary.append(item);
   }
   panel.append(summary);
   const pareceres=d.pareceres||[];
   const actual=pareceres.filter(r=>r.versao===p.versao).sort((a,b)=>a.ordem-b.ordem);
   const path=$('pd-path'),opened=new Set([...path.querySelectorAll('details[open]')].map(v=>v.dataset.chave));
   path.replaceChildren();
   function disclosure(titulo,key,body){
     const node=section(titulo,body);node.dataset.chave=key;node.open=opened.has(key);path.append(node);return node;
   }
   const percurso=el('section',null,'route-record');percurso.append(el('h3','Percurso registrado'));
   const movimentos=new Set(['aberto','entregue','tramite_conforme','tramite_duvida','tramite_ajuste','consulta_setor','consulta_respondida','tramite_resposta','esclarecimento','duvida','revisao','revisao_coordenacao','retorno_autoria','revisao_encaminhada','pendencia_documental','pendencia_esclarecida','desmembramento_pedagogico','pronto_direcao','conselho','aceito','recusado','finalizado','em_aplicacao','tramite_retomado','retomar','pausado']);
   const porVersao=new Map();
   for(const mov of [...(d.historico||[])].reverse()){
     if(!movimentos.has(mov.tipo))continue;
     if(!porVersao.has(mov.versao))porVersao.set(mov.versao,[]);
     porVersao.get(mov.versao).push(mov);
   }
   if(!porVersao.has(p.versao))porVersao.set(p.versao,[]);
   for(const v of [...porVersao.keys()].sort((a,b)=>b-a)){
     const lista=el('ol',null,'route-records');
     for(const mov of porVersao.get(v)){
       const item=el('li');let titulo=eventos[mov.tipo]||mov.tipo;
       if(mov.tipo==='consulta_respondida'||mov.tipo==='tramite_resposta')titulo='Resposta devolvida para revisão';
       if(['tramite_ajuste','revisao','revisao_encaminhada'].includes(mov.tipo))titulo='Devolução para '+nomes[p.area];
       item.append(el('strong',titulo),el('small',dt(mov.criado)));
       if(mov.detalhe){
         const info=mov.detalhe.replace(/\b(financas|tecnologia|juridico|qualidade|secretaria_geral|pedagogico|direcao)\b/g,(v)=>setores[v]);
         if(info.length>240){
           item.append(el('p',info.slice(0,195).trimEnd()+'…'),section('Ler registro completo',article(info)));
         }else item.append(el('p',info));
       }
       lista.append(item);
     }
     const body=lista.childElementCount?lista:el('p','Aguardando o primeiro movimento desta versão.','quiet');
     const row=section('Versão '+v+(v===p.versao?' · atual':''),body);row.dataset.chave='v'+v;
     row.open=opened.has('v'+v)||(!path.dataset.protocolo&&v===p.versao);
     percurso.append(row);
   }
   path.dataset.protocolo=p.id;
   if(d.dependencias_documentais?.length)path.append(pendenciasDocumentais(p,d.dependencias_documentais));
   path.append(percurso);
   if(t&&!['encerrado','direcao'].includes(t.etapa)){
     const prevista=el('ul',null,'planned-stages'),futuras=actual.length?actual.filter(r=>['pendente','duvida','respondendo','analisando','sem_cota','pausado'].includes(r.estado)).map(r=>r.revisor).concat('direcao'):caminho(p.area);
     for(const key of futuras)prevista.append(el('li',setores[key]));
     disclosure('Etapas previstas para a versão '+p.versao,'previstas',prevista);
   }
   const atual=actual.find(r=>r.revisor===revisor);
   const recente=atual?.pergunta?atual:[...actual].reverse().find(r=>r.pergunta);
   function mostrarTroca(box,row){
     const destinatario=row.destinatario||row.resposta_por||(row===atual?dest:null);
     box.append(el('strong','Pergunta de '+setores[row.revisor]+(destinatario?' para '+setores[destinatario]:'')),article(row.pergunta));
     if(row.resposta){
       box.append(el('strong',row.resposta_por?'Resposta de '+setores[row.resposta_por]:'Resposta registrada'),article(row.resposta));
       if(row===atual&&t?.etapa==='revisao'&&['pendente','analisando'].includes(row.estado))box.append(el('p','A resposta voltou para '+setores[row.revisor]+' continuar a revisão.','quiet'));
     }else if(row===atual&&dest)box.append(el('p',situacao({...p,tramite:t}),'state'+(t.estado==='respondendo'?' active':'')));
   }
   if(recente){
     const troca=el('div',null,'comment-item');mostrarTroca(troca,recente);panel.append(troca);
   }
   if(pareceres.length){
     const body=el('div');
     for(const row of [...pareceres].sort((a,b)=>b.versao-a.versao||a.ordem-b.ordem)){
       const item=el('article',null,'dispatch');
       item.append(el('strong',setores[row.revisor]+' · '+(revisores[row.estado]||row.estado)),el('small','Versão '+row.versao+(row.atualizado?' · '+dt(row.atualizado):'')));
       if(row.parecer)item.append(article(row.parecer));
       if(row.pergunta&&row!==recente)mostrarTroca(item,row);
       for(const consulta of row.consultas||[]){
         if(consulta.destinatario===row.destinatario&&consulta.pergunta===row.pergunta&&consulta.resposta===row.resposta)continue;
         const registro=el('div',null,'comment-reply');
         registro.append(el('strong','Consulta a '+setores[consulta.destinatario]),article(consulta.pergunta));
         if(consulta.resposta)registro.append(el('b','Resposta de '+setores[consulta.destinatario]),article(consulta.resposta));
         if(consulta.respondido)registro.append(el('small',dt(consulta.respondido)));
         item.append(registro);
       }
       body.append(item);
     }
     disclosure('Pareceres e revisões ('+pareceres.length+')','pareceres',body);
   }
   if(d.vinculos?.length){
     const links=el('div',null,'linked-protocols');links.append(el('strong','Protocolos vinculados'));
     for(const v of d.vinculos){
       const item=el('div');item.append(btn('#'+v.numero+' · '+setores[v.area]+' · '+v.titulo,()=>openDetail(v.id)));
       if(v.relacao)item.append(el('p',v.relacao,'quiet'));
       links.append(item);
     }
     path.append(links);
   }
   const devolucao=$('pd-return'),retForm=$('pd-return-form');
   devolucao.hidden=!t?.pode_devolver||!['diretor','integro_admin'].includes(profile.role);
   const alvo=p.id+'/'+p.versao;
   if(retForm.dataset.alvo!==alvo){
     devolucao.open=false;retForm.reset();retForm.dataset.alvo=alvo;retForm.dataset.chave='';retForm.querySelector('.return-error').textContent='';
   }
   if(!devolucao.hidden)$('pd-return-info').textContent='A versão '+p.versao+' ficará registrada. '+nomes[p.area]+' receberá o motivo para preparar a versão '+(Number(p.versao)+1)+'.';
   const review=dest==='direcao'&&t?.estado==='duvida'&&atual?.estado==='duvida'?atual:null;
   const prod=p.estado==='aguardando_esclarecimento'?[...(d.historico||[])].filter(m=>m.versao===p.versao&&m.tipo==='duvida').sort((a,b)=>Date.parse(b.criado)-Date.parse(a.criado))[0]:null;
   const pergunta=review?.pergunta||prod?.detalhe,responsavel=review?.revisor||p.area,formulario=$('pd-answer');
   formulario.hidden=!pergunta||!['diretor','integro_admin'].includes(profile.role);
   if(pergunta){
     const token=JSON.stringify([p.id,p.versao,responsavel,pergunta]);
     if(formulario.dataset.pergunta!==token)$('pd-answer-text').value='';
     formulario.dataset.pergunta=token;formulario.dataset.modo=review?'tramite':'producao';
     $('pd-question').textContent=review?'Sua resposta a '+setores[responsavel]:'Pergunta de '+setores[responsavel]+' · '+pergunta;
     if(formulario.hidden&&!review)panel.append(el('p',$('pd-question').textContent));
   }
   if(t?.etapa==='revisao'&&['pausado','sem_cota'].includes(t.estado)&&['diretor','integro_admin'].includes(profile.role)){
     panel.append(btn(dest&&dest!=='direcao'?'Retomar resposta da área':'Retomar revisão',async e=>{
       const b=e.currentTarget;b.disabled=true;
       try{await rpc('painel_tramite_retomar',{p_id:p.id,p_versao:p.versao,p_revisor:revisor});await refresh();}
       catch(err){dlg.querySelector('.dialog-error').textContent=err.message;}finally{b.disabled=false;}
     }));
   }
 }
 $('pd-return-form').onsubmit=async e=>{
   e.preventDefault();const f=e.currentTarget,b=e.submitter,reason=$('pd-return-reason').value.trim(),err=f.querySelector('.return-error');
   try{conferirTamanho(reason,12000);}catch(erro){err.textContent=erro.message;return;}
   if(!reason){err.textContent='Informe o motivo da devolução.';$('pd-return-reason').focus();return;}
   const [id,version]=f.dataset.alvo.split('/');if(detail!==id||$('pd-return').hidden)return;
   if(!f.dataset.chave||f.dataset.motivo!==reason){f.dataset.chave=crypto.randomUUID();f.dataset.motivo=reason;}
   b.disabled=true;err.textContent='';
   try{
     await rpc('painel_devolver_autoria',{p_id:id,p_versao:Number(version),p_motivo:reason,p_chave:f.dataset.chave});
     if(detail===id){$('pd-return').open=false;await refresh();if(dlg.open&&detail===id)await openDetail(id,false);}
   }catch(ex){if(detail===id)err.textContent=ex.message;}finally{b.disabled=false;}
 };
 $('pd-answer').onsubmit=async e=>{
   e.preventDefault();const f=e.currentTarget,b=e.submitter;b.disabled=true;
   const [id,versao,revisor,pergunta]=JSON.parse(f.dataset.pergunta);
   const texto=$('pd-answer-text').value.trim();
   try{
     if(!texto)throw Error('Escreva uma resposta para a coordenação.');
     if(f.dataset.modo==='tramite')await rpc('painel_tramite_responder',{p_id:id,p_versao:versao,p_texto:texto,p_revisor:revisor,p_pergunta:pergunta});
     else await rpc('painel_responder_duvida',{p_id:id,p_versao:versao,p_resposta:texto,p_pergunta:pergunta});
     if(detail===id){$('pd-answer-text').value='';dlg.querySelector('.dialog-error').textContent='';await refresh();await openDetail(id,false);}
   }catch(err){if(detail===id)dlg.querySelector('.dialog-error').textContent=err.message;}finally{b.disabled=false;}
 };

 function limiteDoTexto(etapa){
   return ['comentario','revisao'].includes(etapa)?12000:3000;
 }
 function conferirTamanho(texto,limite){
   if(Array.from(texto).length>limite)throw new Error('O texto ultrapassa '+limite.toLocaleString('pt-BR')+' caracteres. Reduza-o antes de registrar. O conteúdo colado foi preservado.');
 }
 function orientarAcao(){
   const etapa=$('pd-action').value, fechamento=etapa==='finalizado', executar=etapasExecucao.includes(etapa);
   $('pd-note-label').textContent=fechamento?'Resultado da execução':executar?'Registro do início da aplicação':'Comentário ou orientação';
   const nota=$('pd-comment');nota.required=executar;
   if($('pd-comment-limit'))$('pd-comment-limit').textContent='Até '+limiteDoTexto(etapa).toLocaleString('pt-BR')+' caracteres.';
   nota.placeholder=fechamento?'Descreva o que foi entregue, o resultado e eventuais pendências.':executar?'Informe o que começou a ser feito e quem acompanha.':'';
   $('decision-form-panel').querySelector('button').textContent=fechamento?'Finalizar e emitir release':executar?'Registrar início da aplicação':'Registrar';
 }
 $('pd-action').addEventListener('change',orientarAcao);
 async function mostrarExecucao(d,p,seq){
   const painel=$('pd-execucao'),fila=(d.tramite||p.tramite)?.execucao;
   painel.hidden=!fila;
   if(!fila)return;
   const resumo=$('pd-execucao-status'),formulario=$('pd-insumo'),registros=$('pd-execucao-registros'),arquivos=$('pd-execucao-arquivos');
   const tecnica=situacaoTecnica(p,fila);
   resumo.replaceChildren(el('strong',tecnica?.titulo||'Sem atendimento técnico confirmado'));
   if(fila.executor)resumo.append(el('small',(tecnica?.ativo?'Em atendimento por ':'Último atendimento por ')+fila.executor+' · '+dt(fila.atualizado)));
   if(fila.estado==='aguardando_insumo'&&fila.dependencia)resumo.append(el('p',fila.dependencia));
   formulario.hidden=fila.estado!=='aguardando_insumo'||!['diretor','integro_admin'].includes(profile.role)||p.estado==='finalizado';
   const contexto=p.id+'/'+p.versao+'/'+fila.atualizado;
   if(formulario.dataset.contexto!==contexto){
     formulario.dataset.contexto=contexto;delete formulario.dataset.chave;
     $('pd-insumo-texto').value='';formulario.querySelector('[role=alert]').textContent='';
   }
   formulario.onsubmit=async(ev)=>{
     ev.preventDefault();
     const texto=$('pd-insumo-texto').value.trim(),enviar=formulario.querySelector('button'),erro=formulario.querySelector('[role=alert]');
     if(texto.length<3){erro.textContent='Descreva a informação solicitada.';return;}
     if(formulario.dataset.texto!==texto||!formulario.dataset.chave){formulario.dataset.chave=crypto.randomUUID();formulario.dataset.texto=texto;}
     enviar.disabled=true;erro.textContent='';
     try{
       await rpc('painel_informar_insumo',{p_id:p.id,p_versao:p.versao,p_chave:formulario.dataset.chave,p_texto:texto});
       if(dlg.open&&detail===p.id){$('pd-insumo-texto').value='';await refresh();}
     }catch(e){if(detail===p.id)erro.textContent=e.message;}finally{enviar.disabled=false;}
   };
   if(registros.dataset.protocolo!==p.id){
     registros.dataset.protocolo=p.id;registros.replaceChildren(el('p','Consultando registros…'));arquivos.replaceChildren();
   }
   const [historico,anexos]=await Promise.allSettled([rpc('painel_registros_execucao',{p_id:p.id}),rpc('painel_arquivos_execucao',{p_id:p.id})]);
   if(seq!==detailSeq||detail!==p.id||!dlg.open)return;
   registros.replaceChildren();arquivos.replaceChildren();
   if(historico.status==='rejected')registros.append(el('p','Falha ao carregar o andamento. '+historico.reason.message));
   else if(historico.value?.length){
     const itens=el('ol',null,'execution-events');
     for(const r of historico.value){
       const item=el('li');item.append(el('strong',acoesExecucao[r.acao]||r.acao),el('small','v'+r.versao+' · '+dt(r.criado)+' · '+r.executor),el('p',r.relato));
       if(r.evidencia)item.append(el('small','Evidência'),el('p',r.evidencia));
       if(r.dependencia&&r.acao==='aguardar')item.append(el('small','Informação necessária'),el('p',r.dependencia));
       itens.append(item);
     }
     registros.append(el('h4','Andamento e evidências'),itens);
   }
   if(anexos.status==='rejected')arquivos.append(el('p','Falha ao carregar os anexos. '+anexos.reason.message));
   else if(anexos.value?.length){
     arquivos.append(el('h4','Documentos de execução'));
     for(const a of anexos.value){
       arquivos.append(btn(a.nome+' · v'+a.versao+' · '+Math.ceil(a.tamanho/1024)+' KB',async(ev)=>{
         const botao=ev.currentTarget;botao.disabled=true;
         try{
           const base64=await rpc('painel_arquivo_execucao',{p_id:p.id,p_arquivo:a.id});
           if(!base64)throw Error('O PDF está indisponível.');
           const bytes=Uint8Array.from(atob(base64),c=>c.charCodeAt(0));
           SalaPDF.download(new Blob([bytes],{type:'application/pdf'}),a.nome);
         }catch(e){if(detail===p.id)dlg.querySelector('.dialog-error').textContent=e.message;}finally{botao.disabled=false;}
       }));
     }
   }
 }
 async function openDetail(id,reset=true){
   if(!model)return;
   const p=model.protocolos.find(r=>r.id===id);if(!p)return;
   const seq=++detailSeq;detail=id;
   if(reset){$('pd-execucao').hidden=true;$('pd-insumo-texto').value='';$('pd-insumo').removeAttribute('data-chave');$('pd-path').replaceChildren();delete $('pd-path').dataset.protocolo;$('pd-return').hidden=true;$('pd-answer').hidden=true;$('pd-answer-text').value='';$('pd-route').replaceChildren();$('pd-thread').hidden=true;$('pd-comment').value='';dlg.querySelector('.dialog-error').textContent='';$('pd-content').replaceChildren(el('p','Carregando protocolo…'));$('pd-history').replaceChildren();$('decision-form-panel').hidden=true;}
   $('pd-title').textContent=p.titulo;$('pd-number').textContent='PROTOCOLO '+String(p.numero).padStart(4,'0')+' · VERSÃO '+p.versao;
   $('pd-meta').textContent='Autoria: '+nomes[p.area]+(['aceito','em_aplicacao'].includes(p.estado)?' · Etapa do protocolo: '+estados[p.estado]:'');
   if(!dlg.open)dlg.showModal();
   try{
    const [d,despachos]=await Promise.all([rpc('painel_detalhe',{p_id:id}),rpc('painel_despachos',{p_id:id})]);if(seq!==detailSeq||detail!==id||!dlg.open)return;
    detailKey=chave(p);
    renderTramite(d,p);
    void mostrarExecucao(d,p,seq);
    renderConversa(d,p,despachos);
    if(reset&&location.hash==='#comentarios'&&d.conversa?.length)requestAnimationFrame(()=>$('pd-thread').scrollIntoView({block:'start'}));
    const previousOpen=new Set(reset?[]:[...$('pd-content').querySelectorAll('details[open] summary')].map(s=>s.textContent));
    const box=$('pd-content');box.replaceChildren(section('Pedido da direção',article(d.pedido)));
    if(p.erro)box.append(el('p',p.erro,'dialog-error'));
    const refs=d.fontes||[];if(d.plano)box.append(section('Plano de trabalho',article(d.plano)));
    if(d.pesquisa)box.append(section('Pesquisa na internet',article(d.pesquisa,refs)));
    if(d.rascunho)box.append(section('Rascunho da coordenação',article(d.rascunho,refs)));
    if(d.entregas.length){
     const docs=el('div');docs.id='pd-documentos';docs.append(el('h3','Documentos do protocolo'));
     for(const e of d.entregas){const row=el('div',null,'protocol-files');
       const despacho=despachos.find(x=>x.tipo==='entregue'&&x.versao===e.versao);
       row.append(arquivo(p,e,'Baixar proposta em PDF · v'+e.versao,false,despacho));
       if(!e.modelo||despacho)row.append(arquivo(p,e,'Original arquivado · v'+e.versao,true));
       docs.append(row,section('Ler proposta · v'+e.versao,article(e.texto,e.fontes||[])));
     }
     box.prepend(docs);
     if(reset&&location.hash==='#documentos')requestAnimationFrame(()=>docs.scrollIntoView({block:'start'}));
    }
    if(despachos.length)box.prepend(renderDespachos(p,despachos));
    if(refs.length){const ul=el('ol');refs.forEach(f=>{const li=el('li');li.append(link(f,f.titulo));ul.append(li);});box.append(section('Fontes consultadas ('+refs.length+')',ul));}
    box.querySelectorAll('details').forEach(d=>{if(previousOpen.has(d.querySelector('summary').textContent))d.open=true;});
    const options=[['comentario','Comentar e receber resposta']];
    if(pronto({...p,tramite:d.tramite||p.tramite})&&['diretor','integro_admin'].includes(profile.role)){
     options.push(['aceito','Aceitar proposta'],['recusado','Recusar proposta']);
     if(!(d.tramite||p.tramite)?.pode_devolver)options.push(['revisao','Solicitar revisão']);
     if(p.estado!=='conselho')options.push(['conselho','Enviar para análise do conselho']);}
    if(['diretor','integro_admin'].includes(profile.role)){
     if(p.estado==='aceito')options.push(['em_aplicacao','Registrar início da aplicação']);
     if(p.estado==='em_aplicacao')options.push(['finalizado','Finalizar execução e emitir release']);
    }
    if(['pausado','aguardando_cota'].includes(p.estado))options.push(['retomar','Retomar a etapa']);
    const old=$('pd-action').value;$('pd-action').replaceChildren(...options.map(([k,v])=>new Option(v,k)));if(!reset&&options.some(o=>o[0]===old))$('pd-action').value=old;
    orientarAcao();
    $('decision-form-panel').dataset.version=p.versao;$('decision-form-panel').dataset.state=p.estado;$('decision-form-panel').hidden=false;
    $('pd-history').replaceChildren(...d.historico.map(m=>{const n=el('div',null,'event');n.append(el('strong',eventos[m.tipo]||m.tipo),el('small',' · v'+m.versao+' · '+dt(m.criado)+(m.autor?' · '+m.autor:'')));if(m.detalhe)n.append(m.tipo==='orientacao_complementar'?article(m.detalhe):el('p',m.detalhe));return n;}));
   }catch(e){if(seq===detailSeq)dlg.querySelector('.dialog-error').textContent=e.message;}
 }
 async function refresh(){
   if(loading||!db)return;loading=true;try{
    const data=await rpc('painel_resumo');const key=JSON.stringify([data.cota,data.producao,data.protocolos,data.sala,data.atividade,data.comentarios]);
    model=data;if(key!==latest){latest=key;render();}
    if(dlg.open&&detail){const p=data.protocolos.find(x=>x.id===detail);if(p&&detailKey!==chave(p))await openDetail(detail,false);}
    if($('panel-note').dataset.offline){status('');delete $('panel-note').dataset.offline;}
   }catch(e){$('panel-note').dataset.offline='1';status('Não foi possível atualizar o Painel. '+e.message);}finally{loading=false;}
 }
 function demand(a='financas',item=null){
   form.reset();source=item;mutation=crypto.randomUUID();form.elements.area.value=a;form.elements.area.disabled=!!item;form.querySelector('.dialog-error').textContent='';
   mostrarCaminho();
   if(item){form.elements.titulo.value=item.texto.slice(0,120);form.elements.pedido.value=item.texto;}
   $('demand-dialog').showModal();
 }
 form.onsubmit=async ev=>{ev.preventDefault();const b=ev.submitter;b.disabled=true;
   try{const id=await rpc(form.elements.operacao_dados?.checked?'painel_abrir_operacao_dados':'painel_abrir',{p_id:mutation,p_area:form.elements.area.value,p_titulo:form.elements.titulo.value,p_pedido:form.elements.pedido.value,p_tema:form.elements.tema.value,p_reuniao:source?.reuniao_id||null,p_tarefa:source?.id||null});
    $('demand-dialog').close();$('protocol-area').value='';$('protocol-status').value='';route('protocolos');await refresh();await openDetail(id);
   }catch(e){form.querySelector('.dialog-error').textContent=e.message;}finally{b.disabled=false;}};
 $('decision-form-panel').onsubmit=async ev=>{ev.preventDefault();const f=ev.currentTarget,b=ev.submitter;b.disabled=true;const id=detail;
   try{
    const etapa=$('pd-action').value,versao=Number(f.dataset.version),texto=$('pd-comment').value;
    conferirTamanho(texto,limiteDoTexto(etapa));
    if(etapasExecucao.includes(etapa))await rpc('painel_registrar_execucao',{p_id:id,p_versao:versao,p_etapa:etapa,p_relato:texto});
    else await rpc('painel_acao',{p_id:id,p_versao:versao,p_estado:f.dataset.state,p_acao:etapa,p_texto:texto});
    $('pd-comment').value='';dlg.querySelector('.dialog-error').textContent='';await refresh();if(dlg.open)await openDetail(id,false);}
   catch(e){dlg.querySelector('.dialog-error').textContent=e.message;}finally{b.disabled=false;}};
 dlg.addEventListener('close',()=>{detail=null;detailSeq++;detailKey='';});
 function start(client,user){
   db=client;profile=user;
   const choices=Object.entries(nomes);
   const switches=$('area-switch');switches.replaceChildren();
   for(const [k,n] of choices){
     const b=btn(n,()=>choose(k));b.dataset.area=k;switches.append(b);
     $('protocol-area').add(new Option(n,k));form.elements.area.add(new Option(n,k));
     const target=k==='financas'?'finance':k==='tecnologia'?'tech':k;
     $('recipient').add(new Option(n,target));$('owner').add(new Option(n,target));
   }
   $('recipient').add(new Option('Finanças e Tecnologia','both'));
   $('recipient').add(new Option('Todas as áreas (6 destinatários)','todos'));
   $('owner').value='finance';
   form.elements.area.onchange=mostrarCaminho;
   if(form.elements.operacao_dados)form.elements.operacao_dados.onchange=mostrarCaminho;
   $('work-memory').ontoggle=()=>{if($('work-memory').open)void carregarMemoria();};
   $('panel-date').textContent=new Intl.DateTimeFormat('pt-BR',{dateStyle:'long',timeZone:'America/Manaus'}).format(new Date());
   const initial=location.hash.slice(1);if(initial.startsWith('salas-')&&nomes[initial.slice(6)])area=initial.slice(6);
   route(initial.split('-')[0]||(new URLSearchParams(location.search).has('reuniao')?'reunioes':'inicio'),false);
   document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>route(b.dataset.view));document.querySelectorAll('[data-area]').forEach(b=>b.onclick=()=>choose(b.dataset.area));
   $('new-protocol').onclick=()=>demand($('protocol-area').value||area);$('assign').onclick=()=>demand(area);$('open-inbox').onclick=()=>{$('protocol-area').value='';$('protocol-status').value=model?.protocolos.some(p=>p.estado==='entregue'&&pronto(p))?'entregue':'';route('protocolos');};
   $('protocol-status').onchange=$('protocol-area').onchange=()=>model&&render();
   void refresh().then(()=>{const target=new URLSearchParams(location.search).get('protocolo');if(target&&model?.protocolos.some(p=>p.id===target)){route('protocolos',false);void openDetail(target);}});setInterval(()=>{if(!document.hidden)void refresh();},4500);document.addEventListener('visibilitychange',()=>{if(!document.hidden)void refresh();});
 }
 window.Painel={start,demand,refresh,nomes};
})();
