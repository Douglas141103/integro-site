// O leitor USB HID escreve no campo do terminal. Não capturar o teclado da página.
export function normalizeCard(value) {
  const code = String(value ?? '').trim();
  if (!/^[0-9a-fA-F]{6,32}$/.test(code)) throw new Error('Leitura inválida. Aproxime um cartão por vez.');
  return code.toUpperCase(); // Inclusive zeros à esquerda. Não converter para número.
}

export async function fingerprint(value) {
  const bytes = new TextEncoder().encode('integro-nfc-v1:' + normalizeCard(value));
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

export function setupNfc({ client, state, canManage, loadTodayEvents, studentById, speak }) {
  const $ = id => document.getElementById('nfc' + id);
  const modes = [...document.querySelectorAll('[data-nfc-mode]')];
  const input = $('Code');
  const select = $('Student');
  const cards = new Map();
  let mode = 'scan', running = false, busy = false, loaded = false;
  let pending = null, timer, revision = 0, interrupted = false;
  const onPanel = () => document.getElementById('panel-nfc').classList.contains('active');
  const feedback = (title, text, kind = '') => {
    $('Feedback').dataset.kind = kind;
    $('Title').textContent = title;
    $('Text').textContent = text;
  };
  function render() {
    const editing = mode === 'assign';
    const chosen = cards.get(select.value);
    modes.forEach(button => {
      button.hidden = button.dataset.nfcMode === 'assign' && !canManage;
      button.disabled = busy;
      button.setAttribute('aria-pressed', String(button.dataset.nfcMode === mode));
    });
    $('Inventory').hidden = !editing;
    $('Manage').hidden = !editing;
    $('Total').textContent = loaded ? String(cards.size) : '–';
    $('Refresh').disabled = busy || running || !!pending;
    select.disabled = busy || running || !!pending || !loaded;
    $('CardInfo').textContent = !loaded ? 'Atualize a lista de cartões.' : !select.value
      ? 'Selecione o aluno antes da leitura.' : chosen
        ? 'Cartão ativo desde ' + new Date(chosen.assigned_at).toLocaleDateString('pt-BR', {timeZone:'America/Manaus'})
        : 'Sem cartão ativo';
    $('Revoke').hidden = !chosen || running || !!pending || busy || !loaded;
    $('Start').hidden = running || !!pending;
    $('Start').disabled = busy || (editing && (!select.value || !loaded || !studentById(select.value)));
    $('Start').textContent = editing ? (chosen ? 'Ler novo cartão' : 'Ler cartão') : mode === 'test' ? 'Testar leitor' : 'Iniciar leitura';
    $('Stop').hidden = !running;
    $('Reader').hidden = !running;
    input.disabled = !running;
    $('Cancel').hidden = $('Confirm').hidden = !pending;
    $('Cancel').disabled = $('Confirm').disabled = busy;
    $('Confirm').textContent = pending?.action === 'revoke' ? 'Confirmar desativação' : chosen ? 'Confirmar troca' : 'Confirmar vínculo';
    $('Badge').textContent = busy ? 'Aguarde' : running ? 'Em leitura' : pending ? 'Confirmar' : 'Parado';
    $('Badge').className = 'status-pill ' + (running ? 'online' : 'neutral');
  }
  function reset() {
    revision++;
    clearTimeout(timer);
    input.value = '';
    pending = null;
    running = false;
    render();
  }
  function stop() {
    reset();
    if (mode === 'assign') feedback('Cadastro de cartão', 'Selecione o aluno e faça a leitura. O cadastro não registra presença.');
    if (mode === 'test') feedback('Teste sem lançamento', 'Verifique se o leitor envia o código. Nenhum dado será salvo.');
    if (mode === 'scan') feedback('Frequência por cartão', 'Inicie a leitura e aproxime um cartão por vez para registrar a entrada.');
  }
  async function rpc(action, params = {}) {
    if (!navigator.onLine) throw new Error('Sem internet. Reconecte o terminal e tente novamente.');
    const { data, error } = await client.rpc('school_nfc', {p_action: action, ...params});
    if (error) {
      if (error.code === 'P0001') throw new Error(error.message);
      throw new Error('Não foi possível confirmar a operação. Verifique a conexão e atualize os dados.');
    }
    return data;
  }
  async function refresh() {
    loaded = false;
    render();
    const rows = await rpc('list');
    if (!Array.isArray(rows)) throw new Error('Não foi possível consultar os vínculos.');
    cards.clear();
    for (const row of rows) cards.set(row.student_id, row);
    const selected = select.value;
    select.replaceChildren(new Option('Selecione um aluno', ''));
    for (const student of state.unitStudents) {
      if (!studentById(student.id) && !cards.has(student.id)) continue;
      const label = student.full_name + (cards.has(student.id) ? ' · Cartão ativo' : ' · Sem cartão');
      select.add(new Option(label, student.id));
    }
    select.value = selected;
    loaded = true;
    render();
  }
  async function loadInventory() {
    busy = true;
    try { await refresh(); }
    catch (error) { feedback('Cadastro indisponível', error.message, 'error'); }
    finally { busy = false; render(); }
  }
  function requestConfirmation(action, hash = null) {
    const student = state.unitStudents.find(item => item.id === select.value);
    if (!student || !loaded || !canManage) return;
    reset();
    const expected = cards.get(student.id)?.id || null;
    pending = { action, student, expected, hash };
    const description = action === 'revoke' ? 'O cartão deixará de registrar presença.'
      : expected ? 'O novo cartão substituirá o anterior, que será desativado.'
        : 'Confira o nome antes de vincular o cartão lido.';
    feedback(student.full_name, description, 'warn');
    render();
  }
  async function confirm() {
    if (busy || !pending || !onPanel()) return;
    const { action, student, expected, hash } = pending;
    const current = revision;
    busy = true;
    render();
    try {
      const result = await rpc(action, { p_student: student.id, p_expected: expected, p_fingerprint: hash });
      if (result?.status !== (action === 'assign' ? 'assigned' : 'revoked')) throw new Error('Atualize os vínculos para conferir.');
      if (current === revision) feedback(action === 'revoke' ? 'Cartão desativado' : expected ? 'Cartão substituído' : 'Cartão cadastrado', student.full_name, 'ok');
      select.value = '';
    } catch (error) {
      if (current === revision) feedback('Confira o vínculo', error.message, 'error');
    } finally {
      pending = null;
      try { await refresh(); }
      catch { feedback('Atualize os vínculos', 'Consulte novamente a lista antes de repetir a operação.', 'warn'); }
      busy = false;
      render();
    }
  }
  async function read() {
    clearTimeout(timer);
    const raw = input.value;
    input.value = '';
    if (!raw || !running || !onPanel() || document.hidden) return;
    if (busy) {
      interrupted = true;
      feedback('Aguarde o resultado', 'Repita a última leitura após a confirmação.', 'warn');
      return;
    }
    const current = revision;
    interrupted = false;
    busy = true;
    render();
    try {
      const code = normalizeCard(raw);
      if (mode === 'test') {
        feedback('Leitor funcionando', 'Recebidos ' + code.length + ' caracteres. Nenhuma presença foi registrada.', 'ok');
        return;
      }
      const hash = await fingerprint(code);
      if (current !== revision) return;
      if (mode === 'assign') {
        requestConfirmation('assign', hash);
        return;
      }
      feedback('Conferindo cartão', 'Aguarde antes de aproximar outro cartão.');
      const result = await rpc('scan', {p_fingerprint: hash, p_device: state.deviceId});
      if (!['registered', 'already_registered'].includes(result?.status)) throw new Error('Confira a frequência antes de tentar novamente.');
      const name = studentById(result.student_id)?.full_name || 'Aluno';
      const already = result.status === 'already_registered';
      if (current === revision) {
        feedback(already ? 'Presença já registrada' : 'Presença confirmada', name, 'ok');
        if (!already) speak('Presença registrada. Olá, ' + name + '.');
      }
      // Uma falha ao atualizar o painel não desfaz um lançamento confirmado.
      try { await loadTodayEvents(); }
      catch { if (current === revision) $('Text').textContent += ' · Atualize a lista de hoje.'; }
    } catch (error) {
      if (current === revision) feedback('Leitura não confirmada', error.message, 'error');
    } finally {
      if (interrupted && current === revision) $('Text').textContent += ' · Repita o cartão aproximado durante a espera.';
      busy = false;
      render();
    }
  }
  modes.forEach(button => button.addEventListener('click', () => {
    if (busy || (button.dataset.nfcMode === 'assign' && !canManage)) return;
    mode = button.dataset.nfcMode;
    select.value = '';
    stop();
    if (mode === 'assign') loadInventory();
  }));
  $('Start').addEventListener('click', () => {
    if (busy || !onPanel() || pending || $('Start').disabled) return;
    running = true;
    render();
    feedback('Aproxime o cartão', mode === 'scan' ? 'Cada leitura registra uma presença.' :
      mode === 'assign' ? studentById(select.value).full_name : 'Modo de teste. Nenhuma presença será registrada.');
    input.focus();
  });
  $('Stop').addEventListener('click', stop);
  $('Cancel').addEventListener('click', stop);
  $('Refresh').addEventListener('click', loadInventory);
  $('Confirm').addEventListener('click', confirm);
  $('Revoke').addEventListener('click', () => requestConfirmation('revoke'));
  select.addEventListener('change', stop);
  input.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === 'Tab') {
      event.preventDefault();
      read();
    }
    if (event.key === 'Escape') stop();
  });
  input.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(read, 450); // Leitor sem terminador.
  });
  input.addEventListener('blur', () => {
    clearTimeout(timer);
    input.value = '';
    if (running) $('Badge').textContent = 'Selecione o campo';
  });
  input.addEventListener('focus', () => { if (running) render(); });
  input.addEventListener('paste', event => event.preventDefault());
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  window.addEventListener('pagehide', stop);
  stop();
  return { stop };
}
