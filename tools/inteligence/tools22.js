import {el,btn,row,note,notice,field,fold} from './ui22.js'
import {transfer,loadLib} from './office.js'
import {withDownload} from './downloads.js'
import {triage} from './invite23.js'
import {mark,identify,colors,iconData} from './identity23.js'
import {editor,blank,types,normalize,prepareApps} from './core23.js'
import {buildApk,deleteKey} from './apk23.js'
import runtime from './portable23.txt'
export {blank}
const id=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('')
async function save(bytes,ext,title){
 const filename=title.replace(/[^\p{L}\p{N} -]/gu,'').slice(0,70).trim()||'App'
 return withDownload(ext,job=>transfer(bytes,ext,filename,false,null,job))
}
prepareApps({save,pdf:()=>loadLib('PDFLib')})
function html(model,slot,icon){
 const name=model.titulo.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
 const json=JSON.stringify({model:{...model,edition:id()},slot}).replaceAll('<','\\u003c')
 return '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="'+colors[model.tint][1]+'">'+
 '<meta http-equiv="Content-Security-Policy" content="default-src \'none\';script-src \'unsafe-inline\';style-src \'unsafe-inline\';img-src data:;base-uri \'none\';form-action \'none\'">'+
 '<title>'+name+'</title><link rel="icon" href="'+icon+'"><style>body{margin:0;background:#f4f8f7;padding:clamp(12px,3vw,32px) clamp(12px,3vw,32px) max(24px,env(safe-area-inset-bottom))}main{max-width:850px;margin:auto}button,input,select{font:inherit}</style></head><body><main class="x22" id="local"></main>'+
 '<script type="application/json" id="modelo">'+json+'</script><script>'+runtime.replace(/<\/script/gi,'<\\/script')+'</script></body></html>'
}
const templates=[
 ['Grade de horários','Aulas por professor e turma','agenda','grade',[]],
 ['Notas e médias','Calcule a média de três notas','calculadora','media',['Nota 1','Nota 2','Nota 3'],'(v1+v2+v3)/3','Média'],
 ['Triagem de notas','Diferenças por disciplina','triagem','media',[]],
 ['Estoque','Entradas, saídas e saldo','registros','estoque',['Produto','Entradas','Saídas'],'v2-v3','Saldo'],
 ['Minhas tarefas','Prazos e progresso','tarefas','lista',['Tarefa','Prazo']],
 ['Cartões de estudo','Perguntas e respostas','jogo','cards',[]],
 ['Fluxo de caixa','Receitas e despesas','registros','caixa',['Lançamento','Receitas','Despesas'],'v2-v3','Saldo']
]
function template([titulo,descricao,tipo,symbol,names,expressao='',resultado='']){
 if(tipo==='triagem')return triage('')
 const campos=names.map((nome,i)=>({nome,tipo:nome==='Prazo'?'data':(i===0&&tipo!=='calculadora'||tipo==='tarefas')?'texto':'numero',inicial:expressao?'0':''}))
 if(tipo==='registros')campos[0].inicial=''
 return {...blank(),titulo,descricao,tipo,symbol,campos,expressao,resultado}
}
export function tools22(p,ctx,start){
 const {store,owner,ask}=ctx
 const saved=()=>owner?store.get('tools',[]):[]
 const refresh=()=>{p.replaceChildren();p.scrollTop=0}
 function launch(original,key,prompt){
  let uid=key||id(),exists=!!key
  const settings={home,ask,quota:ctx.quota&&original===start,prompt,auto:exists,
   async bundle(type,d){
    const icon=iconData(d),htmlText=html(d,type==='apk'&&exists?uid:id(),icon)
    const bytes=type==='html'?new TextEncoder().encode(htmlText):await buildApk(htmlText,d.titulo,Uint8Array.from(atob(icon.split(',')[1]),c=>c.charCodeAt(0)),exists?owner+'|'+uid:null)
    return save(bytes,type,d.titulo)
   }}
  if(owner)settings.persist=d=>{
   const list=saved(),previous=list.find(x=>x.id===uid)
   if(exists&&!previous)throw Error('Este app foi excluído. Abra a galeria para atualizar.')
   if(!exists&&list.length>=30)throw Error('Há 30 apps salvos. Libere espaço na galeria.')
   store.set('tools',[{id:uid,d,updated:Date.now()},...list.filter(x=>x.id!==uid)])
   exists=true;settings.auto=true
  }
  const app=normalize(original,prompt)
  refresh();editor(p,app,settings)
 }
 function home(){
  refresh()
  const hub=el(p,'section',null,'aHome'),hero=el(hub,'div',null,'aIntro')
  el(hero,'h2','Crie seu app')
  el(hero,'p','Descreva sua ideia ou comece com um modelo pronto.')
  btn(hero,'+ Criar no chat',()=>ask('ferramenta22','')).setAttribute('aria-label','Criar no chat')
  const list=saved()
  if(list.length){
   const h=el(hub,'div',null,'aSection')
   el(h,'h3','Meus apps');el(h,'small',list.length+' neste aparelho')
   const query=list.length>4?field(hub,'Buscar app','','search'):null
   const cards=el(hub,'div',null,'aTiles')
   for(const {d,id:key} of list){
    if(!d||!key)continue
    const b=el(cards,'div',null,'aSaved'),look=identify(d)
    mark(b,look.symbol,look.tint,40)
    el(b,'b',d.titulo)
    el(b,'small',types[d.tipo]||'App')
    const act=row(b)
    btn(act,'Abrir',()=>launch(d,key),'xprimary')
    btn(act,'Excluir',async()=>{
     if(!confirm('Excluir “'+d.titulo+'”, os dados locais e a assinatura de futuras atualizações? As cópias baixadas serão mantidas.'))return
     store.set('tools',saved().filter(v=>v.id!==key))
     home()
     try{await deleteKey(owner+'|'+key)}catch{notice(p,'App removido. Não foi possível limpar a assinatura local.')}
    },'xdanger')
   }
   if(query)query.oninput=()=>{for(const b of cards.children)b.hidden=!fold(b.textContent).includes(fold(query.value))}
  }
  const heading=el(hub,'div',null,'aSection')
  el(heading,'h3','Modelos prontos');el(heading,'small','Sem usar tokens')
  const grid=el(hub,'div',null,'aTiles')
  for(const t of templates){
   const b=btn(grid,'',()=>launch(template(t)),'aTile')
   mark(b,t[3]);el(b,'b',t[0]);el(b,'small',t[1])
   b.setAttribute('aria-label',t[0])
  }
  const bar=row(hub),file=el(bar,'input')
  file.type='file';file.accept='.json,application/json';file.hidden=true;file.style.display='none'
  btn(bar,'Importar projeto JSON',()=>file.click())
  file.onchange=async()=>{
   try{
    const f=file.files[0];if(!f)return
    if(f.size>600000)throw Error('O projeto excede 600 KB.')
    const data=normalize(JSON.parse(await f.text()))
    if(hub.isConnected)launch(data)
   }catch{notice(bar,'Escolha um projeto JSON válido exportado pelo Apps.')}
   finally{file.value=''}
  }
  if(!owner)note(hub,'Como visitante, baixe suas criações antes de sair. Entre na conta para salvá-las neste aparelho.')
 }
 if(start)launch(start,null,ctx.x?.question);else home()
}
