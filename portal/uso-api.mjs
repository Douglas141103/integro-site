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
const creditPct = new Intl.NumberFormat('pt-BR',{style:'percent',minimumFractionDigits:2,maximumFractionDigits:2});
const shortDate = iso => iso.split('-').reverse().join('/');

function renderCredit(container,data) {
  const snapshot = data.conferencia, cycle = data.ciclo;
  const cycleValid = cycle?.vence && Date.parse(cycle.vence) > Date.parse(data.atualizado);
  const snapshotValid = snapshot && snapshot.validade >= data.fim;
  const useSnapshot = snapshotValid || (snapshot && !cycleValid && (!cycle?.vence || snapshot.validade >= new Date(cycle.vence).toISOString().slice(0,10)));
  const block = node('section','api-credit');
  const official = node('a','api-credit-link','Consultar faturamento na OpenAI');
  official.href='https://platform.openai.com/settings/organization/billing/overview';
  official.target='_blank'; official.rel='noopener noreferrer';
  if (!useSnapshot && !cycle) {
    block.append(node('h3','','Cota sem valor confirmado'),node('p','api-note','É preciso registrar o crédito total e o saldo restante para calcular o percentual consumido.'),official);
    container.replaceChildren(block); return;
  }
  const limit = n(useSnapshot ? snapshot.credito : cycle.limite);
  const spent = useSnapshot ? Math.max(0,limit-n(snapshot.saldo)) : n(cycle.liquidado);
  const reserved = useSnapshot ? 0 : n(cycle.reservado);
  const active = useSnapshot ? snapshotValid : cycleValid;
  const end = useSnapshot ? shortDate(snapshot.validade) : cycle.vence ? date.format(new Date(cycle.vence)) : '';
  const title = active ? 'Consumo da cota' : 'Consumo do último ciclo registrado';
  block.append(node('h3','',title));
  if (!active) block.append(node('p','api-note','Cota atual sem saldo confirmado. ' + (end ? 'O ciclo abaixo encerrou em ' + end + '.' : 'A validade deste registro está sem confirmação.')));
  else if (end) block.append(node('p','api-note','Cota com validade até ' + end + '.'));
  const grid=node('div','api-overview'), meter=node('div','api-total'), figures=node('dl','api-details');
  meter.append(arcChart(limit ? [{share:spent/limit,color:'#1e7153'}] : [],'da cota consumida',limit ? creditPct.format(spent/limit) : '—'));
  figures.append(detail('Já consumido',money.format(spent)),detail('Crédito total do ciclo',money.format(limit)));
  function balanceValue(value) {
    return money.format(value) + (limit>0 ? ' · ' + creditPct.format(value/limit) : '');
  }
  if (useSnapshot) figures.append(detail(active ? 'Saldo na última conferência' : 'Saldo registrado na conferência',balanceValue(n(snapshot.saldo))));
  else {
    figures.append(detail('Valor reservado',money.format(reserved)));
    if (limit>0) figures.append(detail(active ? 'Livre após reservas' : 'Livre ao encerrar o ciclo',balanceValue(Math.max(0,limit-spent-reserved))));
  }
  grid.append(meter,figures); block.append(grid);
  const source = useSnapshot ? 'Saldo informado pela gestão em ' + date.format(new Date(snapshot.conferido)) + ', às ' + time.format(new Date(snapshot.conferido)) + ' (Manaus).' : 'Fonte: gastos liquidados das coordenações no Portal Integro. As reservas ficam separadas até a liquidação.';
  block.append(node('p','api-note',source),official);
  container.replaceChildren(block);
}

function render(container,data,unit,showZero) {
  if (unit === 'credito') { renderCredit(container,data); return; }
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

}
export function mountUsage(panel,client) {
  if (panel.dataset.usageMounted) return;
  panel.dataset.usageMounted='1';
  const select = panel.querySelector('[data-api-period]'), unit=panel.querySelector('[data-api-unit]');
  const reload=panel.querySelector('[data-api-reload]'),status=panel.querySelector('[data-api-status]'),report=panel.querySelector('[data-api-report]');
  let serial=0, data=null, last=0, loading=false;
  const showZero={value:false};
  function visible() { return panel.classList.contains('active') && !panel.hidden && !document.hidden; }
  const periodLabel=panel.querySelector('[data-api-period-label]'),entry=panel.querySelector('[data-api-entry]');
  const form=panel.querySelector('[data-api-credit-form]'),saveStatus=panel.querySelector('[data-api-save-status]');
  function paint() {
    const financial=unit.value==='credito';
    periodLabel.hidden=financial;
    entry.hidden=!financial || !data?.pode_conferir;
    if (!data) return;
    render(report,data,unit.value,showZero);
    status.textContent=(financial ? '' : shortDate(data.inicio)+' a '+shortDate(data.fim)+' · ') +
      'Painel atualizado às ' + time.format(new Date(data.atualizado)) + ' (Manaus).';
  }
  form.addEventListener('submit',async e=>{
    e.preventDefault();
    const btn=form.querySelector('button');
    if (btn.disabled) return;
    const fields=new FormData(form), credito=Number(fields.get('credito')), saldo=Number(fields.get('saldo'));
    if (!(credito>0 && saldo>=0 && saldo<=credito)) { saveStatus.textContent='O saldo deve ficar entre zero e o crédito total.'; return; }
    btn.disabled=true;saveStatus.textContent='Salvando…';
    try {
      const res=await client.rpc('gestao_conferir_cota_api',{p_credito:credito,p_saldo:saldo,p_validade:fields.get('validade')});
      if(res.error) throw new Error(res.error.message);
      form.reset();saveStatus.textContent='Conferência registrada.';await update();
    } catch(err) {saveStatus.textContent=err.message || 'Falha ao registrar a conferência.';}
    finally { btn.disabled=false; }
  });
  async function update() {
    const ticket=++serial;
    loading=true; reload.disabled=true;
    status.textContent='Atualizando consumo…';
    try {
      const result=await client.rpc('gestao_uso_api',{p_dias:Number(select.value)});
      if(ticket!==serial) return;
      if(result.error || !Array.isArray(result.data?.areas)) throw new Error();
      data=result.data; last=Date.now();
      paint();
    } catch {
      if(ticket===serial) status.textContent=data ? 'Falha ao atualizar. Exibindo a última leitura deste período.' : 'Não foi possível carregar o consumo. Use Atualizar para tentar novamente.';
    } finally {
      if(ticket===serial) { loading=false; reload.disabled=false; }
    }
  }
  function refreshVisible() { if(visible() && !loading && Date.now()-last>=60000) void update(); }
  reload.addEventListener('click',update);
  select.addEventListener('change',() => { data=null; last=0; report.replaceChildren(); void update(); });
  unit.addEventListener('change',paint);
  new MutationObserver(refreshVisible).observe(panel,{attributes:true,attributeFilter:['class','hidden']});
  document.addEventListener('visibilitychange',refreshVisible);
  window.setInterval(refreshVisible,60000);
  refreshVisible();
}
