// Histórico financeiro e autorização de ajustes administrativos.
// Este arquivo deve ser carregado depois de financeiro.js.

function modalStatus(message, type = 'error') {
  const box = $('directorModalMessage');
  if (!box) return;
  box.hidden = !message;
  box.className = `status small ${type}`;
  box.textContent = message || '';
}

function openDirectorModal(action) {
  state.directorAction = action;
  modalStatus('');
  $('directorActionForm').reset();
  $('directorEditFields').innerHTML = buildAdministrativeAdjustmentSummary(action.adjustment);
  $('directorModalTitle').textContent = 'Autorizar ajuste administrativo';
  $('directorModalDescription').textContent = 'Confirme as credenciais da Direção para registrar o ajuste no controle interno.';
  $('directorConfirmBtn').textContent = 'Autorizar e registrar';
  $('directorConfirmBtn').className = 'btn primary';
  $('directorReason').placeholder = 'Justificativa do ajuste administrativo.';
  $('directorModal').hidden = false;
}

function closeDirectorModal() {
  state.directorAction = null;
  $('directorModal').hidden = true;
  $('directorEditFields').innerHTML = '';
  modalStatus('');
}

function financeBucketLabel(bucket) {
  const labels = {
    operacoes: 'Contas e operações',
    fundo_caixa: 'Fundo de caixa',
    acionista_1: 'Acionista 1',
    acionista_2: 'Acionista 2',
    acionista_3: 'Acionista 3',
    ajuste_administrativo: 'Ajuste administrativo',
  };
  return labels[bucket] || 'Sem origem/destino';
}

function buildAdministrativeAdjustmentSummary(adjustment = {}) {
  const movementDate = adjustment.movement_date
    ? new Date(`${adjustment.movement_date}T00:00:00`).toLocaleDateString('pt-BR')
    : '—';

  return `
    <div class="full danger-summary">
      <strong>Ajuste administrativo protegido</strong>
      <p>${escapeHtml(adjustment.description || 'Ajuste sem descrição')}</p>
      <p><strong>Valor:</strong> ${money(adjustment.amount)} • <strong>Data:</strong> ${escapeHtml(movementDate)}</p>
      <p><strong>Origem:</strong> ${escapeHtml(financeBucketLabel(adjustment.source_bucket))} • <strong>Destino:</strong> ${escapeHtml(financeBucketLabel(adjustment.destination_bucket))}</p>
      <p class="director-note">Não será criado nenhum registro em Saídas.</p>
    </div>`;
}

async function callFinanceAdminAdjustment(payload) {
  const { data } = await client.auth.getSession();
  const token = data?.session?.access_token;
  if (!token) throw new Error('Sessão expirada. Faça login novamente.');

  const response = await fetch(`${cfg.url}/functions/v1/finance-admin-adjustment`, {
    method: 'POST',
    cache: 'no-store',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });

  const result = await response.json().catch(() => ({}));
  if (!response.ok || result.error) {
    throw new Error(
      result.error?.message ||
      (typeof result.error === 'string' ? result.error : '') ||
      'Não foi possível autorizar o ajuste administrativo.'
    );
  }
  return result;
}

function createFinanceRequestId() {
  if (typeof window.crypto?.randomUUID === 'function') {
    return window.crypto.randomUUID();
  }

  if (typeof window.crypto?.getRandomValues !== 'function') {
    throw new Error('Este navegador não oferece a proteção necessária. Atualize-o para registrar o ajuste.');
  }

  const bytes = new Uint8Array(16);
  window.crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function financeDirection() {
  return ['diretor', 'integro_admin'].includes(state.profile?.role);
}

function financeRecordActions(recordType, record) {
  const tipo = recordType === 'entry' ? 'entrada' : 'despesa';
  return `<button class="linkbtn" type="button" data-finance-history="${tipo}" data-record="${escapeHtml(record.id)}">Histórico e correções</button>`;
}

function showFinanceDialog(title, body) {
  document.getElementById('financeLedgerDialog')?.remove();
  const dialog = document.createElement('dialog');
  dialog.id = 'financeLedgerDialog';
  dialog.innerHTML = `<h2>${escapeHtml(title)}</h2>${body}<p role="status"></p><button type="button" data-close>Fechar</button>`;
  dialog.querySelector('[data-close]').onclick = () => dialog.close();
  dialog.addEventListener('close', () => dialog.remove(), {once:true});
  document.body.append(dialog);
  dialog.showModal();
  return dialog;
}

async function openFinanceHistory(tipo, id) {
  const school = state.school.id;
  const rpc = window.financeOperacoes.rpc;
  const history = await rpc(client,'finance_historico_operacao',{p_escola:school,p_tipo:tipo,p_registro:id});
  const events = history.eventos.map(e => {
    const detail = [e.autor,e.motivo,e.evidencia,e.vinculado && 'Vínculo ' + e.vinculado,e.compensacao_id && 'Compensação ' + e.compensacao_id].filter(Boolean);
    return `<li><strong>${escapeHtml(e.acao)}</strong> · ${escapeHtml(new Date(e.criado).toLocaleString('pt-BR'))}<br>${detail.map(escapeHtml).join(' · ')}</li>`;
  }).join('');
  const actions = [];
  if (financeDirection() && !history.estorno_de) {
    if (!history.arquivado) actions.push(['arquivar','Arquivar sem alterar saldo']);
    if (history.pode_estornar) actions.push(['duplicidade','Compensar duplicidade comprovada'],['estornar','Estornar operação válida']);
  }
  const similar = history.similares.map(c => `<option value="${escapeHtml(c.id)}">${escapeHtml([c.data,c.recibo && 'Recibo ' + c.recibo,money(c.valor),c.descricao].filter(Boolean).join(' · '))}</option>`).join('');
  const form = actions.length ? `<form><label>Ação<select name="acao">${actions.map(([v,l])=>`<option value="${v}">${l}</option>`).join('')}</select></label>
    <label>Motivo<textarea name="motivo" minlength="5" maxlength="1500" required></textarea></label>
    <label>Referência à evidência da conferência<input name="evidencia" minlength="3" maxlength="1200" required></label>
    <label data-link>Identificador do registro válido<input name="vinculo" list="financeSimilar" placeholder="Selecione ou informe o identificador"><datalist id="financeSimilar">${similar}</datalist></label>
    <button class="btn primary" type="submit">Registrar ação</button></form>` : '';
  const dialog = showFinanceDialog('Histórico do lançamento', `<p>Registro ${escapeHtml(id)}</p>${history.estorno_de ? '<p>Compensação do registro ' + escapeHtml(history.estorno_de) + '</p>' : ''}<ul>${events || '<li>Sem eventos de correção.</li>'}</ul>${form}`);
  const el = dialog.querySelector('form');
  if (!el) return;
  const fields = el.elements;
  function selectAction() {
    dialog.querySelector('[data-link]').hidden = fields.acao.value === 'estornar';
    fields.vinculo.required = fields.acao.value === 'duplicidade';
  }
  selectAction();
  fields.acao.onchange = selectAction;
  el.onsubmit = async event => {
    event.preventDefault();
    const action = fields.acao.value;
    const channel = 'correcao/' + tipo + '/' + id + '/' + action;
    const button = el.querySelector('button');
    button.disabled = true;
    try {
      const key = window.financeOperacoes.pending(school,state.user.id,channel);
      const linked = action === 'estornar' ? null : fields.vinculo.value.trim() || null;
      await rpc(client,'finance_retificar_operacao',{p_escola:school,p_tipo:tipo,p_registro:id,p_chave:key,p_acao:action,p_motivo:fields.motivo.value.trim(),p_evidencia:fields.evidencia.value.trim(),p_vinculado:linked});
      window.financeOperacoes.complete(school,state.user.id,channel,key);
      dialog.close();
      showStatus(action === 'arquivar' ? 'Registro arquivado. O saldo foi preservado.' : 'Compensação vinculada ao registro de origem.');
      await reloadAll();
      await window.INTEGRO_FINANCE_RELOAD_CYCLE?.();
    } catch (err) { dialog.querySelector('[role=status]').textContent = err.message; }
    finally { button.disabled = false; }
  };
}

async function openFinanceArchive(tipo) {
  const rows = await window.financeOperacoes.rpc(client,'finance_registros_arquivados',{p_escola:state.school.id,p_tipo:tipo});
  const list = rows.map(r => `<li>${escapeHtml([r.data,r.recibo && 'Recibo ' + r.recibo,money(r.valor),r.descricao,r.classificacao].filter(Boolean).join(' · '))} ${r.origem === 'livro' ? financeRecordActions(tipo === 'entrada' ? 'entry' : 'expense',r) : ''}</li>`).join('');
  showFinanceDialog('Registros arquivados', `<ul>${list || '<li>Nenhum registro arquivado.</li>'}</ul>`);
}

document.addEventListener?.('click', async event => {
  const button = event.target.closest?.('[data-finance-history],[data-finance-archive]');
  if (!button) return;
  try {
    if (button.dataset.financeHistory) await openFinanceHistory(button.dataset.financeHistory,button.dataset.record);
    else await openFinanceArchive(button.dataset.financeArchive);
  } catch (err) { showStatus(err.message,'error'); }
});


async function handleDirectorActionSubmit(event) {
  event.preventDefault();
  if (!state.directorAction) return;

  const action = state.directorAction;
  const director_email = $('directorEmail').value.trim();
  const director_password = $('directorPassword').value;
  const reason = $('directorReason').value.trim();

  if (!director_email || !director_password || !reason) {
    modalStatus('Informe e-mail, senha e justificativa do diretor.', 'error');
    return;
  }

  if (action.mode !== 'admin-adjustment') return;
  $('directorConfirmBtn').disabled = true;
  $('directorConfirmBtn').textContent = 'Processando...';
  modalStatus('Validando credenciais e registrando auditoria...', 'ok');

  // A senha não deve permanecer no campo enquanto a solicitação é processada.
  $('directorPassword').value = '';

  try {
    {
      const cycle = window.INTEGRO_FINANCE_CURRENT_CYCLE;
      await callFinanceAdminAdjustment({
        ...action.adjustment,
        cycle_id: action.adjustment?.cycle_id || cycle?.id || null,
        school_id: action.adjustment?.school_id || cycle?.school_id || state.school?.id || null,
        director_email,
        director_password,
        reason,
        request_id: action.requestId,
      });
    }

    closeDirectorModal();
    showStatus('Ajuste administrativo autorizado e registrado somente no controle interno.');
    if (typeof action.onSuccess === 'function') {
      await action.onSuccess();
    } else {
      await reloadAll();
    }
  } catch (err) {
    modalStatus(err.message || 'Erro ao confirmar ação.', 'error');
  } finally {
    $('directorPassword').value = '';
    $('directorConfirmBtn').disabled = false;
    $('directorConfirmBtn').textContent = 'Autorizar e registrar';
  }
}

function renderEntries() {
  const archive = document.querySelector?.('[data-finance-archive="entrada"]');
  if (archive) archive.hidden = !financeDirection();
  $('entriesList').innerHTML = state.entries.length ? state.entries.map((e) => `
    <article class="record">
      <div class="record-head">
        <div>
          <strong>Recibo nº ${String(e.receipt_number || '').padStart(5, '0')}</strong><br>
          <small>${new Date(e.created_at).toLocaleString('pt-BR')} • ${escapeHtml(e.payment_method || '')}</small>
        </div>
        <span class="amount">${money(e.amount_paid)}</span>
      </div>
      <p><span class="badge">${escapeHtml(entryTypeLabel(e.entry_type || 'mensalidade'))}</span></p>
      <p><strong>Aluno/beneficiário:</strong> ${escapeHtml(e.student_name_snapshot)}</p>
      <p><strong>Responsável/Pagador:</strong> ${escapeHtml(e.payer_name)} — ${escapeHtml(e.payer_document)}</p>
      <p>${escapeHtml(e.description || e.package_name_snapshot || 'Pagamento registrado.')}</p>
      <div class="record-actions">
        <button class="linkbtn" type="button" onclick='printExistingReceipt(${JSON.stringify(e).replace(/'/g, "&#039;")})'>Imprimir recibo</button>
        ${financeRecordActions('entry', e)}
      </div>
    </article>`).join('') : '<p class="muted">Nenhuma entrada registrada ainda.</p>';
}

function renderExpenses() {
  const archive = document.querySelector?.('[data-finance-archive="despesa"]');
  if (archive) archive.hidden = !financeDirection();
  const visibleExpenses = state.expenses.filter((record) => !isAdministrativeExpense(record));
  $('expensesList').innerHTML = visibleExpenses.length ? visibleExpenses.map((e) => `
    <article class="record">
      <div class="record-head">
        <div><strong>${escapeHtml(e.description)}</strong><br><small>${new Date(e.expense_date + 'T00:00:00').toLocaleDateString('pt-BR')} • ${escapeHtml(e.category || 'Sem categoria')}</small></div>
        <span class="amount">${money(e.amount)}</span>
      </div>
      <p><strong>Para:</strong> ${escapeHtml(e.paid_to)}</p>
      <p><strong>Saiu de:</strong> ${escapeHtml(e.paid_by_name)}</p>
      <p>${escapeHtml(e.notes || '')}</p>
      <div class="record-actions">
        ${financeRecordActions('expense', e)}
      </div>
    </article>`).join('') : '<p class="muted">Nenhuma saída registrada ainda.</p>';
}

window.openFinanceAdminAdjustmentAuthorization = function({ adjustment, source = 'finance', onSuccess } = {}) {
  const amount = Number(adjustment?.amount || 0);
  const description = String(adjustment?.description || '').trim();

  if (!adjustment || amount <= 0 || !description) {
    showStatus('Preencha a descrição e informe um valor maior que zero para o ajuste.', 'error');
    return;
  }

  try {
    openDirectorModal({
      mode: 'admin-adjustment',
      source,
      adjustment: { ...adjustment, amount },
      requestId: createFinanceRequestId(),
      onSuccess,
    });
  } catch (error) {
    showStatus(error.message || 'Não foi possível preparar a autorização segura.', 'error');
  }
};

function bindDirectorPatchEvents() {
  $('directorActionForm')?.addEventListener('submit', handleDirectorActionSubmit);
  $('directorCancelBtn')?.addEventListener('click', closeDirectorModal);
  $('directorModalClose')?.addEventListener('click', closeDirectorModal);
  document.querySelectorAll('[data-close-director-modal]').forEach((el) => el.addEventListener('click', closeDirectorModal));
  document.addEventListener?.('integro:cash-cycle-base-rendered', () => {
    renderEntries();
    renderExpenses();
  });
}

bindDirectorPatchEvents();
setTimeout(() => {
  try { renderAll(); } catch (err) { console.warn('Patch financeiro diretor aguardando dados.', err); }
}, 600);
