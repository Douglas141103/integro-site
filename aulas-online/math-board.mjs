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
    items.push({tag: 'text', x: width/2, y: 28, text: a.filled + '/' + a.parts, color: ink});
    return {width, height: 90, items};
  }
  const width = 640, left = 55, right = width - left, y = 48;
  items.push({tag: 'line', x: left, y, x2: right, y2: y, color: a.color});
  const tickGap = (right-left) / a.divisions;
  for (let i = 0; i <= a.divisions; i++) {
    const x = left + i * tickGap;
    items.push({tag: 'line', x, y: y-6, x2: x, y2: y+7, color: ink});
    const end = i === 0 || i === a.divisions;
    const value = i === a.divisions ? a.max : a.min + (a.max-a.min) * i / a.divisions;
    // Avoid rounded intermediate values and overlapping labels for dense intervals.
    if (end || tickGap >= 74 && decimal(value)) {
      items.push({tag: 'text', x, y: 81, text: format.format(Math.round(value*1000)/1000 || 0), color: ink});
    }
  }
  if (a.marker !== null) {
    const x = left + (right-left) * (a.marker-a.min) / (a.max-a.min);
    items.push({tag: 'dot', x, y, r: 7, color: a.color});
    items.push({tag: 'text', x, y: 28, text: format.format(a.marker), color: ink});
  }
  return {width, height: 94, items};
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
    ctx.lineWidth = 2;
    ctx.font = '600 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    for (const item of shape.items) {
      ctx.fillStyle = ctx.strokeStyle = item.color;
      if (item.tag === 'text') ctx.fillText(item.text, item.x, item.y);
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
  for (const item of items) {
    const tag = item.tag === 'dot' ? 'circle' : item.tag === 'outline' ? 'rect' : item.tag;
    const node = svg.ownerDocument.createElementNS(svgNS, tag);
    let attrs;
    if (tag === 'circle') attrs = {cx:item.x, cy:item.y, r:item.r, fill:item.color};
    if (tag === 'text') {
      attrs = {x:item.x, y:item.y, fill:item.color, 'text-anchor':'middle', 'font-size':20, 'font-weight':600};
      node.textContent = item.text;
    }
    if (tag === 'line') attrs = {x1:item.x, y1:item.y, x2:item.x2, y2:item.y2, stroke:item.color, 'stroke-width':2};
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
      <label>Início<input name="min" type="number" value="0" min="-10000" max="10000" step="0.001" required></label>
      <label>Fim<input name="max" type="number" value="10" min="-10000" max="10000" step="0.001" required></label>
      <label>Divisões<input name="divisions" type="number" value="10" min="1" max="40" step="1" required></label>
      <label>Marcador (opcional)<input name="marker" type="number" value="5" step="0.001"></label></fieldset>
    <fieldset class="math-fields" data-kind="fraction-bar"><legend>Barra de fração</legend>
      <label>Partes iguais<input name="parts" type="number" value="4" min="1" max="24" step="1" required></label>
      <label>Partes coloridas<input name="filled" type="number" value="3" min="0" max="24" step="1" required></label></fieldset>
    <svg class="math-preview" role="img" aria-label="Prévia do objeto"></svg>
    <p class="math-hint" role="status"></p><button type="button" class="secondary math-center">Inserir no centro</button>`;
  root.querySelector('.board-toolbar').after(panel);
  const fields = Object.fromEntries([...panel.querySelectorAll('input')].map(el => [el.name, el]));
  const hint = panel.querySelector('.math-hint'), center = panel.querySelector('button'), svg = panel.querySelector('svg');
  let writable = false;

  function read(position) {
    const action = {type:'math', kind:tool.value, color:color.value, position};
    if (action.kind === 'number-line') {
      for (const key of ['min','max','divisions']) action[key] = fields[key].valueAsNumber;
      action.marker = fields.marker.value === '' && !fields.marker.validity.badInput ? null : fields.marker.valueAsNumber;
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
      fieldset.disabled = !writable;
    }
    fields.filled.max = fields.parts.value || '24';
    fields.marker.min = fields.min.value;
    fields.marker.max = fields.max.value;
    const action = read([.5,.5]), valid = validMathAction(action);
    center.disabled = !writable || !valid;
    svg.toggleAttribute('hidden', !valid);
    preview(svg, valid ? action : null);
    const message = !writable ? 'Aguarde a liberação do quadro para inserir.' : valid ?
      'Toque no quadro para posicionar ou use o botão abaixo.' : tool.value === 'number-line' ?
      'Use início menor que o fim, de 1 a 40 divisões e um marcador dentro do intervalo. Os valores aceitam até três casas decimais.' :
      'Use de 1 a 24 partes iguais. A quantidade colorida deve estar entre zero e o total de partes.';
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
  const insert = () => placeAt([.5,.5]);
  tool.addEventListener('change', update); color.addEventListener('change', update);
  panel.addEventListener('input', update); center.addEventListener('click', insert);
  update();
  return {placeAt, setWritable(value) {
    if (writable !== Boolean(value)) { writable = Boolean(value); update(); }
  }, dispose() {
    tool.removeEventListener('change', update); color.removeEventListener('change', update);
    panel.removeEventListener('input', update); center.removeEventListener('click', insert);
    if (mathTool(tool.value)) tool.value = 'pen';
    for (const option of added) option.remove();
    panel.remove(); writable = false;
  }};
}
