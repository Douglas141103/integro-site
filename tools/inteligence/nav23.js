import {el,btn,note,select,fold,box,row} from './ui22.js'
import {formula} from './engine22.js'
import {compareScores} from './invite23.js'
const icons={
 home:'M3 10l9-7 9 7v10h-6v-6H9v6H3z',
 plus:'M4 12h16M12 4v16',
 list:'M4 6h1m4 0h11M4 12h1m4 0h11M4 18h1m4 0h11',
 chart:'M4 20V4m0 16h17M9 16v-4m5 4V6m5 10V9',
 alert:'M10 4q2-3 4 0l8 14q1 3-3 3H5q-4 0-3-3zM12 9v4m0 3v.3',
 people:'M10 12a4 4 0 1 0 0-8 4 4 0 1 0 0 8zM3 20q0-5 7-5t7 5M17 5q5 3 0 6m1 4q3 1 3 5',
 grade:'M3 6h18v15H3zM7 3v6m10-6v6M3 11h18M8 15h2m4 0h2',
 stock:'M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5m-9 5v10M7 5l9 5',
 swap:'M3 8h17l-5-5M21 16H4l5 5',
 calc:'M4 2h16v20H4zM8 7h8M8 12h1m6 0h1m-8 5h1m6 0h1',
 study:'M2 8l10-5 10 5-10 5zM6 11v6q6 5 12 0v-6M22 8v8',
 check:'M4 12l5 5L20 6',arrow:'M5 12h14m-5-5 5 5-5 5',
 time:'M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18zM12 7v5l4 2'
}
function glyph(p,k){
 const s=el(p,'span',null,'nIcon')
 s.setAttribute('aria-hidden','true')
 s.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[k]+'"/></svg>'
 return s
}
const money=n=>n.toLocaleString('pt-BR',{style:'currency',currency:'BRL'})
const label=n=>Number.isFinite(n)?n.toLocaleString('pt-BR',{maximumFractionDigits:4}):'—'
const num=s=>String(s||'').trim()?Number(String(s).replace(',','.')):NaN
const key=s=>fold(s).trim().replace(/\s+/g,' ')
const sum=a=>a.reduce((v,x)=>v+x,0)
export function profile(d,source=d){
 const name=key([d.titulo,d.descricao,...d.campos.map(x=>x.nome)].join(' '))
 if(d.tipo!=='registros')return d.tipo
 if(source.triagem)return 'triagem'
 if(['estoque','caixa','presenca','livros','vendas','alunos','clientes','reservas','registros'].includes(source.layoutKind))return source.layoutKind
 if(/estoque|inventario|almoxarif/.test(name)||d.symbol==='estoque')return 'estoque'
 if(/fluxo de caixa|despesas?|receitas?|orcamento|financ/.test(name)||d.symbol==='caixa')return 'caixa'
 if(/presenca|frequencia|chamada/.test(name)||d.symbol==='presenca')return 'presenca'
 if(/venda|pedidos?|encomenda/.test(name)||d.symbol==='vendas')return 'vendas'
 if(/biblioteca|livros?/.test(name)||d.symbol==='livros')return 'livros'
 if(/clientes?/.test(name))return 'clientes'
 if(/alunos?|turmas?/.test(name))return 'alunos'
 if(/consultas?|reservas?|agendament/.test(name))return 'reservas'
 return 'registros'
}
const menus={
 agenda:['Aulas','Cadastros','Grade','Cadastrar aulas','Monte a semana','Informe professor, turma e carga semanal.','grade','list','grade'],
 triagem:['Notas','Alunos','Alertas','Lançar notas','Compare as notas','Use um código por aluno e notas de 0 a 10.','plus','people','alert'],
 estoque:['Movimento','Histórico','Produtos','Registrar movimento','Organize o estoque','Registre o que entrou e o que saiu de cada produto.','swap','time','stock'],
 caixa:['Lançar','Extrato','Balanço','Novo lançamento','Acompanhe o caixa','Registre receitas e despesas para conferir seu saldo.','plus','list','chart'],
 calculadora:['Calcular','Cenários','Comparar','Fazer cálculo','Simule valores','Altere os valores e guarde cenários para comparar.','calc','list','chart'],
 tarefas:['Criar','Tarefas','Pendentes','Nova tarefa','Organize o dia','Anote o que precisa fazer e acompanhe o progresso.','plus','check','time'],
 jogo:['Criar','Cartões','Estudar','Novo cartão','Prepare a revisão','Escreva uma pergunta e a resposta para começar.','plus','list','study'],
 presenca:['Chamada','Histórico','Resumo','Fazer chamada','Registre a frequência','Faça o primeiro registro para acompanhar a participação.','plus','people','chart'],
 livros:['Cadastrar','Acervo','Resumo','Novo registro','Organize o acervo','Adicione o primeiro registro para consultar seu acervo.','plus','list','chart'],
 vendas:['Registrar','Histórico','Análise','Registrar venda','Acompanhe as vendas','Registre a primeira venda para consultar os resultados.','plus','time','chart'],
 clientes:['Cadastrar','Clientes','Resumo','Novo cliente','Organize os contatos','Adicione um cliente e encontre seus dados pela busca.','plus','people','chart'],
 alunos:['Cadastrar','Alunos','Resumo','Novo registro','Organize a turma','Comece pelo primeiro aluno. Prefira usar códigos.','plus','people','chart'],
 reservas:['Agendar','Agenda','Resumo','Novo agendamento','Organize a agenda','Registre o primeiro compromisso.','plus','grade','chart'],
 registros:['Cadastrar','Registros','Resumo','Novo registro','Comece por aqui','Adicione um registro para consultar e comparar seus dados.','plus','list','chart']
}
function rollup(d,kind){
 const rows=d.linhas,n=rows.length,fields=d.campos
 const idx=re=>fields.findIndex(f=>re.test(key(f.nome))&&f.tipo==='numero')
 const incoming=idx(/entrada|receita|credito/),outgoing=idx(/saida|despesa|debito/)
 const item=fields.findIndex(f=>/produto|material|^item|mercadoria/.test(key(f.nome)))
 const balance=kind==='estoque'&&item>=0&&incoming>=0&&outgoing>=0
 const cash=kind==='caixa'&&incoming>=0&&outgoing>=0
 const products=new Map()
 if(balance)for(const r of rows){
  const id=key(r[item]),v=products.get(id)||[r[item],0,0]
  v[1]+=num(r[incoming]);v[2]+=num(r[outgoing]);products.set(id,v)
 }
 const metric=(a,b,c,e)=>[[a,b],[c,e]]
 let stats=metric(n,menus[kind][1],fields.length,'Campos'),focus=label(n),unit='Registros',hint='Consulte o histórico ou acrescente novos dados.'
 const total=i=>sum(rows.map(r=>num(r[i])))
 const results=d.expressao?rows.map(r=>{try{return formula(d,r)}catch{return NaN}}):[]
 if(kind==='triagem'){
  const flags=rows.filter(r=>!compareScores(d,r).startsWith('Dentro')).length
  stats=metric(n,'Alunos',n-flags,'Dentro dos limites');focus=label(flags);unit='Para conferir';hint=flags?'Veja quais notas atingiram os limites de conferência.':'Todos os registros estão dentro dos limites.'
 }else if(kind==='agenda'){
  const count=i=>new Set(rows.map(r=>key(r[i]))).size
  stats=metric(count(0),'Professores',count(1),'Turmas');focus=label(total(3));unit='Aulas na semana';hint=d.dias+' dias de aula · '+d.tempos+' tempos por dia'
 }else if(balance){
  stats=metric(label(total(incoming)),'Entradas',label(total(outgoing)),'Saídas');focus=label(products.size);unit='Produtos';hint=[...products.values()].filter(([,a,b])=>a<=b).length+' com saldo zero ou negativo'
 }else if(cash){
  const a=total(incoming),b=total(outgoing)
  stats=metric(money(a),'Receitas',money(b),'Despesas');focus=money(a-b);unit='Saldo do caixa';hint=n===1?'1 lançamento registrado':n+' lançamentos registrados'
 }else if(kind==='tarefas'){
  const c=d.done.filter(Boolean).length
  stats=metric(n-c,'Pendentes',c,'Concluídas');focus=(n?Math.round(100*c/n):0)+'%';unit='Progresso';hint=c+' de '+n+' concluídas'
 }else if(kind==='jogo'){
  unit='Cartões para revisar';hint='Tente responder antes de revelar cada resposta.';stats=[]
 }else if(kind==='calculadora'){
  unit='Cenários salvos';hint='Compare os resultados ou teste outros valores.'
  const valid=results.filter(Number.isFinite)
  stats=valid.length?metric(label(Math.min(...valid)),'Menor resultado',label(Math.max(...valid)),'Maior resultado'):[]
 }else if(results.length){
  stats=metric(label(sum(results.filter(Number.isFinite))),'Soma dos resultados',results.filter(Number.isFinite).length,'Resultados válidos')
 }else stats=[]
 return {focus,unit,hint,stats,products,balance,cash,incoming,outgoing,item,results}
}
function meters(p,pairs){
 const size=Math.max(1e-9,...pairs.map(x=>Math.abs(x[1])).filter(Number.isFinite))
 for(const [name,value,caption] of pairs){
  const unit=el(p,'div',null,'nMeter')
  el(unit,'span',name);el(unit,'strong',caption??label(value))
  const rail=el(unit,'div');const fill=el(rail,'i')
  fill.style.width=(Number.isFinite(value)?100*Math.abs(value)/size:0)+'%'
  if(value<0)fill.style.background='#b04032'
 }
}
export function pendingTasks(d){
 const date=d.campos.findIndex(c=>c.tipo==='data')
 const pending=d.linhas.filter((_,i)=>!d.done[i])
 if(date>=0)pending.sort((a,b)=>(a[date]||'9999').localeCompare(b[date]||'9999'))
 return pending
}
function overview(p,d,spec,k,info,go){
 const n=d.linhas.length
 const splash=el(p,'div',null,'nCover')
 const art=el(splash,'div',null,'nArt')
 art.setAttribute('aria-hidden','true')
 glyph(art,k==='triagem'?'study':spec[8])
 el(splash,'small',n?info.unit:'Primeiros passos')
 el(splash,'h3',n?info.focus:spec[4])
 el(splash,'p',n?info.hint:spec[5])
 const priority=n&&({jogo:'Começar revisão',agenda:'Ver grade',triagem:info.focus!=='0'?'Ver alertas':'',tarefas:info.focus!=='100%'?'Ver pendências':''})[k]
 const main=priority?3:1
 const b=btn(splash,null,()=>go(main))
 glyph(b,main===3?spec[8]:spec[6]);el(b,'span',priority||spec[3])
 if(n&&info.stats.length){
  const stats=el(p,'div',null,'nStats')
  info.stats.forEach(([count,title])=>{const part=el(stats);el(part,'strong',count);el(part,'span',title)})
 }
 const actions=el(p,'div',null,'nActions')
 const hints={
  agenda:'Ver por turma ou professor',triagem:'Conferir diferenças e limites',estoque:info.balance?'Consultar saldos por produto':'Agrupar e comparar os dados',
  caixa:'Comparar entradas e saídas',calculadora:'Ver resultados lado a lado',tarefas:'Ver o que falta fazer',jogo:'Praticar com os cartões'
 }
 for(const i of [2,main===3?1:3]){
  const card=btn(actions,null,()=>go(i))
  glyph(card,spec[i+5])
  const text=el(card,'span');el(text,'strong',spec[i-1]);el(text,'small',i===2?'Buscar e editar registros':i===1?spec[3]:hints[k]||'Agrupar e comparar os dados')
  glyph(card,'arrow')
 }
 if(n&&k==='triagem'){
  const group=box(p);el(group,'h3','Média por disciplina')
  meters(group,d.campos.slice(1).map((c,i)=>[c.nome,sum(d.linhas.map(r=>num(r[i+1])))/n]))
 }else if(n&&k==='tarefas'){
  const target=box(p);el(target,'h3','Próximas tarefas')
  const pending=pendingTasks(d)
  if(!pending.length)note(target,'Tudo em dia.')
  pending.slice(0,3).forEach(r=>el(target,'p',r.join(' · ')))
 }
}
function analysis(p,d,info,table,print){
 if(info.balance){
  el(p,'h3','Saldo por produto')
  const products=[...info.products.values()]
  const all=products.map(([name,a,b])=>[name,label(a),label(b),label(a-b)])
  const mode=select(p,'Mostrar',[['all','Todos os produtos'],['low','Saldo zero ou negativo']],'all')
  const out=el(p)
  const update=()=>{
   out.replaceChildren()
   const rows=all.filter((r,i)=>{const [,a,b]=products[i];return mode.value==='all'||a<=b})
   if(!rows.length)return note(out,'Todos os produtos têm saldo positivo.')
   const labels=['Produto','Entradas','Saídas','Saldo']
   table(out,labels,rows)
   btn(row(out),'Baixar saldos em PDF',()=>print(d.titulo,[{group:'Saldo por produto',labels,values:rows}]))
  }
  mode.onchange=update;update();return
 }
 if(info.cash){
  const target=box(p);el(target,'h3','Balanço do período registrado')
  meters(target,info.stats.map(([v,name],i)=>[name,sum(d.linhas.map(r=>num(r[i?info.outgoing:info.incoming]))),v]))
  el(target,'p','Saldo · '+info.focus,'xresult')
  const amounts=d.linhas.map(r=>num(r[info.incoming])-num(r[info.outgoing]))
  let acc=0
  const flow=amounts.map((v,i)=>[d.linhas[i][0],money(v),money(acc+=v)])
  const labels=['Lançamento','Movimento','Saldo acumulado']
  table(p,labels,flow);btn(row(p),'Baixar balanço em PDF',()=>print(d.titulo,[{group:'Balanço',labels,values:flow}]))
  return
 }
 if(d.tipo==='calculadora'){
  const pair=row(p)
  const names=d.linhas.map((r,i)=>[i,'Cenário '+(i+1)+' · '+label(info.results[i])])
  const a=select(pair,'Primeiro cenário',names,0),b=select(pair,'Segundo cenário',names,names.length-1)
  const out=el(p)
  function compare(){
   out.replaceChildren()
   const i=+a.value,j=+b.value
   const rows=d.campos.map((c,x)=>[c.nome,d.linhas[i][x],d.linhas[j][x]])
   rows.push([d.resultado||'Resultado',label(info.results[i]),label(info.results[j])])
   const labels=['Campo','Cenário '+(i+1),'Cenário '+(j+1)]
   table(out,labels,rows)
   el(out,'p','Variação do resultado · '+label(info.results[j]-info.results[i]),'xresult')
   btn(out,'Baixar comparação em PDF',()=>print(d.titulo,[{group:'Comparação',labels,values:rows}]))
  }
  a.onchange=b.onchange=compare;compare();return
 }
 const group=box(p)
 el(group,'h3','Resumo dos registros')
 const options=d.campos.map((c,i)=>[i,c.nome])
 const controls=row(group)
 const by=select(controls,'Agrupar por',options,0)
 const amounts=options.filter(([i])=>d.campos[i].tipo==='numero')
 if(d.expressao)amounts.push(['result',d.resultado||'Resultado'])
 const amount=select(controls,'Indicador',[['count','Quantidade'],...amounts.map(([id,v])=>[id,'Soma de '+v])],'count')
 const out=el(group)
 function paint(){
  out.replaceChildren()
  const map=new Map()
  d.linhas.forEach((r,i)=>{
   const val=r[+by.value]||'Sem valor',id=key(val),tuple=map.get(id)||[val,0]
   tuple[1]+=amount.value==='count'?1:amount.value==='result'?info.results[i]:num(r[+amount.value])
   map.set(id,tuple)
  })
  const pairs=[...map.values()].sort((a,b)=>b[1]-a[1])
  if(pairs.length>10)note(out,'Os dez maiores grupos aparecem no gráfico. O PDF inclui todos.')
  meters(out,pairs.slice(0,10))
  btn(row(out),'Baixar resumo em PDF',()=>print(d.titulo,[{group:'Resumo',labels:[by.selectedOptions[0].text,amount.selectedOptions[0].text],values:pairs.map(([k,v])=>[k,label(v)])}]))
 }
 by.onchange=amount.onchange=paint;paint()
}
export function pages(body,d,start,change,table,print){
 const k=profile(d),spec=menus[k],info=rollup(d,k)
 const nav=el(body,'nav',null,'nNav');nav.setAttribute('aria-label','Menu do aplicativo')
 const wrap=el(body,'div',null,'aWork')
 const panes=[],buttons=[]
 const go=(i,first=false)=>{
  panes.forEach((pane,j)=>{pane.hidden=i!==j;buttons[j].setAttribute('aria-pressed',String(i===j))})
  if(!first)change(i,buttons[i])
 }
 ;['Início',...spec.slice(0,3)].forEach((name,i)=>{
  const b=btn(nav,null,()=>go(i));b.dataset.page=i;glyph(b,i?spec[i+5]:'home');el(b,'span',name)
  const pane=el(wrap,'section',null,'nPage');pane.setAttribute('aria-label',name)
  panes.push(pane);buttons.push(b)
 })
 const [home,entry,list,report]=panes
 overview(home,d,spec,k,info,go)
 if(k!=='agenda')el(entry,'h3',spec[3])
 const head=el(list,'div',null,'nHeading')
 el(head,'h3',spec[1]);if(d.linhas.length)btn(head,'+ '+spec[3],()=>go(1))
 const count=d.linhas.length
 function empty(p,message){
  const card=box(p);note(card,message)
  btn(card,spec[3],()=>go(1),'xprimary')
 }
 if(!count)empty(list,'Ainda não há registros. Use o botão abaixo para começar.')
 if(!count||k==='calculadora'&&count<2)empty(report,k==='calculadora'?'Guarde pelo menos dois cenários para comparar.':'Os resultados aparecem aqui após o primeiro cadastro.')
 else if(d.tipo==='calculadora'||d.tipo==='registros'&&!d.triagem)analysis(report,d,info,table,print)
 go(start,true)
 return {entry,list,report,go,info,k}
}

