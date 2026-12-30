import {closeReading,enrich26,sendReading26,sample26} from './reading26.js'
import {readingRoute} from './readingRoute26.ts'
import {frameAnswer} from './boxes213.js'
import {moving,actionIcons} from './motion212.js'
import {glossary} from './glossary25.js'
import {decorateReading,revealAnswer} from './reading211.js'
import {studio21} from './studio21.js'
import {imageSeriesIntent,generateImageSeries} from './imageSeries.mjs'
import {universityForm,readUniversityActivity} from './university.mjs'
import {restoreMap} from './legacyMaps.js'
import {fromSource,styleModel,useFlow,profileOf} from './styleFlow.js'
import {activeLayout,intersect} from './structural.js'
import {decodeWord,readWord,wordMap,reviewWord} from './nativeWord.js'
import {measuredBackgrounds} from './measured.js'
import {mappedPages,reviewMap,eraseFields,snapMap,taggedPages,scanLayout} from './visionLayout.js'
import {isPricing,priceFor,validQty,tokensFor,centsFromText} from './pricing.mjs'
import {patternPaper,paperFields,bindPaper,paperOf,activityTitle} from './sheetLayout.js'
import {warmPrint,clearPrints} from './printQueue.js'
import {renderStructure,importPattern,openPages,warmReader,clearFrames,accepts} from './models.js'
import {catalog,description,findPreset,example} from './catalog.js'
import {separate,visual} from './formulas.js'
import {startActivity} from './activity.js'
import {withDownload,installer,forgetDownload} from './downloads.js'
import {saveDocument,savePicture,viewOffice,worksheetPictures} from './office.js'
import {lang,language,translateUI,tr,proof,purpose,forgetProof} from './locale.js'
import {globe,splash} from './globe.js'
import icons from './icons.js'
import {marked} from 'marked'
import DOMPurify from 'dompurify'
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],el=(cls,parent,html='')=>{const e=document.createElement('div');e.className=cls;e.innerHTML=html;parent.append(e);return e}
const icon=i=>'<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">'+icons[i]+'</svg>'
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
const btn=(act,label,i='',cls='listbtn',args='')=>'<button type="button" class="'+cls+'" data-act="'+act+'" '+args+'>'+(i?icon(i):'')+label+'</button>'
const small=(act,i,title)=>btn(act,'',i,'icon','aria-label="'+title+'" title="'+title+'"')
$$('[data-i]').forEach(e=>{e.outerHTML=icon(e.dataset.i).replace('<svg','<svg class="'+e.className+'"')})
const phone=()=>matchMedia('(max-width:900px)').matches
const app=$('#app'),modal=$('#modal'),field=$('#question'),log=$('#turns'),chat=$('#conversation'),history=$('#history'),access=$('#access'),guestAccess=access.innerHTML
const get=k=>{try{return localStorage.getItem('ii.'+k)}catch{}}
const put=(k,v)=>{try{localStorage.setItem('ii.'+k,v)}catch{}}
const randomId=()=>(crypto.randomUUID?.()||'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{let r=crypto.getRandomValues(new Uint8Array(1))[0]%16;return (c==='x'?r:(r&3)|8).toString(16)}))
const visitor=get('id')||randomId()
put('id',visitor)
let token=get('session')||'',user=null,usage=null,thread=null,threads=[],context=[],active=false,image=false,photo='',toastTimer,gen=0,loaded=true
const world30=$('#world30')
world30.onclick=()=>world30.setAttribute('aria-pressed',String(world30.getAttribute('aria-pressed')!=='true'))
let stopGlobe=globe($('#earth'))
const errors={daily:'A capacidade diária do Instituto foi atingida. As funções locais continuam disponíveis. Renovação às 20h de Manaus.',web:'Não foi possível confirmar a informação nas fontes. Tente uma pesquisa mais específica.',paidOff:'Esse modelo não está disponível. Tente novamente com a seleção automática.',private:'Retire dados pessoais e identificadores antes de enviar à IA.',paused:'O processamento de IA está pausado. As funções locais continuam disponíveis.',mapCoverage:'Faltam limites confiáveis para este mapa. A atividade não foi emitida. Tente outro recorte geográfico.',visualMismatch:'Não foi possível conferir uma figura da atividade. O pedido foi mantido para você tentar novamente.',missingArt:'A ilustração necessária não ficou disponível. Confira o saldo ou tente novamente.',modelLimit:'Você pode salvar até 35 modelos.',contact:'Confira o e-mail e a data de nascimento.',link:'O link expirou ou os dados não conferem.',mail:'Não foi possível enviar o link. Tente mais tarde ou use seu código.',pix:'Não foi possível consultar o Pix. Confira o histórico antes de tentar novamente.',pending:'Há um Pix em aberto. Aguarde a confirmação ou a expiração.',price:'O preço mudou. Abra a recarga novamente.',quota:'Seus tokens acabaram.',name:'Informe seu nome.',input:'Verifique os campos.',member:'Entre ou crie uma conta para usar este recurso.',fields:'Use de 3 a 32 caracteres no usuário e pelo menos 8 na senha (até 72 bytes).',login:'Usuário ou senha incorretos.',taken:'Este nome de usuário já está em uso.',code:'Verifique o usuário e o código de recuperação.',rate:'Muitas tentativas nesta rede. Tente mais tarde.',busy:'Há um pedido em andamento. Aguarde a conclusão.',session:'Sua sessão expirou. Entre novamente.',missing:'Conversa ou imagem indisponível.',length:'Sua mensagem ultrapassou o limite. Reduza o texto e tente outra vez.',photo:'Escolha uma imagem JPG, PNG ou WebP menor.',budget:'O saldo mensal compartilhado para pesquisa e imagens não cobre este pedido. Você pode continuar em texto com os dados disponíveis.',provider:'Não foi possível gerar a resposta. Tente de novo em instantes.',service:'O serviço está indisponível no momento. Tente novamente.',safety:'Esse pedido foi recusado. Tente outra descrição.',network:'Não foi possível conectar. Verifique sua internet e tente novamente.'}
function toast(text){
 const e=$('#toast');clearTimeout(toastTimer)
 if(modal.open){let a=$('#notice')||el('alert',modal);a.id='notice';a.role='alert';a.textContent=text;return}
 e.hidden=false;e.textContent=text;toastTimer=setTimeout(()=>e.hidden=true,4600)
}
const studio=studio21({call,plain:()=>!field.value.trim()&&!edu&&!photo&&!image&&!fileKind&&!activityDraft,owner:()=>user?.handle||'',thread:()=>thread,busy:()=>active||!loaded,clear:()=>clearChat(),show:showThread,list,chat(){mode(false);setImage(false);selectFile()},fill:fieldOfChat,focus:()=>field.focus(),select:selectFile,toast,login:()=>authForm('login'),send:()=>send({preventDefault(){}})})
const terms=glossary({chat,lang:()=>lang,busy:()=>active||!loaded,query:async(term,context,language)=>{
 const auth=token,controller=new AbortController()
 const timer=setTimeout(()=>controller.abort(),26000)
 try{
  const r=await fetch('https://kvdfnmwuxmpalsyuytwt.supabase.co/functions/v1/integro-glossario',{method:'POST',headers:{'content-type':'application/json'},signal:controller.signal,cache:'no-store',body:JSON.stringify({op:'define',visitor,lang:language,token:auth,term,context})})
  const data=await r.json()
  if(auth!==token||!r.ok)return {err:'service'}
  if(data.usage&&!active){usage=data.usage;usageDial()}
  return data
 }finally{clearTimeout(timer)}
}})
async function call(op,info={},seriesSignal,phase){
 const auth=token
 if(op==='ask')info={...info,automaticV2:true}
 let data
 try{
  const payload={op,visitor,lang,token:auth,...info}
  const normal=async(offline=false)=>{
  if(auth!==token)throw Error('session')
  const r=await fetch('https://kvdfnmwuxmpalsyuytwt.supabase.co/functions/v1/integro-inteligence',{method:'POST',headers:{'content-type':'application/json'},signal:seriesSignal,body:JSON.stringify({...payload,...(offline?{web:"off"}:{})}),cache:'no-store'})
  const data=await studio.read(r)
  return data
  }
  if(op==='ask'&&phase){
   payload.continueReading=Array.from(log.querySelectorAll('.ans')).pop()?.dataset.reading==='true'
   if(readingRoute(payload))phase.dataset.reading='true'
   data=await sendReading26({...payload,context:payload.continueReading?payload.context?.slice(-1).map(v=>({question:v.question})):undefined},phase,seriesSignal,normal)
  }else data=await normal()
 }catch{throw Error(errors.network)}
 if(data.err){
  if(data.err==='session'&&auth===token&&auth){resetAuth();load()}
  throw Error(errors[data.err]||errors.service)
 }
 if(token!==auth)throw Error('A conta foi alterada.')
 return data
}
const kinds={auto:'Automático',activity:'Atividade',plan:'Plano de aula',sequence:'Sequência didática',explanation:'Explicação',examples:'Exemplos resolvidos',guide:'Explicação e exercícios',exam:'Avaliação',key:'Gabarito comentado',rubric:'Rubrica de avaliação',inclusion:'Adaptação pedagógica',project:'Projeto',report:'Relatório pedagógico',meeting:'Pauta de reunião'}
let edu=false,owner='',library=[],pinned='',prefs={type:'auto',grade:'',art:'auto',key:false}
let defaults={},once={},lastScope='activity'
function current(scope){
 const byId=id=>library.find(m=>m.id===id)
 const global=byId(pinned)
 return once[scope]||byId(defaults[scope])||(['auto',scope].includes(global?.data.kind)?global:null)
}
function templateRequest(scope){
 const picked=current(scope)
 if(picked?.id)return {modelId:picked.id}
 return picked?.data?.preset?{preset:description(picked.data)}:{}
}
const sheetColors={green:'#096842',blue:'#185890',teal:'#006976',amber:'#904810',plum:'#704383',mono:'#343b40'}
function miniature(d){
 const tint=sheetColors[d.color]||sheetColors.green
 const plan=d.kind==='plan'
 const fill=plan?d.sections.split('|').map((s,i)=>'<b>'+esc(s.split(' · ')[0])+'</b>'+(d.sample.split('|')[i].includes(';')?'<i class="tinyTable"></i>':'<i></i><i></i>')).join(''):
  [0,1].map((i)=>'<b>'+(i+1)+'. '+esc(i?d.b:d.a)+'</b>'+(d.layout==='choice'||(d.layout==='mixed'&&!i)?'<em>○</em><em>○</em><em>○</em><em>○</em>':d.layout==='math'?'<i class="tinyMath"></i>':'<i></i><i></i><i></i>')).join('')
 return '<div class="miniPaper raw" style="--accent:'+tint+'" aria-hidden="true"><div><u></u><strong>'+esc(d.title||d.name)+'</strong>'+fill+'</div></div>'
}
function scopeButtons(scope){
 const m=current(scope)
 return '<div class="modelTools"><button type="button" class="browseTemplates">'+icon('book-open')+'<span><b>Ver modelos</b><small class="raw">'+esc(m?.data.name||tr('Escolha automática'))+'</small></span>'+icon('chevron-right')+'</button>'+btn('importStandard','Carregar modelo padrão','paperclip','uploadStandard')+'</div>'
}
function bindScope(scope,root,reopen){
 root.querySelector('.browseTemplates').onclick=()=>galleryPick(scope,reopen)
 root.querySelector('.uploadStandard').onclick=()=>importStandard(scope,reopen)
}
function importStandard(scope,reopen){
 const input=document.createElement('input')
 input.hidden=true;input.type='file';input.accept=accepts
 modal.append(input)
 input.onchange=()=>{
  const file=input.files[0];input.remove()
  if(file)editModel({data:{kind:scope}},scope,reopen,file)
 }
 input.oncancel=()=>input.remove()
 input.click()
}
function usePick(scope,item,reopen){
 lastScope=scope
 once[scope]=item
 if(reopen){reopen(true);return}
 modal.close();mode(true)
 if(scope==='plan')planner()
 else tutor({topic:field.value.slice(0,600)})
}
function galleryPick(scope='activity',reopen){
 warmPreview()
 lastScope=scope
 const set=catalog[scope],saved=library.filter(m=>m.data.kind===scope),selected=current(scope)
 const toggle=(s,t)=>'<button type="button" data-scope="'+s+'" aria-pressed="'+(scope===s)+'">'+t+'</button>'
 const top=reopen?'<div class="galleryBack"><button class="link" id="backToTask">'+icon('arrow-left')+'Voltar</button><strong>'+(scope==='activity'?'Atividades':'Planejamentos')+'</strong></div>':'<div class="galleryTabs">'+toggle('activity','Atividades')+toggle('plan','Planejamentos')+'<button id="privateList">Salvos</button></div>'
 panel('Modelos pedagógicos','<div id="catalog">'+top+btn('importStandard','Carregar modelo padrão','paperclip','uploadStandard')+
 '<small>PDF, DOCX, ODT, JPG, PNG, WebP, TXT ou MD · até 10 MB</small>'+
 (saved.length?'<div class="savedTmpl">'+saved.map((m,i)=>'<div><button class="savedTmplOpen" data-personal="'+i+'">'+icon(defaults[scope]===m.id?'pin':'file-text')+'<span><b class="raw">'+esc(m.data.name)+'</b><small>'+(defaults[scope]===m.id?'Padrão da escola':'Ver prévia')+'</small></span></button><button class="icon" data-change="'+i+'" aria-label="Editar modelo">'+icon('pen-line')+'</button></div>').join('')+'</div>':'')+
 '<div class="galleryCap"><b>12 modelos</b><span>Prévia gratuita</span></div><div class="galleryGrid">'+set.map((d,i)=>'<button type="button" data-preset="'+d.preset+'" aria-label="'+esc(tr('Ver prévia')+' · '+tr(d.name))+'">'+miniature(d)+'<span><b>'+esc(d.name)+'</b>'+icon(selected?.data.preset===d.preset?'check':'eye')+'</span></button>').join('')+'</div></div>')
 modal.scrollTop=0
 if(reopen)$('#backToTask').onclick=()=>reopen(false)
 else $('#privateList').onclick=()=>modelsMenu(false)
 for(const b of $$('[data-scope]'))b.onclick=()=>galleryPick(b.dataset.scope)
 $('.uploadStandard').onclick=()=>importStandard(scope,reopen)
 for(const b of $$('[data-preset]'))b.onclick=()=>showPattern({data:findPreset(b.dataset.preset)},scope,reopen)
 for(const b of $$('[data-personal]'))b.onclick=()=>showPattern(saved[+b.dataset.personal],scope,reopen)
 for(const b of $$('[data-change]'))b.onclick=()=>editModel(saved[+b.dataset.change],scope,reopen)
}
const assetCache=new Map()
let previewCleanup=null,stopMotion=null,upcoming,latestMaterial,warming=false
function stopPreview(){
 stopMotion?.();stopMotion=null
 previewCleanup?.();previewCleanup=null
}
function animatePreview(target,text='Preparando a prévia…'){
 stopMotion?.()
 target.hidden=false
 target.classList.add('previewMotion')
 target.setAttribute('role','status')
 const screen=document.createElement('canvas'),title=document.createElement('span')
 screen.setAttribute('aria-hidden','true')
 title.textContent=tr(text)
 target.replaceChildren(screen,title)
 const stop=globe(screen,'transfer')
 function end(){
  stop()
  if(stopMotion!==end)return
  stopMotion=null;target.hidden=true;target.classList.remove('previewMotion')
  target.replaceChildren()
 }
 stopMotion=end
 return end
}
function rememberAsset(ref,value){
 assetCache.delete(ref);assetCache.set(ref,value)
 if(assetCache.size>3)assetCache.delete(assetCache.keys().next().value)
}
function layoutPages(ref){
 let request=assetCache.get(ref)
 if(!request){
  request=call('layoutAsset',{ref}).then(data=>data.pages).catch(e=>{
   if(assetCache.get(ref)===request)assetCache.delete(ref)
   throw e
  })
 }
 rememberAsset(ref,request)
 return request
}
function warmPreview(meta,build){
 if(build){
  // One candidate per idle period, including when an entire thread is restored.
  latestMaterial=build
  upcoming=!meta?.flow&&meta?.visual?.v===2?meta.visual.ref:null
 }
 if(warming)return
 warming=true
 const load=()=>{
  warming=false
  warmPrint()
  warmReader().catch(()=>{})
  const work=latestMaterial,ref=upcoming
  latestMaterial=upcoming=null
  if(work&&!document.hidden&&(!ref||!navigator.connection?.saveData||assetCache.has(ref)))work().catch(()=>{})
 }
 if(window.requestIdleCallback)window.requestIdleCallback(load,{timeout:450})
 else setTimeout(load,50)
}
function resetPreviews(){
 stopPreview();latestMaterial=upcoming=null;assetCache.clear();clearPrints();clearFrames()
}
async function printMeta(meta,type,sheet){
 if(type==='docx'&&meta?.type!=='key'&&meta?.visual?.v===3&&sheet?.spec?.paper?.useSource!==false){
  const data=await call('layoutAsset',{ref:meta.visual.ref})
  return {...meta,docxSource:data.pages[0]}
 }
 if(useFlow(meta,sheet)||type!=='pdf'||meta?.type==='key'||meta?.visual?.v!==2||sheet?.spec?.paper?.useSource===false)return meta
 const pages=await layoutPages(meta.visual.ref)
 return {...meta,backgrounds:pages}
}
async function showPages(box,bytes){
 const stage=box.querySelector('.patternStage'),cv=stage.querySelector(':scope > canvas'),waiting=stage.querySelector('small'),nav=box.querySelector('.sampleNav')
 const pages=openPages(bytes),arrows=nav.querySelectorAll('button')
 let page=0,last=0
 const alive=()=>box.isConnected&&modal.open&&previewCleanup===pages.close
 previewCleanup=pages.close
 function controls(){
  arrows[0].disabled=page<=1;arrows[1].disabled=page>=last
 }
 const display=async n=>{
  arrows.forEach(b=>b.disabled=true)
  const end=page?animatePreview(waiting,'Carregando página…'):stopMotion
  if(page)cv.hidden=true
  try{
   const {count,canvas}=await pages.render(n)
   if(!alive())return
   cv.width=canvas.width;cv.height=canvas.height
   cv.getContext('2d').drawImage(canvas,0,0)
   page=n;last=count;nav.hidden=count<2
   nav.querySelector('span').textContent=n+' / '+count
   stage.scrollTop=0;stage.scrollLeft=0
  }finally{
   if(alive()){end?.();waiting.hidden=true;cv.hidden=!page;controls()}
  }
 }
 arrows.forEach((b,i)=>b.onclick=()=>display(page+(i?1:-1)).catch(()=>{if(alive())toast('Não foi possível abrir a prévia.')}))
 cv.onclick=()=>stage.classList.toggle('zoom')
 await display(1)
}
async function showPattern(item,scope,reopen){
 const d=scope==='activity'?{...item.data,visual:styleModel(item.data.visual)}:item.data,standard=!!item.id&&defaults[scope]===item.id
 const back=()=>galleryPick(scope,reopen)
 panel('Pré-visualização','<div id="patternPreview"><button type="button" class="link" id="backGallery">'+icon('arrow-left')+'Voltar aos modelos</button><h3 class="raw">'+esc(d.name)+'</h3><p class="raw">'+esc(item.id?d.header||tr('Modelo da escola'):d.pattern)+'</p>'+
 '<div class="patternStage"><small id="waitSample">Preparando a prévia…</small><canvas hidden aria-label="Exemplo da primeira página"></canvas></div><div class="sampleNav" hidden>'+small('previousPage','arrow-left','Voltar')+'<span></span>'+small('nextPage','chevron-right','Continuar')+'</div>'+
 '<small>'+(scope==='activity'&&d.visual?'Prévia com conteúdo de exemplo. A quantidade de páginas e a posição das figuras acompanham as novas questões.':d.visual?.v===3?'O Word mantém o arquivo original. A prévia mostra a estrutura dos campos.':d.visual?'Layout do PDF com enunciados de exemplo.':d.preset?'Exemplo de layout. O conteúdo será adaptado à turma.':'Prévia do texto e das seções importadas.')+'</small>'+
 '<div class="pickActions">'+btn('applySample','Usar modelo','check','primary')+btn('pinSample',standard?'Retirar padrão':'Definir como padrão','pin','secondary')+'</div></div>')
 modal.scrollTop=0
 const box=$('#patternPreview'),stage=$('.patternStage'),waiting=$('#waitSample')
 $('#backGallery').onclick=back
 $('[data-act=applySample]').onclick=()=>usePick(scope,item,reopen)
 $('[data-act=pinSample]').onclick=async e=>{
  const b=e.currentTarget;b.disabled=true
  try{
   const existing=item.id||library.find(m=>d.preset&&m.data.preset===d.preset&&m.data.kind===scope&&m.data.name===d.name&&m.data.pattern===d.pattern)?.id
   if(existing)await syncModels('modelpick',{scope,modelId:standard?'':existing})
   else await syncModels('modelput',{scope,data:description(d),activate:true})
   once[scope]=null;paintMode()
   if(!box.isConnected)return
   if(reopen)reopen(true);else galleryPick(scope)
   toast(standard?'Padrão removido.':'Modelo padrão salvo.')
  }catch(err){toast(err.message)}finally{b.disabled=false}
 }
 try{
  if(d.visual?.v===3&&scope!=='activity'){
   waiting.hidden=true
   const list=el('wordOutline',stage)
   for(const field of d.visual.pages[0].boxes){
    if(field.k==='blank')continue
    const row=el('raw',list);row.textContent=field.label
   }
   return
  }
  animatePreview(waiting)
  warmPreview()
  const e=d.visual?{text:'',meta:{visual:d.visual},sheet:{
   lang,title:d.visual.title||d.name,intro:'',spec:{paper:{number:1,header:true,school:'',columns:d.visual.grid?2:1,useSource:true},grade:'4º ano'},
   items:Array.from({length:d.visual.total},(_,i)=>({prompt:i<2*((d.visual.grid?.y.length||1)-1)?(i+2)+' × 5 =':tr('Questão')+' '+(i+1),space:'math',choices:[]}))
  }}:example(d)
  if(scope==='activity'&&d.visual){
   const v=d.visual,s=profileOf(v)
   e.meta={type:'activity',flow:true,visual:v,panels:[{kind:'sequence',before:2,title:tr('Ciclo da água'),nodes:[{label:tr('Evaporação'),detail:''},{label:tr('Condensação'),detail:''},{label:tr('Chuva'),detail:''}]}]}
   e.sheet={title:tr('A água na natureza'),intro:tr('Observe o esquema e registre suas respostas.'),lang,spec:{grade:'6º ano',paper:{header:true,school:'',columns:s.columns,number:1,useSource:true}},items:[{prompt:tr('Onde encontramos água na natureza?'),space:'lines',choices:[]},{prompt:tr('Que mudança acontece quando o vapor forma gotas de água?'),space:'lines',choices:[]}]}
  }
  if(d.visual?.v===2){
   e.meta={type:d.kind,visual:d.visual,fills:d.visual.pages.flatMap(p=>p.boxes.filter(b=>b.k==='text').map(b=>b.label||tr('Conteúdo')))}
   if(d.kind!=='activity'){e.text='# '+d.name;e.sheet=null}
   else e.sheet.items.forEach((task,i)=>task.prompt=tr('Questão')+' '+(i+1))
  }
  const bytes=await saveDocument(e.text,'pdf','',lang,false,e.sheet,await printMeta(e.meta,'pdf',e.sheet),null,true)
  if(!box.isConnected||!modal.open)return
  await showPages(box,bytes)
 }catch{if(box.isConnected&&modal.open){stopPreview();waiting.hidden=false;waiting.textContent=tr('Não foi possível abrir a prévia.');const p=el('raw',stage);p.textContent=d.pattern}}
}
function planner(seed={}){
 lastScope='plan'
 if(!user)return authForm('login')
 if(!edu)mode(true)
 const pick=current('plan')?.data,src=findPreset(pick?.preset)
 const fieldRow=(name,label,value,holder='',max=100)=>'<label>'+label+'<input name="'+name+'" maxlength="'+max+'" value="'+esc(value)+'" placeholder="'+esc(holder)+'" '+(name==='grade'?'required':'')+'></label>'
 panel('Criar planejamento','<form id="planWizard">'+scopeButtons('plan')+
 '<label>Tema do planejamento<textarea name="topic" rows="2" maxlength="1800" placeholder="Ex. Polinômios e operações" required>'+esc(seed.topic??field.value.slice(0,1800))+'</textarea></label>'+
 '<div class="twoFields">'+fieldRow('subject','Componente curricular',seed.subject,'Matemática')+fieldRow('grade','Série ou etapa',seed.grade||prefs.grade||pick?.grade,'8º ano',80)+'</div>'+
 fieldRow('period','Período ou duração',seed.period??src?.period,'Ex. 2 aulas de 50 minutos')+
 fieldRow('school','Nome da escola ou instituição de ensino',seed.school??(pick?.header||readPaper('last')?.school),'',150)+
 '<small>O planejamento usa a franquia.</small><button class="primary">'+icon('sparkles')+'Gerar planejamento</button></form>')
 modal.scrollTop=0
 const form=$('#planWizard')
 bindScope('plan',form,changed=>{
  const values=Object.fromEntries(new FormData(form))
  if(changed){const d=current('plan')?.data;values.period=findPreset(d?.preset)?.period||values.period;values.school=d?.header||values.school;values.grade=d?.grade||values.grade}
  planner(values)
 })
 form.onsubmit=e=>{
  e.preventDefault()
  const v=Object.fromEntries(new FormData(form))
  if(!v.topic.trim()||!v.grade.trim())return toast('Verifique os campos.')
  const q=[tr('Planejamento')+' · '+v.topic.trim(),[v.subject,v.grade,v.period].filter(Boolean).join(' · ')].join('\n')
  modal.close();selectFile();setImage(false)
  prefs={...prefs,grade:v.grade.trim()}
  paintMode();fieldOfChat(q)
  send({preventDefault(){}},{...prefs,type:'plan',school:v.school.trim(),key:false})
 }
}

const num=n=>Number(n||0).toLocaleString(lang)
const percent=(value,base)=>Math.min(100,Math.max(0,100*value/base))
function pc(value){
 if(value>0&&value<.01)return '&lt;'+(.01).toLocaleString(lang)+'%'
 if(value<100&&value>99.99)return '&gt;'+(99.99).toLocaleString(lang)+'%'
 return value.toLocaleString(lang,{maximumFractionDigits:2})+'%'
}
const shade=p=>p>40?'#03704d':p>15?'#865300':'#bd3439'
function usageDial(){
 const pct=usage?percent(usage.freeTokens,usage.limit):0
 const label=usage?(pct>0&&pct<.1?'<'+(.1).toLocaleString(lang)+'%':pct<100&&pct>99.9?'>'+ (99.9).toLocaleString(lang)+'%':pct.toLocaleString(lang,{maximumFractionDigits:1})+'%'):'—'
 $('#count').textContent=label
 $('#arm').style.transform='rotate('+(-90+pct*1.8)+'deg)'
 $('#count').style.color=shade(pct)
 $('#meter').title=tr('Saldo disponível')+' · '+label
 $('#meter').setAttribute('aria-label',tr('Uso mensal')+' · '+tr('Saldo disponível')+' '+label)
}
let canMonitor=false
async function monitor(){
 const d=await call('overview')
 const stats=d.stats||[]
 const total=(a,k)=>a.reduce((n,v)=>n+Number(v[k]),0)
 const group=(k,name)=>{
  const items=stats.filter(x=>x.pool===k),cap=+d[k],spent=total(items,'total')
  const pct=cap?Math.ceil(100*spent/cap):100
  return '<h3>'+name+' · '+pct+'%</h3><progress style="width:100%;accent-color:'+(pct>=93?'#bc3722':pct>=80?'#aa7500':'#077457')+'" max="'+Math.max(cap,1)+'" value="'+Math.min(cap,spent)+'"></progress><div class="walletRows">'+
    row('Em uso e reservados',num(spent)) + row('Limite operacional',num(cap))+row('Restam',num(Math.max(0,cap-spent)))+'</div>'+
    (pct>=80?'<p>Atenção à capacidade diária. Priorize as tarefas locais.</p>':'')
 }
 const labels={chat:'Chat',pedagogy:'Pedagógico',sheets:'Sheets',write:'Write',layout:'Modelo',anterior:'Antes da atualização'}
 const blocks=stats.map(s=>row(esc((labels[s.product]||s.product)+' · '+s.model),num(s.total))).join('')
 const usd=n=>(Number(n)/1e6).toLocaleString('pt-BR',{style:'currency',currency:'USD'})
 const shared=d.tools?'<h3>Pesquisa e imagens · '+esc(d.tools.month)+'</h3><div class="walletRows">'+row('Uso estimado',usd(d.tools.used-d.tools.reserved))+row('Em reserva',usd(d.tools.reserved))+row('Disponível',usd(Math.max(0,d.tools.limit-d.tools.used)))+row('Limite mensal do Instituto',usd(d.tools.limit))+'</div>':''
 panel('Gestão do Intelligence','<p>Uso interno do Instituto · '+esc(d.day)+' UTC. Renovação às 20h de Manaus.</p>'+
 group('standard','Econômicos')+group('advanced','Avançados')+
 '<small>Reservas pendentes ou sem confirmação · '+num(total(stats,'pending'))+' tokens. O faturamento oficial é apurado pela OpenAI.</small>'+shared+
 '<details class="rawDetails"><summary>Uso por aplicativo e modelo</summary><div class="walletRows">'+blocks+'</div></details>'+
 '<details class="rawDetails"><summary>Consumo mensal da franquia por conta</summary><div class="walletRows">'+d.clients.map(c=>row(esc(c.handle),num(c.used))).join('')+'</div></details>'+
 btn('monitor','Atualizar','refresh-cw')+btn(d.enabled?'pauseQuota':'resumeQuota',d.enabled?'Pausar IA para todos':'Retomar IA gratuita')+btn('meter','Voltar'))
}
function paintMode(){

 app.classList.toggle('pedagogy',edu)
 $('#modeChat').setAttribute('aria-pressed',String(!edu))
 $('#modeEdu').setAttribute('aria-pressed',String(edu))
 $('#eduSettings').hidden=!edu
 $('#modelsLink').hidden=!edu
 const selected=current(prefs.type==='plan'?'plan':prefs.type==='activity'?'activity':lastScope)
 $('#modelLabel').textContent=tr('Modelos')
 $('#modelsLink').title=selected?.data.name||tr('Meus modelos')
 $('#typeLabel').textContent=tr(kinds[prefs.type]||kinds.auto)
 $('#eduGrade').textContent=prefs.grade||selected?.data.grade||''
 $('#eduCost').textContent=tr(prefs.art==='no'?'Sem imagem':prefs.art==='panels'?'Mapas, gráficos e esquemas':prefs.art==='yes'?'Incluir imagens':'Imagens se necessárias')
 $('#eduCost').title=tr('Cada figura gerada usa tokens. Baixar novamente é grátis.')
 $('#eduCost').closest('div').hidden=!edu
 if(edu&&!fileKind)field.placeholder='Descreva o material para sua turma…'
 if(!edu&&!fileKind&&!image)field.placeholder='Pergunte ao Intelligence…'
}
function mode(on){
 if(active)return
 if(on&&!user){authForm('login');return}
 if(edu!==on){setImage(false);selectFile();edu=on}
 paintMode()
 if(user)put('edu.'+owner,edu?'1':'0')
}
function applyOwner(){
 if(owner===(user?.handle||''))return
 resetPreviews()
 owner=user?.handle||'';pinned='';library=[];defaults={};once={};lastScope='activity'
 prefs={type:'auto',grade:'',art:'auto',key:false}
 edu=!!owner&&get('edu.'+owner)==='1'
 paintMode()
 if(owner)syncModels().catch(()=>{})
}
async function syncModels(op='models',params={}){
 const uid=owner
 const data=await call(op,params)
 if(uid!==owner)return
 if(!Array.isArray(data.models))throw Error(errors.service)
 library=data.models;pinned=data.activeModel||'';defaults=data.defaults||{}
 paintMode()
}
const settingsSelect=(name,options,value)=>'<select name="'+name+'">'+Object.entries(options).map(([k,s])=>'<option value="'+k+'" '+(k===value?'selected':'')+'>'+esc(tr(s))+'</option>').join('')+'</select>'
const figureOptions=selected=>'<label>Criar Imagem'+settingsSelect('art',{auto:'Imagens se necessárias',panels:'Mapas, gráficos e esquemas',yes:'Incluir imagens',no:'Sem imagem'},selected)+'</label><small>Até 4 figuras por material. Cada geração usa tokens. A prévia e os downloads são gratuitos.</small>'
function configuration(){
 panel('Material pedagógico','<form id="pedForm"><label>Tipo de material'+settingsSelect('type',kinds,prefs.type)+'</label><label>Série ou etapa<input name="grade" maxlength="80" placeholder="Ex. 6º ano do Ensino Fundamental" value="'+esc(prefs.grade)+'"></label>'+figureOptions(prefs.art)+'<label class="checkline"><input type="checkbox" name="key" '+(prefs.key?'checked':'')+'>Gabarito em arquivo separado</label><button class="primary">Aplicar</button></form>')
 $('#pedForm').onsubmit=e=>{
  e.preventDefault()
  const f=new FormData(e.currentTarget)
  prefs={type:f.get('type'),grade:f.get('grade').trim(),art:f.get('art'),key:f.has('key')}
  modal.close();paintMode();field.focus()
 }
}
async function modelsMenu(refresh=true){
 if(refresh)await syncModels()
 panel('Meus modelos',btn('templates','Voltar aos modelos','arrow-left','link')+'<p>Fixe um modelo para usar sempre ou permita que o Intelligence escolha conforme o pedido.</p><div class="modelList"><button class="modelPick '+(!pinned?'chosen':'')+'" data-selection="">'+icon(!pinned?'check':'sparkles')+'<span>Escolha automática</span></button>'+
 library.map(m=>'<div class="modelRow"><button class="modelPick '+(m.id===pinned?'chosen':'')+'" data-selection="'+m.id+'">'+icon(m.id===pinned?'check':'file-text')+'<div><strong class="raw">'+esc(m.data.name)+'</strong><small class="raw">'+esc(tr(kinds[m.data.kind]))+' '+esc(m.data.grade)+'</small></div></button><button class="icon" data-edit="'+m.id+'" aria-label="Editar modelo">'+icon('pen-line')+'</button></div>').join('')+'</div>'+btn('newModel','Criar ou importar modelo','plus','primary')+'<small>Os modelos ficam na sua conta. Revise os dados pessoais antes de salvar.</small>')
 for(const b of $$('[data-selection]'))b.onclick=async()=>{
  b.disabled=true
  try{
   const item=library.find(m=>m.id===b.dataset.selection)
   if(item&&['activity','plan'].includes(item.data.kind)){showPattern(item,item.data.kind);return}
   await syncModels('modelpick',{modelId:b.dataset.selection});modal.close();mode(true)
  }
  catch(e){toast(e.message)}finally{b.disabled=false}
 }
 for(const b of $$('[data-edit]'))b.onclick=()=>{
  const item=library.find(m=>m.id===b.dataset.edit)
  editModel(item,['activity','plan'].includes(item.data.kind)?item.data.kind:'')
 }
}
function editModel(item={data:{}},scope='',reopen=null,source=null){
 const d={...item.data}
 if(d.kind==='activity'&&d.visual&&d.visual.v!==4&&!d.visual.profile){
  d.visual=styleModel(d.visual);d.pattern='Usar o estilo da escola e criar uma atividade nova.'
 }
 const inp=(name,label,n=80)=>'<label>'+label+'<input name="'+name+'" maxlength="'+n+'" value="'+esc(d[name]||'')+'" '+(name==='name'?'required':'')+'></label>'
 panel(item.id?'Editar modelo':'Novo modelo','<form id="modelForm"><input hidden type="file" id="patternFile" accept="'+accepts+'"><button type="button" id="choosePattern" class="listbtn">'+icon('paperclip')+'Carregar modelo padrão</button><canvas hidden id="filePreview" aria-label="Primeira página do PDF"></canvas><small id="importHint"></small>'+inp('name','Nome do modelo')+'<label>Tipo de material'+settingsSelect('kind',kinds,d.kind||'auto')+'</label>'+inp('grade','Série ou etapa')+inp('header','Cabeçalho',170)+'<label>Estrutura e orientações<textarea name="pattern" rows="6" maxlength="9500" placeholder="Ex. Objetivo, explicação breve, dois exemplos e exercícios.">'+esc(d.pattern||'')+'</textarea></label>'+inp('footer','Rodapé',105)+'<label>Cor do PDF'+settingsSelect('color',{green:'Verde',blue:'Azul',plum:'Violeta',teal:'Petróleo',amber:'Âmbar',mono:'Preto e branco'},d.color)+'</label><label class="checkline"><input type="checkbox" name="activate" '+(!item.id||item.id===(scope?defaults[scope]:pinned)?'checked':'')+'><span>'+(scope?'Definir como padrão':'Usar sempre neste modo')+'</span></label><button class="primary">Salvar modelo</button><div class="bottom">'+btn('goBackModel','Voltar','','link')+(item.id?btn('dropModel','Excluir modelo','','link danger'):'')+'</div></form>')
 let replaced=false,visual=d.visual||null
 const frm=$('#modelForm'),file=$('#patternFile'),choice=$('#choosePattern')
 modal.scrollTop=0
 const exit=()=>scope?galleryPick(scope,reopen):modelsMenu(false)
 $('[data-act=goBackModel]').onclick=exit
 if(scope){
  frm.elements.kind.value=scope;frm.elements.kind.disabled=true
  $('#modalTitle').textContent=tr(scope==='activity'?'Modelo de atividade':'Modelo de planejamento')
 }
 const aiBox=document.createElement('div')
 aiBox.className='aiLayout'
 aiBox.hidden=true
 aiBox.innerHTML='<small>Use um modelo sem dados pessoais. A análise opcional por IA recebe o texto e as páginas e usa tokens. A marcação manual é gratuita.</small><button type="button" class="analyze">Identificar campos com IA</button><button type="button" class="manual">Marcar áreas manualmente</button><button type="button" class="useText">Usar somente o texto</button><div class="areaReview" hidden></div>'
 $('#importHint').after(aiBox)
 const analyze=aiBox.querySelector('.analyze'),review=aiBox.querySelector('.areaReview')
 let inputFile,detected=null,patternSource='',originals=[],fallback=null,decided=true,docx=null,parsed=null,measured=null
 const originalNote=aiBox.querySelector('small').textContent
 function loadWord(){
  const kind=frm.elements.kind.value
  if(!['plan','activity'].includes(kind)){visual=null;parsed=null;decided=false;review.hidden=true;return}
  parsed=readWord(decodeWord(docx),kind)
  visual=wordMap(parsed,kind);decided=true
  if(kind!=='activity')reviewWord(review,parsed,kind)
 }
 function useMeasured(){
  visual=measured;decided=true;review.hidden=true
  showLayout()
 }
 function showLayout(){
  const use=visual&&(visual.v>=2||frm.elements.kind.value==='activity')
  const flowing=!!visual&&frm.elements.kind.value==='activity'&&(visual.v===4||visual.v===3)
  if(flowing){
   const s=profileOf(visual),f=s.base,sub=s.subtitle
   $('#importHint').textContent=tr(visual.scanned?'Estilo estimado':'Estilo identificado')+' · '+f[0]+' '+Number(f[1]).toLocaleString(lang)+' pt · '+tr(s.columns===2?'2 colunas':'1 coluna')
   for(const key of ['header','footer','color'])frm.elements[key].closest('label').hidden=key!=='footer'
   aiBox.hidden=false
   analyze.hidden=true;aiBox.querySelector('.manual').hidden=true;aiBox.querySelector('.useText').hidden=true
   review.hidden=false;review.replaceChildren()
   aiBox.querySelector('small').textContent=tr(visual.v===3?'A cópia do Word mantém os estilos e o cabeçalho. O corpo da atividade será recriado.':'O app guarda o estilo da folha. As novas perguntas e figuras serão distribuídas conforme o conteúdo.')
   const sheet=document.createElement('div')
   sheet.style.cssText='border:1px solid #cbd9d3;border-radius:10px;background:white;padding:13px 14px;display:grid;gap:8px'
   function sample(face,label){
    const [family,size,bold,italic,align,caps,color]=face
    const box=document.createElement('div')
    box.style.fontFamily=family+', Arial, sans-serif'
    box.style.fontSize=Math.min(size,17)+'pt';box.style.color='#'+color
    box.style.textAlign=align;box.style.fontWeight=bold?'700':'400';box.style.fontStyle=italic?'italic':'normal'
    box.textContent=caps?tr(label).toUpperCase():tr(label)
    sheet.append(box)
   }
   sample(s.heading,'Título da atividade');sample(sub,'Subtítulo')
   sample(f,'As questões serão criadas para a sua turma.')
   review.append(sheet)
   const info=document.createElement('small')
   info.textContent=tr('Subtítulo')+' · '+sub[0]+' '+Number(sub[1]).toLocaleString(lang)+' pt'+(sub[2]?' · '+tr('Negrito'):'')+'   ·   '+tr('Margem')+' '+(s.margin*25.4/72).toFixed(0)+' mm'
   review.append(info)
   if(visual.v===3){const note=document.createElement('small');note.textContent=tr('O arquivo Word será salvo na sua conta. Revise os dados pessoais antes de enviar.');review.append(note)}
   $('#filePreview').hidden=true;frm.querySelector('.primary').disabled=false
   return
  }
  $('#importHint').textContent=use?(visual.v===2?'Layout personalizado · '+visual.pages.length+' pág. · Confira os campos e a ordem antes de salvar.':'Layout do PDF reconhecido · '+visual.pages.length+' pág. · '+visual.total+' espaços. Confira os dados do cabeçalho antes de salvar.'):!decided?'Identifique o layout do arquivo antes de salvar.':replaced?'Somente o texto foi importado. A distribuição e as imagens do arquivo não serão reproduzidas.':'Revise o texto, as seções e os dados da escola antes de salvar.'
  for(const key of ['header','footer','color'])frm.elements[key].closest('label').hidden=!!use
  aiBox.hidden=!originals.length&&!docx
  aiBox.querySelector('small').textContent=docx?'O DOCX inteiro será salvo na sua conta. Remova dados pessoais e comentários antes de importar. A análise opcional usa tokens e recebe os textos dos campos.':originalNote
  aiBox.querySelector('.manual').hidden=!!docx
  aiBox.querySelector('.useText').hidden=!!docx
  review.hidden=!!visual?.measured||![2,3].includes(visual?.v)
  if(docx&&!parsed)$('#importHint').textContent='Escolha Atividade ou Plano de aula para usar o Word.'
  if(visual?.v===3)$('#importHint').textContent='Word original · O app preencherá uma cópia com os mesmos estilos, tabelas e cabeçalhos.'
  if(visual?.measured)$('#importHint').textContent='Layout conferido pelas posições do PDF · '+visual.total+' questões em duas colunas · '+visual.pages.length+' páginas de atividade.'+(originals.length>visual.pages.length?' Páginas finais sem questões foram separadas.':'')
  const structured=visual?.structured
  if(structured){
   const n=visual.pages.filter(p=>!p.skip).length
   $('#importHint').textContent=(visual.scan?'Linhas identificadas · ':'Estrutura do PDF · ')+visual.total+' questões · '+(visual.columns===2?'2 colunas · ':'')+n+' de '+visual.pages.length+' páginas'
   aiBox.querySelector('small').textContent=visual.scan?'Confira as linhas reconhecidas na imagem. Cada área deve conter apenas o texto a substituir.':tr('O modelo mantém a formatação, o cabeçalho e as linhas de resposta. As figuras da atividade serão substituídas conforme o novo tema.')
  }
  analyze.hidden=!!visual?.measured||!!structured
  aiBox.querySelector('.useText').hidden=!!docx||!!structured||!!visual?.measured
  frm.querySelector('.primary').disabled=!decided
  aiBox.querySelector('.useText').textContent=fallback?'Usar layout detectado no dispositivo':'Usar somente o texto'
  if(originals.length)$('#filePreview').hidden=visual?.v===2||$('#filePreview').width===300
  if(visual?.v===2&&!originals.length)review.hidden=true
 }
 function useMap(layout){
  visual=layout;decided=true
  reviewMap(review,layout,originals,frm.elements.kind.value,()=>{if(layout.structured)showLayout()})
  if(!frm.elements.pattern.value.trim())frm.elements.pattern.value=layout.description||'Usar os campos do modelo visual.'
  showLayout()
  review.scrollIntoView({block:'nearest'})
 }
 aiBox.querySelector('.manual').onclick=()=>useMap(mappedPages({pages:[]},originals))
 aiBox.querySelector('.useText').onclick=()=>{
  if(detected&&frm.elements.kind.value==='activity')return useMap(JSON.parse(JSON.stringify(detected)))
  if(measured&&frm.elements.kind.value==='activity')return useMeasured()
  visual=frm.elements.kind.value==='activity'?fallback:null;decided=true;showLayout()
 }
 analyze.onclick=async()=>{
  if((!originals.length&&!docx)||analyze.disabled)return
  const lock=[...aiBox.querySelectorAll('button'),choice,frm.elements.kind]
  lock.forEach(b=>b.disabled=true)
  frm.querySelector('.primary').disabled=true
  analyze.textContent='Analisando as páginas…'
  try{
   if(docx&&parsed){
    const structure=JSON.stringify(parsed.info)
    if(structure.length>55000)throw Error('Modelo longo. Confira os campos diretamente na lista.')
    const data=await call('analyzeWord',{scope:frm.elements.kind.value,structure})
    if(data.user)state(data)
    if(!frm.isConnected)return
    for(const f of data.layout.fields){
     const row=parsed.info[f.id]
     if(!row||row.slot||row.where==='Cabeçalho ou rodapé'||row.suggested==='item'||row.suggested==='school')continue
     if(frm.elements.kind.value==='plan'&&['item','intro'].includes(f.k))continue
     if(f.k==='blank'&&row.suggested==='keep')continue
     Object.assign(parsed.fields[f.id],{k:f.k,label:f.label||row.hint})
    }
    reviewWord(review,parsed,frm.elements.kind.value)
    analyze.textContent='Analisar novamente com IA'
    return
   }
   const included=originals.filter(p=>!p.auxiliary)
   if(!included.length)throw Error('Somente páginas de apoio. Confira o arquivo ou marque as áreas manualmente.')
   if(frm.elements.kind.value==='activity'){
    const tagged=await taggedPages(included)
    if(!tagged)throw Error('Não foi possível separar as linhas. Use a marcação manual ou envie uma cópia mais nítida.')
    const data=await call('analyzeLayout',{scope:'activity',pages:tagged.pages,rowCounts:tagged.counts})
    if(data.user)state(data)
    if(!frm.isConnected)return
    let ix=0
    const map=scanLayout(data.layout.pages,included,tagged.rows)
    map.pages=originals.map(p=>p.auxiliary?{w:p.w,h:p.h,skip:true,boxes:[],header:0}:map.pages[ix++])
    if(!map.total)throw Error('A numeração não ficou clara. Marque as questões manualmente.')
    useMap(map)
    return
   }
   const geometry=included.map(({cells,anchors,figures})=>({cells,figures,anchors:anchors.slice(0,Math.min(240,Math.floor(530/included.length))).map(a=>a.slice(0,4).concat(String(a[4]||'').slice(0,35)))}))
   const data=await call('analyzeLayout',{scope:frm.elements.kind.value,pattern:frm.elements.pattern.value,pages:included.map(p=>p.data),geometry:JSON.stringify(geometry).slice(0,45000)})
   if(data.user)state(data)
   if(!frm.isConnected)return
   let pos=0
   data.layout.pages=originals.map(p=>p.auxiliary?{skip:true,boxes:[]}:data.layout.pages[pos++])
   useMap(snapMap(mappedPages(data.layout,originals),originals))
   analyze.textContent='Analisar novamente com IA'
  }catch(e){if(frm.isConnected){toast(e.message);analyze.textContent='Tentar novamente com IA'}}
  finally{lock.forEach(b=>b.disabled=false);frm.elements.kind.disabled=!!scope;if(frm.isConnected)showLayout()}
 }
 frm.elements.kind.onchange=()=>{
  if(docx){loadWord();frm.elements.pattern.value=frm.elements.kind.value==='activity'?'Usar o estilo da escola e criar uma atividade nova.':patternSource}
  else if(originals.length){
   visual=frm.elements.kind.value==='activity'?fromSource(originals,measured||detected||fallback):null
   decided=!!visual
   frm.elements.pattern.value=visual?'Usar o estilo da escola e criar uma atividade nova.':patternSource
  }
  showLayout()
 }
 showLayout()
 choice.onclick=()=>file.click()
 const loadFile=async f=>{
  file.value='';if(!f)return
  const canvas=frm.querySelector('#filePreview');canvas.hidden=true
  const save=frm.querySelector('.primary')
  choice.disabled=save.disabled=true
  const hint=document.createElement('small')
  canvas.before(hint)
  const done=animatePreview(hint,'Lendo o modelo…')
  try{
   const result=await importPattern(f,canvas)
   if(!frm.isConnected)return
   const els=frm.elements
   replaced=true
   inputFile=f;originals=result.source
   docx=result.word;parsed=null
   measured=scope==='plan'?null:result.measured
   detected=scope==='plan'?null:result.structure
   if((originals.length||docx)&&els.kind.value==='auto')els.kind.value=/planejamento|plano de aula/i.test(result.content)?'plan':'activity'
   fallback=scope==='plan'?null:measured||detected||result.visual
   visual=els.kind.value==='activity'&&originals.length?fromSource(originals,fallback):null
   decided=!!visual||!originals.length
   if(docx){decided=false;loadWord()}
   else if(visual?.structured)useMap(JSON.parse(JSON.stringify(visual)))
   showLayout()
   els.pattern.value=result.content||(docx?'Preencha os campos da escola.':'')
   if(originals.some(p=>p.auxiliary))els.pattern.value=originals.filter(p=>!p.auxiliary).flatMap(p=>p.anchors.map(a=>a[4]||'')).join(' ').slice(0,9500)
   patternSource=els.pattern.value
   if(els.kind.value==='activity'&&visual)els.pattern.value='Usar o estilo da escola e criar uma atividade nova.'
   if(!els.namedItem('name').value)els.namedItem('name').value=f.name.replace(/\.[^.]+$/,'').slice(0,80)
   els.header.value=result.header
   els.footer.value=els.kind.value==='activity'&&visual?'':result.footer
   if(result.truncated)toast('Trecho importado. Limite de 16 páginas de PDF e 9.500 caracteres.')
   modal.scrollTop=0
  }catch{if(frm.isConnected)toast('Use um PDF, DOCX, ODT, JPG, PNG, WebP, TXT ou MD de até 10 MB.')}
  finally{done();hint.remove();choice.disabled=false;save.disabled=!decided}
 }
 file.onchange=()=>loadFile(file.files[0])
 if(source)loadFile(source)
 frm.onsubmit=async e=>{
  e.preventDefault()
  const data={...d,...Object.fromEntries(new FormData(frm))},save=frm.querySelector('.primary')
  if(save.disabled)return
  if(!data.name.trim()||(!data.pattern.trim()&&!data.header.trim()))return toast('Informe o nome e a estrutura do modelo.')
  if(scope)data.kind=scope
  if(docx&&!parsed)return toast('Selecione Atividade ou Plano de aula e confira os campos do Word.')
  if(docx&&parsed)visual=wordMap(parsed,data.kind)
  if(data.kind==='activity'&&visual?.v===4){
   data.visual=visual;data.header=''
   data.count=Math.min(16,visual.total||5);data.layout=visual.layout||data.layout||'mixed'
  }else if(visual?.v===3){
   if(!['activity','plan'].includes(data.kind))return toast('Escolha Atividade ou Plano de aula para o modelo do Word.')
   const fields=visual.pages[0].boxes
   if(fields.length>120&&data.kind!=='activity')return toast('Use até 120 campos por modelo.')
   if(data.kind==='activity'&&!visual.profile&&(!visual.total||visual.total>16))return toast('Selecione entre 1 e 16 campos de questão no Word.')
   if(data.kind==='plan'&&!fields.some(f=>f.k==='text'))return toast('Selecione ao menos um campo de conteúdo no Word.')
   data.visual=visual;data.header='';data.footer='';data.count=data.kind==='activity'?Math.min(16,visual.total||5):visual.total;data.layout=data.kind==='activity'?visual.layout||'lines':''
  }else if(visual?.v===2){
   const {layout,included}=activeLayout(visual,originals)
   const boxes=layout.pages.flatMap(p=>p.boxes)
   if(!layout.pages.length)return toast('Inclua pelo menos uma página.')
   if(originals.length&&visual.pages.some(p=>p.skip)&&data.pattern===patternSource)data.pattern=included.flatMap(p=>p.anchors.map(a=>a[4]||'')).join(' ').trim().slice(0,9500)||layout.description||'Usar as áreas selecionadas.'
   if(layout.structured){
    let current=false
    for(const [i,p] of layout.pages.entries())for(const b of p.boxes){
     if(b.follow&&!current)return toast('Falta a questão anterior a uma continuação. Confira as páginas selecionadas.')
     if(!b.follow)current=b.k==='item'
     if(!layout.scan&&inputFile&&included[i]?.figures?.some(f=>intersect(f,b)))return toast('Uma área cobre parte de uma imagem. Ajuste a marcação antes de salvar.')
    }
   }
   const total=boxes.filter(b=>b.k==='item').length
   if(data.kind==='activity'?!total:!boxes.some(b=>['text','item'].includes(b.k)))return toast(data.kind==='activity'?'Marque ao menos uma questão.':'Marque ao menos uma área de conteúdo.')
   if(boxes.length>120)return toast('Use até 120 áreas por modelo.')
   if(data.kind==='activity'&&!visual.measured){
    for(const page of layout.pages){
     const boxes=page.boxes
     if(boxes.some((b,i)=>boxes.slice(i+1).some(a=>{
      const w=Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x),h=Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y)
      return visual.structured?w>0&&h>0:w>3&&h>3&&w*h>.07*Math.min(a.w*a.h,b.w*b.h)
     })))return toast('Há áreas sobrepostas. Ajuste os retângulos antes de salvar.')
    }
   }
   if(data.kind==='activity'&&originals.length&&!layout.measured)layout.theme=1
   data.visual=layout;data.header='';data.footer=''
   data.layout=data.kind==='activity'?(visual.measured?'math':visual.structured&&boxes.some(b=>b.choice)?(boxes.filter(b=>b.choice).length===total?'choice':'mixed'):'lines'):'';data.count=Math.min(16,total)
  }else if(visual&&data.kind==='activity'){
   data.visual=visual;data.header='';data.footer=''
   data.layout=visual.grid?'math':'lines';data.count=Math.min(16,visual.total)
  }else{
   delete data.visual
   if(replaced||d.visual){data.layout='';data.count=0}
  }
  if(replaced||data.pattern!==d.pattern)data.preset=''
  const target=['activity','plan'].includes(data.kind)?data.kind:''
  const was=item.id&&(target?defaults[target]:pinned)===item.id
  const activate=frm.elements.activate.checked
  save.disabled=true
  try{
   const old=new Set(library.map(m=>m.id))
   let pages
   if(docx&&visual?.v===3)pages=[docx]
   if(visual?.v===2&&originals.length){
    const {included}=activeLayout(visual,originals)
    pages=visual.measured?await measuredBackgrounds(originals,visual):visual.structured&&!visual.scan?await renderStructure(inputFile,included,data.visual):await eraseFields(included,data.visual)
   }
   if(data.visual?.blocks){data.visual={...data.visual};delete data.visual.blocks}
   if(!frm.isConnected)return
   await syncModels('modelput',{modelId:item.id,data,scope:target,activate,pages})
   if(was&&!activate)await syncModels('modelpick',{scope:target,modelId:''})
   if(!frm.isConnected)return
   const model=item.id?library.find(m=>m.id===item.id):library.find(m=>!old.has(m.id))
   if(model?.data.visual?.v===2&&model.data.visual.ref&&pages)rememberAsset(model.data.visual.ref,Promise.resolve(pages))
   if(target)once[target]=null
   if(reopen&&model)usePick(target,model,reopen)
   else if(scope)galleryPick(scope)
   else{modal.close();mode(true);toast('Modelo salvo.')}
  }catch(e){toast(e.message)}finally{save.disabled=false}
 }
 if(item.id)$('[data-act=dropModel]').onclick=()=>{
  panel('Excluir modelo?', '<p class="raw">'+esc(d.name)+'</p>'+btn('listModels','Cancelar','','link')+btn('removeModel','Excluir modelo','trash-2','listbtn danger'))
  $('[data-act=removeModel]').onclick=async()=>{try{await syncModels('modelremove',{modelId:item.id});if(scope)once[scope]=null;exit()}catch(e){toast(e.message)}}
 }
}

let canMail=false
function state(d){
 if('mailEnabled' in d)canMail=d.mailEnabled
 user=d.user;studio.account();usage=d.usage;canMonitor=d.canMonitor===true;$('#shopLink').hidden=true;$('#topup').hidden=true
 usageDial();applyOwner()
 access.innerHTML=user?btn('account','<b>'+esc(user.name[0].toUpperCase())+'</b><span class="elide">'+esc(user.name)+'</span>'+icon('chevron-down'),'','user','aria-label="Minha conta"'):guestAccess
 field.maxLength=user?8000:1000
}
function recents(items,container=history){
 container.replaceChildren()
 for(let t of items){
  let e=el('recent'+(thread===t.id?' current':''),container)
  e.dataset.id=t.id
  e.innerHTML=btn('open','<span>'+esc(t.title)+'</span>',t.pinned?'pin':'','')+small('options','ellipsis','Opções da conversa')
 }
}
async function list(){
 if(!user){
  threads=[]
  history.innerHTML='<div class="empty">Entre para salvar conversas e acessar seu histórico em outros dispositivos.'+btn('signup','Criar uma conta'+icon('chevron-right'),'','link')+'</div>'
  return
 }
 try{
  threads=(await call('history')).threads
  recents(threads)
  if(!threads.length)el('empty',history,'Suas conversas vão aparecer aqui.')
 }catch(e){toast(e.message)}
}
async function load(){
 try{let d=await call('status');if(!active){state(d);await list()}}
 catch(e){if(!user)list();toast(e.message)}
}
function resetAuth(){
 closeReading();terms.reset()
 studio.reset()
 forgetDownload()
 token='';put('session','');shopData=null;$('#shopLink').hidden=true;$('#topup').hidden=true;user=null;studio.account();usage=null;access.innerHTML=guestAccess
 history.replaceChildren();threads=[];usageDial();applyOwner()
 modal.close();clearChat();list()
}
function clearChat(){
 closeReading();terms.reset()
 studio.reset()
 latestMaterial=upcoming=null
 gen++;loaded=true;thread=null;context=[];log.replaceChildren();app.classList.remove('chat','open');setPhoto('');setImage(false);selectFile();field.value='';size()
 if(!stopGlobe)stopGlobe=globe($('#earth'))
 if(user&&threads.length)recents(threads)
}
modal.addEventListener('close',()=>{if(!modal.open)stopPreview()})
function openUniversity(retry){
 if(!user)return authForm('login')
 const plan=modal.querySelector('#planWizard')
 const lesson=modal.querySelector('#lesson')
 const topic=plan?.elements.topic.value??lesson?.querySelector('textarea')?.value??field.value
 const seed=retry||readUniversityActivity(topic,tr)||{kind:plan?'plan':lesson?'activity':'plan',topic,subject:plan?.elements.subject.value,school:plan?.elements.school.value,duration:plan?.elements.period.value}
 universityForm({panel,modal,esc,tr,select:settingsSelect,figures:figureOptions,seed,submit:({question,options,draft})=>{
  if(active||!loaded)return toast('Aguarde a resposta atual.')
  modal.close()
  mode(true)
  selectFile()
  setImage(false)
  fieldOfChat(question)
  send({preventDefault(){}},options,draft)
 }})
}
function universityLink(){
 const form=modal.querySelector('#planWizard,#pedForm,#lesson')
 if(form&&(!form.matches('#lesson')||form.querySelector('textarea#inputLesson'))){
  const button=document.createElement('button')
  button.type='button'
  button.dataset.act='university'
  button.className='uniLink'
  button.innerHTML=icon('graduation-cap')+'<span>Ensino superior</span>'+icon('chevron-right')
  form.prepend(button)
 }
}
function panel(title,content){
 stopPreview()
 modal.scrollTop=0
 modal.innerHTML='<div class="pophead"><h2 id="modalTitle">'+esc(title)+'</h2>'+small('close','x','Fechar')+'</div>'+content
 universityLink()
 if(!modal.open)modal.showModal()
}
function welcome(){
 if(token||user||modal.open||active||field.value||app.classList.contains('chat'))return
 panel('Integro Intelligence','<div class="welcome">'+
  '<p>Entre ou crie uma conta gratuita para salvar conversas e usar o modo Pedagógico.</p>'+
  btn('login','Entrar','user-round','primary','autofocus')+
  btn('signup','Cadastrar','plus','register')+
  '<div class="guestTrial">'+btn('tryChat','Testar','message-circle','trial','aria-describedby="trialHint"')+
  '<small id="trialHint">Teste o chat sem cadastro. O histórico não será salvo.</small></div></div>')
}
let pixInterval,shopData,fileKind='',activityDraft=null
function authForm(op='login',lead=''){
 const signup=op==='signup',backup=op==='recover',request=op==='forgot',legacy=op==='legacy',verify=op==='emailverify',reset=op==='emailreset',update=op==='contact',recover=backup||legacy||reset
 const title=signup?'Criar conta':request?'Enviar link':verify?'Confirmar e-mail':recover?'Redefinir senha':update?'Atualizar dados':'Entrar'
 const input=(label,name,type,more='')=>'<label>'+label+'<input name="'+name+'" type="'+type+'" required '+more+'></label>'
 const contact=signup||request||backup||update||verify||reset
 const help=signup?'Com uma conta gratuita, você salva conversas, cria imagens e baixa arquivos.':backup||legacy?'Use o código que você guardou ao criar a conta.':request?'O link de verificação será enviado pelo sistema de contas do Instituto. Confirme os dados ao abrir o link.':op==='login'?'Use seu usuário ou e-mail. Se o e-mail estiver em mais de uma conta, entre com o usuário.':'Use seu usuário do Integro Intelligence.'
 const loginName=op==='login'?input('Usuário ou e-mail','handle','text','autocomplete="username" minlength="3" maxlength="254" autocapitalize="none" inputmode="email" spellcheck="false"'):input('Usuário','handle','text','autocomplete="username" placeholder="Ex. maria.silva" minlength="3" maxlength="32" autocapitalize="none" spellcheck="false"')
 const fields=input('E-mail','email','email','autocomplete="email" maxlength="254" autocapitalize="none" spellcheck="false"')+input('Data de nascimento','birth','date','autocomplete="bday" min="1900-01-01" max="'+new Date().toISOString().slice(0,10)+'"')
 panel(title,(lead?'<p>'+esc(lead)+'</p>':'')+'<p>'+help+'</p><form id="sign">'+
 (signup?input('Seu nome','name','text','autocomplete="name" maxlength="55" minlength="2"'):'')+
 (update?'':loginName)+(signup?'<small>Use letras sem acento, números, ponto, hífen ou sublinhado.</small>':'')+
 (contact?fields:'')+((signup||update)?'<small>Para alunos, use o e-mail do responsável cadastrado na escola e a data de nascimento do aluno.</small>':'')+
 (backup||legacy?input('Código de recuperação','code','text','autocapitalize="none" spellcheck="false"'):'')+
 (request?'':input(recover?'Nova senha':'Senha','password','password','minlength="8" maxlength="72" autocomplete="'+(signup||recover?'new-password':'current-password')+'"'))+
 (signup||recover?'<small>Mínimo de 8 caracteres.</small>':'')+
 (signup||update?'<small>Esses dados servem para recuperar o acesso e conferir a matrícula. As mensagens e fotos são processadas pela OpenAI.</small>':'')+
 '<button class="primary">'+title+'</button></form><div class="bottom">'+
 (op==='login'?btn('signup','Criar conta','','link')+btn('forgot','Esqueci minha senha','','link'):
 update?btn('account','Minha conta','','link'):btn('login','Voltar para entrar','','link')+
 (request?btn('recover','Usar código de recuperação','','link'):backup?btn('legacy','Conta antiga sem e-mail?','','link')+(canMail?btn('requestmail','Enviar link','','link'):''):verify?btn('emailreset','Redefinir senha','','link'):reset?btn('emailverify','Confirmar e-mail','','link'):''))+'</div>')
 $('#sign').onsubmit=async e=>{
  e.preventDefault();const form=e.currentTarget,b=form.querySelector('.primary')
  b.disabled=true
  try{
   const data=Object.fromEntries(new FormData(form))
   if(request)return await mail('reset',data)
   if(verify||reset)data.proof=proof
   const d=await call(legacy?'recover':op,data)
   if(update){state(d);account();return}
   if(reset||verify)forgetProof()
   const draft=field.value
   token=d.token;put('session',token);modal.close();clearChat();fieldOfChat(draft);state(d);list()
   if(d.code){
    panel('Guarde seu código','<p>Usuário <strong class="raw">'+esc(user.handle)+'</strong></p><p>Esse código permite recuperar sua senha e só aparece agora. Guarde-o em local seguro.</p><code>'+esc(d.code)+'</code>'+btn('copycode','Copiar código','copy')+btn('close','Já guardei','','primary')+(user.contact&&!user.verified?btn('verify','Verificar matrícula','graduation-cap'):''))
    $('[data-act=copycode]').onclick=()=>copy(d.code)
   }else if(verify)toast(user.student?'Vínculo escolar confirmado':'E-mail confirmado')
   else if(!user.contact)authForm('contact')
  }catch(err){toast(reset||verify?errors.link:err.message)}finally{b.disabled=false}
 }
}
async function family(){
 const d=await call('school')
 if(d.linked)return enrollment(true)
 if(!/^[0-9a-f]{64}$/.test(d.nonce))throw Error(errors.service)
 const url='https://www.institutointegro.com.br/portal/intelligence.html#'+[lang,user.handle,d.nonce].join('/')
 panel('Verificar matrícula','<p>O responsável deve entrar no portal da escola e confirmar o vínculo desta conta em até 10 minutos.</p><strong class="raw">@'+esc(user.handle)+'</strong><p>O e-mail do responsável e a data de nascimento do aluno devem coincidir com o cadastro escolar.</p><a id="family" class="primary" href="'+url+'" target="_blank" rel="noreferrer noopener">'+icon('external-link')+'Abrir portal</a>'+btn('checked','Já confirmei','check')+btn('close','Fechar','','link'))
}
async function enrollment(manual){
 if(!user)return
 const d=await call('status')
 state(d)
 if(d.user?.student){
  if(modal.open&&($('#family')||manual))modal.close()
  toast('Vínculo escolar confirmado')
 }else if(manual)toast('Aguardando a confirmação do responsável.')
}
async function mail(purpose,data={}){
 await call('mail',{purpose,...data})
 panel('Confira seu e-mail','<p>Se os dados corresponderem, você receberá um link de uso único do Instituto. Abra-o em até 30 minutos. Confira também o spam.</p>'+btn('close','Entendi','','primary')+btn('recover','Usar código de recuperação','','link'))
}
function fieldOfChat(s){field.value=s;size()}
const row=(label,value)=>'<div class="walletLine"><span>'+tr(label)+'</span><b>'+value+'</b></div>'
const bundle=n=>'<b>'+num(n)+'</b> <span>tokens Integro</span>'
function dialCard(balance,base,from){
 const now=percent(balance,base),start=percent(from??balance,base)
 const reserve=Math.max(0,balance-base),preview=from!==undefined
 const dial=$('#meter .dial').cloneNode(true)
 const arm=dial.querySelector('#arm')
 arm.removeAttribute('id')
 arm.setAttribute('style','transform-origin:40px 41px;transform:rotate('+(-90+now*1.8)+'deg)')
 return '<section class="dialCard"><div class="walletHero">'+dial.outerHTML+
 '<div><span>'+tr(preview?'Saldo após a recarga':'Saldo disponível')+'</span><strong style="color:'+shade(now)+'">'+
 (preview?'<span class="before">'+pc(start)+' → </span>':'')+pc(now)+'</strong></div></div>'+
 '<div class="walletBar"><i style="width:'+start+'%"></i><i style="width:'+Math.max(0,now-start)+'%"></i></div>'+
 '<div class="walletTotal">'+bundle(balance)+'</div>'+
 (reserve>0?'<div class="extraNote">'+row('Em reserva',num(reserve)+' · '+pc(100*reserve/base))+'<span>O que passar de 100% fica disponível na conta.</span></div>':'')+'</section>'
}
function meter(){
 if(!usage){load();return toast('Consultando o uso mensal…')}
 const u=usage
 panel('Uso mensal',dialCard(u.freeTokens,u.limit)+(canMonitor?btn('monitor','Gestão do Intelligence','activity'):'')+
 '<div class="walletRows">'+row(user?'Franquia mensal gratuita':'Visitante',num(u.limit))+row('Franquia restante',num(u.freeTokens))+
 (user?row('Saldo comprado',num(u.paidTokens)):'')+row('Tokens Integro usados no mês',num(u.spentTokens))+'</div>'+
 (user?'<small>Primeiro usamos a franquia gratuita. Ela renova no dia 1º, pelo horário de Manaus. Créditos comprados acumulam.</small>':btn('signup','Criar conta gratuita','','primary')+btn('login','Já tenho uma conta','','link'))+
 '<details class="rawDetails"><summary>Como o consumo é calculado</summary><small>A franquia é compartilhada pelo Chat, Write e Sheets. Somamos tokens de entrada e saída das respostas concluídas. Operações locais não descontam. Há um limite coletivo diário. Evite enviar dados privados. A pesquisa na internet e a geração de imagens compartilham um limite mensal do Instituto.</small>'+
 row('Tokens de entrada',num(u.inputTokens))+row('Tokens de saída',num(u.outputTokens))+
 '<small>Os tokens da API mostram o volume processado. O desconto da franquia aparece no saldo acima.</small></details>'+
 (user?btn('orders','Histórico de recargas','history')+(user.contact&&!user.student?btn('verify','Verificar matrícula','graduation-cap'):''):''))
}
function account(){
 panel('Minha conta','<div class="row"><b class="avatar">'+esc(user.name[0].toUpperCase())+'</b><div class="elide"><strong>'+esc(user.name)+'</strong><small>@'+esc(user.handle)+'</small></div></div>'+
 (user.verified?'<div class="alert">'+(user.student?'Vínculo escolar confirmado':'E-mail confirmado')+'</div>':btn('contact','Atualizar dados','user-round'))+
 (user.contact&&!user.student?btn('verify','Verificar matrícula','graduation-cap')+(canMail&&!user.verified?btn('sendmail','Verificar e-mail','shield-check'):''):'')+
 btn('meter','Uso mensal','message-circle')+btn('shop','Recarregar','plus')+btn('orders','Histórico de recargas','history')+btn('logout','Sair deste dispositivo','log-out')+btn('deleteAccount','Excluir conta','trash-2','listbtn danger'))
}
function about(){
 panel('Ajuda e privacidade','<p>O Intelligence escolhe o modelo e prepara uma descrição antes de criar a imagem. Toque no medidor para ver seu saldo.</p><p>Ao estudar assuntos públicos, o chat pode pesquisar fontes e procurar fotos de acervo. Com uma conta, pode também gerar mapas e ilustrações. Pesquisa e geração usam sua cota. Escreva “sem imagens” ou “sem pesquisar na internet” para limitar o pedido. Toque nas miniaturas para ampliar e nos números para consultar as fontes.</p><p>Visitantes não têm histórico salvo. O Instituto guarda os dados da conta e as conversas de usuários cadastrados. Fotos anexadas não ficam no histórico. Os pagamentos são processados pelo Asaas.</p><p>Esses dados servem para recuperar o acesso e conferir a matrícula. As mensagens e fotos são processadas pela OpenAI.</p>'+btn('testFiles','Testar arquivos','file-text')+btn('intro','Rever abertura','rotate-ccw')+'<a class="listbtn" href="licencas.txt" target="_blank" rel="noopener">Créditos e licenças '+icon('external-link')+'</a>')
}
const brl=n=>'R$ '+(n/100).toFixed(2).replace('.',',')
function forecast(tokens,t){
 const after=usage.balance+tokens,added=Math.max(0,Math.min(tokens,t.base-usage.balance))
 return dialCard(after,t.base,usage.balance)+
 '<div class="fillNote">'+(added===tokens?'<span>Esta recarga vai encher</span> <b>'+pc(100*tokens/t.base)+'</b> <span>do medidor.</span>':
   (added?'<span>Para completar o medidor</span> <b>'+pc(100*added/t.base)+'</b> · ':'')+'<span>Para a reserva</span> <b>'+pc(100*(tokens-added)/t.base)+'</b>')+'</div>'
}
async function shop(mode='tokens'){
 if(!user)return authForm('signup')
 panel('Recarregar','<p id="busyShop">Carregando…</p>')
 const mark=$('#busyShop')
 const data=await call('shop')
 if(!mark.isConnected||!modal.open)return
 shopData=data
 if(data.usage){usage=data.usage;usageDial()}
 const states={creating:'Gerando Pix…',pending:'Aguardando pagamento',paid:'Pagamento confirmado',expired:'Expirado',failed:'Falhou'}
 if(mode==='orders'){
  panel('Histórico de recargas',(data.orders.length?'<div class="orderlist">'+data.orders.map(o=>'<button class="pack" type="button" data-act="view" data-order="'+esc(o.id)+'"><div><small>'+new Date(o.created).toLocaleString(lang)+'</small>'+(o.tokens?bundle(o.tokens):'<span>Recarga anterior</span>')+'<strong>'+tr(states[o.status])+'</strong></div><b>'+brl(o.amount)+'</b></button>').join('')+'</div>':'<p>Nenhuma recarga ainda.</p>'))
  return
 }
 const t=data.tokenPricing
 if(!isPricing(t)||!usage)return panel('Recarregar','<p>Recargas indisponíveis no momento.</p>'+btn('orders','Histórico de recargas','history'))
 const gap=t.base-usage.balance
 const cards=t.points.map(({tokens,cents})=>
  '<button type="button" data-quantity="'+tokens+'" aria-pressed="false"><i aria-hidden="true"></i><b>+'+pc(100*tokens/t.base)+'</b><span>'+num(tokens)+' tokens</span><strong>'+brl(cents)+'</strong></button>').join('')
 panel('Recarregar','<div class="quickBuy">'+cards+'</div>'+
 '<div class="buyInputs"><label>Tokens Integro<input id="buyTokens" inputmode="numeric" maxlength="12" autocomplete="off"></label>'+
 '<label>Valor em reais<input id="buyMoney" inputmode="decimal" maxlength="10" autocomplete="off"></label></div>'+
 (validQty(gap,t)?'<button type="button" data-quantity="'+gap+'" class="fillAll">Completar até 100%</button>':'')+
 '<div id="buyEstimate" aria-live="polite"></div>'+btn('proceed','Revisar recarga','chevron-right','primary')+
 '<small>Pagamento único em reais. Sem renovação automática.</small>'+btn('orders','Histórico de recargas','history'))
 const qty=$('#buyTokens'),money=$('#buyMoney'),estimate=$('#buyEstimate'),next=$('[data-act=proceed]')
 function update(n,origin){
  const valid=validQty(n,t)
  if(origin!==qty)qty.value=valid?num(n):''
  if(origin!==money)money.value=valid?brl(priceFor(n,t)).slice(3):''
  next.disabled=!valid
  for(const b of $$('[data-quantity]'))b.setAttribute('aria-pressed',String(+b.dataset.quantity===n))
  const range=origin===money?[brl(priceFor(t.min,t)),brl(priceFor(t.max,t))]:[num(t.min),num(t.max)+' tokens']
  estimate.innerHTML=valid?forecast(n,t):'<div class="alert"><span>'+tr(origin===money?'Informe um valor entre':'Escolha uma quantidade entre')+'</span> '+range[0]+' <span>e</span> '+range[1]+'.</div>'
  next.innerHTML=icon('chevron-right')+'<span>'+tr('Revisar recarga')+'</span>'+(valid?' · '+brl(priceFor(n,t)):'')
  next.onclick=()=>{if(valid)review(n)}
 }
 qty.onfocus=()=>{if(/^\d{1,3}([.,\s]\d{3})+$/.test(qty.value))qty.value=qty.value.replace(/\D/g,'');qty.select()}
 money.onfocus=()=>money.select()
 qty.oninput=()=>{
  const v=qty.value.trim()
  const digits=/^\d+$/.test(v)||((lang==='en'?/^\d{1,3}(,\d{3})+$/:/^\d{1,3}([.\s]\d{3})+$/).test(v))
  update(digits?Number(v.replace(/\D/g,'')):0,qty)
 }
 money.oninput=()=>update(tokensFor(centsFromText(money.value),t),money)
 for(const b of $$('[data-quantity]'))b.onclick=()=>update(+b.dataset.quantity)
 update(validQty(gap,t)?gap:t.min)
}
function review(tokens){
 const t=shopData.tokenPricing
 if(!isPricing(t)||!validQty(tokens,t))return
 const req=randomId(),amount=priceFor(tokens,t)
 panel('Confirmar recarga',forecast(tokens,t)+'<div class="walletRows">'+row('Compra avulsa',bundle(tokens))+row('Total no Pix',brl(amount))+'</div>'+
 '<small>Primeiro usamos a franquia gratuita. Ela renova no dia 1º, pelo horário de Manaus. Créditos comprados acumulam.</small><small>O serviço tem limite mensal compartilhado. Créditos não usados permanecem na conta.</small>'+
 btn('pix','Pagar com Pix','shield-check','primary')+btn('shop','Cancelar','','link'))
 const pay=$('[data-act=pix]')
 pay.onclick=async()=>{
  if(pay.disabled)return
  pay.disabled=true;pay.textContent=tr('Gerando Pix…')
  try{
   const data=await call('buy',{request:req,tokens,amount})
   if(!pay.isConnected||!modal.open)return
   if(data.status==='pending'&&(data.amount!==amount||data.tokens!==tokens))throw Error(errors.price)
   await pix(data)
  }catch(e){if(pay.isConnected)toast(e.message)}
  finally{pay.disabled=false;pay.textContent=tr('Pagar com Pix')}
 }
}
async function paid(){
 clearInterval(pixInterval)
 panel('Pagamento confirmado','<div class="alert" id="paidNote">Os créditos já estão na sua conta.</div>'+btn('meter','Uso mensal','check','primary'))
 const ref=$('#paidNote')
 const d=await call('status');state(d)
 if(ref.isConnected&&modal.open)ref.insertAdjacentHTML('afterend',dialCard(usage.balance,usage.limit))
}
function pix(d){
 if(d.status==='paid')return paid()
 if(d.status!=='pending'||!d.png)return panel(d.status==='failed'?'Falhou':d.status==='creating'?'Gerando Pix…':'Expirado',btn('orders','Histórico de recargas','history'))
 panel('Pagar com Pix','<div class="pixbox"><strong>'+brl(d.amount)+'</strong><div>'+bundle(d.tokens)+'</div><small>Escaneie ou copie o código e pague no aplicativo do seu banco.</small><img id="qr" alt="Pix"><input id="payload" readonly aria-label="Pix"><div class="row"><span>Aguardando pagamento</span><b id="timer"></b></div></div>'+btn('copyPix','Copiar Pix','copy','primary')+btn('checkPix','Já paguei','refresh-cw','listbtn')+'<small>A confirmação é automática. Você pode voltar ao histórico a qualquer momento.</small>'+btn('orders','Histórico de recargas','','link'))
 const ref=$('#qr'),timer=$('#timer'),check=$('[data-act=checkPix]')
 ref.src='data:image/png;base64,'+d.png;$('#payload').value=d.payload
 $('[data-act=copyPix]').onclick=()=>copy(d.payload)
 let last=0,busy=false
 async function verify(manual=false){
  if(busy||!ref.isConnected||!modal.open)return
  busy=true;check.disabled=true;last=Date.now()
  try{
   const res=await call('check',{id:d.id})
   if(!ref.isConnected||!modal.open)return
   if(res.status==='paid')await paid()
   else if(res.status==='expired'||Date.now()>=Date.parse(d.expires))pix({status:'expired'})
   else if(manual)toast('Aguardando pagamento')
  }catch(e){if(manual)toast(e.message)}
  finally{check.disabled=false;busy=false}
 }
 check.onclick=()=>verify(true)
 function tick(){
  if(!ref.isConnected||!modal.open){clearInterval(pixInterval);return}
  let s=Math.max(0,Math.ceil((Date.parse(d.expires)-Date.now())/1000))
  timer.textContent=Math.floor(s/60)+':'+String(s%60).padStart(2,'0')
  if(!document.hidden&&(Date.now()-last>15000||!s))verify()
 }
 clearInterval(pixInterval);last=Date.now();pixInterval=setInterval(tick,1000);tick()
}
function selectFile(kind=''){
 if(kind!=='activity')activityDraft=null
 fileKind=kind
 $('#fileMode').hidden=!kind
 $('#fileMode span').textContent=kind==='activity'?tr('Atividade em PDF'):kind==='pdf'?'PDF':kind==='docx'?'Word · DOCX':'Excel · XLSX'
 if(kind)setImage(false)
 field.placeholder=edu&&!kind?'Descreva o material para sua turma…':kind==='docx'||kind==='pdf'?'Descreva o documento…':kind==='xlsx'?'Descreva a planilha…':image?'Peça até 10 imagens por vez…':'Pergunte ao Intelligence…'
}
function filesMenu(){
 panel('Criar arquivo','<p>Gerar arquivos usa tokens. Salvar e compartilhar são gratuitos.</p>'+btn('pdf','Documento PDF','file-text')+btn('activity','Criar atividade','graduation-cap')+btn('docx','Documento do Word','file-text')+btn('xlsx','Planilha do Excel','layout-grid')+btn('plain','Somente texto','message-square'))
}
function readPaper(id){
 try{return JSON.parse(get('sheet.'+owner+'.'+id)||'null')}catch{return null}
}
function initialPaper(grade,header){
 const last=readPaper('last')
 return paperOf({...last,number:1,school:header||last?.school||''},grade)
}
function rememberPaper(paper,id){
 if(!owner)return
 const last=readPaper('last')
 put('sheet.'+owner+'.last',JSON.stringify({...paper,useSource:undefined,school:paper.school||last?.school||''}))
 if(id)put('sheet.'+owner+'.'+id,JSON.stringify(paper))
}
function tutor(seed={}){
 if(user&&readUniversityActivity(seed.topic,tr))return openUniversity(readUniversityActivity(seed.topic,tr))
 lastScope='activity'
 const d=current('activity')?.data
 seed={...(d?.count?{count:d.count}:{}),...(d?.level?{level:d.level}:{}),...(d?.layout?{layout:d.layout}:{}),...seed}
 if(user&&!edu)mode(true)
 if(!seed.grade)seed.grade=prefs.grade||d?.grade||''
 if(!user)return authForm('signup','Entre ou crie uma conta para usar este recurso.')
 if(d?.visual&&seed.paper?.useSource===undefined)seed.paper={number:seed.paper?.number||1,school:seed.paper?.school||'',header:true,columns:profileOf(d.visual).columns,useSource:true}
 if(!d?.visual&&seed.paper?.useSource!==undefined){delete seed.paper;seed.count=Math.min(15,seed.count||5)}
 if(!seed.paper){seed.paper=initialPaper(seed.grade,d?.header);if(d?.header)seed.paper.header=true}
 app.classList.remove('open')
 startActivity({panel,modal,icon,esc,seed,figures:figureOptions,art:seed.art||prefs.art,visual:d?.visual,picker:scopeButtons('activity'),bindPicker:(form,state)=>bindScope('activity',form,changed=>{
  const v=state()
  if(changed){
   const d=current('activity')?.data
   if(v.paper?.useSource!==undefined)delete v.paper
   if(d?.grade&&!v.grade)v.grade=d.grade
   v.count=Math.min(15,v.count)
   if(d?.header)v.paper={...v.paper,header:true,school:d.header.slice(0,150)}
   for(const k of ['count','level','layout'])if(d?.[k])v[k]=d[k]
  }
  tutor(v)
 }),submit:(spec,q,art)=>{
  rememberPaper(spec.paper);selectFile('activity');activityDraft={...spec,art}
  fieldOfChat(q);send({preventDefault(){}},{...prefs,art})
 }})
}
async function viewDownloaded(file){
 const type=file.name.split('.').pop()
 panel('Abrir arquivo','<div class="dlView"><b class="raw"></b><small>Preparando a prévia…</small></div>')
 const box=$('.dlView'),waiting=box.querySelector('small')
 const end=animatePreview(waiting)
 box.querySelector('b').textContent=file.name
 try{
  if(type==='pdf'){
   const bytes=new Uint8Array(await file.arrayBuffer())
   if(!box.isConnected)return
   const page=el('',box,'<div class="patternStage"><small>Preparando a prévia…</small><canvas hidden></canvas></div><div class="sampleNav" hidden>'+small('previousPage','arrow-left','Voltar')+'<span></span>'+small('nextPage','chevron-right','Continuar')+'</div>')
   page.id='patternPreview';end();animatePreview(page.querySelector('small'))
   await showPages(page,bytes)
  }else if(type==='jpg'||type==='png'){
   const img=new Image(),url=URL.createObjectURL(file)
   img.alt=file.name;img.src=url
   try{await img.decode();box.append(img)}finally{URL.revokeObjectURL(url)}
  }else{
   const bytes=new Uint8Array(await file.arrayBuffer())
   if(!box.isConnected)return
   await viewOffice(bytes,type,el('dlOffice raw',box))
   box.querySelector('.dlOffice').before(Object.assign(document.createElement('small'),{textContent:tr('Prévia simplificada. Para editar, abra o arquivo em Downloads.')}))
  }
  end();waiting.remove()
 }catch{
  if(!box.isConnected||!modal.open)return
  stopPreview();waiting.hidden=false;waiting.textContent=tr('Abra o arquivo pela lista de downloads do navegador.')
  box.querySelector('#patternPreview,.dlOffice')?.remove()
 }
}
async function saveAction(b,type,share,create){
 if(b.disabled)return
 b.disabled=true
 try{
  if(!share)await withDownload(type,create,viewDownloaded)
  else if(await create(null)==='downloaded')toast('O arquivo foi baixado. Compartilhe pela pasta de downloads.')
 }catch(e){toast(e.message==='fieldOverflow'?'O texto ultrapassa o campo. Ajuste o modelo antes de imprimir.':'Erro ao criar o arquivo. Tente novamente.')}
 finally{b.disabled=false}
}
function download(answer,type,b,share=false,sheet=null,teaching=null,pic=null){
 return saveAction(b,type,share,async job=>{
  const imageData=typeof pic==='function'?await pic():pic
  return saveDocument(answer,type,tr('Planilha'),lang,share,sheet,await printMeta(teaching,type,sheet),imageData,false,job)
 })
}
function testFiles(){
 const doc=['# '+tr('Pauta de reunião'),'**'+tr('Objetivo')+'**  '+tr('Organizar a feira de ciências.'),'1. '+tr('Escolher os temas dos projetos.')+'\n2. '+tr('Definir o prazo de entrega.')].join('\n\n')
 const sheet=['## '+tr('Materiais escolares'),'','| '+tr('Item')+' | '+tr('Quantidade')+' | '+tr('Preço')+' (R$) | Subtotal (R$) |',
 '|---|---:|---:|---:|','| '+tr('Caderno')+' | 4 | 12 | =B2*C2 |','| '+tr('Caneta')+' | 10 | 3 | =B3*C3 |','| **'+(lang==='de'?'Summe':'Total')+'** | | | =SUM(D2:D3) |'].join('\n')
 panel('Testar arquivos','<p>Baixe os exemplos para testar o salvamento neste dispositivo. Eles não usam tokens.</p>'+
  btn('samplePdf','Documento PDF','file-text')+btn('sampleWord','Documento do Word','file-text')+btn('sampleExcel','Planilha do Excel','layout-grid')+
  '<small>O total na planilha deve ser R$ 78,00. Altere a quantidade de cadernos de 4 para 5 e o total passará a R$ 90,00.</small>'+btn('about','Voltar','arrow-left','link'))
 $('#modal [data-act=samplePdf]').onclick=e=>download(doc,'pdf',e.currentTarget)
 $('#modal [data-act=sampleWord]').onclick=e=>download(doc,'docx',e.currentTarget)
 $('#modal [data-act=sampleExcel]').onclick=e=>download(sheet,'xlsx',e.currentTarget)
}
function downloads(root,x,actions){
 const mainBody=root.querySelector('.prose')
 const info={pdf:['Documento PDF','file-text'],docx:['Documento do Word','file-text'],xlsx:['Planilha do Excel','layout-grid']}
 const native=x.teaching?.visual?.v===3
 const primary=native?'docx':x.kind==='activity'||x.kind==='material'?'pdf':x.kind
 const spec=x.worksheet?.spec
 if(spec)x.worksheet.title=activityTitle(x.worksheet.title)
 let editButton
 if(spec){
  const saved=x.id&&readPaper(x.id)
  if(saved||spec.paper||x.teaching?.visual)spec.paper=patternPaper(saved||spec.paper,spec.grade,x.teaching?.visual)
 }
 function applyPrint(){
  if(!spec?.paper)return
  const p=spec.paper
  x.teaching={...x.teaching,header:p.header?p.school:'',paper:p,grade:spec.grade}
  if(editButton)editButton.querySelector('small').textContent=tr('Atividade')+' '+p.number+' · '+(p.useSource?tr('Estilo do modelo'):tr(p.columns===2?'2 colunas':'1 coluna'))+' · '+tr(p.header?'Com cabeçalho':'Sem cabeçalho')
 }
 function editSheet(after){
  if(!spec)return
  const seed=spec.paper||initialPaper(spec.grade,x.teaching?.header)
  panel('Editar folha','<form id="sheetOptions"><div class="paperReview"><strong class="raw">'+esc(x.worksheet.title)+'</strong><span class="raw">'+esc(spec.grade)+'</span></div>'+paperFields(seed,spec.grade,esc,x.teaching?.visual)+'<small>Os ajustes mantêm as questões e não usam tokens.</small><button type="submit" class="primary">'+(after?'Aplicar e continuar':'Aplicar')+'</button></form>')
  modal.scrollTop=0
  const f=$('#sheetOptions'),read=bindPaper(f,spec.grade)
  f.onsubmit=e=>{
   e.preventDefault()
   const paper=read()
   if(!paper)return
   spec.paper=paper;rememberPaper(paper,x.id);applyPrint();modal.close()
   if(after)after()
  }
 }
 function requireLayout(fn){if(spec&&!spec.paper)editSheet(fn);else fn()}
 function use(b,type,share){b.onclick=()=>requireLayout(()=>download(x.answer,type,b,share,x.worksheet,x.teaching,()=>x.pictureData))}
 applyPrint()
 if(x.worksheet||x.teaching){
  const details=document.createElement('details')
  details.className='guidance'
  details.innerHTML='<summary>'+icon('graduation-cap')+'<span>Análise pedagógica</span>'+icon('chevron-down')+'</summary><p class="raw">'+esc(x.teaching?.overview||x.worksheet?.overview)+'</p><small>Somente para o professor. Não aparece na folha do aluno.</small>'
  const body=root.querySelector('.prose')
  if(x.teaching?.template){
   const label=document.createElement('strong');label.textContent=x.teaching.template;label.className='raw'
   details.insertBefore(label,details.querySelector('p'))
  }
  if(x.teaching?.panels?.length){
   const list=document.createElement('p');list.className='raw'
   list.textContent=tr('Figuras no documento')+' · '+x.teaching.panels.map(p=>p.title).filter(Boolean).join(' · ')
   details.insertBefore(list,details.querySelector('small'))
  }
  root.insertBefore(details,body)
  if(x.teaching?.key){
   const key=document.createElement('details')
   key.className='guidance teacherKey'
   key.innerHTML='<summary>'+icon('key-round')+'<span>Gabarito do professor</span>'+icon('chevron-down')+'</summary>'
   formatted(x.teaching.key,key)
   for(const a of key.querySelectorAll('a')){a.removeAttribute('href')}
   const bar=el('fileBar',key,btn('keyPdf','Baixar PDF','download','primary')+btn('keyShare','Compartilhar','share-2','secondary'))
   ;[...bar.children].forEach((b,j)=>b.onclick=()=>requireLayout(()=>download('# '+tr('Gabarito do professor')+'\n\n'+x.teaching.key,'pdf',b,!!j,null,{...x.teaching,type:'key',caption:''})))
   root.insertBefore(key,body)
  }
  if(['quota','unavailable','partial'].includes(x.teaching?.artStatus)){
   const warning=document.createElement('p')
   warning.className='noArt'
   const partial=x.teaching.artStatus==='partial'
   warning.textContent=x.teaching.figureVersion===1?
    tr(x.teaching.artStatus==='quota'?'O saldo não cobriu a arte das figuras.':partial?'Parte das ilustrações não ficou disponível.':'A arte das figuras não ficou disponível.')+' '+tr('Os dados e textos de apoio foram mantidos. Confira a prévia.'):
    x.teaching.artStatus==='quota'?'Saldo insuficiente para a ilustração. O documento foi gerado sem imagem.':'A ilustração não ficou disponível. Nenhum token foi descontado pela imagem.'
   root.insertBefore(warning,body)
  }
  const reuse=document.createElement('button')
  reuse.innerHTML=icon('pin')+'Salvar modelo'
  reuse.onclick=()=>editModel({data:{name:(x.worksheet?.title||x.answer.split('\n')[0].replace(/^#+\s*/, '')).slice(0,80),kind:x.teaching?.type||'activity',grade:x.teaching?.grade||x.worksheet?.spec?.grade,header:x.teaching?.header,footer:x.teaching?.footer,color:x.teaching?.color,visual:x.teaching?.visual,pattern:x.worksheet&&(x.teaching?.visual||x.teaching?.figureVersion===1)?'Usar o estilo da escola e criar uma atividade nova.':x.answer.replace(/\[\[FIG[1-4]\]\]/g,'').slice(0,9500)}})
  actions.append(reuse)
 }
 if(Object.hasOwn(info,primary)){
  const [title,i]=info[primary]
  const box=el('downloadBox',root,'<div class="fileHeading">'+icon(i)+'<div><strong>'+(native?x.teaching?.flow?'Atividade em Word':'Word no modelo original':x.worksheet?'Atividade em PDF':title)+'</strong><small class="raw">'+esc(x.worksheet?.title||(x.teaching?x.answer.split('\n')[0].replace(/^#+\s*/,''):'.'+primary))+'</small></div></div><div class="fileBar">'+btn('convert','Baixar','download','primary')+btn('share','Compartilhar','share-2','secondary')+'</div>')
  if(spec){
   editButton=document.createElement('button')
   editButton.className='editSheet'
   editButton.innerHTML=icon('settings')+'<span>Editar folha</span><small></small>'
   editButton.onclick=()=>editSheet()
   box.insertBefore(editButton,box.querySelector('.fileBar'));applyPrint()
  }
  if((!native||x.teaching?.flow)&&(spec||x.teaching?.visual?.v===2||x.teaching?.figureVersion===1&&x.teaching.panels?.length)){
   const makePreview=async valid=>{
    if(!valid())return
    const [meta,pic]=await Promise.all([printMeta(x.teaching,'pdf',x.worksheet),x.pictureData])
    if(valid())return saveDocument(x.answer,'pdf','',lang,false,x.worksheet,meta,pic,true)
   }
   if(!spec||spec.paper)warmPreview(spec?.paper?.useSource===false?null:x.teaching,()=>makePreview(()=>root.isConnected))

   const preview=document.createElement('button')
   preview.className='editSheet'
   preview.innerHTML=icon('eye')+'<span>Prévia do PDF</span>'
   preview.onclick=()=>requireLayout(async()=>{
    panel('Prévia do PDF','<div id="patternPreview"><div class="patternStage"><small>Preparando a prévia…</small><canvas hidden></canvas></div><div class="sampleNav" hidden>'+small('previousPage','arrow-left','Voltar')+'<span></span>'+small('nextPage','chevron-right','Continuar')+'</div></div>')
    const box=$('#patternPreview'),waiting=box.querySelector('small')
    animatePreview(waiting);warmPreview()
    try{
     const bytes=await makePreview(()=>box.isConnected&&modal.open)
     if(bytes&&box.isConnected&&modal.open)await showPages(box,bytes)
    }catch(e){if(box.isConnected&&modal.open){stopPreview();waiting.hidden=false;waiting.textContent=tr(e.message==='fieldOverflow'?'O texto ultrapassa o campo. Ajuste o modelo antes de imprimir.':'Não foi possível abrir a prévia.')}}
   })
   box.insertBefore(preview,box.querySelector('.fileBar'))
  }
  use(box.querySelector('[data-act=convert]'),primary,false)
  use(box.querySelector('[data-act=share]'),primary,true)
  root.insertBefore(box,x.worksheet||x.teaching?mainBody:actions)
 }
 const exp=document.createElement('button')
 exp.textContent='Exportar';moving(exp,'export')
 exp.onclick=()=>{
  const choices=x.worksheet||x.teaching?['pdf','docx']:['pdf','docx','xlsx']
  panel('Exportar',(native?'<small>O Word usa a cópia do modelo original. A versão PDF usa a diagramação do app.</small>':'')+choices.map(k=>'<div class="exportRow">'+btn('convert',info[k][0],'download')+small('share','share-2','Compartilhar')+'</div>').join(''))
  $$('#modal .exportRow').forEach((row,i)=>{
   use(row.firstElementChild,choices[i],false);use(row.lastElementChild,choices[i],true)
  })
 }
 actions.append(exp)
}
function search(){
 panel('Pesquisar conversas','<input id="filter" placeholder="Buscar pelo título" aria-label="Buscar pelo título"><div class="list"></div>')
 let f=$('#filter')
 f.oninput=()=>{let a=threads.filter(t=>t.title.toLowerCase().includes(f.value.toLowerCase()));recents(a,$('.list'));if(!a.length)el('empty',$('.list'),'Nenhuma conversa encontrada.')}
 f.oninput();f.focus()
}
async function gallery(){
 panel('Minhas imagens','<p>Carregando…</p>')
 let images=(await call('gallery')).images
 if(!modal.open||$('#modalTitle').textContent!==tr('Minhas imagens'))return
 panel('Minhas imagens',images.length?'<p>Selecione uma imagem para abrir a conversa e baixar o arquivo.</p><div class="list">'+images.map(x=>btn('open','<span class="elide">'+esc(x.question)+'</span>','image','listbtn','data-id="'+x.thread_id+'" data-picture="'+x.id+'"')).join('')+'</div>':'<p>Suas imagens geradas vão aparecer aqui.</p>'+btn('make','Criar imagem','image-plus','primary'))
}
function options(t){
 panel('Opções da conversa','<p class="raw">'+esc(t.title)+'</p>'+btn('pin',t.pinned?'Desafixar':'Fixar no início','pin')+btn('rename','Renomear','pen-line')+btn('remove','Excluir conversa','trash-2','listbtn danger'))
 modal.dataset.thread=t.id
}
function confirmOp(op,t){
 const del=op==='deleteAccount',rename=op==='rename'
 panel(rename?'Renomear conversa':del?'Excluir conta?':'Excluir conversa?',(rename?'':'<p>'+(del?'Sua conta, as conversas e as imagens serão excluídas de forma permanente. Confirme com a senha.':'A conversa e suas imagens serão excluídas de forma permanente.')+'</p>')+(del?'<small>Os créditos restantes também serão perdidos.</small>':'')+'<form id="confirm">'+(rename?'<input aria-label="Novo título" name="title" maxlength="86" required value="'+esc(t.title)+'">':del?'<input type="password" aria-label="Senha" name="password" placeholder="Senha" required autocomplete="current-password">':'')+'<div class="bottom">'+btn('close','Cancelar','','link')+'<button class="'+(rename?'link':'danger')+'">'+(rename?'Salvar':'Excluir definitivamente')+'</button></div></form>')
 $('#confirm').onsubmit=async e=>{
  e.preventDefault()
  try{
   await call(op,{thread:t?.id,...Object.fromEntries(new FormData(e.currentTarget))})
   modal.close()
   if(del){resetAuth();load();return}
   if(op==='remove'&&t.id===thread)clearChat()
   await list()
  }catch(err){toast(err.message)}
 }
}
async function copy(s){
 try{await navigator.clipboard.writeText(s);toast('Copiado.')}
 catch{let temp=document.createElement('textarea');(modal.open?modal:document.body).append(temp);temp.value=s;temp.select();toast(document.execCommand('copy')?'Copiado.':'Selecione o texto para copiar.');temp.remove()}
}
function size(){
 field.style.height='auto';field.style.height=field.scrollHeight+'px'
}
function setPhoto(s){
 photo=s;$('#preview').hidden=!s
 if(s)$('#preview img').src=s;else $('#preview img').removeAttribute('src')
}
function setImage(on){

 if(on){activityDraft=null;fileKind='';$('#fileMode').hidden=true}image=on;$('[data-act=image]').setAttribute('aria-pressed',String(on))
 field.placeholder=on?'Peça até 10 imagens por vez…':'Pergunte ao Intelligence…'
}
$('#file').onchange=async e=>{
 const file=e.target.files[0];e.target.value='';if(!file)return
 try{
  if(file.size>13000000||!/^image\/(png|jpeg|webp)$/.test(file.type))throw Error()
  const bm=await createImageBitmap(file)
  const c=document.createElement('canvas'),r=Math.min(1,1100/Math.max(bm.width,bm.height))
  c.width=bm.width*r;c.height=bm.height*r
  let ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(bm,0,0,c.width,c.height);bm.close()
  if(user)setPhoto(c.toDataURL('image/jpeg',.85))
  field.focus()
 }catch{toast(errors.photo)}
}
function start(){
 app.classList.add('chat');app.classList.remove('open');stopGlobe?.();stopGlobe=null;size()
}
function scroll(){chat.scrollTop=chat.scrollHeight}
function question(q,src){
 const ask=el('ask',log)
 if(src){const im=new Image();im.src=src;im.alt='Foto anexada';ask.append(im)}
 const items=[],prepared=separate(q,items)
 for(const part of prepared.split(/(⟬II\d+⟭)/)){
  const num=/^⟬II(\d+)⟭$/.exec(part)
  ask.append(num?visual(items[+num[1]-1]):document.createTextNode(part))
 }
 return ask
}
function showImage(parent,data,actions){
 const mime=data.startsWith('iVBOR')?'png':'jpeg'
 const pic=new Image();pic.src='data:image/'+mime+';base64,'+data;pic.className='result';pic.alt='Imagem gerada pelo Integro Intelligence'
 parent.insertBefore(pic,actions)
 const bar=el('fileBar imageBar',parent,btn('save','Baixar','download','primary')+btn('share','Compartilhar','share-2','secondary'))
 parent.insertBefore(bar,actions)
 for(const b of bar.querySelectorAll('button'))b.onclick=()=>{
  const share=b.dataset.act==='share'
  return saveAction(b,mime==='jpeg'?'jpg':mime,share,job=>savePicture(data,share,job))
 }
}
function formatted(source,parent){
 const formulas=[]
 const md=separate(source,formulas)
 const html=DOMPurify.sanitize(marked.parse(md,{breaks:true}),{ALLOWED_TAGS:['p','strong','em','del','br','hr','ol','ul','li','pre','code','h1','h2','h3','h4','h5','h6','blockquote','table','thead','tbody','tr','td','th','a','sub','sup'],ALLOWED_ATTR:['href','start'],ALLOW_DATA_ATTR:false})
 const prose=el('prose',parent,html)
 if(formulas.length){
  const it=document.createTreeWalker(prose,NodeFilter.SHOW_TEXT)
  const nodes=[]
  while(it.nextNode())if(it.currentNode.data.includes('⟬II'))nodes.push(it.currentNode)
  for(let node of nodes){
   const frag=document.createDocumentFragment()
   for(let s of node.data.split(/(⟬II\d+⟭)/)){
    const x=/^⟬II(\d+)⟭$/.exec(s),item=x&&formulas[Number(x[1])-1]
    if(!item){frag.append(s);continue}
    const span=visual(item,formulas.length>48&&Number(x[1])>24)
    span.tabIndex=0
    span.onclick=()=>formulaPanel(item.raw)
    span.onkeydown=e=>{if(e.key==='Enter')formulaPanel(item.raw)}
    frag.append(span)
   }
   node.replaceWith(frag)
  }
 }
 return prose
}


function inlinePictures(x,root,prose){
 const meta=x.teaching
 const markers=new Map(),questions=new Map()
 for(const p of prose.children){
  const tag=p.textContent.trim().match(/^\[\[FIG([1-4])\]\]$/)
  if(tag){p.textContent='';p.hidden=true;markers.set(+tag[1],p)}
  const n=p.querySelector(':scope > strong:first-child')?.textContent?.match(/^(\d{1,2})\.$/)
  if(n)questions.set(+n[1],p)
 }
 const pending=el('phase',root,'<canvas aria-hidden="true"></canvas><span role="status">'+tr('Preparando as figuras…')+'</span>')
 root.insertBefore(pending,prose)
 async function load(){
  const stop=globe(pending.firstChild,'loop')
  try{
   const bytes=typeof x.picture==='string'?x.picture:x.picture?(await call('picture',{id:x.id,figures:1})).image:null
   const drawings=await worksheetPictures(meta,x.worksheet,bytes)
   if(!root.isConnected)return bytes
   for(const d of drawings){
    const anchor=markers.get(d.index)||(d.before===0?prose.querySelector('h2')||questions.get(1):questions.get(d.before))
    const block=document.createElement('figure')
    block.className='schoolFigure'
    block.dataset.figure=d.index
    const heading=document.createElement('figcaption')
    heading.textContent=(d.before?tr('Questão')+' '+d.before+' · ':'')+d.title
    block.append(heading)
    const pic=new Image()
    pic.alt=d.description||d.title
    pic.loading='lazy'
    pic.src='data:image/'+(d.data.startsWith('/9j/')?'jpeg':'png')+';base64,'+d.data
    block.append(pic)
    const actions=el('fileBar',block,btn('save',tr('Baixar figura'),'download','secondary')+btn('share',tr('Compartilhar'),'share-2','secondary'))
    for(const button of actions.children)button.onclick=()=>{
     const share=button.dataset.act==='share'
     return saveAction(button,d.data.startsWith('/9j/')?'jpg':'png',share,job=>savePicture(d.data,share,job))
    }
    if(anchor)anchor.before(block);else prose.append(block)
   }
   pending.remove()
   return bytes
  }catch(e){
   pending.lastChild.replaceChildren(document.createTextNode(tr('Não foi possível carregar as figuras.')),document.createTextNode(' '))
   const retry=document.createElement('button')
   retry.className='link';retry.textContent=tr('Tentar novamente');retry.type='button'
   retry.onclick=()=>{pending.lastChild.textContent=tr('Preparando as figuras…');x.pictureData=load()}
   pending.lastChild.append(retry)
   return null
  }finally{stop()}
 }
 x.pictureData=load()
}

function render(x){
 x=restoreMap(x)
 const root=el('ans',log,'<div class="author"><img src="marca.svg?v=300" alt="">Intelligence</div>')
 root.dataset.turn=x.id||''
 const reading=['leitura26','estudo26'].includes(x.kind)
 const readingKind=x.kind
 const readingPicture=reading?x.picture:null
 if(reading){root.dataset.reading='true';x={...x,kind:'',picture:null}}
 const source=x.answer.replace(/\[\[(?:MATH|LINES)\]\]/g,'')
 const framed=!x.picture&&!x.teaching&&!x.worksheet&&frameAnswer(source,root,formatted)
 const prose=framed?.prose||formatted(source,root)
 if(framed)x={...x,answer:framed.clean}
 for(let a of prose.querySelectorAll('a')){
  if(!/^https?:\/\//i.test(a.getAttribute('href')||'')){a.removeAttribute('href');continue}
  a.target='_blank';a.rel='noreferrer noopener'
 }
 const act=el('actions',root,btn('copy','Copiar','copy','')+btn('again','Reutilizar','rotate-ccw',''))
 act.children[0].onclick=()=>copy(x.answer.replace(/\[\[(?:MATH|LINES|FIG[1-4])\]\]/g,''))
 act.children[1].onclick=()=>{if(!active){if(x.worksheet)return tutor({...x.worksheet.spec,art:x.teaching?.artMode});if(x.teaching){mode(true);prefs.type=x.teaching.type;paintMode();fieldOfChat(x.question);field.focus();return}fieldOfChat(x.question);setImage(!!x.picture);selectFile(x.kind==='activity'?'pdf':x.kind||'');field.focus()}}
 if(x.teaching?.figureVersion===1&&x.teaching.panels?.length)inlinePictures(x,root,prose)
 else if(typeof x.picture==='string'){x.pictureData=x.picture;showImage(root,x.picture,act)}
 else if(x.picture){
  let pending=el('phase',root,'<canvas aria-hidden="true"></canvas><span role="status">Carregando imagem…</span>')
  const stopImage=globe(pending.firstChild,'loop')
  x.pictureData=call('picture',{id:x.id}).then(d=>{pending.remove();showImage(root,d.image,act);return d.image}).catch(e=>{pending.textContent=e.message;return null}).finally(stopImage)
 }
 if(!studio.enhance(x,root,prose,act)&&user&&(!x.picture||x.teaching))downloads(root,x,act)
 actionIcons(act)
 decorateReading(x,prose,lang)
 terms.decorate(prose,x)
 if(reading)enrich26({...x,kind:readingKind},prose,readingPicture,call)
 if(x.webUnavailable){const note=document.createElement('small');note.className='rdNote';note.textContent='Não foi possível verificar fontes na internet. Esta explicação foi preparada sem pesquisa externa.';prose.prepend(note)}
 return root
}
async function showThread(id,before,pictureId){
 if(!before){modal.close();clearChat();thread=id;start();recents(threads)}
 const epoch=gen;loaded=false
 const loading=el('phase',log,'<canvas aria-hidden="true"></canvas><span role="status">Abrindo conversa…</span>')
 const stopLoading=globe(loading.firstChild,'loop')
 try{
  const data=await call('turns',{thread:id,before})
  if(!before&&epoch===gen)studio.opened()
  if(epoch!==gen)return
  loading.remove()
  const old=Array.from(log.children),pos=chat.scrollHeight
  if(data.turns.length===60){
   const more=el('row',log,btn('more','Carregar anteriores','arrow-up','link'))
   more.firstChild.onclick=()=>{more.remove();showThread(id,data.turns[0].created)}
  }
  for(const x of data.turns){question(x.question);render(x)}
  log.append(...old)
  if(before)chat.scrollTop=chat.scrollHeight-pos
  else scroll()
  if(pictureId)log.querySelector('[data-turn="'+pictureId+'"]')?.scrollIntoView({block:'center'})
 }catch(e){if(epoch===gen){loading.remove();toast(e.message);if(!before)clearChat()}}
 finally{stopLoading();if(epoch===gen)loaded=true}
}
function setActive(v){
 active=v;$('#send').disabled=v;$$('.tools button').forEach(b=>b.disabled=v)
}
async function send(e,override=null,academicDraft=null){
 e.preventDefault()
 let q=field.value.trim()
 if(!q){field.focus();return}
 if(active||!loaded)return
 if(!user&&token)return toast('Aguarde a conexão com sua conta.')
 if(!override&&!academicDraft&&!activityDraft&&!edu&&!image&&!fileKind&&!photo&&studio.canInvite(q)){
  start();field.blur();fieldOfChat('');question(q,'')
  const answer=el('ans',log,'<div class="author"><img src="marca.svg?v=300" alt="">Intelligence</div>')
  studio.localInvite(answer,q);scroll()
  return
 }
 // A denied request may still use the local planner available in Tools.
 // Preserve the draft. Never retry generation or write a synthetic turn.
 const localGrade=!override&&!academicDraft&&!activityDraft&&!edu&&!image&&!fileKind&&!photo&&studio.canOpenGrade(q)
 if(usage?.balance===0){
  const checked=gen
  setActive(true)
  try{
   const d=await call('status').catch(()=>null)
   if(checked!==gen||field.value.trim()!==q)return
   if(d)state(d)
  }finally{setActive(false)}
  if(!usage?.balance)return localGrade?studio.gradeFallback():meter()
 }
 let showGrade=false

 if(!studio.special()&&!override&&!edu&&!fileKind&&!activityDraft){
  const totalImages=/\b(?:somente|apenas|exclusivamente|s[oó]) (?:em )?texto\b|\bsem (?:gerar |criar )?imagens\b/i.test(q)?1:imageSeriesIntent(q,image)
  if(totalImages>10){
   const notice=document.getElementById('toast')
   notice.style.pointerEvents='none'
   return toast('Máximo de 10 imagens por pedido.')
  }
  if(totalImages>1){
   if(!user)return authForm('signup',errors.member)
   document.getElementById('toast').hidden=true
   const batchEpoch=gen,reference=photo
   const stillHere=()=>gen===batchEpoch
   setActive(true);start();field.blur();fieldOfChat('');setPhoto('')
   return generateImageSeries(totalImages,q,{
    log:log,box:question(q,reference),scroll:scroll,errors:errors,current:stillHere,
    call:(prompt,signal)=>call('ask',{question:prompt,thread:thread,mode:'chat',image:true,imageModeSelected:true,file:'',photo:reference},signal),
    show(data,prompt,position,total){
     
     state(data);thread=data.thread
     render({...data,question:prompt,id:data.turn,answer:'Imagem '+position+' de '+total})
    },
    restore(){setPhoto(reference);fieldOfChat(q)},
    error(err){
     toast(err.message===errors.network?'Conexão interrompida. Confira o histórico antes de reenviar.':err.message)
     if(err.message===errors.quota)call('status').then(data=>{if(stillHere())state(data)}).catch(()=>{})
    },
    finish(done){
     setActive(false)
     if(!stillHere())return
     if(done){setImage(false);selectFile()}
     if(user)list()
    }
   })
  }
 }
 if(!override&&!image&&edu&&user&&readUniversityActivity(q,tr))return openUniversity(readUniversityActivity(q,tr))
 if(!override&&!fileKind&&!image&&edu&&(prefs.type==='plan'||prefs.type==='auto'&&/\b(?:planejamentos?|plano de aula|lesson plan|plan de clase|unterrichtsplan)\b/i.test(q))&&q.length<=1800)return planner({topic:q})
 if(!override&&!activityDraft&&!image&&edu&&['','pdf','docx'].includes(fileKind||'')&&current('activity')?.data.visual&&(prefs.type==='activity'||prefs.type==='auto'&&/\b(?:atividades?|lista de exerc[ií]cios|avaliaç(?:ão|ões)|prova|worksheet|actividad|arbeitsblatt)\b/i.test(q))&&q.length<=600)return tutor({topic:q})
 if(!override&&!fileKind&&!image&&edu&&(prefs.type==='activity'||prefs.type==='auto'&&/^(?:atividades?|lista de exerc[ií]cios|worksheet|actividad|arbeitsblatt)\b/i.test(q)))return tutor({topic:q.slice(0,600)})
 if(!override&&!fileKind&&!image&&edu&&prefs.type==='auto'&&/^(?:por favor[ ,]+)?(?:fa[çc]a|monte|crie|gere|elabore|prepare|quero|create|make|crea|genera|erstelle)\b.{0,35}\b(?:atividade|atividades|lista de exerc[ií]cios|worksheet|actividad|arbeitsblatt)\b/i.test(q)&&q.length<=600)return tutor({topic:q})
 const sheet=activityDraft
 const scope=sheet?'activity':(override||prefs).type
 const epoch=gen,pic=photo,make=!edu&&image
 setActive(true);start()
 field.blur();fieldOfChat('');setPhoto('')
 const box=question(q,pic)
 let phase=el('phase',log,'<canvas aria-hidden="true"></canvas><span role="status">'+(edu?'Planejando a atividade e as figuras…':make?'Planejando a imagem…':pic?'Analisando a foto…':'Preparando a resposta…')+'</span>')
 const stop=globe(phase.firstChild,'loop')
 scroll()
 const pictureTimer=edu&&(sheet?.art||(override||prefs).art)!=='no'?setTimeout(()=>phase.lastChild.textContent=tr('Preparando e conferindo os recursos visuais…'),14500):null
 const timer=setTimeout(()=>phase.dataset.reading?null:phase.lastChild.textContent=edu?'Preparando o material…':make?'Gerando sua imagem…':fileKind?'Preparando o arquivo…':'Preparando a resposta…',edu?4600:make?4000:1600)
 try{
  let d=await call('ask',{...studio.payload(phase,!edu&&!make&&!fileKind,q),question:q,thread,mode:edu?'pedagogy':'chat',edu:edu?{...(override||prefs),type:scope,composition:2,figures:1,workflow:2,euAtlas:1,...(sheet?.art?{art:sheet.art}:{}),...(!override?.noTemplate&&['activity','plan'].includes(scope)?templateRequest(scope):{})}:undefined,image:make,imageModeSelected:make,file:fileKind,worksheet:sheet||undefined,photo:pic,context:user?undefined:context},undefined,phase)
  if(epoch!==gen)return
  state(d);thread=d.thread||null;studio.finish(d)
  if(!user)context=[...context,{question:q,answer:d.answer}].slice(-3)
  phase.remove()
  if(edu&&scope&&!override?.noTemplate)once[scope]=null
  if(sheet?.paper&&d.worksheet?.spec)d.worksheet.spec.paper=sheet.paper
  revealAnswer(render({...d,question:q,id:d.turn}));setImage(false);selectFile()
  if(user)list()
  chat.scrollTop=Math.min(chat.scrollHeight-chat.clientHeight,box.getBoundingClientRect().top-chat.getBoundingClientRect().top+chat.scrollTop-18)
  return d
 }catch(err){
  if(epoch===gen){
   studio.finish();phase.remove();box.remove();setPhoto(pic);fieldOfChat(q)
   if(academicDraft&&user&&err.message!==errors.quota&&err.message!==errors.member)openUniversity(academicDraft)
   if(!log.children.length){app.classList.remove('chat');stopGlobe=globe($('#earth'))}
   if(localGrade&&err.message===errors.quota){
    showGrade=true
    call('status').then(d=>{if(gen===epoch)state(d)}).catch(()=>{})
    return
   }
   if(err.message===errors.member)authForm('signup',err.message)
   else toast(err.message)
   if(err.message===errors.quota){call('status').then(d=>{state(d);meter()}).catch(()=>meter())}
  }
 }finally{stop();clearTimeout(timer);clearTimeout(pictureTimer);setActive(false);if(showGrade)studio.gradeFallback()}
}
field.addEventListener('beforeinput',event=>{if(active)event.preventDefault()})
field.oninput=size
field.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&!matchMedia('(pointer:coarse)').matches){e.preventDefault();send(e)}}
$('#compose').onsubmit=send
if(!window.IntegroApp){
 const apk=document.createElement('a')
 apk.href='Integro-Intelligence-3.0.0.apk';apk.download='Integro-Intelligence-3.0.0.apk'
 apk.innerHTML=icon('download')+'Baixar para Android'
 apk.onclick=e=>{if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;e.preventDefault();installer(apk)}
 $('.sidefoot').prepend(apk)
}
$('#shade').onclick=()=>app.classList.remove('open')
modal.onclick=e=>{if(e.target===modal&&e.clientX<modal.getBoundingClientRect().left)modal.close()}
function back(){
 if(closeReading())return true
 if(terms.close(true))return true
 const layer=document.querySelector('#x22[open], #studio21[open]')
 if(layer){layer.close();return true}
 if(!$('#intro').hidden){$('#intro').click();return true}
 if(modal.open){const go=$('#backGallery')||$('#backToTask')||$('[data-act=goBackModel]');if(go){go.click();return true}const prev=$('#prevLesson');if(prev&&modal.querySelector('.stepIndex')&&!modal.querySelector('.stepIndex').textContent.includes('1 / 5'))prev.click();else modal.close();return true}
 if(app.classList.contains('open')){app.classList.remove('open');return true}
 if(active){toast('Aguarde a resposta.');return true}
 if(app.classList.contains('chat')){clearChat();return true}
 return false
}
window.integroBack=back
document.onkeydown=e=>{if(e.key==='Escape'&&!modal.open){app.classList.remove('open');if(!$('#intro').hidden){e.preventDefault();$('#intro').click()}}}
const templates={write:'Ajude-me a escrever um texto sobre ',learn:'Explique com exemplos e exercícios o tema ',plan:'Monte um plano passo a passo para ',ideas:'Sugira cinco ideias criativas para '}
document.addEventListener('click',async e=>{
 const b=e.target.closest('button[data-act]');if(!b)return
 const op=b.dataset.act
 if(op==='menu'){app.classList.toggle(phone()?'open':'collapsed');return}
 if(op==='close'){modal.close();return}
 if(active&&!['auto','meter','about','copy'].includes(op))return toast('Aguarde a resposta atual.')
 if(['search','gallery','image','attach','files','shop','orders','docx','xlsx','pdf','activity'].includes(op)&&!user)return authForm('signup','Entre ou crie uma conta para usar este recurso.')
 const id=b.closest('[data-id]')?.dataset.id||modal.dataset.thread,t=threads.find(t=>t.id===id)
 try{
  if(op in templates){fieldOfChat(tr(templates[op]));selectFile();setImage(false);field.focus();return}
  switch(op){
   case 'new':clearChat();loaded=true;field.focus();break
   case 'modeChat':mode(false);break
   case 'modeEdu':mode(true);break
   case 'eduSettings':configuration();break
   case 'templates':await syncModels();galleryPick(prefs.type==='plan'?'plan':prefs.type==='activity'?'activity':lastScope);break
   case 'university':openUniversity();break
   case 'planning':lastScope='plan';planner();break
   case 'listModels':await modelsMenu();break
   case 'newModel':editModel();break
   case 'formula':formulaPanel('');break
   case 'files':filesMenu();break
   case 'activity':tutor(activityDraft||{topic:field.value.slice(0,600)});break
   case 'pdf':case 'docx':case 'xlsx':case 'plain':modal.close();selectFile(op==='plain'?'':op);field.focus();break
   case 'monitor':await monitor();break
   case 'pauseQuota':case 'resumeQuota':
    if(confirm(op==='pauseQuota'?'Pausar a IA do Instituto para todas as contas?':'Retomar a IA com os limites gratuitos?')){
     await call('pause',{pause:op==='pauseQuota'});await monitor()
    }break
   case 'shop':toast('Novas recargas estão temporariamente suspensas.');break
   case 'orders':await shop('orders');break
   case 'view':await pix(await call('view',{id:b.dataset.order}));break
   case 'verify':b.disabled=true;try{await family()}finally{b.disabled=false}break
   case 'checked':await enrollment(true);break
   case 'sendmail':b.disabled=true;try{await mail('verify')}finally{b.disabled=false}break
   case 'tryChat':modal.close();mode(false);field.focus();break
   case 'forgot':authForm('recover');break
   case 'requestmail':authForm('forgot');break
   case 'contact':case 'emailreset':case 'emailverify':case 'legacy':case 'login':case 'recover':case 'signup':authForm(op);break
   case 'about':about();break
   case 'testFiles':testFiles();break
   case 'account':account();break
   case 'intro':modal.close();app.classList.remove('open');splash();break
   case 'meter':meter();break
   case 'search':search();break
   case 'gallery':await gallery();break
   case 'open':await showThread(id,null,b.dataset.picture);break
   case 'options':if(t)options(t);break
   case 'pin':await call('pin',{thread:id});modal.close();await list();break
   case 'remove':case 'rename':case 'deleteAccount':confirmOp(op,t);break
   case 'logout':await call('logout');resetAuth();load();break
   case 'image':if(!image&&usage?.balance===0)return meter();setImage(!image);field.focus();break
   case 'make':mode(false);modal.close();app.classList.remove('open');setImage(true);field.focus();break
   case 'attach':$('#file').click();break
   case 'clearphoto':setPhoto('');break
  }
 }catch(e){toast(e.message)}
})
window.addEventListener('storage',e=>{if(e.key==='ii.session'&&e.newValue!==token)location.reload()})
let lastRefresh=Date.now()
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&modal.open&&$('#family')&&!active){enrollment(false).catch(e=>toast(e.message));return}if(!document.hidden&&!active&&!$('#qr')&&Date.now()-lastRefresh>15000){lastRefresh=Date.now();load()}})
translateUI();paintMode()
$('#language').onchange=e=>{language(e.target.value);setImage(image);paintMode();usageDial();if(fileKind)selectFile(fileKind);size()}
if(proof)authForm(purpose==='verify'?'emailverify':'emailreset')
else{
 const status=load()
 const destination=new URLSearchParams(location.search).get('abrir'),gradeLink=['horarios','apps','triagem','leitura'].includes(destination)
 const offerAccess=()=>gradeLink?status.then(()=>{if(!modal.open&&!active&&!field.value&&!app.classList.contains('chat'))destination==='leitura'?readingSample():destination==='apps'?studio.apps():destination==='triagem'?studio.triage():studio.grade()}):token?status.then(welcome):welcome()
 if(matchMedia('(prefers-reduced-motion:reduce)').matches)offerAccess()
 else splash(offerAccess)
}

function readingSample(){
 start()
 const root=el('ans',log,'<div class="author"><img src="marca.svg?v=300" alt="">Exemplo de leitura</div>')
 const prose=formatted('## Religião no Egito antigo\n\nA religião dos antigos egípcios era **politeísta**. Cada divindade estava ligada a aspectos da natureza ou da vida em sociedade.\n\n- **Rá** era o deus do Sol.\n- **Ísis** era associada à maternidade e à magia.\n- **Osíris** estava ligado ao mundo dos mortos.\n- **Anúbis** era associado à **mumificação** e aos ritos funerários.\n\n## Monumentos de Gizé\n\nA **Grande Esfinge de Gizé** combina um corpo de leão com uma cabeça humana. Observe como as patas dianteiras se estendem à frente da estátua. [Fonte · Ministério do Turismo e Antiguidades do Egito](https://egymonuments.gov.eg/en/monuments/the-great-sphinx/)',root)
 const help=document.createElement('p')
 help.textContent='Toque nos termos sublinhados para ver a definição. A consulta à IA usa a cota do chat.'
 help.style.cssText='font-size:13px;color:#326357;background:#eff9f4;border-radius:12px;padding:10px 13px;margin:10px 0 16px'
 prose.before(help)
 decorateReading({},prose,lang);terms.decorate(prose,{})
 for(const a of prose.querySelectorAll("a")){a.target="_blank";a.rel="noopener noreferrer"}
 sample26(prose)
 chat.scrollTop=0
}
function formulaPanel(initial=''){
 const examples=[['Divisão','24 ÷ 6 = 4'],['Matemática',String.raw` x=\frac{-b\pm\sqrt{b^2-4ac}}{2a}`],['Física',String.raw` E_c=\frac{mv^2}{2}`],['Química',String.raw`\ce{2H2 + O2 -> 2H2O}`]]
 panel('Fórmula em LaTeX','<div class="grades">'+examples.map(([label],i)=>'<button type="button" data-sample="'+i+'">'+label+'</button>').join('')+'</div><textarea id="texInput" placeholder="Digite a fórmula…" maxlength="2900" rows="3" spellcheck="false"></textarea><div id="texView"></div><div class="bottom">'+btn('copyTex','Copiar LaTeX','copy','link')+btn('addTex','Inserir na mensagem','plus','primary')+'</div>')
 const src=$('#texInput'),preview=$('#texView'),add=$('[data-act=addTex]')
 const update=()=>{
  preview.replaceChildren()
  const items=[],value=src.value.trim()
  if(!value){add.disabled=true;return}
  separate('\\['+value.replace(/^\\[([]|\\[\])]$/g,'')+'\\]',items)
  const item=items[0]||{raw:value,display:true}
  const v=visual(item);preview.append(v)
  add.disabled=v.classList.contains('invalidMath')
  if(add.disabled)preview.textContent=tr('Confira a fórmula e os delimitadores.')
  add.onclick=()=>{
   if(add.disabled)return
   const tex='\\('+item.raw+'\\)'
   field.setRangeText(tex,field.selectionStart,field.selectionEnd,'end')
   modal.close();field.focus();size()
  }
 }
 $$('#modal [data-sample]').forEach(b=>b.onclick=()=>{src.value=examples[Number(b.dataset.sample)][1].trim();update()})
 $('[data-act=copyTex]').onclick=()=>copy(src.value)
 src.oninput=update;src.value=initial;update();src.focus()
}
