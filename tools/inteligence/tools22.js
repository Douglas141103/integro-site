import {el,btn,field,select,row,box,note,notice,fmt} from './ui22.js'
import {schedule,place,formula,parse22} from './engine22.js'
import {transfer,loadLib} from './office.js'
import {withDownload} from './downloads.js'

const weekdays=['Segunda','Terça','Quarta','Quinta','Sexta','Sábado','Domingo']
const types={agenda:'Grade escolar',registros:'Registros',calculadora:'Calculadora',tarefas:'Lista de tarefas',jogo:'Cartões de estudo'}
export const blank=()=>({versao:'ferramenta22',tipo:'agenda',titulo:'Grade de horários',descricao:'Distribua as aulas da semana por professor e turma.',campos:[],linhas:[],resultado:'',expressao:'',alerta:''})
function table(p,labels,rows,act){
 const wrap=el(p,'div',null,'xwrap')
 wrap.tabIndex=0
 const t=el(wrap,'table'),h=el(el(t,'thead'),'tr'),body=el(t,'tbody')
 for(const x of labels)el(h,'th',x).scope='col'
 if(act)el(h,'th','Opções')
 rows.forEach((r,i)=>{
  const tr=el(body,'tr')
  r.forEach(v=>el(tr,'td',v))
  if(act)act(row(el(tr,'td')),i)
 })
 return wrap
}
async function printGrid(title,groups){
 const {PDFDocument,rgb,StandardFonts}=await loadLib('PDFLib'),pdf=await PDFDocument.create()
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
 return withDownload('pdf',job=>transfer(bytes,'pdf',title.replace(/[^\p{L}\p{N} -]/gu,'').slice(0,65)||'Integro',false,null,job))
}
function planner(p,d,render){
 const controls=row(p)
 const choose=(t,n,first,last)=>select(controls,t,Array.from({length:last-first+1},(_,i)=>[first+i,String(first+i)]),n)
 const days=choose('Dias na semana',d.dias||5,1,7),periods=choose('Tempos por dia',d.tempos||5,1,10)
 const adjust=()=>{d.dias=+days.value;d.tempos=+periods.value;delete d.pos;render()}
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
  d.linhas=copy;delete d.pos;render()
 },'xprimary')
 note(panel,'A grade evita duas aulas do mesmo professor ou turma no mesmo horário. Alterar a carga ou os cadastros refaz a distribuição. Use códigos para preservar a privacidade.')
 if(!d.linhas.length){
  note(panel,'Após adicionar a primeira aula, a grade e o botão Baixar grade em PDF aparecerão aqui.')
  return
 }
 table(panel,['Professor','Turma','Componente','Aulas'],d.linhas,(bar,i)=>{
  btn(bar,'Editar',()=>{editing=i;[a.value,b.value,c.value,n.value]=d.linhas[i];submit.textContent='Atualizar aulas';a.focus()})
  btn(bar,'Remover',()=>{d.linhas.splice(i,1);delete d.pos;render()},'xdanger')
 })
 let grid
 try{grid=schedule(d.linhas,+days.value,slots)}catch(e){return notice(p,e.message)}
 if(d.pos&&!place(grid,d.pos,capacity))delete d.pos
 const groups=[...grid.classes.values()],teachers=[...grid.people.values()]
 const format=(v,teacher)=>({group:(teacher?'Professor · ':'Turma · ')+v.title,labels,values:Array.from({length:slots},(_,i)=>[i+1+'º',...labels.slice(1).map((_,j)=>{
  const e=v.busy.get(j*slots+i)
  return e?e.subject+' / '+(teacher?e.b:e.a).title:'–'
 })])})
 const summary=row(p)
 for(const [t,v] of [['Aulas',grid.items.length],['Professores',teachers.length],['Turmas',groups.length]])el(el(summary,'div',t,'xmetric'),'strong',v,'xkey')
 const options=[...groups,...teachers].map((v,i)=>[i,(i<groups.length?'Turma · ':'Professor · ')+v.title])
 const pick=select(p,'Visualizar grade',options,0),area=el(p)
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
   d.pos=positions;paint();notice(area,'Aula movida. Salve para conservar a mudança.')
  })
  btn(row(area),'Baixar grade em PDF',()=>printGrid(d.titulo,[...groups.map(v=>format(v,false)),...teachers.map(v=>format(v,true))]),'xprimary')
 }
 pick.onchange=paint;paint()
}
function records(p,d,render){
 const quiz=d.tipo==='jogo',task=d.tipo==='tarefas',calc=d.tipo==='calculadora'
 const fields=quiz?[{nome:'Pergunta'},{nome:'Resposta'}]:d.campos
 const captions=fields.map(f=>f.nome),values=d.linhas,done=d.done??=[]
 if(quiz&&values.length){
  const game=box(p)
  let remaining=values.slice(),hit=0
  function card(){
   game.replaceChildren()
   if(!remaining.length){el(game,'h3','Revisão concluída');btn(game,'Recomeçar',render);return}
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
 const entry=box(p),r=el(entry,'div',null,'xgrid'),inputs=fields.map(f=>field(r,f.nome,f.inicial||'',f.tipo==='numero'?'number':f.tipo==='data'?'date':'text',1200))
 const result=el(entry,'output',null,'xkey')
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
 inputs.forEach(x=>x.oninput=()=>{if(calc)fields.forEach((f,i)=>f.inicial=inputs[i].value);compute()});compute()
 const add=btn(entry,calc?'Guardar cenário':'Adicionar',()=>{
  const data=all()
  if(data.some(x=>!x))throw Error('Preencha todos os campos.')
  if(d.expressao)formula(d,data)
  if(edit<0&&values.length>=300)throw Error('Limite de 300 registros.')
  values[edit<0?values.length:edit]=data;render()
 },'xprimary')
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
 table(p,captions,rows,(bar,i)=>{
  if(task)btn(bar,done[i]?'Reabrir':'Concluir',()=>{done[i]=!done[i];render()})
  btn(bar,'Editar',()=>{edit=i;inputs.forEach((x,k)=>x.value=values[i][k]);compute();add.textContent='Atualizar registro';inputs[0].focus()})
  btn(bar,'Remover',()=>{values.splice(i,1);done.splice(i,1);render()},'xdanger')
 })
 btn(row(p),'Baixar PDF',()=>printGrid(d.titulo,[{group:types[d.tipo],labels:captions,values:rows}]))
}
export function tools22(p,ctx,start){
 const {store,owner,ask}=ctx
 const saved=()=>store.get('tools',[])
 function editor(original,id){
  const d=JSON.parse(JSON.stringify(original))
  if(!parse22(JSON.stringify(d)))return notice(p,'Não foi possível abrir. Confira os campos e peça a geração novamente.')
  const body=el(p)
  function render(){
   const top=p.scrollTop
   body.replaceChildren()
   const h=row(body)
   btn(h,'‹ Ferramentas',()=>home())
   el(h,'span',types[d.tipo],'xchip')
   el(body,'h2',d.titulo);note(body,d.descricao)
   if(ctx.quota&&original===start&&!d.linhas.length)
    el(body,'p','O saldo de IA foi insuficiente. Seu pedido ficou no rascunho. Preencha esta grade em branco e baixe o PDF sem gastar tokens.','xresult xwarn')
   if(d.alerta)el(body,'p',d.alerta,'xresult xwarn')
   if(d.tipo==='agenda')planner(body,d,render)
   else records(body,d,render)
   const foot=box(body)
   const title=field(foot,'Nome para salvar',d.titulo,'text',110)
   title.oninput=()=>{if(title.value.trim())d.titulo=title.value.trim()}
   const bar=row(foot)
   if(owner)btn(bar,'Salvar neste aparelho',()=>{
    if(!title.value.trim())throw Error('Informe um nome.')
    d.titulo=title.value.trim()
    if(!parse22(JSON.stringify(d)))throw Error('Reduza a quantidade ou o tamanho dos registros.')
    id||=crypto.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)
    const list=[{id,d},...saved().filter(x=>x.id!==id)]
    if(list.length>30)throw Error('Há 30 ferramentas salvas. Remova uma para continuar.')
    store.set('tools',list);notice(foot,'Salvo em Minhas ferramentas.')
   },'xprimary')
   btn(bar,'Pedir ajuste no chat',()=>ask('ferramenta22','Ajuste a ferramenta “'+d.titulo+'” ('+types[d.tipo]+'). Preserve os campos '+d.campos.map(c=>c.nome).join(', ')+' e a fórmula '+(d.expressao||'se aplicável')+'. Não inclua registros. Altere o seguinte: '))
   note(foot,owner?'Salve antes de sair. Os registros ficam nesta conta, apenas neste dispositivo. O pedido de ajuste inclui a estrutura, sem as linhas cadastradas.':'Entre na conta para salvar ferramentas. Você pode baixar o PDF durante o teste.')
   p.scrollTop=top
  }
  render()
 }
 function home(){
  p.replaceChildren()
  const hero=el(p,'div',null,'xhero')
  el(hero,'small','Integro  /  Criar','xeyebrow');el(hero,'h2','Minhas ferramentas')
  el(hero,'p','Descreva o que quer usar no chat. Depois, ajuste os valores, teste e salve aqui.')
  btn(hero,'Criar no chat',()=>ask('ferramenta22',''))
  const grid=el(p,'div',null,'xgrid')
  for(const [k,t] of [['agenda',''],['calculadora','Crie uma calculadora de médias com três notas e pesos editáveis.'],['registros','Monte um controle de estoque com quantidade, preço e valor total.'],['tarefas','Monte uma lista de tarefas com prazo para organizar uma feira de ciências.'],['jogo','Crie um jogo de cartões sobre frações equivalentes.']]){
   const b=box(grid);el(b,'h4',types[k]);note(b,t||'Montagem e conferência local de horários, sem consumir tokens.')
   btn(b,k==='agenda'?'Montar grade agora':'Usar exemplo',()=>{if(k==='agenda'){p.replaceChildren();editor(blank())}else ask('ferramenta22',t)})
  }
  if(owner&&saved().length)el(p,'h3','Salvas neste aparelho')
  if(owner)for(const {d,id} of saved()){
   const b=box(p);el(b,'h4',d.titulo)
   const bar=row(b);btn(bar,'Abrir',()=>{p.replaceChildren();editor(d,id)})
   btn(bar,'Excluir',()=>{if(confirm('Excluir esta ferramenta salva e os registros locais?')){store.set('tools',saved().filter(x=>x.id!==id));home()}},'xdanger')
  }
  p.scrollTop=0
 }
 if(start)editor(start);else home()
}
