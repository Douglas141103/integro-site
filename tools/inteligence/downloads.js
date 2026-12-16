import {globe} from './globe.js'
import {tr} from './locale.js'

let current=null
const clock=()=>performance.now()
const key=()=>Date.now().toString(36)+crypto.getRandomValues(new Uint32Array(1))[0].toString(36)
function card(type){
 const started=clock(),id=key(),root=document.createElement('section')
 root.id='downloadStatus'
 root.innerHTML='<div class="dlArt" aria-hidden="true"><canvas></canvas><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 4 4L19 6"/></svg></div>'+
  '<div class="dlCopy"><div class="dlTitle"><strong role="status" aria-live="polite"></strong><b></b></div><span class="raw" dir="auto"></span><progress max="100"></progress></div>'+
  '<button class="dlOpen" type="button" hidden>Abrir</button><button class="dlClose" type="button" aria-label="Fechar" hidden>×</button>'
 const $=s=>root.querySelector(s),bar=$('progress'),label=$('strong'),pct=$('b'),filename=$('span'),open=$('.dlOpen'),close=$('.dlClose')
 const modal=document.getElementById('modal')
 // A download can start inside the export dialog and finish in the chat.
 function place(){
  const parent=modal?.open?modal:document.body
  if(root.parentElement!==parent)parent.append(root)
  const dock=!modal?.open&&document.querySelector('#app.chat #dock')
  const top=dock&&dock.getBoundingClientRect().top
  root.style.bottom=top>155?Math.ceil(innerHeight-top+8)+'px':''
 }
 place()
 window.addEventListener('resize',place)
 const observer=new MutationObserver(place)
 if(modal)observer.observe(modal,{attributes:true,attributeFilter:['open'],childList:true})
 const stop=globe($('canvas'),'transfer')
 let wait,watchdog,settle,fade,collapse,dead=false
 function dismiss(){
  if(settle)settle()
  dead=true;clearTimeout(fade);clearTimeout(collapse);clearTimeout(watchdog)
  observer.disconnect();window.removeEventListener('resize',place);stop();root.remove()
  if(current?.id===id)current=null
 }
 function expire(){
  clearTimeout(fade)
  fade=setTimeout(()=>{if(!root.contains(document.activeElement)&&!document.hidden)dismiss();else expire()},12000)
 }
 function progress(text,name,written,total){
  label.textContent=tr(text)
  if(name)filename.textContent=name
  bar.setAttribute('aria-label',label.textContent)
  if(total>0){
   const value=Math.min(99,Math.max(0,Math.floor(written*100/total)))
   bar.value=value;pct.textContent=value+'%'
  }else{bar.removeAttribute('value');pct.textContent=''}
 }
 function finish(text,name,action,failed=false){
  if(dead)return
  clearTimeout(watchdog)
  label.textContent=tr(text)
  filename.textContent=name||''
  root.classList.add(failed?'dlFailed':'dlDone')
  if(!failed){bar.value=100;pct.textContent='100%'}else{bar.hidden=true;pct.textContent='';stop()}
  if(action){
   open.hidden=false
   open.onclick=()=>{dismiss();action()}
  }
  close.hidden=false;close.onclick=dismiss
  root.onfocusout=expire
  collapse=setTimeout(()=>{stop();root.classList.add('dlCompact')},failed?0:Math.max(430,1330-(clock()-started)))
  expire()
  if(current?.id===id)current.busy=false
 }
 function guard(){
  clearTimeout(watchdog)
  watchdog=setTimeout(()=>settle?.(Error('saveTimeout')),120000)
 }
 function native(data,ext,title){
  if(dead)return
  const name=title+'.'+ext
  progress('Salvando…',name)
  return new Promise((resolve,reject)=>{
   settle=err=>{clearTimeout(watchdog);settle=null;err?reject(err):resolve('handled')}
   wait=(status,n,total,actual)=>{
    if(!settle)return
    if(status==='select'){clearTimeout(watchdog);progress('Escolha a pasta',name);return}
    if(status==='writing'){guard();progress('Salvando…',actual||name,n,total);return}
    if(status==='cancel'){dismiss();return}
    if(status==='error'){settle(Error('saveFailed'));return}
    if(status!=='downloads'&&status!=='saved')return
    finish(status==='downloads'?'Salvo em Downloads':'Arquivo salvo',actual||name,()=>window.IntegroApp.openDownload(id))
    settle()
   }
   guard()
   try{window.IntegroApp.download(data,ext,title,id)}catch{settle(Error('saveFailed'))}
  })
 }
 progress('Preparando arquivo…',type.toUpperCase())
 return {id,busy:true,native,progress,finish,dismiss,receive:(...args)=>wait?.(...args)}
}
window.integroTransfer=(id,...args)=>{
 if(current?.busy&&id===current.id)current.receive(...args)
}
export function forgetDownload(){current?.dismiss()}
export async function withDownload(type,create,view){
 if(current?.busy)return
 current?.dismiss()
 const job=current=card(type)
 try{
  // Let the WebView paint before the synchronous part of the document renderer.
  await new Promise(resolve=>{
   const timer=setTimeout(resolve,80)
   requestAnimationFrame(()=>requestAnimationFrame(()=>{clearTimeout(timer);resolve()}))
  })
  const result=await create(job)
  if(result instanceof File){
   const name=result.name
   job.finish(view?'Pronto para abrir':'Download iniciado',name,view?()=>view(result):null)
  }else if(result!=='handled')job.dismiss()
 }catch(e){
  const msg=e.message==='fieldOverflow'?'O texto ultrapassa o campo. Ajuste o modelo antes de imprimir.':
   e.message==='saveTimeout'?'Verifique a pasta Downloads antes de tentar de novo.':
   e.message==='saveFailed'?'Confira o espaço disponível e tente de novo.':'Tente novamente.'
  job.finish('Falha no download',tr(msg),null,true)
 }
}
export function downloadFile(file){
 const url=URL.createObjectURL(file)
 const a=document.createElement('a');a.href=url;a.download=file.name
 try{document.body.append(a);a.click()}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)}
 return file
}
export async function installer(link){
 return withDownload('apk',async job=>{
  const response=await fetch(link.href)
  if(!response.ok)throw Error('apk')
  const total=Number(response.headers.get('content-length'))
  const parts=[],reader=response.body?.getReader()
  if(reader){
   let n=0
   for(;;){
    const {done,value}=await reader.read()
    if(done)break
    parts.push(value);n+=value.length
    job.progress('Baixando…',link.download,n,total)
   }
   if(!n||total>0&&!response.headers.get('content-encoding')&&total!==n)throw Error('apk')
  }else parts.push(await response.blob())
  return downloadFile(new File(parts,link.download,{type:'application/vnd.android.package-archive'}))
 })
}
