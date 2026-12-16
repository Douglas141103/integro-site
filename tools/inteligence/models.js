import {unzipSync,strFromU8} from 'fflate'
export const accepts='.docx,.pdf,.odt,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.oasis.opendocument.text,text/plain,text/markdown'
async function pdfFile(bytes,fn){
 if(!Promise.withResolvers)Promise.withResolvers=function(){let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});return {promise,resolve,reject}}
 const pdf=await import(new URL('ReadPDF.js',location.href).href)
 pdf.GlobalWorkerOptions.workerSrc=new URL('ReadWorker.js',location.href).href
 const task=pdf.getDocument({data:bytes,isEvalSupported:false,useSystemFonts:true,stopAtErrors:false})
 task.onPassword=()=>task.destroy()
 try{return await fn(await task.promise)}finally{await task.destroy()}
}
async function drawPage(doc,canvas,pageNumber){
 const page=await doc.getPage(pageNumber),box=page.getViewport({scale:1})
 const viewport=page.getViewport({scale:Math.min(1150/box.width,1660/box.height)})
 canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height)
 await page.render({canvasContext:canvas.getContext('2d'),viewport}).promise
 page.cleanup()
 return doc.numPages
}
export async function renderPdf(bytes,canvas,n=1){return pdfFile(bytes.slice(),doc=>drawPage(doc,canvas,n))}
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
export async function importPattern(file,canvas){
 if(file.size>10*1024*1024)throw Error('size')
 const bytes=new Uint8Array(await file.arrayBuffer())
 let content='',header='',footer='',truncated=false
 if(/\.(docx|odt)$/i.test(file.name)){
  const odt=/\.odt$/i.test(file.name)
  let budget=7500000
  const files=unzipSync(bytes,{filter:f=>{
   if(!/^(?:word\/(?:document|header\d+|footer\d+)\.xml|content\.xml)$/.test(f.name))return false
   if((budget-=f.originalSize)<0)throw Error('size')
   return true
  }})
  content=wordText(files[odt?'content.xml':'word/document.xml'],odt)
  for(const path of Object.keys(files)){
   if(!header&&path.startsWith('word/header'))header=wordText(files[path])
   if(!footer&&path.startsWith('word/footer'))footer=wordText(files[path])
  }
 }else if(/\.pdf$/i.test(file.name)){
  await pdfFile(bytes,async doc=>{
   for(let i=1;i<=Math.min(doc.numPages,16)&&content.length<10000;i++){
    const page=await doc.getPage(i),data=await page.getTextContent()
    content+=data.items.map(x=>(x.str||'')+(x.hasEOL?'\n':' ')).join('')+'\n';page.cleanup()
    if(i<doc.numPages)truncated=true;else truncated=false
   }
   if(canvas)try{await drawPage(doc,canvas,1);canvas.hidden=false}catch{}
  })
 }else if(/\.(txt|md)$/i.test(file.name))content=new TextDecoder().decode(bytes)
 else throw Error('file')
 content=content.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').replace(/[ \t]+/g,' ').replace(/\n[\s\n]+/g,'\n').trim()
 if(content.length<4)throw Error('empty')
 const first=content.split('\n')[0]
 if(!header&&/(escola|colegio|colégio|institut|educação|school|schule|escuela|universidade)/i.test(first))header=first
 header=header.replace(/\s+(?:[·|•]\s*)?(?:Atividade|Worksheet|Actividad|Arbeitsblatt)\s+\d+\b.*/i,'').trim()
 return {content:content.slice(0,9500),header:header.slice(0,170),footer:footer.slice(0,105),truncated:truncated||content.length>9500}
}
