import {bindPortalLogin} from '../portal/login-form.mjs';
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const config = window.INTEGRO_SUPABASE || {};
const isConfigured =
  typeof config.url === 'string' &&
  config.url.startsWith('https://') &&
  typeof config.anonKey === 'string' &&
  !config.anonKey.includes('COLE_AQUI');

const feedbackEl = document.getElementById('auth-feedback') || document.getElementById('dashboard-feedback');
const configWarningEl = document.getElementById('config-warning');

function setFeedback(message = '', type = '') {
  if (!feedbackEl) return;
  feedbackEl.textContent = message;
  feedbackEl.className = `feedback ${type}`.trim();
}

function escapeHtml(value = '') {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function formatDate(value) {
  if (!value) return '—';

  try {
    return new Date(value).toLocaleDateString('pt-BR');
  } catch {
    return value;
  }
}

function pad2(value) {
  return String(value).padStart(2, '0');
}

function formatDateOnly(date) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

function parseDateOnly(value) {
  if (!value) return null;

  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day);
}

function formatDateBR(value) {
  const parsed = parseDateOnly(value);
  return parsed ? parsed.toLocaleDateString('pt-BR') : '—';
}

function monthValue(date) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}`;
}

function monthBounds(date) {
  const start = new Date(date.getFullYear(), date.getMonth(), 1);
  const end = new Date(date.getFullYear(), date.getMonth() + 1, 0);

  return {
    start: formatDateOnly(start),
    end: formatDateOnly(end)
  };
}

const weekdayNames = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

function attendanceLabel(status) {
  const map = {
    presente: 'Presente',
    ausente: 'Ausente',
    justificada: 'Falta justificada'
  };

  return map[status] || status || '—';
}

function translateRole(role) {
  const map = {
    integro_admin: 'Administrador INTEGRO',
    responsavel: 'Responsável',
    professor: 'Professor',
    coordenacao: 'Coordenação',
    diretor: 'Direção'
  };

  return map[role] || role || 'Não definido';
}

if (!isConfigured) {
  configWarningEl?.classList.remove('hidden');
  setFeedback('Configure primeiro o arquivo portal/config.js para ativar o portal da família.', 'error');
}

const supabase = isConfigured
  ? createClient(config.url, config.anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      }
    })
  : null;

const page = window.location.pathname.split('/').pop() || 'index.html';

const state = {
  profile: null,
  session: null,
  students: [],
  selectedStudent: null,
  teacherRecipientId: null,
  schoolMap: new Map(),
  attendanceMonth: new Date(new Date().getFullYear(), new Date().getMonth(), 1)
};

async function requireSession() {
  if (!supabase) return null;

  const { data, error } = await supabase.auth.getSession();

  if (error) throw error;

  const session = data.session;

  if (!session) {
    window.location.href = './index.html' + window.location.hash;
    return null;
  }

  state.session = session;
  return session;
}

async function loadProfile(userId) {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, full_name, role, school_id')
    .eq('id', userId)
    .single();

  if (error) throw error;

  state.profile = data;
  return data;
}

async function loadSchoolsByIds(ids) {
  if (!ids.length) return new Map();

  const { data, error } = await supabase
    .from('schools')
    .select('id, name, slug')
    .in('id', ids);

  if (error) throw error;

  const map = new Map((data || []).map(item => [item.id, item]));

  state.schoolMap = map;
  return map;
}

async function loadStudentsForCurrentProfile(profile) {
  let studentIds = [];

  if (profile.role === 'responsavel') {
    const { data, error } = await supabase
      .from('student_guardians')
      .select('student_id')
      .eq('guardian_profile_id', profile.id);

    if (error) throw error;

    studentIds = (data || []).map(row => row.student_id);
  } else if (profile.role === 'integro_admin') {
    const { data, error } = await supabase
      .from('students')
      .select('id')
      .order('created_at', { ascending: false });

    if (error) throw error;

    studentIds = (data || []).map(row => row.id);
  } else if (profile.role === 'professor') {
    const { data, error } = await supabase
      .from('student_teachers')
      .select('student_id')
      .eq('teacher_profile_id', profile.id);

    if (error) throw error;

    studentIds = (data || []).map(row => row.student_id);
  } else if (profile.school_id) {
    const { data, error } = await supabase
      .from('students')
      .select('id')
      .eq('school_id', profile.school_id)
      .order('full_name', { ascending: true });

    if (error) throw error;

    studentIds = (data || []).map(row => row.id);
  }

  if (!studentIds.length) return [];

  const { data: students, error: studentsError } = await supabase
    .from('students')
    .select('id, full_name, school_id, active, notes, created_at')
    .in('id', studentIds)
    .order('full_name', { ascending: true });

  if (studentsError) throw studentsError;

  await loadSchoolsByIds([...new Set((students || []).map(item => item.school_id).filter(Boolean))]);

  return students || [];
}

async function resolveTeacherRecipientId(studentId) {
  const { data: links } = await supabase
    .from('student_teachers')
    .select('teacher_profile_id')
    .eq('student_id', studentId)
    .limit(1);

  if (links?.length) return links[0].teacher_profile_id;

  return null;
}

async function createSignedUrl(filePath, options = {}) {
  const { data, error } = await supabase.storage
    .from(config.bucket || 'partner-materials')
    .createSignedUrl(filePath, 3600, options);

  if (error) throw error;

  return data.signedUrl;
}

async function openMaterial(filePath) {
  try {
    setFeedback('Gerando link seguro do arquivo...', 'success');

    const signedUrl = await createSignedUrl(filePath);

    window.open(signedUrl, '_blank', 'noopener');

    setFeedback('');
  } catch (error) {
    setFeedback(error.message || 'Não foi possível abrir o material.', 'error');
  }
}

async function downloadMaterial(filePath, button) {
  if (button.disabled) return;
  const originalLabel = button.textContent;
  button.disabled = true;
  button.textContent = 'Preparando...';
  button.setAttribute('aria-busy', 'true');

  try {
    setFeedback('Preparando o download do material...', 'success');
    const fileName = String(filePath).split('/').pop().replace(/^\d{13}-/, '') || 'material';
    // Storage sends Content-Disposition: attachment, including for cross-origin PDFs.
    const signedUrl = await createSignedUrl(filePath, { download: fileName });
    const link = document.createElement('a');
    link.href = signedUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setFeedback('Download solicitado. Confira os downloads do seu navegador.', 'success');
  } catch (error) {
    setFeedback(error.message || 'Não foi possível baixar o material. Tente novamente.', 'error');
  } finally {
    button.disabled = false;
    button.textContent = originalLabel;
    button.removeAttribute('aria-busy');
  }
}

async function loadPlans(studentId) {
  const { data, error } = await supabase
    .from('student_plans')
    .select('id, title, description, week_reference, status, created_at')
    .eq('student_id', studentId)
    .order('created_at', { ascending: false });

  if (error) throw error;

  return data || [];
}

async function loadStudentMaterials(studentId) {
  const { data, error } = await supabase
    .from('student_materials')
    .select('id, title, description, category, file_path, created_at')
    .eq('student_id', studentId)
    .order('created_at', { ascending: false });

  if (error) throw error;

  return data || [];
}

async function loadProgress(studentId) {
  const { data, error } = await supabase
    .from('student_progress')
    .select('id, summary, strengths, difficulties, next_steps, created_at')
    .eq('student_id', studentId)
    .order('created_at', { ascending: false });

  if (error) throw error;

  return data || [];
}

async function loadAnnouncements(studentId) {
  const { data, error } = await supabase
    .from('student_announcements')
    .select('id, title, message, created_at')
    .or(`student_id.is.null,student_id.eq.${studentId}`)
    .order('created_at', { ascending: false });

  if (error) throw error;

  return data || [];
}

async function loadAttendanceSchedule(studentId) {
  const { data, error } = await supabase
    .from('student_attendance_schedule')
    .select('weekday, active')
    .eq('student_id', studentId)
    .eq('active', true)
    .order('weekday', { ascending: true });

  if (error) throw error;

  return data || [];
}

async function loadAttendanceRecords(studentId) {
  const { start, end } = monthBounds(state.attendanceMonth);

  const { data, error } = await supabase
    .from('student_attendance')
    .select('id, attendance_date, status, notes, created_at')
    .eq('student_id', studentId)
    .gte('attendance_date', start)
    .lte('attendance_date', end)
    .order('attendance_date', { ascending: false });

  if (error) throw error;

  return data || [];
}

async function loadMessages(studentId, profileId) {
  const { data, error } = await supabase
    .from('student_messages')
    .select('id, sender_profile_id, recipient_profile_id, message, read_at, created_at')
    .eq('student_id', studentId)
    .or(`sender_profile_id.eq.${profileId},recipient_profile_id.eq.${profileId}`)
    .order('created_at', { ascending: true });

  if (error) throw error;

  const messages = data || [];

  const ids = [
    ...new Set(
      messages
        .flatMap(item => [item.sender_profile_id, item.recipient_profile_id])
        .filter(Boolean)
    )
  ];

  let profileMap = new Map();

  if (ids.length) {
    const { data: profilesData } = await supabase
      .from('profiles')
      .select('id, full_name, role')
      .in('id', ids);

    profileMap = new Map((profilesData || []).map(item => [item.id, item]));
  }

  return messages.map(item => ({
    ...item,
    sender: profileMap.get(item.sender_profile_id) || null,
    recipient: profileMap.get(item.recipient_profile_id) || null
  }));
}

function formatPlanText(value = '') {
  return escapeHtml(value || '').replace(/\n/g, '<br>');
}

function cleanPlanText(description = '') {
  let text = String(description || '').trim();

  text = text
    .replace(/PLANO DE ESTUDO DA SEMANA\s*—\s*INTEGRO/gi, '')
    .replace(/Aluno:\s*[^\n]+/gi, '')
    .replace(/Área:\s*[^\n]+/gi, '')
    .replace(/Semana:\s*[^\n]+/gi, '')
    .replace(/\s+/g, ' ')
    .trim();

  return text;
}

function extractPlanSections(description = '') {
  let text = String(description || '').trim();

  if (!text) {
    return [];
  }

  const labels = [
    {
      raw: 'O QUE SERÁ TRABALHADO:',
      title: 'O que será trabalhado'
    },
    {
      raw: 'COMO SERÁ FEITO:',
      title: 'Como será feito'
    },
    {
      raw: 'OBJETIVO DA SEMANA:',
      title: 'Objetivo da semana'
    },
    {
      raw: 'ORIENTAÇÃO PARA A FAMÍLIA:',
      title: 'Orientação para a família'
    },
    {
      raw: 'ACOMPANHAMENTO:',
      title: 'Acompanhamento'
    }
  ];

  labels.forEach(label => {
    const escaped = label.raw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'gi');
    text = text.replace(regex, `\n${label.raw}\n`);
  });

  const upper = text.toUpperCase();

  const firstIndex = labels
    .map(label => upper.indexOf(label.raw))
    .filter(index => index >= 0)
    .sort((a, b) => a - b)[0];

  if (typeof firstIndex === 'number' && firstIndex > 0) {
    text = text.slice(firstIndex).trim();
  }

  const sections = [];

  labels.forEach((label, index) => {
    const currentIndex = text.toUpperCase().indexOf(label.raw);

    if (currentIndex === -1) {
      return;
    }

    const start = currentIndex + label.raw.length;

    const nextIndexes = labels
      .slice(index + 1)
      .map(nextLabel => text.toUpperCase().indexOf(nextLabel.raw))
      .filter(nextIndex => nextIndex > currentIndex)
      .sort((a, b) => a - b);

    const end = nextIndexes.length ? nextIndexes[0] : text.length;

    const content = text.slice(start, end).trim();

    if (content) {
      sections.push({
        title: label.title,
        content: cleanPlanText(content)
      });
    }
  });

  return sections;
}

function renderPlanDescription(description = '') {
  const sections = extractPlanSections(description);

  if (!sections.length) {
    return `
      <div class="family-plan-text">
        ${formatPlanText(description || 'Sem descrição informada.')}
      </div>
    `;
  }

  return `
    <div class="family-plan-sections">
      ${sections.map(section => `
        <section class="family-plan-section">
          <h5>${escapeHtml(section.title)}</h5>
          <p>${formatPlanText(section.content)}</p>
        </section>
      `).join('')}
    </div>
  `;
}

function renderPlans(items) {
  const list = document.getElementById('plans-list');

  if (!list) {
    return;
  }

  list.innerHTML = items.length
    ? items.map(item => `
      <article class="item-card family-plan-card">
        <div class="badge">${escapeHtml(item.week_reference || 'Planejamento')}</div>

        <h4>${escapeHtml(item.title || 'Plano de estudo da semana')}</h4>

        <div class="item-meta">
          Status: ${escapeHtml(item.status || 'ativo')} • Atualizado em ${formatDate(item.created_at)}
        </div>

        ${renderPlanDescription(item.description)}
      </article>
    `).join('')
    : '<div class="empty-state">Ainda não há um plano de estudos lançado para este aluno.</div>';
}

function setCount(count, number, label) {
  count.textContent = String(number);
  count.dataset.unit = label + (number === 1 ? '' : 's');
  count.setAttribute('aria-label', number+' '+count.dataset.unit);
}

function renderMaterials(items) {
  const list = document.getElementById('materials-list');
  const count = document.getElementById('materials-count');

  if (!list || !count) return;

  setCount(count, items.length, 'arquivo');

  list.innerHTML = items.length
    ? items.map(item => `
      <article class="item-card">
        <div class="badge">${escapeHtml(item.category || 'Arquivo')}</div>
        <h4>${escapeHtml(item.title)}</h4>
        <div class="item-meta">Atualizado em ${formatDate(item.created_at)}</div>
        <p>${escapeHtml(item.description || 'Material disponível para consulta e download.')}</p>
        <div class="hero-actions">
          <button class="btn btn-light open-material" type="button" data-file="${escapeHtml(item.file_path)}">
            Abrir arquivo
          </button>
          <button class="btn btn-primary download-material" type="button" data-file="${escapeHtml(item.file_path)}" aria-label="Baixar ${escapeHtml(item.title || 'material')}">
            Baixar arquivo
          </button>
        </div>
      </article>
    `).join('')
    : '<div class="empty-state">Ainda não há materiais individualizados para este aluno.</div>';

  list.querySelectorAll('.open-material').forEach(button => {
    button.addEventListener('click', () => openMaterial(button.dataset.file));
  });
  list.querySelectorAll('.download-material').forEach(button => {
    button.addEventListener('click', () => downloadMaterial(button.dataset.file, button));
  });
}

function renderProgress(items) {
  const list = document.getElementById('progress-list');

  if (!list) return;

  list.innerHTML = items.length
    ? items.map(item => `
      <article class="item-card">
        <div class="badge">${formatDate(item.created_at)}</div>
        <h4>Evolução registrada</h4>
        <p><strong>Resumo:</strong> ${escapeHtml(item.summary || '—')}</p>
        <p><strong>Pontos fortes:</strong> ${escapeHtml(item.strengths || '—')}</p>
        <p><strong>Dificuldades:</strong> ${escapeHtml(item.difficulties || '—')}</p>
        <p><strong>Próximos passos:</strong> ${escapeHtml(item.next_steps || '—')}</p>
      </article>
    `).join('')
    : '<div class="empty-state">Ainda não há registros de evolução para este aluno.</div>';
}

function renderAnnouncements(items) {
  const list = document.getElementById('announcements-list');
  const count = document.getElementById('announcements-count');

  if (!list || !count) return;

  setCount(count, items.length, 'aviso');

  list.innerHTML = items.length
    ? items.map(item => `
      <article class="item-card">
        <div class="badge">Comunicado</div>
        <h4>${escapeHtml(item.title)}</h4>
        <div class="item-meta">Publicado em ${formatDate(item.created_at)}</div>
        <p>${escapeHtml(item.message)}</p>
      </article>
    `).join('')
    : '<div class="empty-state">Nenhum comunicado disponível no momento.</div>';
}

function renderAttendance(schedule = [], records = []) {
  const count = document.getElementById('attendance-count');
  const scheduleEl = document.getElementById('attendance-schedule');
  const calendarEl = document.getElementById('attendance-calendar');
  const listEl = document.getElementById('attendance-list');
  const monthInput = document.getElementById('family-attendance-month');

  if (count) {
    setCount(count, records.length, 'registro');
    count.title = 'Registros em '+state.attendanceMonth.toLocaleDateString('pt-BR',{month:'long',year:'numeric'});
    count.setAttribute('aria-label',count.title+' · '+records.length);
  }
  if (monthInput) monthInput.value = monthValue(state.attendanceMonth);

  const scheduledWeekdays = new Set(schedule.map(item => Number(item.weekday)));

  if (scheduleEl) {
    scheduleEl.innerHTML = scheduledWeekdays.size
      ? `<strong>Dias de atendimento:</strong> ${[...scheduledWeekdays].sort((a, b) => a - b).map(day => weekdayNames[day]).join(', ')}`
      : '<div class="empty-state">Ainda não há dias fixos de atendimento cadastrados.</div>';
  }

  if (calendarEl) {
    const recordMap = new Map(records.map(item => [item.attendance_date, item]));
    const first = new Date(state.attendanceMonth.getFullYear(), state.attendanceMonth.getMonth(), 1);
    const last = new Date(state.attendanceMonth.getFullYear(), state.attendanceMonth.getMonth() + 1, 0);
    const cells = [];

    weekdayNames.forEach(name => {
      cells.push(`<div class="calendar-weekday">${name.slice(0, 3)}</div>`);
    });

    for (let i = 0; i < first.getDay(); i++) {
      cells.push('<div class="calendar-day empty-day"></div>');
    }

    for (let day = 1; day <= last.getDate(); day++) {
      const current = new Date(state.attendanceMonth.getFullYear(), state.attendanceMonth.getMonth(), day);
      const iso = formatDateOnly(current);
      const record = recordMap.get(iso);
      const scheduled = scheduledWeekdays.has(current.getDay());
      const status = record?.status || '';
      const label = record ? attendanceLabel(record.status) : (scheduled ? 'dia previsto' : '—');

      cells.push(`
        <div class="calendar-day ${scheduled ? 'scheduled' : ''} ${status ? `status-${status}` : ''}">
          <strong>${day}</strong>
          <span>${escapeHtml(label)}</span>
          <abbr aria-hidden="true" title="${escapeHtml(label)}">${escapeHtml(({presente:'P',ausente:'F',justificada:'J'})[status] || (scheduled ? '•' : ''))}</abbr>
        </div>
      `);
    }

    calendarEl.innerHTML = cells.join('') + '<div class="calendar-key">P · Presença &nbsp; F · Falta &nbsp; J · Justificada &nbsp; • Previsto</div>';
  }

  if (listEl) {
    listEl.innerHTML = records.length
      ? records.map(item => `
        <article class="item-card">
          <div class="badge">${escapeHtml(attendanceLabel(item.status))}</div>
          <h4>${formatDateBR(item.attendance_date)}</h4>
          <p>${escapeHtml(item.notes || 'Sem observação.')}</p>
        </article>
      `).join('')
      : '<div class="empty-state">Ainda não há frequência lançada para este mês.</div>';
  }
}

function renderMessages(items, currentProfileId) {
  const list = document.getElementById('messages-list');

  if (!list) return;

  list.innerHTML = items.length
    ? items.map(item => {
        const sent = item.sender_profile_id === currentProfileId;
        const author = sent ? 'Você' : (item.sender?.full_name || 'Equipe INTEGRO');

        return `
          <div class="message-row ${sent ? 'sent' : 'received'}">
            <article class="item-card">
              <div class="message-author">${escapeHtml(author)}</div>
              <div class="item-meta">${formatDate(item.created_at)}</div>
              <div class="message-body">${escapeHtml(item.message)}</div>
            </article>
          </div>
        `;
      }).join('')
    : '<div class="empty-state">Ainda não há recados trocados com a equipe.</div>';
}

function renderStudentHeader(student) {
  const school = state.schoolMap.get(student.school_id);

  document.getElementById('student-name').textContent = student.full_name || 'Estudante';
  document.getElementById('panel-student').textContent = student.full_name || 'Estudante';
  document.getElementById('welcome-copy').textContent =
    `${school?.name || 'Escola não informada'} • ${student.active ? 'Acompanhamento ativo' : 'Acompanhamento inativo'}`;
}

function renderStudentSelector(students) {
  const select = document.getElementById('student-selector');

  if (!select) return;

  select.innerHTML = students
    .map(student => `<option value="${escapeHtml(student.id)}">${escapeHtml(student.full_name)}</option>`)
    .join('');

  document.getElementById('switch-student').hidden = students.length <= 1;
  if (students.length <= 1) {
    select.disabled = true;
  }

  select.addEventListener('change', async () => {
    const next = state.students.find(item => item.id === select.value);

    if (next) {
      drafts.set(state.selectedStudent.id,document.getElementById('message-text').value);
      document.getElementById('message-text').value = drafts.get(next.id) || '';
      document.getElementById('message-feedback').textContent = '';
      state.selectedStudent = next;
      updateClassSummary();
      await refreshStudentView();
    }
  });
}

const drafts = new Map();
let viewVersion = 0, agendaVersion = 0;
const defaultClassCopy = 'Confira os horários e entre na sala da turma.';
async function updateClassSummary() {
  if (state.profile?.role !== 'responsavel' || !state.selectedStudent) return;
  const studentId = state.selectedStudent.id;
  const current = ++agendaVersion;
  const summary = document.getElementById('class-summary');
  if (summary.dataset.student !== studentId) {
    summary.dataset.student = studentId;
    summary.textContent = defaultClassCopy;
  }
  let text = defaultClassCopy;
  try {
    const {data,error} = await supabase.rpc('online_portal',{p_action:'list',p_data:{}});
    if (error) throw error;
    const now = Date.now();
    // Match the online agenda's 30-minute grace period for an open room.
    const lessons = data.classes.filter(group => group.active && group.students.some(s=>s.id===studentId))
      .flatMap(group=>group.lessons).filter(l=>Date.parse(l.ends_at)+1800000>=now)
      .sort((a,b)=>Date.parse(a.starts_at)-Date.parse(b.starts_at));
    const live = lessons.find(l=>l.status==='live');
    const scheduled = lessons.find(l=>l.status==='scheduled' && Date.parse(l.ends_at)>now);
    if (live) text = 'Sala aberta · '+(live.title || 'Aula ao vivo');
    else if (scheduled) {
      const date = new Date(scheduled.starts_at);
      const day = date.toDateString()===new Date(now).toDateString() ? 'hoje' :
        date.toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit'});
      const time = date.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'});
      text = date.getTime()<=now ? 'Aguardando a abertura da sala.' : 'Próxima aula · '+day+' às '+time;
    }
  } catch { /* Keep the agenda link usable even when the preview is unavailable. */ }
  if (current===agendaVersion && state.selectedStudent.id===studentId && text!==summary.textContent) summary.textContent = text;
}

async function refreshStudentView() {
  if (!state.selectedStudent) return;

  const version = ++viewVersion;
  const id = state.selectedStudent.id;
  const submit = document.querySelector('#message-form button');
  renderStudentHeader(state.selectedStudent);
  state.teacherRecipientId = null;
  submit.disabled = true;
  const lists = ['plans-list','materials-list','progress-list','announcements-list','messages-list','attendance-list'];
  for (const name of lists) document.getElementById(name).textContent = 'Carregando…';
  for (const name of ['attendance-schedule','attendance-calendar','materials-count','announcements-count','attendance-count'])
    document.getElementById(name).replaceChildren();
  setFeedback('');
  try {
    const [recipient,plans,materials,progress,announcements,messages,schedule,records] = await Promise.all([
      resolveTeacherRecipientId(id), loadPlans(id), loadStudentMaterials(id), loadProgress(id),
      loadAnnouncements(id), loadMessages(id,state.profile.id), loadAttendanceSchedule(id), loadAttendanceRecords(id)
    ]);
    if (version !== viewVersion) return;
    state.teacherRecipientId = recipient;
    renderPlans(plans);
    renderMaterials(materials);
    renderProgress(progress);
    renderAnnouncements(announcements);
    renderMessages(messages,state.profile.id);
    renderAttendance(schedule,records);
    submit.disabled = false;
  } catch {
    if (version !== viewVersion) return;
    const message = 'Não foi possível carregar os dados. Atualize a página para tentar novamente.';
    for (const name of lists) document.getElementById(name).textContent = message;
    setFeedback(message,'error');
  }
}

async function sendMessage(event) {
  event.preventDefault();

  const submit = document.querySelector('#message-form button');
  if (submit.disabled || !state.selectedStudent) return;
  const version = viewVersion;
  const note = document.getElementById('message-feedback');
  const feedback = (message,type) => {
    note.textContent = message;
    note.className = 'feedback '+type;
  };
  const textarea = document.getElementById('message-text');
  const text = textarea.value.trim();

  if (!text) {
    feedback('Digite a mensagem antes de enviar.', 'error');
    return;
  }

  try {
    submit.disabled = true;
    feedback('Enviando recado...', 'success');

    const payload = {
      student_id: state.selectedStudent.id,
      sender_profile_id: state.profile.id,
      recipient_profile_id: state.teacherRecipientId || null,
      message: text
    };

    const { error } = await supabase
      .from('student_messages')
      .insert(payload);

    if (error) throw error;

    drafts.delete(payload.student_id);
    if (version !== viewVersion) return;
    if (textarea.value.trim() === text) textarea.value = '';

    const messages = await loadMessages(payload.student_id, state.profile.id);
    if (version !== viewVersion) return;
    renderMessages(messages, state.profile.id);

    feedback(
      state.teacherRecipientId
        ? 'Recado enviado com sucesso.'
        : 'Recado salvo, mas ainda não há professor vinculado a este aluno.',
      'success'
    );
  } catch (error) {
    console.error(error);
    if (version===viewVersion) feedback(error.message || 'Não foi possível enviar o recado.', 'error');
  } finally {
    if (version===viewVersion) submit.disabled = false;
  }
}

function familyLoginDestination() {
  const next = new URLSearchParams(location.search).get('next');
  if (next === 'integro-box') return '/integro-box/jogar.html';
  if (next === 'aulas-online') return '/aulas-online/';
  const section = location.hash;
  return './dashboard.html' + (/^#(study-plan|materials|progress|attendance|announcements|messages|courses-online)$/.test(section) ? section : '');
}

async function handleLoginPage() {
  const form = document.getElementById('login-form');
  const forgotButton = document.getElementById('forgot-password');

  if (!form || !supabase) return;

  bindPortalLogin({form,client:supabase,feedback:setFeedback,go:()=>{window.location.href=familyLoginDestination();}});

  forgotButton?.addEventListener('click', async () => {
    const email = form.email.value.trim();

    if (!email) {
      setFeedback('Digite o e-mail primeiro para receber a redefinição de senha.', 'error');
      return;
    }

    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${config.siteUrl || window.location.origin}/portal-familia/index.html`
    });

    setFeedback(
      error
        ? (error.message || 'Não foi possível enviar o e-mail.')
        : 'Link de redefinição enviado. Verifique seu e-mail.',
      error ? 'error' : 'success'
    );
  });
}

async function handleDashboardPage() {
  if (!supabase) return;

  document.getElementById('logout-button')?.addEventListener('click', async () => {
    await supabase.auth.signOut();
    window.location.href = './index.html';
  });

  document.getElementById('message-form')?.addEventListener('submit', sendMessage);

  document.getElementById('family-attendance-month')?.addEventListener('change', async (event) => {
    if (!event.target.value) return;

    const [year, month] = event.target.value.split('-').map(Number);

    state.attendanceMonth = new Date(year, month - 1, 1);

    await refreshStudentView();
  });

  try {
    const session = await requireSession();

    if (!session) return;

    const profile = await loadProfile(session.user.id);

    document.getElementById('user-chip').textContent = profile.full_name || session.user.email;
    document.getElementById('profile-role').textContent = translateRole(profile.role);
    const parts = (profile.full_name || '').trim().split(/\s+/);
    if (parts[0]) document.getElementById('initials').textContent =
      (parts[0][0] + (parts.length > 1 ? parts[parts.length-1][0] : '')).toUpperCase();

    if (!['responsavel', 'integro_admin', 'professor', 'coordenacao', 'diretor'].includes(profile.role)) {
      throw new Error('Este usuário não está habilitado para o portal da família.');
    }

    state.students = await loadStudentsForCurrentProfile(profile);

    if (!state.students.length) {
      throw new Error('Nenhum aluno vinculado a este usuário no momento.');
    }

    state.selectedStudent = state.students[0];

    renderStudentSelector(state.students);
    document.dispatchEvent(new Event('family-student-ready'));
    if (profile.role === 'responsavel') {
      updateClassSummary();
      document.addEventListener('visibilitychange',()=>{
        if (!document.hidden) updateClassSummary();
      });
      setInterval(()=>{ if (!document.hidden) updateClassSummary(); },60000);
    }

    await refreshStudentView();
  } catch (error) {
    console.error(error);
    if (!state.selectedStudent) document.getElementById('student-name').textContent = 'Área da família';
    setFeedback(error.message || 'Não foi possível carregar a área da família.', 'error');
  }
}

if (page === 'index.html' || page === '') {
  handleLoginPage();
}

if (page === 'dashboard.html') {
  handleDashboardPage();
}
