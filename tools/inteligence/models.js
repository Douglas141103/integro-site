import {encodeWord} from './nativeWord.js'
import {measuredLayout} from './measured.js'
import {structuralLayout} from './structural.js'
import {pageImages,photoPage,textPages,structureBackgrounds} from './visionLayout.js'
import {readPattern} from './pdfPattern.mjs'
import {unzipSync,strFromU8} from 'fflate'
export const accepts='.jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp,.docx,.pdf,.odt,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.oasis.opendocument.text,text/plain,text/markdown'
let engine,shared,opening
function reader(){
 if(!Promise.withResolvers)Promise.withResolvers=function(){let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});return {promise,resolve,reject}}
 if(!engine)engine=import(new URL('ReadPDF.js',location.href).href).then(pdf=>{
  pdf.GlobalWorkerOptions.workerSrc=new URL('ReadWorker.js',location.href).href
  return pdf
 }).catch(e=>{engine=null;throw e})
 return engine
}
export async function warmReader(){
 const pdf=await reader()
 if(!shared||shared.destroyed){
  shared=new pdf.PDFWorker()
  opening=shared.promise
 }
 await opening
 return {pdf,worker:shared}
}
async function pdfFile(bytes,fn){
 const pdf=await reader()
 const task=pdf.getDocument({data:bytes,isEvalSupported:false,useSystemFonts:true,stopAtErrors:false})
 task.onPassword=()=>task.destroy()
 try{return await fn(await task.promise)}finally{await task.destroy()}
}
const frames=[]
let epoch=0
export function clearFrames(){
 epoch++
 for(const f of frames)f.canvas.width=0
 frames.length=0
}
export function openPages(bytes){
 const generation=epoch
 let task,doc,closed=false,running
 async function render(n){
  if(closed)throw Error('closed')
  const at=frames.findIndex(f=>f.bytes===bytes&&f.n===n)
  if(at>=0){
   const hit=frames.splice(at,1)[0]
   frames.push(hit)
   return hit
  }
  if(!doc){
   const {pdf,worker}=await warmReader()
   if(closed)throw Error('closed')
   task=pdf.getDocument({data:bytes.slice(),worker,isEvalSupported:false,useSystemFonts:true,stopAtErrors:false})
   task.onPassword=()=>task.destroy()
   doc=await task.promise
  }
  const page=await doc.getPage(n)
  if(closed)throw Error('closed')
  const canvas=document.createElement('canvas'),v=page.getViewport({scale:1})
  const viewport=page.getViewport({scale:Math.min(1150/v.width,1660/v.height)})
  canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height)
  running=page.render({canvasContext:canvas.getContext('2d'),viewport})
  try{await running.promise}finally{running=null;page.cleanup()}
  const frame={bytes,n,canvas,count:doc.numPages}
  if(!closed&&epoch===generation&&bytes.byteLength<=4500000){
   frames.push(frame)
   if(frames.length>3)frames.shift()
  }
  return frame
 }
 function close(){
  closed=true
  running?.cancel()
  task?.destroy().catch(()=>{})
 }
 return {render,close}
}
async function drawPage(doc,canvas,pageNumber){
 const page=await doc.getPage(pageNumber),box=page.getViewport({scale:1})
 const viewport=page.getViewport({scale:Math.min(1150/box.width,1660/box.height)})
 canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height)
 await page.render({canvasContext:canvas.getContext('2d'),viewport}).promise
 page.cleanup()
 return doc.numPages
}
const elements=(node,tag)=>Array.from(node.getElementsByTagNameNS('*',tag))
function readXml(data){
 const doc=new DOMParser().parseFromString(strFromU8(data),'application/xml')
 if(doc.querySelector('parsererror'))throw Error('xml')
 return doc
}
function wordText(data,odt=false){
 if(!data)return ''
 const doc=readXml(data)
 const read=p=>odt?p.textContent:elements(p,'t').map(n=>n.textContent).join('')
 const blocks=[]
 for(const node of doc.getElementsByTagName('*')){
  if(node.localName==='p'||(odt&&node.localName==='h')){
   if(node.closest('[data-processed]'))continue
   blocks.push(read(node))
  }
  if(node.localName===(odt?'table-row':'tr')){
   if(node.closest('[data-processed]'))continue
   const cells=elements(node,odt?'table-cell':'tc').map(c=>elements(c,'p').map(read).join(' ').trim())
   if(cells.length)blocks.push('| '+cells.join(' | ')+' |')
   node.setAttribute('data-processed','1')
  }
 }
 return blocks.filter(Boolean).join('\n').trim()
}
export async function renderStructure(file,source,layout){
 return pdfFile(new Uint8Array(await file.arrayBuffer()),doc=>structureBackgrounds(doc,source,layout))
}
export async function importPattern(file,canvas){
 if(file.size>10*1024*1024)throw Error('size')
 const bytes=new Uint8Array(await file.arrayBuffer())
 let word=null,source=[],logo,landscape=false,visual=null,content='',header='',footer='',truncated=false
 if(/\.(docx|odt)$/i.test(file.name)){
  const odt=/\.odt$/i.test(file.name)
  if(!odt)word=encodeWord(bytes)
  let budget=48000000
  const files=unzipSync(bytes,{filter:f=>{
   if(!/^(?:word\/media\/|Pictures\/).*\.(?:png|jpe?g)$/i.test(f.name)&&!/^(?:word\/(?:document|header\d+|footer\d+)\.xml|content\.xml)$/.test(f.name))return false
   if((budget-=f.originalSize)<0)throw Error('size')
   return true
  }})
  content=wordText(files[odt?'content.xml':'word/document.xml'],odt)
  if(!odt)landscape=/orient="landscape"/.test(strFromU8(files['word/document.xml']))
  for(const path of Object.keys(files)){
   if(!logo&&/\.(png|jpg|jpeg)$/i.test(path))logo=files[path]
   if(!header&&path.startsWith('word/header'))header=wordText(files[path])
   if(!footer&&path.startsWith('word/footer'))footer=wordText(files[path])
  }
 }else if(/\.pdf$/i.test(file.name)){
  await pdfFile(bytes,async doc=>{
   if(canvas)try{await drawPage(doc,canvas,1);canvas.hidden=false}catch{}
   const pages=[]
   for(let i=1;i<=Math.min(doc.numPages,16)&&content.length<10000;i++){
    const page=await doc.getPage(i),data=await page.getTextContent()
    content+=data.items.map(x=>(x.str||'')+(x.hasEOL?'\n':' ')).join('')+'\n';pages.push(data.items)
    if(i<doc.numPages)truncated=true;else truncated=false
   }
   visual=await readPattern(doc,pages).catch(()=>null)
   source=await pageImages(doc,pages).catch(()=>[])
  })
 }else if(/\.(png|webp|jpe?g)$/i.test(file.name))source=await photoPage(file,canvas)
 else if(/\.(txt|md)$/i.test(file.name))content=new TextDecoder().decode(bytes)
 else throw Error('file')
 content=content.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').replace(/[ \t]+/g,' ').replace(/\n[\s\n]+/g,'\n').trim()
 if(!word&&!source.length&&!/\.pdf$/i.test(file.name)&&content.length>=4)source=await textPages([header,content.slice(0,9500),footer].filter(Boolean).join('\n'),logo,landscape).catch(()=>[])
 if(!word&&content.length<4&&!source.length)throw Error('empty')
 const first=content.split('\n')[0]
 if(!visual&&!header&&/(escola|colegio|colégio|institut|educação|school|schule|escuela|universidade)/i.test(first))header=first
 header=header.replace(/\s+(?:[·|•]\s*)?(?:Atividade|Worksheet|Actividad|Arbeitsblatt)\s+\d+\b.*/i,'').trim()
 const measured=measuredLayout(source)
 const structure=!measured&&!visual?structuralLayout(source):null
 return {word,measured,structure,visual,source,content:content.slice(0,9500),header:header.slice(0,170),footer:footer.slice(0,105),truncated:truncated||content.length>9500}
}
