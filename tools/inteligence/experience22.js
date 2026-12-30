import {el,btn,row,note,notice,kv,fold,invalidate} from './ui22.js'
import {suggestion,triage} from './invite23.js'
import {learning,tree,style22} from './learn22.js'
import {mark,identify} from './identity23.js'
import {tools22,blank} from './tools22.js'
import {area,labs22,whatIf} from './lab22.js'
import {audit,layout,inspection,cinema,perspectives} from './review22.js'
import {recognize,parse22,agendaRequest} from './engine22.js'
const names={history:'Mapa e linha do tempo',motion:'Simular lançamento',math:'Explorar parábola',ph:'Laboratório de pH',cell:'Célula 3D',admin:'Simular custos',code:'Editar código',read:'Leitura em cenas',general:'Explorar'}
const views={explore:['Explorar',labs22],cinema:['Leitura',cinema],what:['E se?',whatIf],study:['Estudar',learning],views:['Perspectivas',perspectives],audit:['Conferir',inspection],tree:['Minha árvore',tree],tools:['Apps',tools22]}
const confused=s=>/\b(nao (?:entendi|compreendi|consegui entender|sei como|ficou claro)|ainda (?:estou|to) (?:confuso|perdido)|explique (?:de novo|de outro jeito)|pode (?:simplificar|explicar novamente)|me perdi|fiquei (?:confuso|com duvida))\b/.test(fold(s))
export function experience22(api,choose,exit,buildFrom){
 const dialog=el(document.body,'dialog',null,'x22');dialog.id='x22'
 dialog.setAttribute('aria-label','Explorar no Intelligence')
 const head=el(dialog,'header',null,'xhead')
 const heading=el(head,'strong')
 const close=btn(head,'Fechar',()=>dismiss())
 close.setAttribute('aria-label','Fechar painel')
 const tabs=el(dialog,'nav',null,'xtabs');tabs.setAttribute('aria-label','Modos de exploração')
 const panel=el(dialog,'div',null,'xpanel')
 let ctx=null
 const current=()=>kv(api.owner())
 function dismiss(){
  invalidate(panel);ctx=null;dialog.close();panel.replaceChildren();tabs.replaceChildren()
 }
 dialog.oncancel=e=>{e.preventDefault();dismiss()}
 dialog.onclose=()=>{if(!dialog.open&&ctx)dismiss()}
 function ask(mode,text){
  if(api.busy())return notice(panel,'Aguarde a resposta atual.')
  const max=api.owner()?8000:1000
  if(text.length>max)return notice(panel,'Reduza o pedido para até '+max+' caracteres.')
  const input=document.querySelector('#question')
  if(text&&input?.value.trim()&&input.value.trim()!==text.trim()&&!confirm('Substituir o rascunho que está no chat?'))return
  dismiss();choose(mode,text)
 }
 function go(key){
  if(!ctx||ctx.owner!==api.owner())return dismiss()
  if(key===ctx.currentView&&key!=='tree')return
  if(ctx.currentView==='tools'||ctx.currentView==='study')ctx.cache[ctx.currentView]={nodes:[...panel.childNodes],top:panel.scrollTop}
  ctx.currentView=key
  invalidate(panel);panel.replaceChildren();panel.scrollTop=0
  for(const button of tabs.children)button.setAttribute('aria-pressed',String(button.dataset.view===key))
  heading.textContent=ctx.data&&(key==='study'&&ctx.data.questoes||key==='tools'&&ctx.data.tipo)?ctx.data.titulo:'Intelligence  /  '+views[key][0]
  if(ctx.cache[key]){panel.append(...ctx.cache[key].nodes);panel.scrollTop=ctx.cache[key].top;return}
  try{
   const d=key==='study'&&ctx.data?.versao==='estudo22'||key==='tools'&&ctx.data?.versao==='ferramenta22'?ctx.data:null
   views[key][1](panel,ctx,d)
  }catch(e){notice(panel,e.message||'Não foi possível abrir esta opção.')}
 }
 function open(view,extra={}){
  if(api.busy())return api.toast('Aguarde a resposta atual.')
  exit()
  ctx={cache:{},owner:api.owner(),store:current(),go,ask,toast:api.toast,area:extra.x?area(extra.x):'motion',...extra}
  dialog.classList.toggle('appsOnly',!!extra.hub)
  tabs.replaceChildren()
  const options=extra.data?(extra.data.questoes?['study','tree','tools']:['tools','study','tree']):extra.x?Object.keys(views):['tools','study','tree','explore']
  for(const k of options)btn(tabs,views[k][0],()=>go(k)).dataset.view=k
  if(!dialog.open)dialog.showModal()
  go(view)
  if(extra.hub){heading.textContent='Apps';heading.prepend(mark(document.createDocumentFragment(),'apps',0,30))}
 }
 function grade(){open('tools',{data:blank()})}
 function menu(p){
  const links=row(p)
  links.classList.add('xentries')
  const gradeLink=btn(links,'Grade de horários · montar e baixar PDF',grade,'xprimary')
  gradeLink.style.gridColumn='1 / -1'
  for(const [title,key] of [['Meus apps','tools'],['Estudo adaptativo','study'],['Minha árvore','tree'],['Simuladores','explore']])btn(links,title,()=>open(key),'')
 }
 function invite(parent,passport,kind,before){
  const q=passport.question||''
  const local=kind==='triagem',data=local?triage(q):null
  const wrapper=el(parent,'section',null,'x22 appInvitation')
  if(before)before.before(wrapper)
  const card=el(wrapper,'div',null,'xcard'),top=el(card,'div',null,'iTitle')
  const look=local?{symbol:'media',tint:2}:identify({tipo:'registros',titulo:'',descricao:''},q)
  mark(top,look.symbol,look.tint,38)
  el(top,'h3','Quer que eu desenvolva um app?')
  const info=note(card,local?'Triagem de notas com limites ajustáveis e avisos por aluno. Funciona neste aparelho sem gastar tokens.':'Vou usar seu pedido para criar um app editável. A criação usa a cota de IA do chat.')
  const actions=row(card)
  let ready=data,pending=false
  const yes=btn(actions,'Sim, criar app',async()=>{
   if(pending||api.busy())return
   if(!ready){
    pending=true;yes.disabled=no.disabled=true;yes.textContent='Criando…'
    try{
     const reply=await buildFrom(q)
     if(!wrapper.isConnected)return
     const result=parse22(reply?.answer)
     if(result?.versao==='ferramenta22')ready=result
     else if(reply?.answer)info.textContent='O app não ficou pronto. Abra Apps para escolher um modelo ou refine o pedido.'
    }finally{
     pending=false;yes.disabled=no.disabled=false;yes.textContent='Sim, criar app'
    }
   }
   if(!ready||!wrapper.isConnected)return
   yes.textContent='Abrir app';no.remove()
   info.textContent=ready.titulo+' • Personalize e baixe o app quando quiser.'
   open('tools',{data:ready,x:passport,hub:true})
  },'xprimary')
  const no=btn(actions,'Agora não',()=>{
   if(before)wrapper.remove()
   else{
    top.querySelector('h3').textContent='Triagem de notas'
    info.textContent='Nenhum app foi criado. Você pode retomar o pedido quando quiser.'
    no.remove();yes.textContent='Criar app'
   }
  })
 }

 function enhance(x,root,prose,act,already){
  if(already||x.picture||x.teaching||x.worksheet||!x.answer?.trim())return
  const data=parse22(x.answer)
  // Attach a local shortcut when opening a historical answer or an
  // unstructured reply. Keep all original text, copy, and export actions.
  if(agendaRequest(x.question)&&data?.tipo!=='agenda'){
   const wrap=el(root,'section',null,'x22');prose.before(wrap)
   const card=el(wrap,'div',null,'xcard')
   el(card,'small','App interativo','xeyebrow')
   el(card,'h3','Grade de horários')
   note(card,'Abra uma grade em branco, cadastre as aulas e baixe o PDF por turma e professor. O texto original continua abaixo.')
   btn(row(card),'Abrir grade de horários',grade,'xprimary')
  }
  const kind=!data&&!agendaRequest(x.question)&&!x.kind&&!x.attached&&!/^\s*\{[\s\S]{0,360}"versao"/.test(x.answer)&&suggestion(x.question,x.answer)
  if(kind)invite(root,x,kind,prose)
  if(!data&&/^\s*\{[\s\S]{0,360}"versao"\s*:\s*"(estudo22|ferramenta22)"/.test(x.answer)){
   const info=el(root,'div',null,'x22');act.before(info)
   notice(info,'O formato recebido está incompleto. Confira os dados ou peça outra versão.')
   btn(info,'Preparar nova tentativa',()=>ask(x.answer.includes('estudo22')?'estudo22':'ferramenta22',x.question||''))
  }
  if(data){
   const learn=!!data.questoes
   prose.replaceChildren()
   const wrap=el(prose,'section',null,'scard x22')
   el(wrap,'small',learn?'Estudo adaptativo':'App interativo','xeyebrow')
   if(!learn){
    const {symbol,tint}=identify(data,x.question)
    mark(wrap,symbol,tint,42)
   }
   el(wrap,'h3',data.titulo)
   note(wrap,learn?data.questoes.length+' desafios com pistas, analogias e correção.':data.descricao)
   if(!learn&&data.alerta)note(wrap,data.alerta)
   btn(row(wrap),learn?'Começar estudo':'Abrir app',()=>open(learn?'study':'tools',{data,x}),'xprimary')
   return data
  }
  const links=el(root,'nav',null,'xlinks')
  links.setAttribute('aria-label','Explorar esta resposta');act.before(links)
  const extra={x,root,prose,area:area(x)}
  extra.report=audit(extra)
  const click=(key,title)=>btn(links,title||views[key][0],()=>open(key,extra))
  const repeat=fold(root.previousElementSibling?.previousElementSibling?.dataset?.lastPrompt||'')===fold(x.question)&&!!x.question
  root.dataset.lastPrompt=(x.question||'').slice(0,160)
  if(confused(x.question)||repeat)click('study','Tentar de outro jeito')
  click(extra.area==='read'?'cinema':'explore',names[extra.area])
  if(extra.area!=='read')click('cinema','Ler em cenas')
  click('what');click('views')
  if(!confused(x.question)&&!repeat)click('study')
  const review=click('audit')
  const warn=()=>{review.textContent='Conferir · atenção';review.classList.add('xalert')}
  if(extra.report.alerts.length)warn()
  requestAnimationFrame(()=>{
   extra.report.issues=layout(prose)
   if(extra.report.issues.length)warn()
  })
 }
 function mode(q){
  if(agendaRequest(q))return 'ferramenta22'
  if(confused(q)&&q.length<210&&!/pesquis|busque|gere |crie |imagem|arquivo/.test(fold(q)))return 'tutor'
  return recognize(q)
 }
 return {dismiss,menu,enhance,mode,grade,invite,triage:()=>open('tools',{data:triage(''),hub:true}),apps:()=>open('tools',{hub:true}),
  gradeFallback:()=>open('tools',{data:blank(),quota:true}),style:()=>api.owner()?style22(current()):undefined}
}
