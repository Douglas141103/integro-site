import {el,btn,field,select,row,box,note,notice,fmt} from './ui22.js'
import {schedule,place,formula,parse22} from './engine22.js'
import {validatedRules,compareScores} from './invite23.js'
import {fold} from './ui22.js'
import {identify,colors,choices,mark} from './identity23.js'
import {pages,profile,pendingTasks} from './nav23.js'
import css from './apps23.css.txt'
el(document.head,'style',css)
let io
export function prepareApps(deps){io=deps}

const weekdays=['Segunda','Terça','Quarta','Quinta','Sexta','Sábado','Domingo']
export const types={agenda:'Grade escolar',registros:'Registros',calculadora:'Calculadora',tarefas:'Lista de tarefas',jogo:'Cartões de estudo'}
export const blank=()=>({versao:'ferramenta22',tipo:'agenda',titulo:'Grade de horários',descricao:'Distribua as aulas da semana por professor e turma.',campos:[],linhas:[],resultado:'',expressao:'',alerta:''})
function table(p,labels,rows,act){
 let search
 if(rows.length&&act){
  search=field(p,'Pesquisar nos registros','','search')
  search.oninput=()=>{for(const [i,r] of [...body.rows].entries())r.hidden=!fold(rows[i].join(' ')).includes(fold(search.value.trim()))}
 }
 const wrap=el(p,'div',null,'xwrap')
 wrap.tabIndex=0
 const t=el(wrap,'table'),h=el(el(t,'thead'),'tr'),body=el(t,'tbody')
 for(const x of labels)el(h,'th',x).scope='col'
 if(act){el(h,'th','Opções');wrap.classList.add('aRows')}
 rows.forEach((r,i)=>{
  const tr=el(body,'tr')
  r.forEach((v,n)=>el(tr,'td',v).dataset.title=labels[n])
  if(act)act(row(el(tr,'td')),i)
 })
 return wrap
}
async function printGrid(title,groups){
 const {PDFDocument,rgb,StandardFonts}=await io.pdf(),pdf=await PDFDocument.create()
 const regular=await pdf.embedFont(StandardFonts.Helvetica),bold=await pdf.embedFont(StandardFonts.HelveticaBold)
 const ink=rgb(.04,.22,.19),muted=rgb(.24,.38,.34),green=rgb(.02,.37,.29),white=rgb(1,1,1),pale=rgb(.92,.97,.95)
 const clean=v=>String(v).replace(/[–—−]/gu,'-').replace(/[\r\n\t]+/g,' ').replace(/[^\x20-\x7e\xa0-\xff]/gu,'?')
 const lines=(str,width,font,size)=>{
  const out=[];let line=''
  for(const c of clean(str)){
   if(font.widthOfTextAtSize(line+c,size)>width){let j=line.lastIndexOf(' ');if(j<width/size*.4)j=line.length;out.push(line.slice(0,j));line=line.slice(j).trimStart()}
   line+=c
  }
  return out.concat(line)
 }
 for(const {group,labels,values} of groups){
  const cw=778/labels.length
  let page,y
  function draw(content,font,size,bg,color){
   const h=12+Math.max(...content.map(a=>a.length))*(size+3)
   content.forEach((list,i)=>{
    const x=32+i*cw
    page.drawRectangle({x,y:y-h,width:cw-1,height:h-1,color:bg,borderWidth:.25,borderColor:rgb(.8,.88,.84)})
    list.forEach((t,j)=>page.drawText(t,{x:x+6,y:y-size-6-j*(size+3),size,font,color}))
   })
   y-=h
  }
  const fresh=()=>{
   page=pdf.addPage([842,595]);y=557
   page.drawText('INTEGRO   /   INTELLIGENCE                                          '+String(pdf.getPageCount()).padStart(2,'0'),{x:32,y,font:bold,size:10,color:green})
   y-=28
   for(const t of lines(title,772,bold,18)){page.drawText(t,{x:32,y,font:bold,size:18,color:ink});y-=21}
   for(const t of lines(group,772,bold,12)){page.drawText(t,{x:32,y,font:bold,size:12,color:muted});y-=17}
   y-=5;draw(labels.map(x=>lines(x,cw-14,bold,10)),bold,10,green,white)
  }
  fresh()
  for(const [i,r] of values.entries()){
   const a=r.map(x=>lines(x,cw-14,regular,10))
   while(a.some(c=>c.length)){
    const h=Math.max(...a.map(c=>c.length))
    if(y<60||h*13+12>y-30&&y<320)fresh()
    const size=Math.max(1,Math.floor((y-42)/13))
    draw(a.map(c=>c.splice(0,size)),regular,10,i%2?pale:white,ink)
   }
  }
 }
 const bytes=await pdf.save()
 return io.save(bytes,'pdf',title)
}
function planner(view,d,render,changed){
 const {entry:p,list,report,go}=view
 const controls=row(p)
 const choose=(t,n,first,last)=>select(controls,t,Array.from({length:last-first+1},(_,i)=>[first+i,String(first+i)]),n)
 const days=choose('Dias na semana',d.dias||5,1,7),periods=choose('Tempos por dia',d.tempos||5,1,10)
 const adjust=()=>{
  const back=()=>{days.value=d.dias||5;periods.value=d.tempos||5}
  try{schedule(d.linhas,+days.value,+periods.value)}catch(e){back();return notice(controls,e.message)}
  if(d.pos&&!confirm('Refazer a distribuição das aulas e substituir os horários ajustados?'))return back()
  d.dias=+days.value;d.tempos=+periods.value;delete d.pos;render()
 }
 days.onchange=periods.onchange=adjust
 const slots=+periods.value,capacity=+days.value*slots,labels=['Tempo',...weekdays.slice(0,+days.value)]
 const panel=box(p)
 el(panel,'h3','Cadastro de aulas')
 const r=row(panel),a=field(r,'Professor ou código','','text',60),b=field(r,'Turma','','text',40)
 const s=row(panel),c=field(s,'Disciplina','','text',65),n=field(s,'Aulas por semana','2','number')
 n.min=1;n.max=40;n.step=1
 let editing=-1
 const submit=btn(panel,'Adicionar aulas',()=>{
  const copy=d.linhas.slice()
  const addition=[a.value.trim(),b.value.trim(),c.value.trim(),n.value]
  if(copy.length>=300&&editing<0)throw Error('Limite de 300 cadastros.')
  copy[editing<0?copy.length:editing]=addition
  schedule(copy,+days.value,slots)
  d.linhas=copy;delete d.pos;render(2)
 },'xprimary')
 const cancel=btn(panel,'Cancelar edição',()=>{editing=-1;a.value=b.value=c.value='';n.value='2';submit.textContent='Adicionar aulas';cancel.hidden=true},'nCancel')
 cancel.hidden=true
 const many=el(panel,'details');el(many,'summary','Colar várias aulas')
 note(many,'Copie professor, turma, disciplina e quantidade semanal. Use uma linha por cadastro e separe os campos por tabulação ou ponto e vírgula.')
 const paste=field(many,'Linhas da planilha','','area',45000)
 paste.placeholder='P1; 6º A; Matemática; 5\nP2; 7º A; História; 3'
 btn(many,'Adicionar em lote',()=>{
  const lines=paste.value.trim().split(/\r?\n/).filter(x=>x.trim())
  if(!lines.length||lines.length+d.linhas.length>300)throw Error('Cole aulas até o limite de 300 cadastros.')
  const entries=lines.map((v,i)=>{
   const a=v.split(v.includes('\t')?'\t':';').map(x=>x.trim())
   if(a.length!==4||a.some((x,j)=>!x||x.length>[60,40,65,2][j])||!/^[1-9]\d?$/.test(a[3])||+a[3]>40)throw Error('Confira a linha '+(i+1)+'. Use quatro colunas e de 1 a 40 aulas.')
   return a
  })
  const items=d.linhas.concat(entries)
  schedule(items,+days.value,slots)
  d.linhas=items;delete d.pos;render(3)
 })
 note(panel,'A grade evita duas aulas do mesmo professor ou turma no mesmo horário. Alterar a carga ou os cadastros refaz a distribuição. Use códigos para preservar a privacidade.')
 if(!d.linhas.length){
  note(panel,'A aba Grade mostra os horários e permite baixar o PDF.')
  return
 }
 table(list,['Professor','Turma','Componente','Aulas'],d.linhas,(bar,i)=>{
  btn(bar,'Editar',()=>{go(1);editing=i;[a.value,b.value,c.value,n.value]=d.linhas[i];submit.textContent='Atualizar aulas';cancel.hidden=false;a.focus()})
  btn(bar,'Remover',()=>{d.linhas.splice(i,1);delete d.pos;render()},'xdanger')
 })
 let grid
 try{grid=schedule(d.linhas,+days.value,slots)}catch(e){return notice(report,e.message)}
 if(d.pos&&!place(grid,d.pos,capacity))delete d.pos
 const groups=[...grid.classes.values()],teachers=[...grid.people.values()]
 const format=(v,teacher)=>({group:(teacher?'Professor · ':'Turma · ')+v.title,labels,values:Array.from({length:slots},(_,i)=>[i+1+'º',...labels.slice(1).map((_,j)=>{
  const e=v.busy.get(j*slots+i)
  return e?e.subject+' / '+(teacher?e.b:e.a).title:'–'
 })])})
 const summary=row(report)
 for(const [t,v] of [['Aulas',grid.items.length],['Professores',teachers.length],['Turmas',groups.length]])el(el(summary,'div',t,'xmetric'),'strong',v,'xkey')
 const options=[...groups,...teachers].map((v,i)=>[i,(i<groups.length?'Turma · ':'Professor · ')+v.title])
 const pick=select(report,'Visualizar grade',options,0),area=el(report)
 function paint(){
  area.replaceChildren()
  const v=[...groups,...teachers][+pick.value],g=format(v,+pick.value>=groups.length)
  table(area,g.labels,g.values)
  note(area,'Sem choque de professor ou turma nesta grade. Salas, intervalos e indisponibilidades individuais exigem conferência.')
  const order=[...v.busy.keys()].sort((a,b)=>a-b)
  const when=i=>weekdays[Math.floor(i/slots)]+' · '+(i%slots+1)+'º'
  const m=el(area,'details');el(m,'summary','Mudar horário de uma aula')
  const from=select(m,'Aula',order.map(i=>[i,when(i)+' · '+v.busy.get(i).subject]))
  const to=select(m,'Destino',Array.from({length:capacity},(_,i)=>[i,when(i)]))
  btn(m,'Mover aula',()=>{
   const positions=grid.items.map(e=>e.slot)
   positions[grid.items.indexOf(v.busy.get(+from.value))]=+to.value
   if(!place(grid,positions,capacity))throw Error('Conflito de horário. A turma ou o professor já tem uma aula nesse tempo.')
   d.pos=positions;changed();paint();notice(area,'Aula movida. Salve para conservar a mudança.')
  })
  btn(row(area),'Baixar grade em PDF',()=>printGrid(d.titulo,[...groups.map(v=>format(v,false)),...teachers.map(v=>format(v,true))]),'xprimary')
 }
 pick.onchange=paint;paint()
}
function reviewGrades(view,d,render){
 const {entry:p,list:all,report,go}=view
 const rules=el(report,'details',null,'xbox')
 el(rules,'summary','Limites de conferência')
 const thresholds=row(rules)
 const fields=[['Alta a partir de','alta'],['Baixa até','baixa'],['Diferença mínima','diferenca']].map(([label,k])=>{
  const input=field(thresholds,label,d.triagem[k],'number');input.min=0;input.max=10;input.step=0.1
  return [input,k]
 })
 note(rules,'Um aviso aparece se houver uma nota alta e uma baixa ou se a diferença entre a maior e a menor atingir o limite.')
 btn(rules,'Aplicar limites',()=>{
  const triagem=Object.fromEntries(fields.map(([f,k])=>[k,f.valueAsNumber]))
  if(!validatedRules({...d,triagem}))throw Error('Use valores de 0 a 10, com limite alto acima do baixo e diferença maior que zero.')
  d.triagem=triagem;render()
 })
 note(p,'Use códigos em vez de nomes. Os avisos servem para conferir registros e orientar o acompanhamento pedagógico.')
 const entry=box(p),grid=el(entry,'div',null,'xgrid')
 const inputs=d.campos.map(({nome,tipo},i)=>{
  const f=field(grid,nome,'',tipo==='texto'?'text':'number',60)
  if(i){f.min=0;f.max=10;f.step='any';f.placeholder='0 a 10'}
  return f
 })
 let editing=-1
 const add=btn(entry,'Adicionar aluno',()=>{
  const values=inputs.map(x=>x.value.trim())
  if(!values[0]||values.slice(1).some(x=>!x||!Number.isFinite(+x)||+x<0||+x>10))throw Error('Informe o código e todas as notas de 0 a 10.')
  if(d.linhas.some((r,i)=>i!==editing&&fold(r[0])===fold(values[0])))throw Error('Código já cadastrado. Edite o registro existente.')
  if(editing<0&&d.linhas.length>=300)throw Error('Limite de 300 registros.')
  d.linhas[editing<0?d.linhas.length:editing]=values;render(2)
 },'xprimary')
 const cancel=btn(entry,'Cancelar edição',()=>{editing=-1;inputs.forEach(x=>x.value='');add.textContent='Adicionar aluno';cancel.hidden=true},'nCancel')
 cancel.hidden=true
 const batch=el(p,'details',null,'xbox')
 el(batch,'summary','Colar notas da planilha')
 note(batch,'Uma linha por aluno, com tabulações ou ponto e vírgula, nesta ordem: '+d.campos.map(c=>c.nome).join(' · ')+'.')
 const paste=field(batch,'Linhas da planilha','','area',60000)
 paste.placeholder=['EX-01',...d.campos.slice(1).map((_,i)=>i?'8':'4,5')].join('; ')
 btn(batch,'Adicionar em lote',()=>{
  const lines=paste.value.trim().split(/\r?\n/).filter(s=>s.trim())
  if(!lines.length||lines.length+d.linhas.length>300)throw Error('Cole notas até o limite de 300 alunos.')
  const ids=new Set(d.linhas.map(r=>fold(r[0])))
  const rows=lines.map((s,i)=>{
   const [id,...grades]=s.split(s.includes('\t')?'\t':';').map(s=>s.trim())
   if(!id||id.length>60||ids.has(fold(id)))throw Error('Confira o código ausente, longo ou repetido na linha '+(i+1)+'.')
   ids.add(fold(id))
   if(grades.length!==d.campos.length-1||grades.some(x=>x.length>12||!/^\d+(?:[.,]\d+)?$/.test(x)||Number(x.replace(',','.'))>10))throw Error('Confira a quantidade de notas e os valores de 0 a 10 na linha '+(i+1)+'.')
   return [id,...grades.map(x=>x.replace(',','.'))]
  })
  d.linhas.push(...rows);render(3)
 })

 if(!d.linhas.length)return
 const rows=d.linhas.map(r=>[...r,compareScores(d,r)])
 const labels=[...d.campos.map(c=>c.nome),'Conferência']
 const review=rows.filter(r=>!r.at(-1).startsWith('Dentro'))
 const summary=row(report)
 for(const [label,count] of [['Alunos',rows.length],['Para conferir',review.length]])el(el(summary,'div',label,'xmetric'),'strong',count,'xkey')
 const choose=select(all,'Exibir',[['todos','Todos os alunos'],['avisos','Somente para conferir']],'todos')
 const target=el(all)
 function paint(list,filtered){
  list.replaceChildren()
  if(!filtered.length){note(list,'Nenhum registro para conferir.');return}
  table(list,labels,filtered,(bar,j)=>{
   const i=rows.indexOf(filtered[j])
   btn(bar,'Editar',()=>{go(1);editing=i;d.linhas[i].forEach((v,k)=>inputs[k].value=v);add.textContent='Atualizar aluno';cancel.hidden=false;inputs[0].focus()})
   btn(bar,'Remover',()=>{d.linhas.splice(i,1);render()},'xdanger')
  })
  btn(row(list),'Baixar PDF',()=>printGrid(d.titulo,[{group:'Conferência pedagógica • Escala de 0 a 10'.replace('•','-'),labels,values:filtered.map(r=>r.map(v=>v.replace(' • ',' - ')))}]))
 }
 choose.onchange=()=>paint(target,choose.value==='avisos'?review:rows);choose.onchange()
 note(report,'Uma diferença indica apenas que vale a pena conferir o registro.')
 paint(el(report),review)
}

function records(view,d,render,changed){
 const {list:p,go,report,info}=view
 const quiz=d.tipo==='jogo',task=d.tipo==='tarefas',calc=d.tipo==='calculadora'
 const fields=quiz?[{nome:'Pergunta'},{nome:'Resposta'}]:d.campos
 const captions=fields.map(f=>f.nome),values=d.linhas,done=d.done??=[]
 if(quiz&&values.length){
  const game=box(report)
  let remaining=values.slice(),hit=0
  function card(){
   game.replaceChildren()
   if(!remaining.length){el(game,'h3','Revisão concluída');btn(game,'Recomeçar',()=>{remaining=values.slice();hit=0;card()});return}
   el(game,'small',hit+' de '+values.length+' dominados','xeyebrow')
   el(game,'h3',remaining[0][0])
   btn(game,'Revelar resposta',b=>{
    b.remove();el(game,'p',remaining[0][1],'xresult')
    const nav=row(game)
    btn(nav,'Lembrei',()=>{hit++;remaining.shift();card()},'xprimary')
    btn(nav,'Estudar de novo',()=>{remaining.push(remaining.shift());card()})
   })
  }
  card()
 }
 const entry=box(view.entry),r=el(entry,'div',null,'xgrid'),inputs=fields.map(f=>field(r,f.nome,f.inicial||'',f.tipo==='numero'?'number':f.tipo==='data'?'date':'text',1200))
 const result=el(entry,'output',null,'xkey')
 if(!d.expressao)result.hidden=true
 if(task)inputs.forEach((x,i)=>{if(fields[i].tipo==='data'&&!x.value){const now=new Date();x.value=new Date(now.getTime()-now.getTimezoneOffset()*60000).toISOString().slice(0,10)}})
 if(quiz)inputs.forEach((x,i)=>x.placeholder=i?'Resposta para conferir':'O que você quer lembrar?')
 if(info.balance&&info.products.size){
  const items=select(entry,'Reutilizar produto',[['','Escolha um produto'],...[...info.products.values()].map(([name,a,b],i)=>[i,name+' · saldo '+fmt(a-b)])],'')
  entry.prepend(items.parentElement)
  items.onchange=()=>{inputs[info.item].value=items.value===''?'':[...info.products.values()][+items.value][0]}
 }
 const all=()=>inputs.map(x=>x.value.trim())
 const compute=()=>{
  if(d.expressao)try{result.textContent=(d.resultado||'Resultado')+' · '+fmt(formula(d,all()))}catch(e){result.textContent=e.message}
 }
 if(!quiz&&!task&&fields.some(f=>f.tipo==='numero')){
  const config=el(entry,'details');el(config,'summary',d.expressao?'Conferir ou editar fórmula':'Adicionar cálculo')
  note(config,captions.map((t,i)=>'v'+(i+1)+' = '+t).join('   ·   ')+'\nUse +, − (tecla -), *, /, ^, sqrt e ponto decimal nos números da fórmula.')
  const eq=field(config,'Expressão',d.expressao)
  btn(config,'Aplicar',()=>{
   const expr=eq.value.trim()
   if(expr||calc)formula({...d,expressao:expr},all())
   d.expressao=expr;fields.forEach((f,i)=>f.inicial=inputs[i].value);render()
  })
 }
 let edit=-1
 inputs.forEach(x=>x.oninput=()=>{if(calc){fields.forEach((f,i)=>f.inicial=inputs[i].value);changed()}compute()});compute()
 const add=btn(entry,calc?'Guardar cenário':'Adicionar',()=>{
  const data=all()
  if(info.balance||info.cash){
   const {incoming:a,outgoing:b}=info
   if(!data[a])data[a]='0'
   if(!data[b])data[b]='0'
   if(+data[a]<0||+data[b]<0||(+data[a]===0&&+data[b]===0))throw Error('Use valores positivos em pelo menos um dos dois campos.')
  }
  if(data.some(x=>!x))throw Error('Preencha todos os campos.')
  if(d.expressao)formula(d,data)
  if(edit<0&&values.length>=300)throw Error('Limite de 300 registros.')
  if(edit<0&&task)done[values.length]=false
  values[edit<0?values.length:edit]=data;render(2)
 },'xprimary')
 const cancel=btn(entry,'Cancelar edição',()=>{edit=-1;inputs.forEach((x,k)=>x.value=fields[k].inicial||'');add.textContent=calc?'Guardar cenário':'Adicionar';cancel.hidden=true;compute()},'nCancel')
 cancel.hidden=true
 if(!values.length)return
 const totals=[]
 const rows=values.map((r,i)=>{
  const cells=[...r]
  if(d.expressao)try{const num=formula(d,r);totals.push(num);cells.push(fmt(num))}catch{cells.push('Revisar')}
  if(task)cells.unshift(done[i]?'Feita':'Pendente')
  return cells
 })
 if(d.expressao)captions.push(d.resultado||'Resultado')
 if(task){captions.unshift('Estado');el(p,'p',done.filter(Boolean).length+' de '+values.length+' concluídas','xresult')}
 if(totals.length&&!calc)note(p,'Soma de '+totals.length+' resultados válidos · '+fmt(totals.reduce((a,b)=>a+b,0)))
 function drawList(target,selected){
 if(!selected.length){note(target,'Tudo em dia. Não há tarefas pendentes.');return}
 table(target,captions,selected,(bar,j)=>{
  const i=rows.indexOf(selected[j])
  if(task)btn(bar,done[i]?'Reabrir':'Concluir',()=>{done[i]=!done[i];render()})
  btn(bar,'Editar',()=>{go(1);edit=i;inputs.forEach((x,k)=>x.value=values[i][k]);compute();add.textContent='Atualizar registro';cancel.hidden=false;inputs[0].focus()})
  btn(bar,'Remover',()=>{values.splice(i,1);done.splice(i,1);render()},'xdanger')
 })
 btn(row(target),'Baixar PDF',()=>printGrid(d.titulo,[{group:target===report?'Tarefas pendentes':types[d.tipo],labels:captions,values:selected}]))
 }
 drawList(p,rows)
 if(task)drawList(report,pendingTasks(d).map(r=>rows[values.indexOf(r)]))
}

const copy=x=>JSON.parse(JSON.stringify(x))
const bytes=s=>new TextEncoder().encode(s)
// The downloaded app receives only this schema. No prompt, account or session data.
export function normalize(source,q='',include=true){
 const d=parse22(JSON.stringify(source))
 if(d?.versao!=='ferramenta22')throw Error('Confira o formato ou reduza os registros do app.')
 const {titulo,descricao,tipo,expressao,alerta,resultado,versao}=d
 const campos=d.campos.map(({nome,tipo,inicial})=>({nome,tipo,inicial:include?inicial:''}))
 const out={cards:d.cards===true||d.cards==null&&!d.compact&&['tarefas','registros','jogo'].includes(tipo)&&window.innerWidth<600,titulo,descricao,tipo,expressao,alerta,resultado,versao,campos,linhas:include?copy(d.linhas):[],...identify(d,q)}
 out.layoutKind=profile(out,d)
 out.startPage=Number.isInteger(d.startPage)&&d.startPage>=0&&d.startPage<=3?d.startPage:0
 if(d.triagem){
  const rules=validatedRules(d)
  if(!rules||d.expressao)throw Error('Confira os limites da triagem e os campos de nota.')
  out.triagem=rules
 }
 if(tipo==='agenda'){
  out.dias=d.dias??5;out.tempos=d.tempos??5
  if(!Number.isInteger(out.dias)||out.dias<1||out.dias>7||!Number.isInteger(out.tempos)||out.tempos<1||out.tempos>10)throw Error('Confira os dias e os tempos.')
  if(include&&Array.isArray(d.pos)&&d.pos.length<=12000&&d.pos.every(Number.isInteger))out.pos=d.pos.slice()
 }
 if(tipo==='tarefas')out.done=out.linhas.map((_,i)=>d.done?.[i]===true)
 return out
}
function csv(d){
 const cols=d.tipo==='agenda'?['Professor','Turma','Disciplina','Aulas por semana']:d.tipo==='jogo'?['Pergunta','Resposta']:d.campos.map(v=>v.nome)
 if(d.triagem)cols.push('Conferência')
 if(d.tipo==='tarefas')cols.unshift('Estado')
 if(d.expressao)cols.push(d.resultado||'Resultado')
 const rows=d.linhas.map((line,i)=>{
  const values=line.slice()
  if(d.triagem)values.push(compareScores(d,line))
  if(d.tipo==='tarefas')values.unshift(d.done?.[i]?'Feita':'Pendente')
  if(d.expressao)try{values.push(fmt(formula(d,line)))}catch{values.push('Revisar')}
  return values
 })
 const quote=x=>{let v=String(x);if(/^\s*[=+\-@]/.test(v)&&!/^[-+]?\d+(?:[.,]\d+)?$/.test(v))v="'"+v;return '"'+v.replaceAll('"','""')+'"'}
 return bytes('\ufeff'+[cols,...rows].map(r=>r.map(quote).join(';')).join('\r\n'))
}
export function editor(p,source,ctx){
 const {portable,home,persist,ask,quota}=ctx
 let d=normalize(source,ctx.prompt),previous=null,history=[]
 const body=el(p,'section',null,'aEditor')
 let drawerOpen='',saving=false,page=d.startPage
 function build(){


  body.replaceChildren()
  if(home)btn(body,'‹ Meus apps',()=>{
   if(!ctx.auto&&d.linhas.length&&history.length&&!confirm('Voltar à galeria sem salvar as alterações?'))return
   home()
  },'aBack')
  const title=el(body,'div',null,'aName'),icon=el(title),names=el(title)
  const name=el(names,'h2',d.titulo);note(names,d.descricao)
  function theme(){
   icon.replaceChildren();mark(icon,d.symbol,d.tint,49)
   body.style.setProperty('--accent',colors[d.tint][1])
   body.style.setProperty('--light',colors[d.tint][2])
   body.dataset.dense=d.compact;body.dataset.cards=d.cards===true
  }
  theme()
  const bar=el(body,'div',null,'aBar')
  const region=el(body,'div',null,'aDrawer')
  region.hidden=true
  const status=el(body,'small');status.hidden=true;status.setAttribute('role','status')
  const update=(text)=>{status.textContent=text;status.hidden=!text}
  const save=(manual=false)=>{
   if(!persist)return
   try{persist(normalize(d));update(manual?'Salvo neste aparelho.':'Alterações salvas neste aparelho.')}
   catch(e){update(e.message)}
  }
  const changed=()=>{
   if(ctx.auto&&persist)save()
   else update(persist?'Alterações ainda não salvas.':'')
  }
  if(persist&&!portable)btn(bar,'Salvar',()=>save(true),'xprimary').setAttribute('aria-label','Salvar neste aparelho')
  const detail=btn(bar,'Personalizar',()=>show('personal'))
  const download=btn(bar,'Baixar',()=>show('download'),portable||!persist?'xprimary':'')
  history.length?btn(bar,'Desfazer',()=>{
   const {titulo,descricao,symbol,tint,compact,cards,startPage}=d;d={...history.pop(),titulo,descricao,symbol,tint,compact,cards,startPage};build();changed()
  }):null
  function refresh(next=page){
   page=next
   history.push(previous)
   if(history.length>8)history.shift()
   drawerOpen='';build();changed()
  }
  function show(key){
   drawerOpen=drawerOpen===key?'':key
   detail.setAttribute('aria-expanded',String(drawerOpen==='personal'))
   download.setAttribute('aria-expanded',String(drawerOpen==='download'))
   region.replaceChildren();region.hidden=!drawerOpen
   if(!drawerOpen)return
   if(portable)window.scrollTo(0,0);else p.scrollTop=0
   if(drawerOpen==='personal'){
    const titleField=field(region,'Nome do app',d.titulo,'text',150)
    titleField.oninput=()=>{if(titleField.value.trim()){d.titulo=titleField.value.trim();name.textContent=d.titulo;changed()}}
    const hue=el(region,'div',null,'aColors')
    for(const [i,[label,color]] of colors.entries()){
     const b=btn(hue,'',()=>{
      d.tint=i
      for(const item of hue.children)item.setAttribute('aria-pressed',String(item===b))
      theme();changed()
     })
     b.style.background=color;b.title=label;b.setAttribute('aria-label',label);b.setAttribute('aria-pressed',String(d.tint===i))
    }
    const options=row(region)
    const pict=select(options,'Ícone',choices,d.symbol)
    const density=select(options,'Layout',[['normal','Confortável'],['compact','Compacto'],['cards','Cartões']],d.cards?'cards':d.compact?'compact':'normal')
    const landing=select(options,'Abrir o app em',[...body.querySelectorAll('.nNav button')].map((b,i)=>[i,b.textContent]),d.startPage)
    landing.onchange=()=>{d.startPage=+landing.value;changed()}
    pict.onchange=()=>{d.symbol=pict.value;theme();changed()}
    density.onchange=()=>{d.compact=density.value==='compact';d.cards=density.value==='cards';theme();changed()}
    const more=el(region,'details');el(more,'summary','Descrição e campos')
    const desc=field(more,'Descrição',d.descricao,'area',600)
    desc.oninput=()=>{d.descricao=desc.value;names.querySelector('p').textContent=d.descricao;changed()}
    if(d.campos.length){
     const grid=el(more,'div',null,'xgrid')
     const fields=d.campos.map((v,i)=>field(grid,'Campo '+(i+1),v.nome,'text',80))
     const plus=!d.triagem&&d.campos.length<8&&['registros','tarefas'].includes(d.tipo)
     const extra=plus?field(more,'Novo campo opcional','','text',80):null
     const kind=plus?select(more,'Formato',[['texto','Texto'],['numero','Número'],['data','Data']],'texto'):null
     btn(more,'Aplicar campos',()=>{
      if(fields.some(x=>!x.value.trim()))throw Error('Dê um nome a cada campo.')
      if([...body.querySelectorAll('.aWork .xgrid input')].some((x,i)=>x.value&&x.value!==d.campos[i]?.inicial)&&!confirm('Atualizar os campos? Os valores ainda não adicionados poderão ser perdidos.'))return
      fields.forEach((x,i)=>d.campos[i].nome=x.value.trim())
      if(extra?.value.trim()){d.campos.push({nome:extra.value.trim(),tipo:kind.value,inicial:''});d.linhas.forEach(r=>r.push(''))}
      refresh()
     })
    }
    btn(row(region),'Concluir',()=>{
     if(!titleField.value.trim())throw Error('Informe o nome do app.')
     show('personal')
    },'xprimary')
   }else{
    el(region,'h3',portable?'Exportar dados':'Baixar app')
    if(!portable)note(region,'HTML abre no navegador. APK instala no Android. Os dois funcionam sem conexão.')
    const label=el(region,'label',null,'aCheck'),check=el(label,'input');check.type='checkbox'
    el(label,'span','Incluir registros e valores atuais')
    if(portable)check.checked=true
    const buttons=el(region,'div',null,'aDownloads')
    const offer=(type,help)=>{
     const b=btn(buttons,type.toUpperCase(),async()=>{
      if(saving)return
      saving=true;b.disabled=true
      try{
       const safe=normalize(d,'',check.checked)
       msg.textContent='Preparando '+type.toUpperCase()+'…'
       if(type==='csv'||type==='json'){
        await io.save(type==='csv'?csv(safe):bytes(JSON.stringify(safe,null,2)),type,safe.titulo)
       }else await ctx.bundle(type,safe)
       msg.textContent='Confira o download de '+safe.titulo+'.'+type+'.'
      }finally{saving=false;b.disabled=false}
     })
     el(b,'small',help)
    }
    if(!portable){offer('html','App no navegador');offer('apk','App para Android')}
    offer('json','Projeto editável');offer('csv','Tabela de dados')
    const msg=note(region,'');msg.setAttribute('role','status')
    const info=note(region,'')
    const hint=()=>{info.textContent=check.checked?'O arquivo incluirá seus dados. Confira antes de compartilhar.':'Sem registros. Título, descrição, campos e fórmulas serão mantidos.'}
    hint();check.onchange=hint
    if(!portable){
     const help=el(region,'details');el(help,'summary','Sobre a instalação no Android')
     note(help,'O APK é assinado neste aparelho. Para atualizar a mesma instalação, salve o app antes de exportar e use a mesma conta e o mesmo navegador ou aparelho. Limpar os dados ou excluir o app daqui remove essa possibilidade. As cópias baixadas não são sincronizadas.')
    }
   }
  }
  if(quota&&!d.linhas.length)el(body,'p','O saldo de IA foi insuficiente. Seu pedido ficou no rascunho. Preencha esta grade em branco e baixe o PDF sem gastar tokens.','xresult xwarn')
  if(d.alerta)el(body,'p',d.alerta,'xresult xwarn')
  const work=pages(body,d,page,(i,target)=>{
   if(drawerOpen)show(drawerOpen)
   page=i
   if(portable)window.scrollTo(0,0);else p.scrollTop=0
   target.focus({preventScroll:true})
  },table,printGrid)
  if(d.tipo==='agenda')planner(work,d,refresh,changed)
  else if(d.triagem)reviewGrades(work,d,refresh)
  else records(work,d,refresh,changed)
  previous=copy(d)
  const foot=el(body,'div',null,'aFoot')
  if(ask)btn(foot,'Pedir ajuste no chat',()=>ask('ferramenta22','Ajuste o app “'+d.titulo+'” ('+types[d.tipo]+'). Preserve os campos '+d.campos.map(c=>c.nome).join(', ')+' e a fórmula '+(d.expressao||'se aplicável')+'. Não inclua registros. Altere o seguinte: '))
  note(foot,portable?'Os dados ficam neste dispositivo. Baixe o projeto em JSON para ter uma cópia.':persist?'Salve uma vez para ativar o salvamento automático neste aparelho.':'Entre na conta para manter o app na galeria. Você pode baixá-lo agora.')
  p.scrollTop=0
  if(portable)window.scrollTo(0,0)
 }
 build()
}

