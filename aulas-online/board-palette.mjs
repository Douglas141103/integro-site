// The native controls own each value. Every input path dispatches the same change event.
export function mountBoardPalette(root, onStyleChange) {
  const doc = root.ownerDocument;
  const tool = root.querySelector('#board-tool');
  const color = root.querySelector('#board-color');
  const width = root.querySelector('#board-width');
  const life = new doc.defaultView.AbortController();
  const events = {signal: life.signal};
  const nativeTool = tool.closest('label');
  nativeTool.classList.add('board-native-tool');
  const rack = doc.createElement('div');
  rack.className = 'board-tool-rack';
  rack.setAttribute('role','group');
  rack.setAttribute('aria-label','Ferramentas');
  const heading = doc.createElement('span');
  heading.className = 'board-control-label';
  heading.textContent = 'Ferramentas';
  rack.append(heading);
  const paths = {
    pen:'M4 20l4-1 12-12-3-3L5 16z M14 7l3 3',
    'ink-ai':'M3 17c3-8 8-12 8-8s-8 10-6 11 8-10 9-8-4 7-2 7 4-4 7-4 M18 3v4 M16 5h4',
    shape:'M3 4h10v10H3z M15 10a6 6 0 1 1-5 7',
    eraser:'M4 14l10-10 7 7-10 10H9z M8 10l7 7 M11 21h10',
    text:'M3 6V4h18v2 M12 4v16 M8 20h8',
    'ai-equation':'M3 7l8 12 M11 7L3 19 M14 10h7 M14 15h7',
    'ai-summary':'M4 3h16v18H4z M7 8h10 M7 12h10 M7 16h6',
    'ai-question':'M4 4h16v13H9l-5 4z M9 8q0-3 4-2t-1 5 M12 13v1',
    'number-line':'M2 13h20 M5 9v8 M12 10v6 M19 9v8',
    'fraction-bar':'M2 7h20v10H2z M9 7v10 M15 7v10'
  };
  const shortcuts = Array.from(tool.options, option => {
    const button = doc.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-label',option.textContent);
    const ns = 'http://www.w3.org/2000/svg';
    const icon = doc.createElementNS(ns,'svg');
    icon.setAttribute('viewBox','0 0 24 24');
    icon.setAttribute('aria-hidden','true');
    const path = doc.createElementNS(ns,'path');
    path.setAttribute('d',paths[option.value] || paths.pen);
    icon.append(path);
    const compact = {'ai-equation':'Equação','ai-summary':'Resumo','ai-question':'Questão comentada',shape:'Formas',text:'Texto','fraction-bar':'Frações','number-line':'Reta numérica'};
    button.append(icon,compact[option.value] || option.textContent);
    button.addEventListener('click',()=>{
      tool.value = option.value;
      tool.dispatchEvent(new doc.defaultView.Event('change',{bubbles:true}));
    },events);
    rack.append(button);
    return {button,option};
  });
  nativeTool.after(rack);

  function choices(select, name, label) {
    const nativeLabel = select.closest('label');
    const group = doc.createElement('div');
    group.className = 'board-choice-group';
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', label);
    const heading = doc.createElement('span');
    heading.className = 'board-control-label';
    heading.textContent = label;
    const list = doc.createElement('div');
    list.className = 'board-choices ' + name;
    const buttons = Array.from(select.options, option => {
      const button = doc.createElement('button');
      button.type = 'button';
      button.title = option.textContent;
      button.setAttribute('aria-label', option.textContent);
      const mark = doc.createElement('span');
      mark.setAttribute('aria-hidden', 'true');
      if (name === 'board-colors') mark.style.backgroundColor = option.value;
      else mark.style.height = Math.max(2, Number(option.value) * .65) + 'px';
      button.append(mark);
      button.addEventListener('click', () => {
        select.value = option.value;
        select.dispatchEvent(new doc.defaultView.Event('change', {bubbles: true}));
      }, events);
      list.append(button);
      return {button, value: option.value};
    });
    group.append(heading, list);
    nativeLabel.after(group);
    nativeLabel.hidden = true;
    return {
      refresh(enabled) {
        group.hidden = !enabled;
        for (const {button, value} of buttons) {
          button.setAttribute('aria-pressed', String(value === select.value));
        }
      },
      dispose() { group.remove(); nativeLabel.hidden = false; }
    };
  }
  const swatches = choices(color, 'board-colors', 'Cor');
  const weights = choices(width, 'board-weights', 'Traço');
  function refresh() {
    for (const {button, option} of shortcuts) {
      button.hidden = option.hidden;
      button.setAttribute('aria-pressed', String(tool.value === option.value));
    }
    swatches.refresh(tool.value !== 'eraser');
    weights.refresh(!tool.value.startsWith('ai-')&&!['number-line', 'fraction-bar'].includes(tool.value));
    root.querySelector('.board-toolbar').style.setProperty('--board-current-color', tool.value === 'eraser' ? '#64736d' : color.value);
  }
  function change() { refresh(); onStyleChange(); }
  color.addEventListener('change', change, events);
  width.addEventListener('change', change, events);
  tool.addEventListener('change', refresh, events);
  refresh();
  return {refresh, dispose() { life.abort(); rack.remove(); nativeTool.classList.remove('board-native-tool'); swatches.dispose(); weights.dispose(); }};
}
