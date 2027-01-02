// Only the final JPEG is persisted. Keep originals, camera and crop state in this dialog.
window.mountStudentPhotos = function (client) {
  const table = () => client.from('student_card_photos');
  const dialog = document.getElementById('photoStudio');
  const get = selector => dialog.querySelector(selector);
  const action = key => get('[data-photo="' + key + '"]');
  const video = get('video'), canvas = get('canvas'), file = get('input[type=file]');
  const ctx = canvas.getContext('2d', { alpha: false });
  const zoom = get('input[type=range]'), hint = get('#photoHint');
  const W = canvas.width, H = canvas.height;
  let owner, source, stream, generation = 0, saving = false, facing = 'environment';
  let x, y, angle, drag;
  const report = (message, error = false) => {
    hint.textContent = message;
    hint.classList.toggle('portrait-error', error);
  };

  function section(id) {
    const root = document.getElementById(id);
    root.append(document.getElementById('studentPhotoTemplate').content.cloneNode(true));
    const img = root.querySelector('img'), note = root.querySelector('p');
    const btn = key => root.querySelector('[data-photo="' + key + '"]');
    const slot = {
      id: null, name: '', photo: null, revision: null, version: 0,
      lock(locked) {
        root.querySelectorAll('button').forEach(button => { button.disabled = locked; });
      },
      display(data, message = '', failed = false) {
        slot.photo = data?.jpeg_base64 || null;
        slot.revision = data?.revision || null;
        if (slot.photo) img.src = 'data:image/jpeg;base64,' + slot.photo;
        else img.removeAttribute('src');
        img.hidden = !slot.photo;
        btn('remove').hidden = !slot.photo || failed;
        btn('retry').hidden = !failed;
        btn('camera').hidden = btn('file').hidden = failed;
        note.classList.toggle('portrait-error', failed);
        note.textContent = message || (slot.id
          ? (slot.photo ? 'Foto salva na ficha.' : 'Sem foto. Salve a foto separadamente dos dados da ficha.')
          : (slot.photo ? 'A foto será salva ao cadastrar o aluno.' : 'Opcional. Enquadre o rosto e os ombros.'));
      }
    };
    btn('camera').onclick = () => open(slot, true);
    btn('file').onclick = () => open(slot, false);
    btn('retry').onclick = () => load(slot);
    btn('remove').onclick = async () => {
      if (!slot.id) return slot.display(null);
      if (!confirm('Remover a foto da carteirinha de ' + slot.name + '?')) return;
      const version = slot.version;
      slot.lock(true);
      try {
        await change(slot, null);
        if (version === slot.version) slot.display(null, 'Foto removida.');
      } catch {
        if (version === slot.version) slot.display(null, 'Não foi possível confirmar a remoção. Consulte a foto atual.', true);
      } finally {
        if (version === slot.version) slot.lock(false);
      }
    };
    slot.display(null);
    return slot;
  }

  const draft = section('newStudentPhoto'), current = section('editStudentPhoto');
  document.getElementById('studentForm').addEventListener('reset', () => draft.display(null));
  async function load(slot) {
    const version = ++slot.version;
    slot.display(null, 'Consultando foto…');
    slot.lock(true);
    try {
      const { data, error } = await table().select('jpeg_base64, revision').eq('student_id', slot.id).maybeSingle();
      if (error) throw error;
      if (version === slot.version) slot.display(data);
    } catch {
      if (version === slot.version) slot.display(null, 'Não foi possível consultar a foto.', true);
    } finally {
      if (version === slot.version) slot.lock(false);
    }
  }

  // Never silently replace another operator's recent capture.
  async function change(slot, jpeg) {
    let query;
    if (slot.revision) {
      query = jpeg ? table().update({ jpeg_base64: jpeg, revision: crypto.randomUUID() }) : table().delete();
      query = query.eq('student_id', slot.id).eq('revision', slot.revision);
    } else {
      query = table().insert({ student_id: slot.id, jpeg_base64: jpeg });
    }
    const { data, error } = await query.select('revision').maybeSingle();
    if (error || !data) {
      const failure = new Error('Não foi possível salvar a foto.');
      failure.conflict = !error || error.code === '23505';
      throw failure;
    }
    return { revision: data.revision, jpeg_base64: jpeg };
  }

  function release() {
    generation++;
    if (stream) stream.getTracks().forEach(track => track.stop());
    stream = video.srcObject = null;
    source = drag = null;
    file.value = '';
    ctx.clearRect(0, 0, W, H);
  }
  function close() {
    if (saving) return;
    release();
    owner = null;
    dialog.close();
  }
  action('close').onclick = close;
  dialog.oncancel = e => { e.preventDefault(); close(); };
  window.addEventListener('pagehide', () => {
    release();
    draft.display(null);
    current.version++;
    current.display(null);
    dialog.close();
    owner = null;
  });
  window.addEventListener('pageshow', e => {
    if (e.persisted && current.id) load(current);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && dialog.open && !video.hidden) {
      release();
      stage('idle');
      report('Câmera pausada. Toque em Refazer para abrir novamente.');
    }
  });

  function stage(mode) {
    const live = mode === 'live', editing = mode === 'crop';
    video.hidden = !live && mode !== 'starting';
    canvas.hidden = !editing;
    get('.portrait-frame').hidden = canvas.hidden && video.hidden;
    get('label').hidden = action('rotate').hidden = action('save').hidden = !editing;
    action('flip').hidden = action('capture').hidden = !live;
    action('retake').textContent = editing ? 'Refazer' : 'Abrir câmera';
    action('retake').hidden = live || mode === 'starting' || mode === 'reading';
    action('pick').hidden = editing;
  }

  function open(slot, useCamera) {
    owner = slot;
    const name = slot.id ? slot.name : document.getElementById('studentName').value.trim();
    get('h2').textContent = name || 'Foto 3 × 4';
    action('save').textContent = slot.id ? 'Salvar foto' : 'Usar foto';
    stage('idle');
    report('Escolha uma foto em JPG, PNG ou WebP de até 15 MB.');
    dialog.showModal();
    if (useCamera) camera();
    else file.click();
  }

  async function camera() {
    release();
    const token = generation;
    stage('starting');
    report('Aguardando a câmera…');
    try {
      const feed = await navigator.mediaDevices.getUserMedia({
        audio: false, video: { facingMode: { ideal: facing }, width: { ideal: 1920 }, height: { ideal: 1440 } }
      });
      if (token !== generation) {
        feed.getTracks().forEach(track => track.stop());
        return;
      }
      stream = feed;
      video.srcObject = feed;
      await video.play();
      if (token !== generation) return;
      stage('live');
      report('Centralize o rosto e deixe os ombros visíveis.');
    } catch (err) {
      if (token !== generation) return;
      release();
      stage('idle');
      report(err.name === 'NotAllowedError'
        ? 'Permita o acesso à câmera no navegador ou escolha um arquivo.'
        : 'Câmera indisponível. Confira o dispositivo ou escolha um arquivo.', true);
    }
  }
  action('flip').onclick = () => {
    facing = facing === 'environment' ? 'user' : 'environment';
    camera();
  };
  action('retake').onclick = camera;
  action('pick').onclick = () => file.click();
  action('capture').onclick = () => {
    if (!video.videoWidth || video.readyState < 2) return report('Aguarde a imagem da câmera.', true);
    const frame = document.createElement('canvas');
    frame.width = video.videoWidth;
    frame.height = video.videoHeight;
    frame.getContext('2d').drawImage(video, 0, 0);
    crop(frame);
  };
  file.onchange = async () => {
    const selected = file.files[0];
    if (!selected) return;
    release();
    const token = generation;
    stage('reading');
    report('Abrindo foto…');
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(selected.type) || selected.size > 15 * 1024 * 1024) {
      stage('idle');
      return report('Escolha uma imagem JPG, PNG ou WebP de até 15 MB.', true);
    }
    const url = URL.createObjectURL(selected);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      if (token === generation) crop(img);
    } catch {
      if (token !== generation) return;
      stage('idle');
      report('Não foi possível abrir a imagem. Escolha outra foto.', true);
    } finally {
      URL.revokeObjectURL(url);
    }
  };

  function crop(image) {
    release();
    source = image;
    x = y = angle = 0;
    zoom.value = '1';
    stage('crop');
    draw();
    report('Arraste a foto para ajustar o enquadramento.');
  }
  function draw() {
    if (!source) return;
    const w = angle % 2 ? source.height : source.width;
    const h = angle % 2 ? source.width : source.height;
    const scale = Math.max(W / w, H / h) * Number(zoom.value);
    const clamp = (v, max) => Math.max(-max, Math.min(v, max));
    x = clamp(x, (w * scale - W) / 2);
    y = clamp(y, (h * scale - H) / 2);
    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);
    ctx.translate(W / 2 + x, H / 2 + y);
    ctx.rotate(angle * Math.PI / 2);
    ctx.scale(scale, scale);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(source, -source.width / 2, -source.height / 2);
    ctx.restore();
  }
  zoom.oninput = draw;
  action('rotate').onclick = () => { angle = (angle + 1) % 4; x = y = 0; draw(); };
  canvas.onpointerdown = e => {
    if (saving || !e.isPrimary) return;
    canvas.setPointerCapture(e.pointerId);
    drag = e;
  };
  canvas.onlostpointercapture = () => { drag = null; };
  canvas.onpointermove = e => {
    if (!drag || e.pointerId !== drag.pointerId || saving) return;
    x += (e.clientX - drag.clientX) * W / canvas.clientWidth;
    y += (e.clientY - drag.clientY) * H / canvas.clientHeight;
    drag = e;
    draw();
  };
  canvas.onkeydown = e => {
    if (saving || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
    e.preventDefault();
    x += e.key === 'ArrowLeft' ? -10 : e.key === 'ArrowRight' ? 10 : 0;
    y += e.key === 'ArrowUp' ? -10 : e.key === 'ArrowDown' ? 10 : 0;
    draw();
  };

  action('save').onclick = async () => {
    if (!owner || !source || saving) return;
    const slot = owner, version = owner.version;
    const jpeg = canvas.toDataURL('image/jpeg', .92).split(',')[1];
    saving = true;
    dialog.querySelectorAll('button,input').forEach(el => { el.disabled = true; });
    report('Salvando foto…');
    let done = false;
    try {
      const data = slot.id ? await change(slot, jpeg) : { jpeg_base64: jpeg };
      if (slot.version === version) slot.display(data);
      done = true;
    } catch (err) {
      report(err.conflict
        ? 'A foto mudou. Feche e reabra a ficha para conferir a versão atual.'
        : 'Não foi possível salvar a foto. Verifique a conexão e tente novamente.', true);
    } finally {
      saving = false;
      dialog.querySelectorAll('button,input').forEach(el => { el.disabled = false; });
      if (done) close();
    }
  };

  return {
    edit(student) {
      current.id = student.id;
      current.name = student.full_name;
      load(current);
    },
    clearEdit() {
      current.version++;
      current.id = current.name = null;
      current.display(null);
      if (owner === current) close();
    },
    lockDraft(locked) { draft.lock(locked); },
    async attachDraft(id) {
      if (!draft.photo) return false;
      try {
        await change({ id }, draft.photo);
        return false;
      } catch {
        return true;
      } finally {
        draft.display(null);
      }
    }
  };
};
