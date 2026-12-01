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
 const revisores={pendente:'Na fila',analisando:'Em análise',duvida:'Aguardando esclarecimento',respondendo:'Preparando resposta',pausado:'Revisão pausada',sem_cota:'Aguardando crédito',conforme:'Conferido',ajuste:'Devolvido para ajuste'};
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
 function situacao(p){
   if(emRevisao(p)){
     const t=p.tramite,dest=destinatarioPendente(t);
     if(dest&&t.estado==='duvida')return 'Aguardando resposta de '+setores[dest];
     if(dest&&t.estado==='respondendo')return setores[dest]+' está respondendo';
     return (revisores[t.estado]||'Em revisão')+' · '+setores[t.responsavel];
   }
   if(p.executando)return fases[p.fase]||'Em execução';
   return estados[p.estado]||p.estado;
 }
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
 Object.assign(eventos,{duvida:'Dúvida da área responsável',esclarecimento:'Resposta da Direção',
   consulta_setor:'Dúvida encaminhada à área técnica',consulta_respondida:'Resposta da área técnica registrada',tramite_retomado:'Revisão retomada',tramite_duvida:'Dúvida na revisão',tramite_resposta:'Esclarecimento da Direção',tramite_ajuste:'Documento devolvido para ajuste',
   tramite_conforme:'Parecer registrado',pronto_direcao:'Documento encaminhado à Direção',vinculo:'Protocolo vinculado'});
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
   const chat=model.sala.filter(s=>s.area===a), all=model.protocolos.filter(p=>p.area===a), run=all.find(p=>p.executando);
   const comments=(model.comentarios||[]).filter(c=>c.area===a);
   const working=comments.filter(c=>['lido','analisando','escrevendo'].includes(c.estado)).map(c=>atendimento[c.estado]+' · protocolo nº '+c.numero);
   const revisoes=model.protocolos.filter(p=>emRevisao(p)&&revisorDe(p.tramite)===a);
   const perguntas=model.protocolos.filter(p=>destinatarioPendente(p.tramite)===a);
   const respostas=perguntas.filter(p=>p.tramite.estado==='respondendo').map(p=>'Respondendo a '+setores[revisorDe(p.tramite)]+' · protocolo nº '+p.numero);
   const analises=revisoes.filter(p=>p.tramite.estado==='analisando').map(p=>'Revisando o protocolo nº '+p.numero);
   const now=[...respostas,...analises,...working,...(run?[fases[run.fase]+' · '+run.titulo]:[]),...chat.map(c=>(c.fase==='redigir'?'Escrevendo na reunião':'Pensando na reunião')+' · '+c.titulo)];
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
    left.append(el('small','#'+String(p.numero).padStart(4,'0')+' · '+nomes[p.area]+' · v'+p.versao),el('strong',p.titulo));
    const c=(model.comentarios||[]).find(c=>c.id===p.id);
    if(c)left.append(el('small',atendimento[c.estado]));
    b.append(left,el('span',situacao(p),'pill '+(emRevisao(p)?'revisao_interna':p.estado)));box.append(b);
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
 function renderTramite(d,p){
   const panel=$('pd-route'),t=d.tramite||p.tramite;
   const revisor=revisorDe(t),dest=destinatarioPendente(t);
   panel.replaceChildren();
   panel.append(el('h3','Tramitação do documento'));
   if(t){
     const texto=t.etapa==='encerrado'?'Tramitação concluída':t.etapa==='direcao'?'Na Direção':t.etapa==='revisao'?'Em revisão por '+setores[revisor]:'Em preparação por '+setores[t.responsavel];
     panel.append(el('strong',texto,'route-current'));
   }else panel.append(el('p','A tramitação desta versão ainda não está disponível.','quiet'));
   const pareceres=d.pareceres||[];
   const actual=pareceres.filter(r=>r.versao===p.versao).sort((a,b)=>a.ordem-b.ordem);
   const legacy=t?.etapa==='encerrado'&&!actual.length&&caminho(p.area).length>1;
   const roteiro=el('ol',null,'route-list');
   [p.area,...(actual.length?[...actual.map(r=>r.revisor),'direcao']:legacy?['direcao']:caminho(p.area))].forEach((key,i)=>{
     const li=el('li',setores[key]);
     if(t&&key===(t.etapa==='revisao'?revisor:t.responsavel)&&t.etapa!=='encerrado'){li.setAttribute('aria-current','step');li.className='current';}
     const passo=actual.find(r=>r.revisor===key);
     if(i===0)li.append(el('small','Origem'));
     else if(passo)li.append(el('small',revisores[passo.estado]||passo.estado));
     roteiro.append(li);
   });panel.append(roteiro);
   if(legacy)panel.append(el('p','A versão arquivada não contém pareceres de revisão interna.','quiet'));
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
     const detalhes=section('Pareceres e revisões ('+pareceres.length+')',body);
     detalhes.open=panel.dataset.openId===p.id;
     detalhes.ontoggle=()=>{if(!detalhes.isConnected)return;panel.dataset.openId=detalhes.open?p.id:'';};
     panel.append(detalhes);
   }
   if(d.vinculos?.length){
     const links=el('div',null,'linked-protocols');links.append(el('strong','Protocolos vinculados'));
     for(const v of d.vinculos){
       const item=el('div');item.append(btn('#'+v.numero+' · '+setores[v.area]+' · '+v.titulo,()=>openDetail(v.id)));
       if(v.relacao)item.append(el('p',v.relacao,'quiet'));
       links.append(item);
     }
     panel.append(links);
   }
   const review=dest==='direcao'&&t?.estado==='duvida'&&atual?.estado==='duvida'?atual:null;
   const prod=p.estado==='aguardando_esclarecimento'?[...(d.historico||[])].filter(m=>m.versao===p.versao&&m.tipo==='duvida').sort((a,b)=>Date.parse(b.criado)-Date.parse(a.criado))[0]:null;
   const pergunta=review?.pergunta||prod?.detalhe,responsavel=review?.revisor||p.area,formulario=$('pd-answer');
   formulario.hidden=!pergunta||!['diretor','integro_admin'].includes(profile.role);
   if(pergunta){
     const token=JSON.stringify([p.id,p.versao,responsavel,pergunta]);
     if(formulario.dataset.pergunta!==token)$('pd-answer-text').value='';
     formulario.dataset.pergunta=token;formulario.dataset.modo=review?'tramite':'producao';
     $('pd-question').textContent='Dúvida de '+setores[responsavel]+' · '+pergunta;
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

 function orientarAcao(){
   const etapa=$('pd-action').value, fechamento=etapa==='finalizado', executar=etapasExecucao.includes(etapa);
   $('pd-note-label').textContent=fechamento?'Resultado da execução':executar?'Registro do início da aplicação':'Comentário ou orientação';
   const nota=$('pd-comment');nota.required=executar;
   nota.placeholder=fechamento?'Descreva o que foi entregue, o resultado e eventuais pendências.':executar?'Informe o que começou a ser feito e quem acompanha.':'';
   $('decision-form-panel').querySelector('button').textContent=fechamento?'Finalizar e emitir release':executar?'Registrar início da aplicação':'Registrar';
 }
 $('pd-action').addEventListener('change',orientarAcao);
 async function openDetail(id,reset=true){
   if(!model)return;
   const p=model.protocolos.find(r=>r.id===id);if(!p)return;
   const seq=++detailSeq;detail=id;
   if(reset){$('pd-answer').hidden=true;$('pd-answer-text').value='';$('pd-route').replaceChildren();$('pd-thread').hidden=true;$('pd-comment').value='';dlg.querySelector('.dialog-error').textContent='';$('pd-content').replaceChildren(el('p','Carregando protocolo…'));$('pd-history').replaceChildren();$('decision-form-panel').hidden=true;}
   $('pd-title').textContent=p.titulo;$('pd-number').textContent='PROTOCOLO '+String(p.numero).padStart(4,'0')+' · VERSÃO '+p.versao;
   $('pd-meta').textContent=nomes[p.area]+' · '+situacao(p);
   if(!dlg.open)dlg.showModal();
   try{
    const [d,despachos]=await Promise.all([rpc('painel_detalhe',{p_id:id}),rpc('painel_despachos',{p_id:id})]);if(seq!==detailSeq||detail!==id||!dlg.open)return;
    detailKey=chave(p);
    renderTramite(d,p);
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
     options.push(['aceito','Aceitar proposta'],['recusado','Recusar proposta'],['revisao','Solicitar revisão']);
     if(p.estado!=='conselho')options.push(['conselho','Enviar para análise do conselho']);}
    if(['diretor','integro_admin'].includes(profile.role)){
     if(p.estado==='aceito')options.push(['em_aplicacao','Registrar início da aplicação']);
     if(p.estado==='em_aplicacao')options.push(['finalizado','Finalizar execução e emitir release']);
    }
    if(['pausado','aguardando_cota'].includes(p.estado))options.push(['retomar','Retomar a etapa']);
    const old=$('pd-action').value;$('pd-action').replaceChildren(...options.map(([k,v])=>new Option(v,k)));if(!reset&&options.some(o=>o[0]===old))$('pd-action').value=old;
    orientarAcao();
    $('decision-form-panel').dataset.version=p.versao;$('decision-form-panel').dataset.state=p.estado;$('decision-form-panel').hidden=false;
    $('pd-history').replaceChildren(...d.historico.map(m=>{const n=el('div',null,'event');n.append(el('strong',eventos[m.tipo]||m.tipo),el('small',' · v'+m.versao+' · '+dt(m.criado)+(m.autor?' · '+m.autor:'')));if(m.detalhe)n.append(el('p',m.detalhe));return n;}));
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
   try{const id=await rpc('painel_abrir',{p_id:mutation,p_area:form.elements.area.value,p_titulo:form.elements.titulo.value,p_pedido:form.elements.pedido.value,p_tema:form.elements.tema.value,p_reuniao:source?.reuniao_id||null,p_tarefa:source?.id||null});
    $('demand-dialog').close();$('protocol-area').value='';$('protocol-status').value='';route('protocolos');await refresh();await openDetail(id);
   }catch(e){form.querySelector('.dialog-error').textContent=e.message;}finally{b.disabled=false;}};
 $('decision-form-panel').onsubmit=async ev=>{ev.preventDefault();const f=ev.currentTarget,b=ev.submitter;b.disabled=true;const id=detail;
   try{
    const etapa=$('pd-action').value,versao=Number(f.dataset.version),texto=$('pd-comment').value;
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
