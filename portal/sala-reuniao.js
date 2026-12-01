(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const roomsTable = 'gestao_reunioes';
  const itemsTable = 'gestao_reuniao_itens';
  const institutoId = 'da5d33a5-616a-4abc-8f88-78f5ecb85cd4';
  const authors = { gestao: 'Gestão', ...Painel.nomes };
  const targets = { ...Object.fromEntries(Object.keys(Painel.nomes).map(k => [k,k])), finance: 'financas', tech: 'tecnologia', direction: 'gestao' };
  const states = { pendente: 'Pendente', em_andamento: 'Em andamento', concluida: 'Concluída' };
  const dateTime = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Manaus' });
  let db, profile, rooms = [], items = [], selected = null, revision = 0, busy = false;
  const requestKeys = new Map();

  function element(tag, text, className) {
    const el = document.createElement(tag);
    if (text != null) el.textContent = text;
    if (className) el.className = className;
    return el;
  }
  function notify(text = '', error = false) {
    $('notice').textContent = text;
    $('notice').classList.toggle('error', error);
  }
  function check(response) {
    if (response.error) throw new Error(response.error.message || 'Falha na comunicação com o portal.');
    return response.data;
  }
  function formatDate(value) { return value ? dateTime.format(new Date(value)) : ''; }
  function dateOnly(value) { return value ? value.split('-').reverse().join('/') : ''; }
  const room = () => rooms.find(row => row.id === selected);
  function content(id) {
    const field = $(id);
    if (!field.value.trim()) { field.setCustomValidity('Preencha este campo.'); field.reportValidity(); throw new Error('Preencha o campo indicado.'); }
    return field.value.trim();
  }
  function noticeFailure(error) {
    const msg = error?.message || 'Tente novamente.';
    notify(msg, true);
    const dialog = document.querySelector('dialog[open] .dialog-error');
    if (dialog) dialog.textContent = msg;
  }
  async function action(button, fn) {
    if (busy) return;
    busy = true;
    button.disabled = true;
    try { notify(); await fn(); } catch (e) { noticeFailure(e); }
    finally { busy = false; button.disabled = false; }
  }
  function onForm(id, fn) {
    $(id).addEventListener('submit', event => {
      event.preventDefault();
      void action(event.submitter || $(id).querySelector('button:last-child'), fn);
    });
  }
  function renderHistory() {
    const nodes = rooms.map(r => {
      const b = element('button', r.titulo, 'history-row');
      b.type = 'button';
      b.setAttribute('aria-current', String(r.id === selected));
      b.append(element('small', (r.status === 'aberta' ? 'Aberta' : 'Encerrada') + ' · ' + formatDate(r.created_at)));
      b.onclick = () => { if (!busy && r.id !== selected) void openRoom(r.id).catch(noticeFailure); };
      return b;
    });
    $('history').replaceChildren(...(nodes.length ? nodes : [element('p', 'Nenhuma reunião registrada.', 'quiet')]));
  }
  function sectionList(id, rows, empty, make) {
    $(id).replaceChildren(...(rows.length ? rows.map(make) : [element('p', empty, 'quiet')]));
  }
  function entry(title, value, timestamp, extra = '') {
    const el = element('div', null, 'record');
    const meta = element('div', null, 'meta');
    meta.append(element('strong', title));
    if (timestamp) meta.append(element('time', formatDate(timestamp)));
    if (extra) meta.append(element('span', extra, 'status-pill'));
    el.append(meta, SalaEditor.render(value));
    return el;
  }
  function fileButton(label,fn) {
    const b=element('button',label,'plain file-action'); b.type='button';
    b.onclick=async()=>{b.disabled=true;try{await fn();}catch(e){noticeFailure(e);}finally{b.disabled=false;}};
    return b;
  }
  function attachment(item,print=false) {
    const name=item.anexo?.nome || 'Documento.pdf';
    if(print) return element('p','Anexo · '+name,'attachment-name');
    return fileButton('Baixar anexo · '+name,async()=>{
      const data=check(await db.from('gestao_reuniao_pdfs').select('pdf_base64').eq('id',item.anexo_id).eq('reuniao_id',item.reuniao_id).single());
      const bytes=Uint8Array.from(atob(data.pdf_base64),ch=>ch.charCodeAt(0));
      SalaPDF.download(new Blob([bytes],{type:'application/pdf'}),name);
    });
  }
  function replyDownload(item) {
    const title=room().titulo;
    return fileButton('Baixar resposta em PDF',()=>SalaPDF.exportReply(authors[item.autor_resultado] || 'Gestão',title,formatDate(item.resultado_em),item.resultado,item.autor_resultado));
  }
  function protocolLinks(item, print=false) {
    const list=element('div',null,'meeting-protocol-links');
    for (const doc of item.protocolos_abertos || []) {
      const label='Abrir protocolo nº '+String(doc.numero).padStart(4,'0')+' · '+doc.titulo;
      const link=element(print?'span':'a',print?label.replace('Abrir protocolo','Protocolo'):label);
      if (!print) link.href='./sala-reuniao.html?protocolo='+encodeURIComponent(doc.id)+'#documentos';
      list.append(link);
    }
    return list;
  }
  function conversationEntry(m, print=false) {
    const node=entry(m.title,m.text,m.at,m.status);
    if(m.item.anexo_id && !m.reply) node.append(attachment(m.item,print));
    if(m.item.protocolos_abertos?.length && (m.item.tipo==='mensagem' || m.reply)) node.append(protocolLinks(m.item,print));
    if(m.reply && !print) node.append(replyDownload(m.item));
    return node;
  }
  function taskCard(item) {
    const el = entry(authors[item.responsavel] || 'Gestão', item.texto, item.created_at, states[item.status] || 'Pendente');
    if (item.prazo) el.append(element('p', 'Prazo · ' + dateOnly(item.prazo), 'quiet'));
    if (item.anexo_id) el.append(attachment(item));
    if (item.resultado) {
      const result=element('div',null,'result');
      result.append(element('strong',authors[item.autor_resultado] || 'Resultado registrado'),SalaEditor.render(item.resultado),replyDownload(item));
      el.append(result);
    }
    if (item.responsavel === 'gestao') {
      const label = element('label', 'Situação', 'task-control');
      const input = element('select');
      Object.entries(states).forEach(([key, value]) => input.add(new Option(value, key)));
      input.value = item.status;
      input.onchange = () => { void action(input, async () => {
        try {
          check(await db.from(itemsTable).update({ status: input.value }).eq('id', item.id).eq('status', item.status).select('id').single());
          await refreshItems();
          notify('Situação da tarefa atualizada.');
        } catch (e) { input.value = item.status; throw e; }
      }); };
      label.append(input); el.append(label);
    } else if (item.status === 'pendente') {
      const bar = element('div', null, 'task-buttons');
      const b = element('button', 'Processar tarefa', 'plain');
      b.onclick = () => { void action(b, async () => { notify('Solicitando processamento…'); const message = await runAgent(item.id); await refreshItems(); notify(message); }); };
      const copy = element('button', 'Copiar para o ChatGPT', 'plain');
      copy.onclick = async () => {
        const prompt = [authors[item.responsavel]+', atenda esta tarefa da Gestão do Instituto Integro.', 'Reunião: '+room().titulo, 'Tarefa: '+item.texto, item.prazo ? 'Prazo: '+dateOnly(item.prazo) : '', 'ID da tarefa: '+item.id].filter(Boolean).join('\n');
        try { await navigator.clipboard.writeText(prompt); notify('Tarefa copiada. Cole o pedido na conversa do Instituto no ChatGPT.'); }
        catch { const field = element('textarea',null,'copy-field'); field.value=prompt; field.readOnly=true; field.setAttribute('aria-label','Pedido para copiar ao ChatGPT'); el.append(field); field.select(); notify('Selecione e copie o pedido exibido na tarefa.'); }
      };
      bar.append(b,copy); el.append(bar);
    }
    if(item.protocolos_abertos?.length) el.append(protocolLinks(item));
    else if(Object.hasOwn(Painel.nomes,item.responsavel)){
      const protocol=element('button','Abrir protocolo desta tarefa','plain file-action');protocol.type='button';
      protocol.onclick=()=>Painel.demand(item.responsavel,item);el.append(protocol);
    }
    return el;
  }
  function messages() {
    const stream = [];
    for (const item of items) {
      if (item.tipo === 'mensagem') stream.push({ item, title: authors[item.autor] || 'Gestão', text: item.texto, at: item.created_at });
      if (item.tipo === 'tarefa' && item.responsavel && item.responsavel !== 'gestao') {
        stream.push({ item, title: 'Gestão para ' + authors[item.responsavel], text: item.texto, at: item.created_at, status: states[item.status] });
        if (item.resultado) stream.push({ item, reply:true, title: authors[item.autor_resultado] || 'Resultado registrado', text: item.resultado, at: item.resultado_em, order: item.resultado_em || item.created_at });
      }
    }
    return stream.sort((a,b) => Date.parse(a.order||a.at) - Date.parse(b.order||b.at));
  }
  function renderRoom() {
    const r = room();
    if (!r) return;
    const closed = r.status === 'encerrada';
    $('meeting-title').textContent = r.titulo;
    $('president').textContent = r.created_by === profile.id ? 'Reunião aberta por '+(profile.full_name || 'você') : '';
    $('meeting-state').textContent = closed ? 'Reunião encerrada' : 'Reunião aberta';
    $('meeting-date').textContent = formatDate(r.created_at) + ' · Manaus';
    $('end').hidden = closed;
    ['message-form','agenda-form','decision-form','task-form'].forEach(id => $(id).hidden = closed);
    $('agenda-list').replaceChildren(SalaEditor.render(r.pauta || 'Nenhum assunto registrado.'));
    const wasBottom = $('messages').scrollHeight - $('messages').clientHeight - $('messages').scrollTop < 60;
    sectionList('messages', messages(), 'A conversa desta reunião aparecerá aqui.', m => conversationEntry(m));
    if (wasBottom) $('messages').scrollTop = $('messages').scrollHeight;
    sectionList('decision-list', items.filter(i => i.tipo === 'decisao'), 'As decisões aprovadas pela direção aparecerão aqui.', i => entry('Decisão registrada', i.texto, i.created_at));
    sectionList('task-list', items.filter(i => i.tipo === 'tarefa'), 'Nenhuma tarefa atribuída nesta reunião.', taskCard);
    $('welcome').hidden = true; $('room').hidden = false;
  }
  async function refreshItems() {
    const token = ++revision, id = selected;
    if (!id) return;
    async function readItems() {
      const list = [];
      for(let offset=0;;offset+=500){
        const page=check(await db.from(itemsTable).select('*,anexo:gestao_reuniao_pdfs(nome)').eq('reuniao_id',id).order('created_at').order('id').range(offset,offset+499));
        list.push(...page);
        if(token!==revision || page.length<500)return list;
      }
    }
    const [head, list] = await Promise.all([db.from(roomsTable).select('*').eq('id', id).single(),readItems()]);
    if (token !== revision || selected !== id) return;
    const current = check(head);
    rooms = rooms.map(r => r.id === id ? current : r);
    items = list; renderRoom(); renderHistory();
  }
  async function openRoom(id) {
    const prev = selected;
    selected = id; $('room').hidden = true; $('welcome').hidden = true; renderHistory();
    if (prev !== id) {
      ['message-form','agenda-form','decision-form','task-form'].forEach(k => $(k).reset());
      $('file-caption').textContent='Até 2 MB'; $('pdf-clear').hidden=true; $('pdf-scope').hidden=true;
      tab('discussion');
    }
    try { await refreshItems(); } catch (e) { if (selected === id) { selected = null; renderHistory(); } throw e; }
  }
  async function loadRooms() {
    const all = [];
    for (let offset=0;;offset+=100) {
      const rows = check(await db.from(roomsTable).select('*').eq('school_id',profile.school_id).order('created_at',{ascending:false}).order('id').range(offset,offset+99));
      all.push(...rows); if(rows.length < 100) break;
    }
    rooms = all; renderHistory();
  }
  async function addItem(tipo, texto, extra = {}) {
    check(await db.from(itemsTable).insert({reuniao_id:selected,tipo,texto,...extra}));
  }
  function tab(id) {
    for (const b of document.querySelectorAll('[role=tab]')) {
      const active = b.getAttribute('aria-controls') === id;
      b.setAttribute('aria-selected', String(active)); b.tabIndex = active ? 0 : -1;
      $(b.getAttribute('aria-controls')).hidden = !active;
    }
  }
  for (const b of document.querySelectorAll('[role=tab]')) {
    b.onclick = () => tab(b.getAttribute('aria-controls'));
    b.onkeydown = event => {
      const tabs = Array.from(document.querySelectorAll('[role=tab]'));
      const i = tabs.indexOf(b);
      const next = {ArrowLeft:(i+3)%4,ArrowRight:(i+1)%4,Home:0,End:3}[event.key];
      if (next === undefined) return;
      event.preventDefault(); tabs[next].click(); tabs[next].focus();
    };
  }
  async function requestAgent(agent, prompt, due, source) {
    const key = JSON.stringify([selected,agent,prompt,due,source]);
    if (!requestKeys.has(key)) requestKeys.set(key,crypto.randomUUID());
    const params = {p_reuniao:selected,p_agente:agent,p_pedido:prompt,p_chave:requestKeys.get(key)};
    if (due) params.p_prazo = due;
    const id = check(await db.rpc('gestao_solicitar_parecer',params));
    return { key,id };
  }
  async function runAgent(id) {
    try {
      const reply = await db.functions.invoke('gestao-sala-agente',{body:{tarefa_id:id}});
      if (reply.error) {
        let detail;
        try { detail = (await reply.error.context.json()).mensagem; } catch {}
        return detail || 'Tarefa salva. Processamento pendente. Você pode tentar novamente na aba Tarefas.';
      }
      if(reply.data?.estado==='aguardando_cota') $('credit-state').textContent = 'Processamento automático aguardando cota. As tarefas ficam na fila. Para atendimento agora, copie a tarefa e envie pelo ChatGPT.';
      else if(reply.data?.estado==='concluida') $('credit-state').textContent = 'Última solicitação concluída. Cada nova execução depende da disponibilidade de crédito do Instituto.';
      return reply.data?.mensagem || 'Consulte o andamento na aba Tarefas.';
    } catch { return 'Tarefa salva. Verifique a conexão e acompanhe o processamento na aba Tarefas.'; }
  }
  async function delegate(agents,prompt,due,source) {
    notify('Registrando solicitação…');
    const jobs = [];
    for (const a of agents) jobs.push({agent:a,...await requestAgent(a,prompt,due,source)});
    await refreshItems();
    notify('Tarefa registrada. Consultando a disponibilidade dos coordenadores…');
    const results = [];
    for (const j of jobs) results.push(authors[j.agent] + ' — ' + await runAgent(j.id));
    for (const job of jobs) requestKeys.delete(job.key);
    return results.join(' ');
  }
  document.addEventListener('input', e => { if (e.target.setCustomValidity) e.target.setCustomValidity(''); });
  for (const b of document.querySelectorAll('[data-close]')) b.onclick = () => b.closest('dialog').close();
  function openDialog(id) { const d=$(id); d.querySelector('.dialog-error').textContent=''; d.showModal(); }
  $('new').onclick = $('first').onclick = () => { if(!busy) openDialog('create-dialog'); };
  $('end').onclick = () => { if(!busy) openDialog('close-dialog'); };
  onForm('create-form', async () => {
    const r = check(await db.from(roomsTable).insert({school_id:profile.school_id,titulo:content('title'),pauta:$('initial-agenda').value.trim()}).select('*').single());
    rooms.unshift(r); $('create-form').reset(); $('create-dialog').close(); await openRoom(r.id); notify('Reunião aberta.');
  });
  onForm('close-form', async () => {
    check(await db.from(roomsTable).update({status:'encerrada'}).eq('id',selected).eq('status','aberta').select('id').single());
    $('close-dialog').close(); await refreshItems(); notify('Reunião encerrada. A ata está disponível para impressão.');
  });
  onForm('agenda-form', async () => {
    const old = room().pauta, item = content('agenda-text');
    const next = old ? old+'\n'+item : item;
    let q = db.from(roomsTable).update({pauta:next}).eq('id',selected).eq('status','aberta');
    q = old == null ? q.is('pauta', null) : q.eq('pauta', old);
    if (!check(await q.select('id')).length) { await refreshItems(); throw new Error('A pauta mudou em outra sessão. Confira a versão atual e envie novamente.'); }
    $('agenda-form').reset(); await refreshItems(); notify('Assunto adicionado à pauta.');
  });
  onForm('decision-form', async () => { await addItem('decisao',content('decision-text')); $('decision-form').reset(); await refreshItems(); notify('Decisão registrada.'); });
  const format=$('toggle-format');
  format.onclick=()=>{const open=$('message-form').classList.toggle('formatting');format.setAttribute('aria-expanded',String(open));if(!open){$('message-form').querySelector('.edit-preview').hidden=true;$('message-form').querySelector('[aria-pressed]')?.setAttribute('aria-pressed','false');}};
  const upload=$('pdf-upload');
  const drafts=new WeakMap();
  upload.onchange=()=>{$('file-caption').textContent=upload.files[0]?.name||'Até 2 MB';$('pdf-clear').hidden=$('pdf-scope').hidden=!upload.files.length;$('message').setCustomValidity('');};
  $('pdf-clear').onclick=()=>{upload.value='';upload.onchange();};
  onForm('message-form', async () => {
    const file=upload.files[0], to=$('recipient').value;
    const text=file ? ($('message').value.trim() || 'Documento para a reunião.') : content('message');
    const signature=JSON.stringify([selected,to,text]);
    let msg='Mensagem registrada.';
    const controls=[...$('message-form').elements].filter(c=>!c.disabled);
    controls.forEach(c=>{c.disabled=true;});
    try {
      if(file) {
        let draft=drafts.get(file);
        if(!draft) {draft={keys:new Map()};drafts.set(file,draft);}
        if(!draft.pdf) {notify('Preparando o PDF…');draft.pdf=await SalaPDF.read(file);}
        if(!draft.keys.has(signature))draft.keys.set(signature,crypto.randomUUID());
        const doc=draft.pdf;
        const jobs=check(await db.rpc('gestao_enviar_pdf',{p_id:draft.keys.get(signature),p_reuniao:selected,p_nome:doc.nome,p_arquivo:doc.base64,p_trecho:doc.trecho,p_texto:text,p_destino:to}));
        msg='PDF enviado.';
        if(jobs.length) {
          await refreshItems(); notify('PDF enviado. Aguardando os coordenadores…');
          for(const job of jobs) msg+=' '+authors[job.agente]+' — '+await runAgent(job.tarefa_id);
          if(!doc.trecho) msg+=' O arquivo está disponível para download. A leitura automática não encontrou texto acessível.';
        }
      } else if(to==='record') await addItem('mensagem',text);
      else {
        const participantes=to==='todos'?Object.keys(Painel.nomes):to==='both'?['financas','tecnologia']:[targets[to]];
        msg=await delegate(participantes,text,null,'mensagem');
      }
      $('message').value=''; $('message').dispatchEvent(new Event('input')); upload.value=''; upload.onchange();
      await refreshItems(); notify(msg);
    } finally {controls.forEach(c=>{c.disabled=false;});}
  });
  onForm('task-form', async () => {
    const owner=targets[$('owner').value], due=$('due').value||null, text=content('task-text');
    let msg='Tarefa atribuída à direção.';
    if(owner==='gestao') await addItem('tarefa',text,{responsavel:owner,prazo:due,status:'pendente'});
    else msg=await delegate([owner],text,due,'tarefa');
    $('task-form').reset(); await refreshItems(); notify(msg);
  });
  $('minutes').onclick = () => {
    const r=room(), page=$('print'); if(!r)return;
    page.replaceChildren(element('p','INSTITUTO INTEGRO · GESTÃO'),element('h1','Ata de reunião'),element('h2',r.titulo),element('p','Abertura · '+formatDate(r.created_at)+' (Manaus)'),element('p',r.status==='aberta'?'Reunião aberta':'Encerrada · '+formatDate(r.encerrada_em)),element('h2','Pauta'),SalaEditor.render(r.pauta||'Sem assuntos registrados.'));
    function block(title,rows){ page.append(element('h2',title)); if(!rows.length)page.append(element('p','Sem registros.')); else page.append(...rows); }
    block('Conversa',messages().map(m=>conversationEntry(m,true)));
    block('Decisões',items.filter(i=>i.tipo==='decisao').map(i=>entry('Gestão',i.texto,i.created_at)));
    block('Tarefas',items.filter(i=>i.tipo==='tarefa').map(i=>{const el=entry(authors[i.responsavel]||'Gestão',i.texto,i.created_at,states[i.status]); if(i.prazo)el.append(element('p','Prazo · '+dateOnly(i.prazo)));if(i.anexo_id)el.append(attachment(i,true));if(i.resultado)el.append(SalaEditor.render(i.resultado));return el;}));
    window.print();
  };
  async function loadReports() {
    const docs = check(await db.from('gestao_referencias').select('id,titulo,data_corte,nome_pdf').order('data_corte',{ascending:false}).order('titulo'));
    for (const doc of docs) {
      const button = element('button', doc.titulo + ' · PDF', 'plain');
      button.type = 'button';
      button.onclick = async () => {
        button.disabled = true;
        try {
          const row = check(await db.from('gestao_referencias').select('pdf_base64').eq('id',doc.id).single());
          const bytes = Uint8Array.from(atob(row.pdf_base64), ch => ch.charCodeAt(0));
          const url = URL.createObjectURL(new Blob([bytes], {type:'application/pdf'}));
          const link = document.createElement('a');
          link.href = url;
          link.download = doc.nome_pdf;
          document.body.append(link);
          link.click();
          link.remove();
          setTimeout(() => URL.revokeObjectURL(url),60000);
        } catch (error) { noticeFailure(error); }
        finally { button.disabled = false; }
      };
      $('report-list').append(button);
    }
    $('report-library').hidden = docs.length === 0;
  }
  async function boot() {
    const config=window.INTEGRO_SUPABASE;
    if(!config?.url || !config.anonKey || !window.supabase)throw new Error('Não foi possível carregar o portal. Verifique a conexão e recarregue a página.');
    db=window.supabase.createClient(config.url,config.anonKey);
    const session=check(await db.auth.getSession()).session;
    if(!session){ const destino=location.pathname+location.search+location.hash; window.location.replace('./index.html?next='+encodeURIComponent(destino)); return; }
    const {user}=check(await db.auth.getUser());
    profile=check(await db.from('profiles').select('id,full_name,active,school_id,role').eq('id',user.id).single());
    if(!profile.active || !['integro_admin','diretor','coordenacao'].includes(profile.role) || profile.school_id !== institutoId)throw new Error('Esta sala é exclusiva da gestão do Instituto Integro.');
    void db.functions.invoke('gestao-sala-agente',{body:{acao:'situacao'}}).then(({data,error})=>{
      if (!error && data?.mensagem) $('credit-state').textContent=data.mensagem;
    }).catch(()=>{});
    Painel.start(db,profile);
    void window.iniciarAvisosAndroid?.(db).catch(()=>{});
    await loadRooms(); $('workspace').hidden=false; $('coordinators').hidden=false; $('new').disabled=false; notify();
    void loadReports().catch(noticeFailure);
    const requested = new URLSearchParams(location.search).get('reuniao');
    if (rooms.length) await openRoom(rooms.find(r => r.id === requested)?.id || rooms[0].id);
    setInterval(async()=>{if(!document.hidden&&!busy&&selected){try{await refreshItems();}catch(e){noticeFailure(e);}}},30000);
  }
  for(const id of ['message','agenda-text','decision-text','task-text','initial-agenda']) SalaEditor.install($(id));
  boot().catch(noticeFailure);
})();
