const areas = {
  pedagogico: ['Coordenação pedagógica', '#1e785b'],
  financas: ['Finanças e investimentos', '#265fa3'],
  tecnologia: ['Tecnologia e desenvolvimento', '#6747a0'],
  juridico: ['Jurídico', '#745635'],
  qualidade: ['Qualidade', '#a23f66'],
  secretaria_geral: ['Secretaria-geral', '#56712c'],
  quadro_escrita: ['Quadro · Escrita', '#087e84'],
  quadro_equacoes: ['Quadro · Equações', '#4266bc'],
  quadro_resumos: ['Quadro · Resumos', '#91630c'],
  quadro_questoes: ['Quadro · Questões comentadas', '#a75432'],
  caderno: ['Caderno online', '#6c52a0'],
  planejamento: ['Planejamento pedagógico', '#265e65'],
  plano_individual: ['Plano individual do aluno', '#91613a'],
  acompanhamento: ['Perfil e evolução do aluno', '#8a4275'],
  mapeamento: ['Mapeamento pedagógico', '#576a94'],
  memorandos: ['Documentos e memorandos', '#916018'],
  satisfacao: ['Pesquisa de satisfação', '#5c772e'],
  jogo_descubra: ['Integro Box · Descubra!', '#a64f51'],
  chat_jogos: ['Integro Box · Moderação', '#35759e']
};
const fmt = new Intl.NumberFormat('pt-BR');
const pct = new Intl.NumberFormat('pt-BR', {style:'percent', maximumFractionDigits: 1});
const money = new Intl.NumberFormat('pt-BR', {style:'currency', currency:'USD'});
const time = new Intl.DateTimeFormat('pt-BR', {timeZone:'America/Manaus', hour:'2-digit', minute:'2-digit'});
const date = new Intl.DateTimeFormat('pt-BR', {timeZone:'America/Manaus', day:'2-digit', month:'2-digit', year:'numeric'});
const n = value => Math.max(0, Number(value) || 0);
function node(tag, cls, value) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (value !== undefined) el.textContent = value;
  return el;
}
function pathPoint(progress) {
  const angle = Math.PI * (1 - progress);
  return [100 + 86 * Math.cos(angle), 96 - 86 * Math.sin(angle)].join(' ');
}
function arcChart(parts, label, value) {
  const box = node('div','api-arc');
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns,'svg');
  svg.setAttribute('viewBox','0 0 200 106');
  svg.setAttribute('aria-hidden','true');
  function arc(a,b,color) {
    const path = document.createElementNS(ns,'path');
    path.setAttribute('d','M ' + pathPoint(a) + ' A 86 86 0 0 1 ' + pathPoint(b));
    path.setAttribute('fill','none');
    path.setAttribute('stroke',color);
    path.setAttribute('stroke-width','12');
    svg.append(path);
  }
  arc(0,1,'#dce6e0');
  let start = 0;
  for (const part of parts) {
    const end = Math.min(1, start + part.share);
    if (end > start) arc(start,end,part.color);
    start = end;
  }
  const center = node('div','api-arc-value');
  center.append(node('strong',String(value).length > 9 ? 'api-small-number' : '',value),node('span','',label));
  box.append(svg,center);
  return box;
}
function detail(title,value) {
  const block = node('div','api-detail');
  block.append(node('dt','',title),node('dd','',value));
  return block;
}
function render(container,data,unit,showZero) {
  const tokenMode = unit === 'tokens';
  const source = new Map(data.areas.map(r => [r.area,r]));
  const keys = [...new Set([...Object.keys(areas), ...source.keys()])];
  const rows = keys.map(key => {
    const [label,color] = Object.hasOwn(areas,key) ? areas[key] : ['Outros serviços','#64746e'];
    const row = source.get(key) || {};
    return {label,color,calls:n(row.chamadas),errors:n(row.falhas),tokens:n(row.tokens),reported:n(row.com_tokens),recovered:n(row.recuperadas),value:n(row[unit])};
  }).sort((a,b) => b.value-a.value || b.calls-a.calls || a.label.localeCompare(b.label,'pt-BR'));
  const sum = field => rows.reduce((total,row) => total + row[field],0);
  const total = sum('value'), calls = sum('calls'), reported = sum('reported');
  const noTokenData = tokenMode && calls > 0 && reported === 0;
  const part = r => ({share:total ? r.value/total : 0,color:r.color});
  const top = node('div','api-overview');
  const gauge = node('div','api-total');
  gauge.append(node('h3','','Consumo total'),arcChart(rows.map(part),tokenMode ? 'tokens informados' : 'chamadas',noTokenData ? '—' : fmt.format(total)));
  const summary = node('dl','api-details');
  summary.append(detail('Chamadas registradas',fmt.format(calls)),detail('Chamadas com falha',fmt.format(sum('errors'))),
    detail('Tokens informados',calls && !reported ? 'Sem informação' : fmt.format(sum('tokens'))),detail('Chamadas com contagem de tokens',fmt.format(sum('reported')) + ' de ' + fmt.format(calls)));
  top.append(gauge,summary);
  const breakdown = node('section','api-breakdown');
  const head = node('div','api-breakdown-head');
  head.append(node('h3','','Consumo por área'));
  const zero = node('label','api-zero');
  const check = node('input'); check.type='checkbox'; check.checked=showZero.value;
  zero.append(check,document.createTextNode('Incluir áreas sem chamadas'));
  head.append(zero); breakdown.append(head);
  const cards = node('div','api-areas');
  function drawAreas() {
    cards.replaceChildren();
    for (const row of rows.filter(r => r.calls || showZero.value)) {
      const item = node('div','api-area');
      item.style.setProperty('--area-color',row.color);
      const title = node('h4','',row.label);
      const unknown = tokenMode && row.calls > 0 && !row.reported;
      const share = unknown ? 'Tokens sem informação' : total ? pct.format(row.value/total) + (tokenMode ? ' dos tokens informados' : ' do total') : 'Sem participação calculável';
      item.append(title,arcChart([part(row)],tokenMode ? 'tokens' : 'chamadas',unknown ? '—' : fmt.format(row.value)),node('p','api-share',share));
      cards.append(item);
    }
    if (!calls && !showZero.value) cards.append(node('p','api-empty','Nenhuma chamada registrada neste período.' + (data.ultimo_dia ? ' Último uso confirmado em ' + data.ultimo_dia.split('-').reverse().join('/') + '.' : '')));
  }
  check.addEventListener('change',() => { showZero.value=check.checked; drawAreas(); });
  drawAreas(); breakdown.append(cards);
  const coverage = node('p','api-note','Contagem automática desde ' + date.format(new Date(data.desde)) + ', às ' +
    time.format(new Date(data.desde)) + ' (Manaus). Tokens somam os dados de entrada e saída informados pela API.');
  container.replaceChildren(top,breakdown,coverage);
  if (sum('recovered')) {
    const count = sum('recovered');
    container.append(node('p','api-note','O total inclui ' + fmt.format(count) + (count === 1 ? ' chamada confirmada' : ' chamadas confirmadas') + ' pelo histórico de atividades anterior à medição automática. Os registros antigos não informam tokens.'));
  }
  if (n(data.pedidos_quadro_anteriores)) {
    container.append(node('p','api-note','O quadro recebeu ' + fmt.format(data.pedidos_quadro_anteriores) + ' solicitações antes da medição automática neste período. O histórico inclui operações resolvidas localmente e não identifica quais chegaram à OpenAI.'));
  }
  if (data.ciclo) {
    const cycle = data.ciclo, history = node('section','api-history');
    const ended = cycle.vence && new Date(cycle.vence) <= new Date(data.atualizado);
    const cycleDate = cycle.vence ? date.format(new Date(cycle.vence)) : '';
    history.append(node('h3','','Crédito das coordenações'),
      node('p','',cycleDate ? (ended ? 'Ciclo encerrado em ' : 'Ciclo com vencimento em ') + cycleDate + ' · Registro interno do ciclo completo.' : 'Registro interno do ciclo completo.'));
    const figures=node('dl','api-finance');
    figures.append(detail('Crédito verificado no ciclo',money.format(n(cycle.limite))),detail('Valor liquidado',money.format(n(cycle.liquidado))),detail('Reservas registradas',money.format(n(cycle.reservado))));
    if (n(cycle.limite) > 0) {
      const limit=n(cycle.limite), paid=n(cycle.liquidado)/limit, held=n(cycle.reservado)/limit;
      const balance=node('div','api-cycle-layout'), meter=node('div','api-cycle-meter');
      meter.append(arcChart([{share:paid,color:'#24664e'},{share:held,color:'#a86b18'}],
        'liquidado no ciclo',pct.format(paid)));
      figures.children[1].classList.add('api-paid');
      figures.children[2].classList.add('api-held');
      balance.append(meter,figures); history.append(balance);
    } else { history.append(figures); }
    container.append(history);
  }
}
export function mountUsage(panel,client) {
  if (panel.dataset.usageMounted) return;
  panel.dataset.usageMounted='1';
  const select = panel.querySelector('[data-api-period]'), unit=panel.querySelector('[data-api-unit]');
  const reload=panel.querySelector('[data-api-reload]'),status=panel.querySelector('[data-api-status]'),report=panel.querySelector('[data-api-report]');
  let serial=0, data=null, last=0, loading=false;
  const showZero={value:false};
  function visible() { return panel.classList.contains('active') && !panel.hidden && !document.hidden; }
  async function update() {
    const ticket=++serial;
    loading=true; reload.disabled=true;
    status.textContent='Atualizando consumo…';
    try {
      const result=await client.rpc('gestao_uso_api',{p_dias:Number(select.value)});
      if(ticket!==serial) return;
      if(result.error || !Array.isArray(result.data?.areas)) throw new Error();
      data=result.data; last=Date.now();
      render(report,data,unit.value,showZero);
      const br = day => day.split('-').reverse().join('/');
      status.textContent=br(data.inicio) + ' a ' + br(data.fim) + ' · Atualizado às ' + time.format(new Date(data.atualizado)) + ' (Manaus).';
    } catch {
      if(ticket===serial) status.textContent=data ? 'Falha ao atualizar. Exibindo a última leitura deste período.' : 'Não foi possível carregar o consumo. Use Atualizar para tentar novamente.';
    } finally {
      if(ticket===serial) { loading=false; reload.disabled=false; }
    }
  }
  function refreshVisible() { if(visible() && !loading && Date.now()-last>=60000) void update(); }
  reload.addEventListener('click',update);
  select.addEventListener('change',() => { data=null; last=0; report.replaceChildren(); void update(); });
  unit.addEventListener('change',() => { if(data) render(report,data,unit.value,showZero); });
  new MutationObserver(refreshVisible).observe(panel,{attributes:true,attributeFilter:['class','hidden']});
  document.addEventListener('visibilitychange',refreshVisible);
  window.setInterval(refreshVisible,60000);
  refreshVisible();
}
