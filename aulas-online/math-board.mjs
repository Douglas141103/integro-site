const palette = ['#183f36', '#111111', '#c43f3f', '#245edb', '#14814d', '#e69b16', '#873ab8'];
const ink = '#183f36';
const format = new Intl.NumberFormat('pt-BR', {maximumFractionDigits: 3, useGrouping: false});
const inRange = (value, min, max) => Number.isFinite(value) && value >= min && value <= max;
const decimal = value => inRange(value, -10000, 10000) && Math.abs(value * 1000 - Math.round(value * 1000)) < 1e-8;
const integer = (value, min, max) => Number.isInteger(value) && inRange(value, min, max);
const mathTool = name => name === 'number-line' || name === 'fraction-bar';

export function validMathAction(action) {
  if (!action || action.type !== 'math' || !palette.includes(action.color) ||
      !Array.isArray(action.position) || action.position.length !== 2 ||
      !inRange(action.position[0], 0, 1) || !inRange(action.position[1], 0, 1)) return false;
  if (action.kind === 'number-line') {
    return decimal(action.min) && decimal(action.max) && action.min < action.max &&
      integer(action.divisions, 1, 40) && (action.marker === null ||
        decimal(action.marker) && inRange(action.marker, action.min, action.max));
  }
  return action.kind === 'fraction-bar' && integer(action.parts, 1, 24) && integer(action.filled, 0, action.parts);
}

export function normalizeMathAction(action) {
  const {kind, color, position} = action;
  const normalized = {type: 'math', kind, color, position: position.map(value => Math.round(value * 10000) / 10000)};
  if (kind === 'number-line') {
    const {min, max, divisions, marker} = action;
    return {...normalized, min, max, divisions, marker};
  }
  return {...normalized, parts: action.parts, filled: action.filled};
}

// Work in thousandths so the tick at zero is exact, including decimal ranges.
const units = n => Math.round(n * 1000);
function gcd(a,b) {
  while (b) [a,b] = [b, a % b];
  return Math.abs(a);
}
function scaleLabel(n, divisions) {
  if (n % divisions === 0) return format.format(n / divisions / 1000 || 0);
  const denominator = 1000 * divisions;
  const common = gcd(n, denominator);
  return (n / common) + '/' + (denominator / common);
}
function autoDivisions(min,max) {
  if (!decimal(min) || !decimal(max) || min >= max) return null;
  const start = units(min), span = units(max) - start;
  // Try unit ticks first for integers, then a decimal step suited to the range.
  if (span <= 40000 && start % 1000 === 0 && span % 1000 === 0) return span / 1000;
  const precision = [1000,100,10,1].find(s => start % s === 0 && span % s === 0);
  const step = [1,2,5,10,20,25,50,100,200,250,500,1000,2000,2500,5000,10000,20000,25000,50000,100000,200000,250000,500000,1000000]
    .find(s => s >= precision && span <= s * 40 && span % s === 0 && span / s >= 2 &&
      (start >= 0 || max <= 0 || start % s === 0));
  if (step) return span / step;
  const common = gcd(start, span);
  if (start < 0 && max > 0 && span <= 40 * common) return span / common;
  for (let count = 10; count >= 2; count--) if (span % count === 0) return count;
  return Math.min(10,span);
}

function numberLine(a) {
  const items = [], n = a.divisions, start = units(a.min), span = units(a.max)-start;
  const labels = Array.from({length:n+1}, (_,i)=>scaleLabel(start*n + span*i, n));
  // Use the same deterministic layout for teacher, pupils, preview and PNG.
  const digits = Math.max(...labels.map(t=>t.length));
  const width = n >= 10 || digits > 4 ? 736 : 640;
  const margin = Math.max(55, 8 + Math.max(labels[0].length,labels[n].length)*7);
  const left = margin, right = width - margin, gap = (right-left)/n;
  const marker = a.marker === null ? null : format.format(a.marker || 0);
  const y = marker === null ? 26 : 48;
  const font = gap >= digits*19+4 ? 28 : gap*2 >= digits*13+4 ? 20 : 18;
  const stagger = gap < digits*font*.66+3;
  const vertical = stagger && 2*gap < digits*font*.66+3;
  const size = vertical ? Math.min(19, Math.floor(gap*.88)) : font;
  const height = Math.max(94, y + (vertical ? 26+Math.ceil(digits*size*.69) : stagger ? 74 : 46));
  items.push({tag:'line', x:left, y, x2:right, y2:y, color:a.color});
  labels.forEach((text,i)=>{
    const x = left + gap*i, zero = text==='0';
    const low = !vertical && stagger && i%2===1;
    items.push({tag:'line',x,y:y-(zero?11:7),x2:x,y2:y+(low?32:8),color:zero?a.color:ink,weight:zero?3:2});
    items.push({tag:'text',x,y:y+(vertical?15:low?55:34),text,color:ink,size,vertical,bold:zero});
  });
  if (marker !== null) {
    const x=left+(right-left)*(units(a.marker)-start)/span;
    items.push({tag:'dot',x,y,r:7,color:a.color});
    items.push({tag:'text',x,y:28,text:marker,color:ink,size:20,bold:true});
  }
  return {width,height,items};
}

// Diagrams use uniform scaling in both portrait and landscape.
function diagram(a) {
  const items = [];
  if (a.kind === 'fraction-bar') {
    const width = 440, left = 16, length = width - 2 * left;
    const part = length / a.parts;
    items.push({tag: 'rect', x: left, y: 42, w: length, h: 35, color: '#ffffff'});
    if (a.filled) items.push({tag: 'rect', x: left, y: 42, w: part * a.filled, h: 35, color: a.color});
    items.push({tag: 'outline', x: left, y: 42, w: length, h: 35, color: ink});
    for (let i = 1; i < a.parts; i++) items.push({tag: 'line', x: left + i*part, y: 42, x2: left + i*part, y2: 77, color: ink});
    items.push({tag: 'text', x: width/2, y: 28, text: a.filled + '/' + a.parts, color: ink, size:24});
    return {width, height: 90, items};
  }
  return numberLine(a);
}

export function drawMathAction(ctx, action, width, height) {
  if (!validMathAction(action) || !ctx || !(width > 0 && height > 0)) return;
  const shape = diagram(action);
  const scale = Math.min(width / (width < height ? 768 : 1200), height / 720);
  const pageWidth = width / scale, pageHeight = height / scale;
  const x = Math.max(0, Math.min(pageWidth - shape.width, action.position[0]*pageWidth - shape.width/2));
  const y = Math.max(0, Math.min(pageHeight - shape.height, action.position[1]*pageHeight - shape.height/2));
  ctx.save();
  try {
    ctx.scale(scale, scale);
    ctx.translate(x, y);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    for (const item of shape.items) {
      ctx.fillStyle = ctx.strokeStyle = item.color;
      ctx.lineWidth = item.weight || 2;
      if (item.tag === 'text') {
        ctx.font = (item.bold ? '750 ' : '600 ') + (item.size || 20) + 'px system-ui, sans-serif';
        if (item.vertical) {
          ctx.save();
          ctx.translate(item.x, item.y);
          ctx.rotate(Math.PI/2);
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(item.text, 0, 0);
          ctx.restore();
        } else ctx.fillText(item.text, item.x, item.y);
      }
      else if (item.tag === 'rect') ctx.fillRect(item.x, item.y, item.w, item.h);
      else if (item.tag === 'outline') ctx.strokeRect(item.x, item.y, item.w, item.h);
      else if (item.tag === 'dot') {
        ctx.beginPath(); ctx.arc(item.x, item.y, item.r, 0, 2*Math.PI); ctx.fill();
      } else {
        ctx.beginPath(); ctx.moveTo(item.x, item.y); ctx.lineTo(item.x2, item.y2); ctx.stroke();
      }
    }
  } finally { ctx.restore(); }
}

const svgNS = 'http://www.w3.org/2000/svg';
function preview(svg, action) {
  svg.replaceChildren();
  if (!action) return;
  const {width, height, items} = diagram(action);
  svg.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
  svg.style.setProperty('--preview-width', Math.ceil(width * .78) + 'px');
  for (const item of items) {
    const tag = item.tag === 'dot' ? 'circle' : item.tag === 'outline' ? 'rect' : item.tag;
    const node = svg.ownerDocument.createElementNS(svgNS, tag);
    let attrs;
    if (tag === 'circle') attrs = {cx:item.x, cy:item.y, r:item.r, fill:item.color};
    if (tag === 'text') {
      attrs = {x:item.x, y:item.y, fill:item.color, 'text-anchor':'middle', 'font-size':item.size||20, 'font-weight':item.bold?750:600, 'font-family':'system-ui, sans-serif'};
      if (item.vertical) Object.assign(attrs, {transform:'rotate(90 '+item.x+' '+item.y+')','text-anchor':'start','dominant-baseline':'central'});
      node.textContent = item.text;
    }
    if (tag === 'line') attrs = {x1:item.x, y1:item.y, x2:item.x2, y2:item.y2, stroke:item.color, 'stroke-width':item.weight||2};
    if (tag === 'rect') attrs = {x:item.x, y:item.y, width:item.w, height:item.h,
      fill:item.tag === 'outline' ? 'none' : item.color, stroke:item.tag === 'outline' ? item.color : 'none', 'stroke-width':2};
    for (const [name,value] of Object.entries(attrs)) node.setAttribute(name, value);
    svg.append(node);
  }
}

export function mountMathBoard(root, {submit}) {
  const doc = root.ownerDocument, tool = root.querySelector('#board-tool'), color = root.querySelector('#board-color');
  const added = [['number-line','Reta numérica'], ['fraction-bar','Barra de fração']].map(([value, label]) => {
    const option = doc.createElement('option'); option.value = value; option.textContent = label; tool.append(option); return option;
  });
  const panel = doc.createElement('section');
  panel.className = 'math-board'; panel.hidden = true;
  panel.setAttribute('aria-label', 'Configurar objeto de matemática');
  panel.innerHTML = `
    <fieldset class="math-fields" data-kind="number-line"><legend>Reta numérica</legend>
      <label>Início<input name="min" type="text" inputmode="text" maxlength="12" value="0" required></label>
      <label>Fim<input name="max" type="text" inputmode="text" maxlength="12" value="10" required></label>
      <label>Divisões<input name="divisions" type="number" value="10" min="1" max="40" step="1" required></label>
      <label>Marcador (opcional)<input name="marker" type="text" inputmode="text" maxlength="12" value="" placeholder="Sem ponto"></label></fieldset>
    <button type="button" class="math-auto secondary">Escala automática</button>
    <fieldset class="math-fields" data-kind="fraction-bar"><legend>Barra de fração</legend>
      <label>Partes iguais<input name="parts" type="number" value="4" min="1" max="24" step="1" required></label>
      <label>Partes coloridas<input name="filled" type="number" value="3" min="0" max="24" step="1" required></label></fieldset>
    <p class="math-summary"></p>
    <div class="math-scroll" tabindex="0" aria-label="Prévia do objeto"><svg class="math-preview" role="img" aria-label="Prévia do objeto"></svg></div>
    <button type="button" class="math-expand secondary" aria-pressed="false">Ampliar prévia</button>
    <p class="math-hint" role="status"></p><button type="button" class="secondary math-center">Inserir no centro</button>`;
  root.querySelector('.board-toolbar').after(panel);
  const fields = Object.fromEntries([...panel.querySelectorAll('input')].map(el => [el.name, el]));
  const hint = panel.querySelector('.math-hint'), center = panel.querySelector('.math-center'), svg = panel.querySelector('svg');
  const auto = panel.querySelector('.math-auto'), summary = panel.querySelector('.math-summary');
  const expand = panel.querySelector('.math-expand'), scroller = panel.querySelector('.math-scroll');
  let writable = false, automatic = true;
  const number = field => {
    const raw = field.value.trim().replace('−','-').replace(',','.');
    return /^[+-]?(?:\d+(?:\.\d{0,3})?|\.\d{1,3})$/.test(raw) ? Number(raw) : NaN;
  };
  function resetScale() {
    automatic = !automatic;
    update();
    if (!automatic) { fields.divisions.focus(); fields.divisions.select(); }
  }
  function edit(event) {
    if (event.target === fields.divisions) automatic = false;
    update();
  }
  function enlarge() {
    const expanded = scroller.classList.toggle('expanded');
    expand.setAttribute('aria-pressed', String(expanded));
    expand.textContent = expanded ? 'Ver prévia inteira' : 'Ampliar prévia';
    scroller.scrollLeft = 0;
  }

  function read(position) {
    const action = {type:'math', kind:tool.value, color:color.value, position};
    if (action.kind === 'number-line') {
      action.min = number(fields.min);
      action.max = number(fields.max);
      action.divisions = automatic ? autoDivisions(action.min,action.max) : fields.divisions.valueAsNumber;
      action.marker = fields.marker.value.trim() === '' ? null : number(fields.marker);
    } else {
      action.parts = fields.parts.valueAsNumber;
      action.filled = fields.filled.valueAsNumber;
    }
    return action;
  }
  function update() {
    panel.hidden = !mathTool(tool.value);
    if (panel.hidden) return;
    for (const fieldset of panel.querySelectorAll('fieldset')) {
      fieldset.hidden = fieldset.dataset.kind !== tool.value;
      fieldset.disabled = !writable || fieldset.hidden;
    }
    fields.filled.max = fields.parts.value || '24';
    const action = read([.5,.5]), valid = validMathAction(action), line = action.kind === 'number-line';
    auto.hidden = !line;
    auto.disabled = !writable;
    auto.setAttribute('aria-pressed',String(automatic));
    auto.textContent = automatic ? '✓ Escala automática' : 'Voltar à escala automática';
    auto.title = automatic ? 'Definir manualmente o número de divisões' : 'Recalcular as divisões pelos limites da reta';
    if (line && automatic) fields.divisions.value = action.divisions ?? '';
    center.disabled = !writable || !valid;
    scroller.hidden = expand.hidden = summary.hidden = !valid;
    svg.toggleAttribute('hidden', !valid);
    if (!valid) svg.removeAttribute('aria-label');
    preview(svg, valid ? action : null);
    const {min,max,divisions,parts,filled} = action;
    let message = 'Toque no quadro para posicionar ou insira no centro.';
    if (!writable) message = 'Aguarde a liberação do quadro para inserir.';
    else if (!valid) {
      if (!line) message = !integer(parts,1,24) ? 'Escolha de 1 a 24 partes iguais.' :
        'Use de 0 a '+parts+' partes coloridas, em números inteiros.';
      else if (!decimal(min) || !decimal(max)) message = 'Use números de −10.000 a 10.000, sem separar milhares e com até três casas decimais.';
      else if (min >= max) message = 'O início deve ser menor que o fim.';
      else if (!integer(divisions,1,40)) message = 'Use de 1 a 40 divisões inteiras ou volte à escala automática.';
      else message = 'Escolha um marcador de '+format.format(min)+' a '+format.format(max)+' ou deixe em branco.';
    }
    if (valid && line) {
      const step = scaleLabel(units(max)-units(min), divisions);
      summary.textContent = 'Passo de '+step+' · '+divisions+(divisions===1?' intervalo':' intervalos')+' · '+(divisions+1)+' marcas';
    } else if (valid) {
      summary.textContent = filled+'/'+parts+' · '+((filled*100000)%parts?'≈ ':'')+format.format(filled*100/parts)+'% da barra';
    }
    if (hint.textContent !== message) hint.textContent = message;
    if (valid) svg.setAttribute('aria-label', action.kind === 'fraction-bar' ?
      'Prévia: ' + action.filled + ' de ' + action.parts + ' partes coloridas.' :
      'Prévia: reta de ' + format.format(action.min) + ' a ' + format.format(action.max) + ' com ' + action.divisions + ' divisões' +
      (action.marker === null ? '.' : ' e marcador em ' + format.format(action.marker) + '.'));
  }
  function placeAt(position) {
    if (!mathTool(tool.value)) return false;
    const action = read(position);
    if (writable && validMathAction(action)) submit(normalizeMathAction(action));
    return true;
  }
  const insert = () => {
    if (center.disabled || !placeAt([.5,.5])) return;
    const viewport = root.querySelector('#board-viewport');
    if (!viewport) return;
    viewport.scrollLeft = (viewport.scrollWidth-viewport.clientWidth)/2;
    viewport.scrollTop = (viewport.scrollHeight-viewport.clientHeight)/2;
    const bounds = viewport.getBoundingClientRect(), middle = bounds.top + bounds.height/2;
    if (middle < 80 || middle > doc.defaultView.innerHeight - 140) {
      viewport.scrollIntoView?.({block:'center',inline:'nearest'});
    }
  };
  tool.addEventListener('change', update); color.addEventListener('change', update);
  auto.addEventListener('click',resetScale); expand.addEventListener('click',enlarge);
  panel.addEventListener('input', edit); center.addEventListener('click', insert);
  update();
  return {placeAt, setWritable(value) {
    if (writable !== Boolean(value)) { writable = Boolean(value); update(); }
  }, dispose() {
    tool.removeEventListener('change', update); color.removeEventListener('change', update);
    auto.removeEventListener('click',resetScale); expand.removeEventListener('click',enlarge);
    panel.removeEventListener('input', edit); center.removeEventListener('click', insert);
    if (mathTool(tool.value)) tool.value = 'pen';
    for (const option of added) option.remove();
    panel.remove(); writable = false;
  }};
}
