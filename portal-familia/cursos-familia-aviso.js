(function () {
  if (window.__FAMILIA_CURSOS_AVISO__) return;
  window.__FAMILIA_CURSOS_AVISO__ = true;

  let supabaseClient = null;
  let lastStudentId = "";
  let lastData = null;

  function safe(value) {
    return String(value ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function brDate(value) {
    if (!value) return "—";
    const parts = String(value).slice(0, 10).split("-");
    return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : String(value);
  }

  function num(value) {
    if (value === null || value === undefined || value === "") return "—";
    const n = Number(value);
    return Number.isFinite(n) ? String(n.toFixed(1)).replace(".", ",") : "—";
  }

  function byId(items) {
    return new Map((items || []).map((item) => [item.id, item]));
  }

  async function getClient() {
    if (supabaseClient) return supabaseClient;

    const cfg = window.INTEGRO_SUPABASE || {};
    const mod = await import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm");

    supabaseClient = mod.createClient(cfg.url, cfg.anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });

    return supabaseClient;
  }

  const pages = [
    ['notas','Notas','Notas e médias','M5 4h14v17H5zM8 2v4m8-4v4M9 13l2 2 5-5'],
    ['componentes','Matérias','Componentes curriculares','M12 6Q7 2 2 5v14q5-3 10 1 5-4 10-1V5q-5-3-10 1v14'],
    ['online','Atividades','Atividades online','M2 4h20v13H2zM8 21h8m-4-4v4m-2-14 5 3-5 3z']
  ];
  function baseBoxHtml() {
    return `<nav aria-label="Páginas do curso" class="course-nav">${pages.map(([key,title,label,path])=>
      `<a data-curso-subtab="${key}" href="./dashboard.html?area=courses-online&amp;aba=${key}" aria-label="${label}"><svg class="fi" aria-hidden="true" viewBox="0 0 24 24"><path d="${path}"/></svg>${title}</a>`).join('')}</nav>
      <div data-curso-panel="notas" hidden><div id="cursoNotasDados"></div></div>
      <div data-curso-panel="componentes" hidden><div id="cursoComponentesDados"></div></div>
      <div data-curso-panel="online" hidden><div id="cursoOnlineDados"></div></div>`;
  }
  function showCourse() {
    const sub = document.querySelector('.family-single-view').dataset.course || 'notas';
    box.querySelectorAll('[data-curso-subtab]').forEach(a=>{
      a.classList.toggle('active',a.dataset.cursoSubtab===sub);
      if (a.dataset.cursoSubtab===sub) a.setAttribute('aria-current','page');
      else a.removeAttribute('aria-current');
    });
    box.querySelectorAll('[data-curso-panel]').forEach(p=>p.hidden=p.dataset.cursoPanel!==sub);
    refreshDados();
  }

  function selectedStudent() {
    const select = document.getElementById("student-selector");
    return {
      id: select?.value || "",
      name: select?.options?.[select.selectedIndex]?.textContent?.trim() || "",
    };
  }

  function avgFor(enrollment, assessments, grades) {
    let total = 0;
    let weightTotal = 0;

    assessments.forEach((assessment) => {
      const grade = grades.find((item) => item.assessment_id === assessment.id && item.enrollment_id === enrollment.id);
      if (grade?.score === null || grade?.score === undefined || grade?.score === "") return;

      const max = Number(assessment.max_score || 10) || 10;
      const weight = Number(assessment.weight || 1) || 1;

      total += ((Number(grade.score || 0) / max) * 10) * weight;
      weightTotal += weight;
    });

    return weightTotal ? Number((total / weightTotal).toFixed(1)) : null;
  }

  async function loadData() {
    const student = selectedStudent();
    if (!student.id) return { student, enrollments: [] };

    const db = await getClient();

    let { data: enrollments, error } = await db
      .from("course_enrollments")
      .select("*")
      .eq("student_id", student.id)
      .order("created_at", { ascending: false });

    if (error) throw error;

    if ((!enrollments || !enrollments.length) && student.name) {
      const byName = await db
        .from("course_enrollments")
        .select("*")
        .ilike("student_name_snapshot", student.name)
        .order("created_at", { ascending: false });

      if (byName.error) throw byName.error;
      enrollments = byName.data || [];
    }

    enrollments = enrollments || [];
    if (!enrollments.length) return { student, enrollments: [] };

    const courseIds = [...new Set(enrollments.map((item) => item.course_id).filter(Boolean))];
    const classIds = [...new Set(enrollments.map((item) => item.class_id).filter(Boolean))];
    const enrollmentIds = enrollments.map((item) => item.id);

    const [coursesRes, classesRes, modulesRes, assessmentsRes, gradesRes, lessonsRes, attendanceRes] = await Promise.all([
      courseIds.length ? db.from("courses").select("*").in("id", courseIds) : Promise.resolve({ data: [] }),
      classIds.length ? db.from("course_classes").select("*").in("id", classIds) : Promise.resolve({ data: [] }),
      courseIds.length ? db.from("course_modules").select("*").in("course_id", courseIds).order("order_index", { ascending: true }) : Promise.resolve({ data: [] }),
      classIds.length ? db.from("course_assessments").select("*").in("class_id", classIds).order("assessment_date", { ascending: true }) : Promise.resolve({ data: [] }),
      enrollmentIds.length ? db.from("course_grades").select("*").in("enrollment_id", enrollmentIds) : Promise.resolve({ data: [] }),
      classIds.length ? db.from("course_lessons").select("*").in("class_id", classIds).order("lesson_date", { ascending: false }) : Promise.resolve({ data: [] }),
      enrollmentIds.length ? db.from("course_attendance").select("*").in("enrollment_id", enrollmentIds) : Promise.resolve({ data: [] }),
    ]);

    const withError = [coursesRes, classesRes, modulesRes, assessmentsRes, gradesRes, lessonsRes, attendanceRes].find((res) => res.error);
    if (withError) throw withError.error;

    return {
      student,
      enrollments,
      courses: coursesRes.data || [],
      classes: classesRes.data || [],
      modules: modulesRes.data || [],
      assessments: assessmentsRes.data || [],
      grades: gradesRes.data || [],
      lessons: lessonsRes.data || [],
      attendance: attendanceRes.data || [],
    };
  }

  function renderPainel(tipo) {
    const data = lastData;
    const target = {
      notas: document.getElementById("cursoNotasDados"),
      componentes: document.getElementById("cursoComponentesDados"),
      online: document.getElementById("cursoOnlineDados"),
    }[tipo || "notas"];

    if (!target) return;

    if (!data) {
      target.className = "curso-empty";
      target.innerHTML = "Carregando dados dos cursos...";
      return;
    }

    if (!data.enrollments?.length) {
      target.className = "curso-empty";
      target.innerHTML = '<div class="quiet"><span class="family-nav-icon icon-2" aria-hidden="true"></span><strong>Nenhum curso vinculado</strong><p>Quando a matrícula estiver vinculada, os dados aparecerão aqui.</p></div>';
      return;
    }

    target.className = "";

    renderRows(target,data,tipo);
  }

  function renderRows(target,data,kind) {
    const courses = byId(data.courses), classes = byId(data.classes), modules = byId(data.modules);
    const row = (title,meta,value,content) => {
      const head = `<span><strong>${safe(title)}</strong><small>${safe(meta)}</small></span><b>${safe(value)}</b>`;
      return content ? `<details class="grade-row"><summary>${head}<svg class="fi" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></summary><p>${safe(content)}</p></details>` : `<div class="grade-row">${head}</div>`;
    };
    target.innerHTML = data.enrollments.map(enrollment=>{
      const course = courses.get(enrollment.course_id), klass = classes.get(enrollment.class_id);
      const tests = data.assessments.filter(a=>a.class_id===enrollment.class_id);
      const grades = data.grades.filter(g=>g.enrollment_id===enrollment.id);
      const modId = a=>a.course_module_id || a.module_id;
      const modName = a=>modules.get(modId(a))?.name;
      let cards, stats='', title;
      if (kind==='notas') {
        title = 'Avaliações';
        const average = enrollment.final_average ?? avgFor(enrollment,tests,grades);
        const completed = tests.filter(a=>grades.some(g=>g.assessment_id===a.id && g.score!=null && g.score!=='')).length;
        const attendance = enrollment.attendance_percentage;
        stats = `<div class="course-stats">
          <div><b>${num(average)}</b>Média</div>
          <div><b>${attendance==null?'—':num(attendance)+'%'}</b>Frequência</div>
          <div><b>${completed}/${tests.length}</b>Notas</div></div>`;
        cards = tests.map(a=>{
          const g = grades.find(g=>g.assessment_id===a.id);
          return row(a.title || 'Avaliação',[brDate(a.assessment_date),modName(a)].filter(Boolean).join(' · '),
            g?.score==null || g.score==='' ? 'Pendente' : String(g.score).replace('.',',')+' / '+(a.max_score || 10),
            [a.assessment_type,'Peso '+(a.weight || 1)].filter(Boolean).join(' · ')+(g?.observation?'\n'+g.observation:''));
        });
      } else if (kind==='componentes') {
        title = 'Componentes curriculares';
        cards = data.modules.filter(m=>m.course_id===enrollment.course_id).map(m=>{
          const group = tests.filter(a=>modId(a)===m.id);
          return row((m.order_index ? m.order_index+'. ' : '')+m.name,
            (m.workload_hours?m.workload_hours+' h · ':'')+group.length+(group.length===1?' avaliação':' avaliações'),
            'Média '+num(avgFor(enrollment,group,grades)),m.description);
        });
      } else {
        title = 'Atividades online';
        cards = data.lessons.filter(l=>l.class_id===enrollment.class_id).map(l=>
          row(l.title || 'Atividade',[brDate(l.lesson_date),modName(l)].filter(Boolean).join(' · '),'',l.content_summary));
      }
      const info=[klass?.class_name && 'Turma '+klass.class_name,enrollment.final_result || enrollment.status].filter(Boolean).join(' · ');
      return `<article class="course-card"><h3>${safe(course?.name || 'Curso')}</h3><small>${safe(info)}</small>
        ${stats}<h4>${title}</h4>${cards.join('') || '<p class="no-days">Nenhum registro nesta turma.</p>'}</article>`;
    }).join('');
  }

  let revision = 0;
  async function refreshDados() {
    const student = selectedStudent();
    if (!student.id) return;

    if (student.id === lastStudentId && lastData) {
      return renderPainel(document.querySelector("[data-curso-subtab].active")?.dataset.cursoSubtab || "notas");
    }

    const current = ++revision;
    lastStudentId = student.id;
    lastData = null;

    ["cursoNotasDados", "cursoComponentesDados", "cursoOnlineDados"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) {
        el.className = "curso-empty";
        el.innerHTML = "Carregando dados lançados em cursos...";
      }
    });

    try {
      const data = await loadData();
      if (current !== revision || student.id !== selectedStudent().id) return;
      lastData = data;
      renderPainel(document.querySelector("[data-curso-subtab].active")?.dataset.cursoSubtab || "notas");
    } catch (error) {
      if (current !== revision || student.id !== selectedStudent().id) return;
      console.error(error);
      ["cursoNotasDados", "cursoComponentesDados", "cursoOnlineDados"].forEach((id) => {
        const el = document.getElementById(id);
        if (el) {
          el.className = "curso-empty";
          el.textContent = "Não foi possível consultar os cursos. Tente novamente em instantes.";
        }
      });
    }
  }

  const box = document.querySelector("#courses-online .familia-cursos-aviso");
  if (!box) return;
  box.innerHTML = baseBoxHtml();
  const refreshIfOpen = () => {
    if (box.closest('.family-section-panel').classList.contains('active')) showCourse();
  };
  document.addEventListener('family-courses', showCourse);
  document.addEventListener('family-student-ready', refreshIfOpen);
  document.getElementById('student-selector').addEventListener('change', () => {
    revision++;
    lastStudentId = '';
    lastData = null;
    box.querySelectorAll('[data-curso-panel] > div').forEach(node=>node.replaceChildren());
    refreshIfOpen();
  });
  refreshIfOpen();
})();
