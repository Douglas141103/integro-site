import {directTriage} from './invite23.js'
import {mark} from './identity23.js'
import {agendaRequest} from './engine22.js'
import {experience22} from './experience22.js'
import {moving} from './motion212.js'
import {lab,analysis,node,button,select} from './labs21.js'
import {extract,types,deck,library,download} from './files21.js'
import {checks} from './math21.ts'
const styles=`
#studio21{width:min(560px,95vw);max-height:88dvh;padding:20px;overscroll-behavior:contain;overflow:auto;line-height:1.45}
#studio21 h2,.scard h3{font-size:19px;letter-spacing:-.4px;margin:0;overflow-wrap:anywhere}
.shead,.srow{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:6px 0}
.shead{justify-content:space-between;margin:0 0 14px}
.shead h2{flex:1}
.sgrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}
.sgrid button,.sbtn,.smain,.sbadge{border-radius:13px;background:#eef6f1;color:#0d593f;padding:10px 13px;font-size:13px;font-weight:620;text-align:left;min-height:37px;overflow-wrap:anywhere;white-space:normal}
.sgrid button{display:block;padding:14px;min-height:85px;font-size:14px}
.sgrid small{margin:4px 0 0;font-weight:420;font-size:12px;line-height:1.45}
.sgrid button:hover,.sbtn:hover,.sbadge:hover{background:#def2e7}
.smain,.sgrid .smain{background:#006747;color:white}
.smain:hover,.sgrid .smain:hover{background:#005237}
.smain small{color:#def5e7}
#studio21 textarea,#studio21 select{width:100%;border:1px solid #c7ddd3;background:white;color:#193d30;border-radius:12px;margin-top:5px;font:400 14px/1.5 Inter, sans-serif;padding:11px;resize:vertical}
#studio21 input[type=checkbox]{display:inline;width:auto;margin-right:8px}
#studio21 input{accent-color:#00744f}
#studio21 input[type=range]{padding:5px 0}
.snotice,.scard{background:#f3f8f5;border-radius:14px;padding:14px;font-size:14px;line-height:1.6;overflow-wrap:anywhere;white-space:pre-line;margin:12px 0}
.sgraph{display:block;width:100%;background:white;height:auto}
#studio21 table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:13px}
#studio21 td{border-bottom:1px solid #dae9df;padding:7px;overflow-wrap:anywhere}
#studio21 td:first-child{width:45px}
.sitem{display:block;overflow-wrap:anywhere;border-bottom:1px solid #dae9df;padding:12px 0;font-size:14px}
.scard{border:1px solid #d7e7df;background:white}
.scard .sbtn{display:flex;width:100%;margin:7px 0;line-height:1.45}
.scard .srow .sbtn{width:auto;display:inline-flex;justify-content:center;min-width:42px;margin:0;font-size:18px;line-height:1}#downloadStatus.dlDone{pointer-events:none}#downloadStatus.dlDone button{pointer-events:auto}
.scard small{display:block;color:#536b60;font-size:12px;margin:6px 0}
.scard .sbtn:disabled{opacity:1;cursor:default;color:#53655a}
.scard .sbtn.good{background:#d1f5e4;color:#005837}
.scard .sbtn.bad{background:#ffe9dd;color:#8a3014}
#studioOpen{margin-left:auto;padding:8px 11px;background:#e9f6ef;color:#006747;white-space:nowrap}
#studioState{display:flex;gap:6px;overflow-x:auto}
#studioState button{min-height:26px;border-radius:20px;font-size:12px;padding:6px 10px;margin-bottom:7px;flex:none;max-width:80%;text-overflow:ellipsis;white-space:nowrap;overflow:hidden;display:block}
#modeRow:has(#modelsLink:not([hidden])) #studioOpen{display:none}
.ans .actions{flex-wrap:wrap}
@media(max-width:420px){#studio21{padding:15px}.sgrid button{padding:11px}#modeRow #studioOpen{padding-inline:8px;font-size:12px}}
`
function input(p,title,initial='',max=1600,rows=4){
 const f=node(node(p,'label',title),rows===1?'input':'textarea')
 f.maxLength=max;f.value=initial||'';if(rows!==1)f.rows=rows;return f
}
function tick(p,title,value){
 const l=node(p,'label'),e=node(l,'input')
 e.type='checkbox';e.checked=!!value;node(l,'span',title);return e
}
function interactive(text){
 if(!text?.trimStart().startsWith('{'))return
 try{
  const x=JSON.parse(text),str=t=>typeof t==='string'&&!!t.trim()
  if(!str(x.titulo))return
  if(Array.isArray(x.slides)&&x.slides.length&&x.slides.length<=20&&x.slides.every(s=>str(s.titulo)&&typeof s.notas==='string'&&Array.isArray(s.pontos)&&s.pontos.length&&s.pontos.length<=6&&s.pontos.every(str)))return x
  if(Array.isArray(x.questoes)&&x.questoes.length&&x.questoes.length<=15&&x.questoes.every(q=>str(q.enunciado)&&str(q.explicacao)&&Array.isArray(q.opcoes)&&q.opcoes.length===4&&q.opcoes.every(str)&&new Set(q.opcoes).size===4&&Number.isInteger(q.correta)&&q.correta>=0&&q.correta<4))return x
 }catch{}
}
function displayQuiz(p,d,tutor){
 const qs=d.questoes
 let i=0,n=0,miss=[]
 function paint(){
  p.replaceChildren();node(p,'small','EXERCÍCIOS  /  '+d.titulo)
  if(i===qs.length){
   node(p,'h3',n+' de '+qs.length+' acertos')
   if(miss.length)button(p,'Estudar minhas dificuldades',()=>tutor('Ajude-me a entender os erros nestas questões, uma por vez.\n'+miss.join('\n')))
   button(p,'Praticar novamente',()=>{i=n=0;miss=[];paint()});return
  }
  const q=qs[i]
  node(p,'h3',(i+1)+'/'+qs.length+' · '+q.enunciado)
  let done=false
  const choices=q.opcoes.map((t,j)=>button(p,String.fromCharCode(65+j)+') '+t,el=>{
   if(done)return
   done=true;choices.forEach(c=>c.disabled=true)
   const ok=j===q.correta
   if(ok)n++;else{miss.push(q.enunciado+' — Escolhi '+t);el.classList.add('bad')}
   choices[q.correta].classList.add('good')
   node(p,'div',(ok?'Correto! ':'Revise a alternativa '+String.fromCharCode(65+q.correta)+'. ')+q.explicacao,'snotice').role='status'
   button(p,i+1<qs.length?'Próxima questão':'Ver resultado',()=>{i++;paint()},'smain')
  }))
 }
 paint()
}
function displayDeck(p,d){
 let i=0
 function paint(){
  p.replaceChildren()
  const s=d.slides[i]
  node(p,'small','INTEGRO SLIDES  /  '+(i+1)+' DE '+d.slides.length)
  node(p,'h3',s.titulo)
  const list=node(p,'ul')
  for(const item of s.pontos)node(list,'li',item)
  const notes=node(p,'details');node(notes,'summary','Notas de apresentação');node(notes,'p',s.notas)
  const nav=node(p,'div',null,'srow')
  button(nav,'←',()=>{i--;paint()}).disabled=!i
  button(nav,'→',()=>{i++;paint()}).disabled=i===d.slides.length-1
  button(nav,'Baixar PPTX',()=>deck(d),'smain')
  node(p,'small','Abra o PPTX no Integro Slides para editar.')
 }
 paint()
}
export function studio21(api){
 node(document.head,'style',styles)
 const dialog=node(document.body,'dialog');dialog.id='studio21';dialog.setAttribute('aria-label','Ferramentas do Intelligence')
 const row=document.querySelector('#modeRow'),strip=node(row.parentNode,'div');strip.id='studioState';row.after(strip)
 const xp=experience22(api,choose,close,async q=>{
  if(api.busy())return
  if(!api.plain()||files.length||feature)throw Error('Há um rascunho, anexo ou modo ativo. Conclua ou limpe a composição antes de criar o app.')
  const max=api.owner()?8000:1000
  const prefix='Desenvolva um app editável para este pedido. Aproveite os requisitos e não inclua registros pessoais. Pedido original\n'
  if(q.length>max)throw Error('O pedido excede o limite do chat. Resuma o pedido em Apps.')
  choose('ferramenta22',prefix.length+q.length<=max?prefix+q:q)
  return await api.send()
 })
 const modes={estudo22:'Estudo adaptativo',ferramenta22:'Criar app',quiz:'Exercícios',tutor:'Professor particular',slides:'Integro Slides'}
 let owner='',project=null,projects=[],prefs={},feature='',files=[],loading=false
 const active=()=>projects.find(s=>s.id===project)
 const command=(command,data={})=>api.call('studio',{command,data})
 function close(){dialog.close()}
 function screen(title,home=false){
  dialog.replaceChildren()
  const header=node(dialog,'div',null,'shead')
  if(!home)button(header,'‹',menu).ariaLabel='Voltar'
  const h=node(header,'h2',title);if(home)moving(h,'gear');button(header,'×',close).ariaLabel='Fechar'
  if(!dialog.open)dialog.showModal()
  dialog.scrollTop=0
  return node(dialog,'div')
 }
 function report(e){if(dialog.open)node(dialog,'p',e.message||String(e),'snotice');else api.toast(e.message||String(e))}
 function badges(){
  strip.replaceChildren()
  if(active())button(strip,'▤ '+active().title,projectMenu,'sbadge')
  if(feature)button(strip,modes[feature]+' ×',()=>{feature='';badges()},'sbadge')
  if(files.length)button(strip,files.length+' anexo(s) · revisar',fileMenu,'sbadge')
 }
 function reset(){
  xp.dismiss();project=null;feature='';files=[];close();badges()
 }
 function sync(d){
  prefs=d.prefs||{};projects=d.projects||[]
  if(api.thread())project=projects.find(s=>s.threads.some(t=>t.id===api.thread()))?.id||null
  badges();return d
 }
 const refresh=async()=>sync(await command('read'))
 function account(){
  const next=api.owner()
  if(next===owner)return
  owner=next;projects=[];prefs={};reset()
 }
 function member(){
  if(owner)return true
  close();api.login();return false
 }
 function choose(k,q){
  if(k==='slides'&&!member())return
  api.chat();feature=k;badges();close()
  if(q)api.fill(q)
  api.focus()
 }
 function menu(){
  if(api.busy())return api.toast('Aguarde a resposta.')
  const p=screen('Ferramentas',true)
  node(p,'p','Escolha o que deseja fazer no Chat.')
  xp.menu(p)
  const grid=node(p,'div',null,'sgrid')
  function tile(title,sub,fn,green=false){
   const b=button(grid,title,async()=>{try{await fn()}catch(e){report(e)}},green?'smain':'sbtn');moving(b,grid.children.length-1);node(b,'small',sub)
  }
  tile('Anexar arquivos','PDF, Office, texto e áudio',fileMenu,true)
  tile('Analisar dados','Tabelas, estatísticas e gráficos',dataMenu)
  tile('Professor particular','Aprender com perguntas e pistas',()=>choose('tutor'))
  tile('Exercícios','Praticar e receber correção',()=>choose('quiz'))
  tile('Laboratório','Matemática, Física e Química',()=>experiment('math'))
  tile('Calculadora','Conferir expressões',()=>experiment('calc'))
  tile('Integro Slides','Criar apresentação editável',()=>choose('slides'))
  tile('Biblioteca','Reutilizar arquivos deste aparelho',shelf)
  tile('Projetos','Organizar conversas e materiais',projectMenu)
  tile('Personalizar','Memória, histórico e estilo',()=>settings())
  if(feature||files.length)button(p,'Limpar modo e anexos',()=>{feature='';files=[];badges();close()})
 }
 const apps=button(row,'Apps',xp.apps);apps.id='appsOpen';apps.prepend(mark(document.createDocumentFragment(),'apps',0,20))
 const open=button(row,'Ferramentas',menu);open.id='studioOpen';open.setAttribute('aria-label','Ferramentas');moving(open,'gear')
 moving(button(document.querySelector('.sidefoot'),'Ferramentas',()=>{document.querySelector('#app').classList.remove('open');menu()},'listbtn'),'gear')
 async function settings(add=''){
  if(!member())return
  await refresh()
  const p=screen('Personalizar')
  node(p,'p','Salvo na sua conta para as próximas conversas. Evite dados pessoais de alunos. Apague o texto e salve para esquecer.')
  const mem=input(p,'O que lembrar sobre mim',[prefs.memory,add].filter(Boolean).join('\n').slice(0,2400),2400)
  mem.placeholder='Sou professor de Matemática. Prefiro exemplos do cotidiano.'
  const ins=input(p,'Como responder',prefs.instructions)
  const style=select(p,'Personalidade',[['auto','Automática'],...['Profissional','Professor','Objetivo','Criativo','Detalhista'].map(x=>[x.toLowerCase(),x])],prefs.style||'auto')
  const depth=select(p,'Raciocínio',[['auto','Adaptar à tarefa'],['deep','Aprofundar quando possível']],prefs.depth||'auto')
  const recall=tick(p,'Recuperar trechos de outras conversas do mesmo projeto ou de conversas sem projeto',prefs.recall)
  button(p,'Salvar preferências',async()=>{
   sync(await command('save',{prefs:{style:style.value,depth:depth.value,memory:mem.value,instructions:ins.value,recall:recall.checked}}));close();api.toast('Preferências salvas.')
  },'smain')
 }
 function editProject(x){
  const p=screen(x?'Editar projeto':'Novo projeto'),title=input(p,'Nome',x?.title,70,1),instructions=input(p,'Instruções deste projeto',x?.instructions)
  button(p,'Salvar projeto',async()=>{
   const result=sync(await command('project',{project:x?.id,title:title.value,instructions:instructions.value}))
   if(!api.thread())project=result.selected
   badges();await projectMenu()
  },'smain')
  if(x)button(p,'Excluir projeto',async()=>{
   if(!confirm('Excluir a organização deste projeto? As conversas e os arquivos serão mantidos.'))return
   sync(await command('delete',{project:x.id}));if(project===x.id)project=null;badges();await projectMenu()
  })
 }
 async function projectMenu(){
  if(!member())return
  await refresh()
  const p=screen('Projetos')
  button(p,'+ Novo projeto',()=>editProject(),'smain')
  if(project)button(p,'Sair do projeto nesta conversa',()=>link(null))
  for(const s of projects){
   const item=node(p,'div',null,'sitem')
   node(item,'strong',(project===s.id?'✓ ':'')+s.title)
   node(item,'small',s.instructions)
   const bar=node(item,'div',null,'srow')
   button(bar,'Nova conversa',()=>{api.clear();project=s.id;badges();close();api.focus()})
   if(s.id!==project)button(bar,'Usar aqui',()=>link(s.id))
   button(bar,'Editar',()=>editProject(s));button(bar,'Arquivos',()=>shelf(s.id))
   for(const t of s.threads)button(node(item,'div',null,'srow'),t.title,()=>{close();api.show(t.id)})
  }
 }
 async function link(id){
  if(api.thread())await command('link',{thread:api.thread(),project:id})
  project=id;badges();close()
 }
 function experiment(type){lab(screen('Laboratório'),type)}
 function dataMenu(){analysis(screen('Analisar dados'),files.flatMap(f=>f.tables.map(t=>({...t,title:f.name===t.title?f.name:f.name+' · '+t.title}))),fileMenu)}
 async function save(file){
  if(!owner)return
  const id=crypto.randomUUID()
  await library(owner,'put',{file,project,id,created:Date.now()})
  return id
 }
 document.addEventListener('studio-file',e=>{if(owner&&/\.(docx|pdf|xlsx|pptx)$/i.test(e.detail.name))save(e.detail).catch(report)})
 async function attach(list,transcribe=false,store=true){
  if(loading)return
  if(list.length+files.length>6)throw Error('Selecione no máximo seis arquivos por envio.')
  loading=true
  const who=owner,stage=screen('Lendo arquivos'),label=node(stage,'p',''),errors=[]
  try{
   for(const f of list){
    label.textContent=f.name
    try{
     const data=await extract(f,transcribe)
     if(owner!==who)return
     if(store)try{data.id=await save(f)}catch{errors.push('Não foi possível salvar '+f.name+' na biblioteca.')}
     files.push(data)
    }catch(e){errors.push(f.name+' · '+e.message)}
   }
  }finally{loading=false}
  if(owner!==who)return
  badges();fileMenu();errors.forEach(report)
 }
 function fileMenu(){
  if(!member())return
  const p=screen('Arquivos')
  node(p,'p','Até 6 arquivos de 12 MB cada. Use PDF com texto, DOCX, ODT, XLSX, PPTX, CSV, TSV, TXT, MD, JSON, legendas ou áudio. Para imagens, use o clipe do chat.')
  const picker=node(p,'input');picker.type='file';picker.multiple=true;picker.accept=types;picker.hidden=true
  const bar=node(p,'div',null,'srow')
  button(bar,'Selecionar arquivos',()=>picker.click(),'smain');button(bar,'Biblioteca',()=>shelf())
  const remember=tick(p,'Guardar cópias na biblioteca deste aparelho',true)
  const speech=tick(p,'Tentar transcrição local de áudio em português',false)
  node(p,'small','Sem transcrição, só são analisadas características acústicas. O reconhecimento depende do suporte do navegador e do idioma instalado.')
  picker.onchange=()=>attach([...picker.files],speech.checked,remember.checked).catch(report)
  for(const f of files){
   const item=node(p,'div',null,'sitem')
   node(item,'strong',f.name)
   const n=Math.floor(54000/files.length)
   node(item,'small',Math.min(f.text.length,n)+' caracteres'+(f.partial||f.text.length>n?' · leitura parcial':''))
   const preview=node(item,'details');node(preview,'summary','Conferir conteúdo');node(preview,'div',f.text.slice(0,n),'snotice')
   button(item,'Remover',()=>{files=files.filter(x=>x!==f);badges();fileMenu()})
  }
  if(files.some(f=>f.tables.length))button(p,'Analisar dados',dataMenu)
  if(files.length){
   node(p,'p','Ao enviar, o texto extraído acompanhará sua pergunta. Os arquivos exportados ficam na biblioteca deste aparelho.')
   button(p,'Usar no Chat',()=>{api.chat();close();api.focus()},'smain')
  }
 }
 async function shelf(filter=project){
  if(!member())return
  const who=owner,docs=(await library(owner,'list')).filter(r=>!filter||filter===r.project).sort((a,b)=>b.created-a.created)
  if(who!==owner)return
  const p=screen('Biblioteca')
  node(p,'p','Cópias locais nesta conta e neste aparelho. Limpar os dados do app ou do navegador apaga estas cópias.')
  if(filter)button(p,'Ver todos',()=>shelf(null))
  button(p,'Adicionar arquivos',fileMenu)
  if(!docs.length)node(p,'p','Nenhum documento salvo aqui.')
  for(const {file,id,created} of docs){
   const item=node(p,'div',null,'sitem');node(item,'strong',file.name);node(item,'small',new Date(created).toLocaleDateString('pt-BR')+' · '+Math.ceil(file.size/1024)+' KB')
   const bar=node(item,'div',null,'srow')
   button(bar,'Reutilizar',()=>attach([file],false,false))
   if(!window.IntegroApp)button(bar,'Baixar',()=>download(file))
   button(bar,'Excluir',async()=>{if(confirm('Excluir esta cópia local?')){await library(owner,'remove',id);item.remove()}})
  }
 }
 async function branch(x,kind,structured){
  if(api.busy())return
  if(!member())return
  if(!api.thread()||!x.id)return
  const who=api.thread()
  const r=await command('fork',{turn:x.id,thread:who,include:kind==='fork'})
  if(who!==api.thread()||api.busy())return
  close();await api.list();await api.show(r.thread)
  if(api.thread()!==r.thread)return
  project=r.project;badges()
  if(kind==='fork'){api.toast('Cópia criada. A conversa original foi preservada.');return}
  choose(structured?.versao|| (structured?.slides?'slides':structured?.questoes?'quiz':''),x.question)
  if(x.kind&&['pdf','docx','xlsx'].includes(x.kind))api.select(x.kind)
  if(kind==='regen')await api.send()
  else api.toast('Edite a pergunta na cópia e envie quando quiser.')
 }
 function enhance(x,root,prose,act){
  const d=interactive(x.answer)
  if(d){
   prose.replaceChildren()
   const card=node(prose,'section',null,'scard')
   if(d.slides)displayDeck(card,d);else displayQuiz(card,d,q=>choose('tutor',q))
  }
  const custom=xp.enhance(x,root,prose,act,d)
  const values=checks(x.question||'')
  if(values.length){
   const t=node(root,'details',null,'snotice');act.before(t)
   node(t,'summary','Conferência por calculadora');node(t,'div',values.join('\n'))
  }
  const topic=(x.question||'').toLowerCase()
  const kind=/quadr[aá]tica|2[º°o]? grau|segundo grau|par[aá]bola/.test(topic)?'math':/lançamento (obl[ií]quo|de proj)|bal[ií]stica/.test(topic)?'motion':/\bph\b|diluiç/.test(topic)?'ph':''
  if(kind&&!d&&!custom){
   const b=button(root,'Explorar no gráfico',()=>experiment(kind));act.before(b)
  }
  if(api.owner()&&x.id){
   moving(button(act,'Mais',()=>{
    if(api.busy())return
    const p=screen('Opções da resposta')
    node(p,'p','Editar e gerar novamente criam uma cópia até a pergunta escolhida. A original fica no histórico.')
    const bar=node(p,'div',null,'srow')
    button(bar,'Editar pergunta',()=>branch(x,'edit',custom||d))
    if(!x.picture&&!x.teaching&&!x.worksheet&&!x.attached)moving(button(bar,'Gerar novamente',()=>branch(x,'regen',custom||d)),'again')
    else node(p,'small','Para refazer com fotos, arquivos ou um modelo pedagógico, edite a pergunta e selecione os materiais novamente.')
    button(bar,'Ramificar conversa',()=>branch(x,'fork',d))
    button(bar,'Lembrar minha mensagem',()=>settings(x.question))
    button(bar,'Guardar resposta',async()=>{await save(new File([x.answer],'Resposta-'+new Date().toISOString().slice(0,10)+'.txt',{type:'text/plain'}));close();api.toast('Resposta salva na biblioteca.')})
   },''),'more')
  }
  return !!(custom||d)
 }
 async function read(r){
  if(!r.headers?.get('content-type')?.includes('ndjson'))return r.json()
  const reader=r.body.getReader(),dec=new TextDecoder()
  let pending='',result
  while(true){
   const {value,done}=await reader.read()
   pending+=dec.decode(value,{stream:!done})+(done?'\n':'')
   const lines=pending.split('\n');pending=lines.pop()
   for(const line of lines){
    if(!line.trim())continue
    const piece=JSON.parse(line)
    if(piece.result)result=piece.result
   }
   if(done)break
  }
  if(!result)throw Error('Conexão interrompida.')
  return result
 }
 function payload(phase,plain,question){
  const normalized=question.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
  const request=/^(?:por favor[ ,]*)?(?:crie|gere|monte|faca|produza|elabore|prepare|quero|preciso de)\b/.test(normalized)&&!(/\b(?:nao|sem|somente texto|so texto|exemplo de prompt|pesquise|busque|roteiro)\b/.test(normalized))
  const smart=request&&owner&&/\b(?:pptx|slides|powerpoint)\b/.test(normalized)?'slides':request&&/\b(?:quiz interativo|exercicios interativos)\b/.test(normalized)?'quiz':''
  const detected=plain?xp.mode(question):''
  const explicitTool=detected==='ferramenta22'&&feature==='tutor'
  const mode=plain?(explicitTool?detected:feature||smart||detected):''
  return {progress:plain&&!['slides','quiz','estudo22','ferramenta22'].includes(mode),studio:{v:21,reading:1,project,mode,estilo22:plain?xp.style():undefined,files:files.map(({name,text,partial})=>({name,text,partial}))}}
 }
 function finish(d){
  if(d){
   d.attached=files.length>0;files=[]
   if(feature!=='tutor')feature=''
   if(d.projectWarning){project=null;api.toast('Resposta salva fora do projeto. Use Projetos para associar.')}
   badges()
  }
 }
 return {account,reset,read,enhance,payload,finish,apps:xp.apps,grade:xp.grade,gradeFallback:xp.gradeFallback,
  triage:xp.triage,
  localInvite:(p,q)=>{if(feature==='ferramenta22'){feature='';badges()}xp.invite(p,{question:q},'triagem')},
  canInvite:q=>!files.length&&(!feature||feature==='ferramenta22')&&directTriage(q),
  canOpenGrade:q=>!files.length&&['','tutor','ferramenta22'].includes(feature||'')&&agendaRequest(q),
  opened(){if(owner)refresh().catch(()=>{})},special:()=>!!feature||!!files.length,project:()=>project}
}
