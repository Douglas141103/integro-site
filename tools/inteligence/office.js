import {useFlow,anchorFor} from './styleFlow.js'
import {preparePanels} from './studyPanels.js'
import {preparePdf} from './printQueue.js'
import {downloadFile} from './downloads.js'
import {composeWord,makeWord,readWord,encodeWord} from './nativeWord.js'
import {patternPages} from './pdfPattern.mjs'
import {activityTitle,patternPaper} from './sheetLayout.js'
// Downloads stay on this device. No third-party conversion or uploaded files.
import {separate,raster} from './formulas.js'
import {marked} from 'marked'
import {sheetValues} from './spreadsheet.mjs'
function text(tokens){return (tokens||[]).map(t=>t.type==='br'||(t.type==='html'&&/^<br\s*\/?\s*>$/i.test(t.text))?'\n':t.tokens?text(t.tokens):t.text||'').join('').trim()}
function parse(s){return marked.lexer(s.replace(/\r\n/g,'\n').replace(/^\x60{3}(?:md|markdown)?\n([\s\S]*)\n\x60{3}$/,'$1')).filter(t=>t.type!=='space')}
const tableData=t=>[t.header,...t.rows].map(row=>row.map(cell=>text(cell.tokens)))
const dark='142A20',green='006C46'
const scripts={}
export async function worksheetPictures(meta,sheet,blob){
 return (await preparePanels(meta,sheet,loadLib,blob)).drawings||[]
}
export function loadLib(lib){
 if(!scripts[lib])scripts[lib]=new Promise((ok,fail)=>{
  const tag=document.createElement('script');tag.src=lib+'.js?v=162'
  tag.onerror=()=>{delete scripts[lib];tag.remove();fail(Error(lib))}
  tag.onload=()=>window[lib]?ok(window[lib]):tag.onerror()
  document.head.append(tag)
 })
 return scripts[lib]
}
async function book(s,label,lang){
 const lib=await loadLib('ExcelJS'),wb=new lib.Workbook();wb.creator='Integro Intelligence';wb.calcProperties.fullCalcOnLoad=true
 const pages=[];let title=''
 for(const t of parse(s)){
  if(t.type==='heading')title=text(t.tokens)
  if(t.type==='table'){pages.push([title,tableData(t)]);title=''}
 }
 if(!pages.length)pages.push([label,[[label],...s.split(/\n/).filter(Boolean).map(line=>[line.replace(/^[#\s]+/,'')])]])
 for(let [name,data] of pages){
  let base=name.replace(/[\\/?*[\]:']/g,' ').trim().slice(0,30)||label,tab=base
  let num=1
  while(wb.worksheets.some(w=>w.name.toLowerCase()===tab.toLowerCase())||tab.toLowerCase()==='history')tab=base.slice(0,24)+' '+(++num)
  const ws=wb.addWorksheet(tab,{views:[{state:'frozen',ySplit:1,showGridLines:false}],pageSetup:{paperSize:9,orientation:data[0].length>5?'landscape':'portrait',fitToPage:true,fitToWidth:1,fitToHeight:0}})
  ws.properties.tabColor={argb:'FF008454'}
  const widths=data[0].map((_,j)=>Math.max(16,Math.min(58,Math.max(...data.map(row=>(row[j]||'').length))*1.17+4)))
  widths.forEach((width,j)=>ws.getColumn(j+1).width=width)
  const values=sheetValues(data,lang)
  data.forEach((row,i)=>{
   const excel=ws.addRow(values[i])
   excel.height=Math.min(390,Math.max(i?25:34,...row.map((v,j)=>Math.ceil((v.length+1)/Math.max(10,widths[j]*.8))*17+8)))
   excel.eachCell({includeEmpty:true},(c,k)=>{
    const f=!!c.formula
    c.font={name:'Calibri',size:11,bold:!i||f,color:{argb:'FF'+(!i?'FFFFFF':f?green:dark)}}
    c.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF'+(!i?green:i%2?'E8F6EE':'F8FBFA')}}
    c.alignment={vertical:'middle',wrapText:true,indent:1}
    if(i&&(typeof c.value==='number'||f)){
     const cell=row[k-1]||'',title=data[0][k-1]||''
     if((!f&&/%$/.test(cell))||title.includes('%'))c.numFmt='0.00%'
     else if(/R\$|\bBRL\b/i.test(title+cell))c.numFmt='"R$" #,##0.00'
     else if(/€|\bEUR\b/i.test(title+cell))c.numFmt='"€" #,##0.00'
     else if(/\$|\bUSD\b/i.test(title+(f?'':cell)))c.numFmt='"$" #,##0.00'
     else if(f||/[.,]\d\d$/.test(cell))c.numFmt='#,##0.00####'
    }
   })
  })
  ws.autoFilter={from:{row:1,column:1},to:{row:data.length,column:data[0].length}}
 }
 return new Uint8Array(await wb.xlsx.writeBuffer())
}
async function word(s,items,meta,image,sheet){
 let imageWidth=550
 const d=await loadLib('WordLib'),body=[]
 const drawings=meta?.drawings||[]
 const attached=meta?.figureVersion===1&&meta.type!=='key'
 const artwork=drawings.map(pic=>{
  const scale=Math.min((sheet?.spec?.paper?.columns===2?310:pic.printMap?606:465)/pic.width,(pic.printMap?535:289)/pic.height)
  return new d.Paragraph({alignment:'center',keepNext:attached,spacing:{after:140},children:[new d.ImageRun({type:pic.data.startsWith('/9j/')?'jpg':'png',altText:{title:pic.title,description:pic.description||pic.title,name:pic.title},data:Uint8Array.from(atob(pic.data),c=>c.charCodeAt(0)),transformation:{width:Math.round(pic.width*scale),height:Math.round(pic.height*scale)}})]})
 })
 const green=({blue:'185890',mono:'222222',plum:'704383',teal:'006976',amber:'904810'})[meta?.color]||'006C46'
 const glyphs=(value,style)=>String(value).split(/(⟬II\d+⟭|\n)/g).map(text=>{
  const item=items[Number(text.match(/^⟬II(\d+)⟭$/)?.[1])-1]
  if(item?.png){
   const scale=Math.min(item.display?10.2:8,imageWidth/item.w,90/item.h)
   return new d.ImageRun({type:'png',data:item.png,transformation:{width:Math.ceil(item.w*scale),height:Math.ceil(item.h*scale)}})
  }
  return new d.TextRun({...style,text:item?.raw||(text==='\n'?'':text),break:text==='\n'?1:undefined})
 })
 function inline(tokens,style){
  return tokens.flatMap(t=>{
   if(t.type==='br'||(t.type==='html'&&/^<br\s*\/?\s*>$/i.test(t.text)))return [new d.TextRun({...style,break:1})]
   if(t.type==='html')return []
   if(t.type==='codespan'||t.type==='code')return glyphs(t.text,{...style,font:'Consolas'})
   if(t.type==='link'&&/^https?:\/\//i.test(t.href)&&t.href.length<=2048){
    try{
     const link=new URL(t.href)
     if(!link.username&&!link.password)return [new d.ExternalHyperlink({link:link.href,children:inline(t.tokens,{...style,color:style.color==='FFFFFF'?'FFFFFF':green,underline:{}})})]
    }catch{}
   }
   const extra=t.type==='strong'?{bold:true}:t.type==='em'?{italics:true}:t.type==='del'?{strike:true}:{}
   if(t.tokens)return inline(t.tokens,{...style,...extra})
   return glyphs(t.text||'',style)
  })
 }
 function para(tokens,extra={},style={}){
  return new d.Paragraph({spacing:{after:145,line:300},...extra,children:inline(tokens,{font:'Calibri',size:23,color:dark,...style})})
 }
 if(sheet?.spec.paper?.useSource&&meta?.visual?.v===1){
  const v=meta.visual,paper=sheet.spec.paper
  const p=(value,opts={},style={})=>new d.Paragraph({spacing:{before:0,after:65},...opts,children:glyphs(value,{size:23,color:'000000',font:'Arial',...style})})
  const pic=(data,width,height,opts={})=>new d.Paragraph({...opts,alignment:'center',spacing:{after:20},children:[new d.ImageRun({type:data.startsWith('iVBOR')?'png':'jpg',data:Uint8Array.from(atob(data),c=>c.charCodeAt(0)),transformation:{width:Math.round(width),height:Math.round(height)}})]})
  const margin={top:620,bottom:730,left:660,right:660,header:300,footer:260}
  const border={color:'000000',size:13,space:24,style:v.frame?.[4]?'dotDash':'single'}
  const borders=v.frame?{pageBorders:{offsetFrom:'page'},pageBorderTop:border,pageBorderLeft:border,pageBorderRight:border,pageBorderBottom:border}:undefined
  const footers=v.footer?{default:new d.Footer({children:[p(v.footer.text,{alignment:'right'},{size:20})]})}:undefined
  for(const [idx,page] of patternPages(v,sheet).entries()){
   let pageBreakBefore=idx>0
   if(page.head){
    const [, ,w,h]=page.head.box
    let data=page.head.data
    if(paper.school&&page.head.field){
     const image=new Image()
     image.src='data:image/jpeg;base64,'+data;await image.decode()
     const c=document.createElement('canvas');c.width=image.naturalWidth;c.height=image.naturalHeight
     const ctx=c.getContext('2d'),[x,y,max]=page.head.field
     ctx.drawImage(image,0,0);ctx.scale(c.width/w,c.height/h);ctx.font='11px Arial'
     ctx.fillText(paper.school,x-page.head.box[0],y-page.head.box[1]-1,max)
     data=c.toDataURL('image/jpeg',.95).split(',')[1]
    }
    body.push(pic(data,700,700*h/w))
   }
   if(page.title)body.push(p(page.title,{alignment:'center',spacing:{before:40,after:140}},{bold:true,size:32}))
   if(page.grid){
    body.push(p(page.instruction))
    imageWidth=315
    const rows=page.grid.map((row,i)=>new d.TableRow({
     height:{value:Math.round(18*(v.grid.y[i+1]-v.grid.y[i])),rule:'atLeast'},cantSplit:true,
     children:row.map(value=>new d.TableCell({width:{type:d.WidthType.PERCENTAGE,size:50},children:[p(value)]}))
    }))
    body.push(new d.Table({width:{type:d.WidthType.PERCENTAGE,size:100},rows}))
   }
   imageWidth=680
   if(page.section){body.push(p(page.section,{pageBreakBefore,spacing:{after:850}}));pageBreakBefore=false}
   for(const block of page.blocks){
    const after=Math.max(120,Math.round((block.bottom-block.y-38)*16))
    body.push(p(block.text,{pageBreakBefore,keepLines:true,keepNext:block.response,spacing:{after:block.response?110:after}}))
    if(block.response)body.push(p('R:',{spacing:{after}}))
    pageBreakBefore=false
   }
  }
  body.splice(1,0,...artwork)
  if(image){body.push(pic(image,430,430,{pageBreakBefore:true}));if(meta.caption)body.push(p(meta.caption))}
  const doc=new d.Document({creator:paper.school,title:sheet.title,sections:[{footers,properties:{page:{size:{width:11906,height:16838},margin,borders}},children:body}]})
  return new Uint8Array(await (await d.Packer.toBlob(doc)).arrayBuffer())
 }
 if(sheet){
  const paper=sheet.spec.paper,pair=paper?.columns===2
  const [label,name,group,date,calc,response]=({
   en:['Worksheet','Name','Class','Date','Calculations','Answer'],es:['Actividad','Nombre','Clase','Fecha','Cálculos','Respuesta'],
   de:['Arbeitsblatt','Name','Klasse','Datum','Rechenweg','Antwort']
  })[sheet.lang]||['Atividade','Nome','Turma','Data','Cálculos','Resposta']
  const number=label+' '+(paper?.number||1)
  const intro=[],tasks=[],margin={top:1180,bottom:950,left:900,right:900,header:420,footer:420}
  const p=(t,props={},style={})=>para([{type:'text',text:t}],props,style)
  const line=(color,space=5)=>({bottom:{style:'single',color,size:5,space}})
  const headers=paper?.header?{default:new d.Header({children:[p(paper.school+'     ·     '+number+'    /    '+sheet.spec.grade,{border:line(green)},{bold:true,color:green,size:21})]})}:undefined
  const footers=meta?.footer?{default:new d.Footer({children:[p(meta.footer,{},{size:18,color:green})]})}:undefined
  intro.push(p((paper?.header?'':number+' · ')+sheet.title,{keepNext:true},{bold:true,size:34}))
  if(paper?.header)intro.push(p(name+'   '+'_'.repeat(32)+'     '+group+'   _______     '+date+'   ___/___/____',{keepNext:true},{size:21}))
  intro.push(p(sheet.intro,{spacing:{after:200}},{size:21}),...(attached?[]:artwork))
  if(image){
   const data=Uint8Array.from(atob(image),c=>c.charCodeAt(0))
   intro.push(new d.Paragraph({alignment:'center',children:[new d.ImageRun({type:image.startsWith('iVBOR')?'png':'jpg',data,transformation:{width:156,height:156}})]}))
   if(meta?.caption)intro.push(p(meta.caption,{alignment:'center'},{italics:true,size:18}))
  }
  imageWidth=pair?286:575
  for(const [i,t] of sheet.items.entries()){
   if(attached)tasks.push(...artwork.filter((_,j)=>(drawings[j].before||1)===i+1))
   const lines=[]
   const push=(text,attrs={},style={})=>lines.push({text,attrs,style})
   push(String(i+1).padStart(2,'0')+'.  '+t.prompt,{spacing:{before:110,after:100}},{bold:true,size:pair?21:22})
   if(t.space==='choice')t.choices.forEach((c,j)=>push('(   ) '+String.fromCharCode(65+j)+') '+c,{spacing:{after:85}},{size:21}))
   else{
    if(t.space==='math')push(calc,{spacing:{after:1330}},{color:green,bold:true,size:18})
    for(let k=0;k<(t.space==='math'?2:4);k++)push(k===0?response:' ',{border:line('9EB7AD',3),spacing:{after:140,line:295}},{size:18,color:green})
   }
   lines.forEach((v,j)=>tasks.push(p(v.text,{keepNext:j<lines.length-1,keepLines:true,...v.attrs},v.style)))
  }
  const sections=[{headers,footers,properties:{page:{margin}},children:pair?intro:[...intro,...tasks]}]
  if(pair)sections.push({properties:{type:d.SectionType.CONTINUOUS,page:{margin},column:{count:2,space:430,equalWidth:true,separate:true}},children:tasks})
  const doc=new d.Document({creator:paper?.header?paper.school:'',title:number+' · '+sheet.title,sections})
  return new Uint8Array(await (await d.Packer.toBlob(doc)).arrayBuffer())
 }
 function append(tokens,level=0){
  for(const t of tokens){
   const tag=attached&&t.type==='paragraph'&&t.text?.trim().match(/^\[\[FIG([1-4])\]\]$/)
   if(tag&&artwork[tag[1]-1])body.push(artwork[tag[1]-1])
   else if(t.type==='heading'){
    const first=!body.length
    body.push(para(t.tokens,{heading:first?d.HeadingLevel.TITLE:t.depth<=2?d.HeadingLevel.HEADING_1:d.HeadingLevel.HEADING_2,keepNext:true,spacing:{before:first?0:215,after:185}},{size:first?40:t.depth<=2?30:26,color:green,bold:true}))
   }else if(t.type==='list'){
    for(const [i,item] of t.items.entries()){
     const mark=item.task?(item.checked?'☑  ':'☐  '):t.ordered?(Number(t.start||1)+i)+'.  ':'•  '
     let first=true
     for(const part of item.tokens){
      if(part.type==='space')continue
      if(part.type==='list'){append([part],level+1);continue}
      if(part.type==='table'){append([part],level);continue}
      const lead=first?[{type:'text',text:mark}]:[]
      body.push(para([...lead,...(part.tokens||[part])],{indent:{left:390*(level+1),hanging:first?390:0}}))
      first=false
     }
    }
   }else if(t.type==='table'){
    const rows=[t.header,...t.rows],width=Math.floor(9360/rows[0].length)
    const tableRows=rows.map((row,i)=>new d.TableRow({tableHeader:!i,cantSplit:true,children:row.map(cell=>new d.TableCell({
     width:{size:width,type:d.WidthType.DXA},margins:{top:80,left:108,right:108,bottom:45},shading:{fill:!i?green:i%2?'E8F6EE':'F8FBFA'},
     children:[para(cell.tokens,{spacing:{after:55},alignment:cell.align||'left'},{size:20,color:!i?'FFFFFF':dark,bold:!i})]
    }))}))
    body.push(new d.Table({width:{size:9360,type:d.WidthType.DXA},columnWidths:rows[0].map(()=>width),rows:tableRows}),para([]))
   }else if(t.type==='blockquote'){
    for(const part of t.tokens)if(part.type==='list'||part.type==='table')append([part],level)
     else if(part.type!=='space')body.push(para(part.tokens||[part],{indent:{left:390}},{italics:true,color:green}))
   }else if(t.type==='html'){
    const plain=t.text.replace(/<br\s*\/?>/gi,'\n').replace(/<[^>]+>/g,'').trim()
    if(plain)body.push(para([{type:'text',text:plain}]))
   }else if(t.text)body.push(para(t.tokens||[t]))
  }
 }
 append(parse(s.replace(/\[\[(LINES|MATH)\]\]/g,(_,kind)=>'\n\n'+(('\\_'.repeat(55)+'\n\n').repeat(kind==='MATH'?6:3)))))
 if(!attached)body.splice(Math.min(body.length,1),0,...artwork)
 if(image){
  const data=Uint8Array.from(atob(image),c=>c.charCodeAt(0))
  const shape=new d.ImageRun({type:image.startsWith('iVBOR')?'png':'jpg',data,transformation:{width:196,height:196}})
  body.splice(Math.min(body.length,1),0,new d.Paragraph({alignment:'center',children:[shape]}),para([{type:'text',text:meta?.caption||''}],{alignment:'center'},{italics:true,size:18}))
 }
 if(meta?.header)body.unshift(para([{type:'text',text:meta.header}],{keepNext:true},{bold:true,color:green,size:20}))
 if(meta?.footer)body.push(para([{type:'text',text:meta.footer}],{},{color:green,size:18}))
 const doc=new d.Document({creator:'Integro Intelligence',sections:[{properties:{page:{margin:{top:1160,bottom:1160,left:1260,right:1260}}},children:body}]})
 return new Uint8Array(await (await d.Packer.toBlob(doc)).arrayBuffer())
}
const types={html:'text/html',apk:'application/vnd.android.package-archive',json:'application/json',csv:'text/csv',pptx:'application/vnd.openxmlformats-officedocument.presentationml.presentation',
 pdf:'application/pdf',
 docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
 xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
 jpg:'image/jpeg',png:'image/png'
}
const suffix=()=>Date.now().toString()
function fileName(s){
 const clean=String(s||'').normalize('NFC').replace(/[^\p{L}\p{N} _-]/gu,' ').replace(/\s+/g,' ').slice(0,76).trim()
 return clean&&!/^(con|prn|aux|nul|com\d|lpt\d)$/i.test(clean)?clean:'Integro-Intelligence-'+suffix()
}
export async function transfer(bytes,type,base,share,base64,job){
 if(bytes&&['pdf','docx','xlsx','pptx'].includes(type))document.dispatchEvent(new CustomEvent('studio-file',{detail:new File([bytes],base+'.'+type,{type:types[type]})}))
 if(window.IntegroApp){
  if(!base64){
   let raw='';for(let i=0;i<bytes.length;i+=16384)raw+=String.fromCharCode(...bytes.subarray(i,i+16384))
   base64=btoa(raw)
  }
  if(share&&window.IntegroApp.share){window.IntegroApp.share(base64,type,base);return}
  if(job&&window.IntegroApp.download)return job.native(base64,type,base)
  if(type==='jpg'||type==='png')window.IntegroApp.save(base64)
  else window.IntegroApp.document(base64,type,base)
  return share?'downloaded':'saved'
 }
 const file=new File([bytes||Uint8Array.from(atob(base64),c=>c.charCodeAt(0))],base+'.'+type,{type:types[type]})
 if(share&&navigator.share){
  const data={files:[file]}
  try{
   if(!navigator.canShare||navigator.canShare(data)){
    await navigator.share(data);return 'shared'
   }
  }catch(e){if(e.name==='AbortError')return 'cancelled'}
 }
 downloadFile(file)
 return share?'downloaded':file
}
export async function savePicture(data,share,job){
 return transfer(null,data.startsWith('iVBOR')?'png':'jpg','Intelligence-'+suffix(),share,data,job)
}
export async function saveDocument(s,type,label,lang='pt-BR',share=false,worksheet=null,teaching=null,image=null,preview=false,job=null){
 if(worksheet&&teaching?.flow&&worksheet.spec.paper?.useSource===false){
  teaching={...teaching,visual:{v:4,columns:worksheet.spec.paper.columns}}
  worksheet={...worksheet,spec:{...worksheet.spec,paper:{...worksheet.spec.paper,useSource:true,adjusted:true}}}
 }
 if(type!=='xlsx'&&teaching)teaching=await preparePanels(teaching,worksheet,loadLib,image)
 if(teaching?.figureVersion===1)image=null
 const items=[]
 const prep=v=>separate(String(v||'').replace(/[\u{1F300}-\u{1FAFF}\uFE0F\u200D]/gu,'').trim().replace(/^→\s+/,''),items)
 if(worksheet){
  const clean=q=>q.replace(/(?:\s*(?:registro|c[aá]lculos?|respostas?|resolu[cç][aã]o|answer|calculations?|respuesta|antwort)\s*:\s*(?:\\?_){2,}[\s.]*)+$/i,'').trim()||q
  const paper=patternPaper(worksheet.spec.paper||{header:!!teaching?.header,school:teaching?.header},worksheet.spec.grade,teaching?.visual)
  worksheet={...worksheet,spec:{...worksheet.spec,paper},title:prep(activityTitle(worksheet.title)),intro:prep(worksheet.intro),reading:(worksheet.reading||[]).map(b=>({heading:prep(b.heading),text:prep(b.text)})),items:worksheet.items.map(t=>({...t,prompt:prep(clean(t.prompt)),choices:(t.choices||[]).map(prep)}))}
 }else if(type!=='xlsx')s=prep(s)
 if(type==='docx'&&teaching?.visual?.v===3||type==='pdf'&&teaching?.visual?.v===2)teaching={...teaching,fills:(teaching.fills||[]).map(prep)}
 let tokens=parse(worksheet?'':s),bytes
 const native=type==='docx'&&teaching?.docxSource&&teaching?.visual?.v===3&&worksheet?.spec?.paper?.useSource!==false
 const freshWord=type==='docx'&&useFlow(teaching,worksheet)
 if(type!=='pdf'&&items.length&&!native&&!freshWord)await raster(items)
 if(type==='pdf'){
  bytes=await preparePdf([tokens,worksheet,lang,items,teaching,image],loadLib)
  if(preview)return bytes
 }else if(freshWord){
  const d=await loadLib('WordLib')
  const base=native?Uint8Array.from(atob(teaching.docxSource),c=>c.charCodeAt(0)):new Uint8Array(await (await d.Packer.toBlob(new d.Document({sections:[{children:[new d.Paragraph('')]}]}))).arrayBuffer())
  let photo=null
  if(image){
   const im=new Image()
   im.src='data:image/'+(image.startsWith('iVBOR')?'png':'jpeg')+';base64,'+image
   await im.decode()
   const cv=document.createElement('canvas');cv.width=im.width;cv.height=im.height
   cv.getContext('2d').drawImage(im,0,0)
   photo={kind:'photo',data:cv.toDataURL('image/png').split(',')[1],title:teaching.caption,width:cv.width,height:cv.height,before:anchorFor({before:teaching.photoBefore,title:teaching.caption},worksheet)}
   cv.width=0
  }
  bytes=composeWord(base,teaching,worksheet,items,photo)
 }else if(native){
  const heading=worksheet?.title||text(tokens.find(t=>t.type==='heading')?.tokens)||teaching.template
  bytes=makeWord(teaching.docxSource,teaching,worksheet,heading,items)
 }else if(type==='docx')bytes=await word(s,items,teaching,image,worksheet)
 else bytes=await book(s,label,lang)
 const title=tokens.find(t=>t.type==='heading')
 return transfer(bytes,type,fileName((worksheet?String(worksheet.spec.paper.number).padStart(2,'0')+' - '+worksheet.title:(title?text(title.tokens):'')).replace(/⟬II\d+⟭/g,'')),share,null,job)
}

// Local, read-only view of the actual Office bytes handed to the browser.
export async function viewOffice(bytes,type,host){
 function add(parent,tag,text){
  const el=document.createElement(tag)
  if(text!=null)el.textContent=text
  parent.append(el);return el
 }
 if(type==='xlsx'){
  const lib=await loadLib('ExcelJS'),book=new lib.Workbook()
  await book.xlsx.load(bytes)
  book.eachSheet(sheet=>{
   add(host,'h3',sheet.name)
   const table=add(host,'table')
   sheet.eachRow((row,i)=>{
    const tr=add(table,'tr')
    row.eachCell({includeEmpty:true},cell=>{
     const v=cell.value
     const text=cell.formula?(v?.result??'='+cell.formula):cell.text
     add(tr,i===1?'th':'td',text)
    })
   })
  })
  return
 }
 const {files,docs}=readWord(bytes,'activity')
 const math='http://schemas.openxmlformats.org/officeDocument/2006/math'
 const present=(node,name)=>[...node.children].some(n=>n.localName===name)
 function draw(node,parent,rel){
  const name=node.localName
  if(name==='t'){parent.append(document.createTextNode(node.textContent));return}
  if(name==='br'){add(parent,'br');return}
  if(name==='tab'){parent.append('    ');return}
  if(name==='blip'){
   const id=[...node.attributes].find(a=>a.localName==='embed')?.value
   const src=rel.get(id)
   if(src)add(parent,'img').src=src
   return
  }
  if(name==='rPr'||name==='pPr'||name==='del'||name==='fallback'||name==='Fallback')return
  const tag=({tbl:'table',tr:'tr',tc:'td',p:'p',r:'span',num:'span',den:'span',sup:'sup',sub:'sub'})[name]
  if(tag&&typeof tag==='string')parent=add(parent,tag)
  if(name==='r'){
   const props=[...node.children].find(n=>n.localName==='rPr')
   if(props&&present(props,'b'))parent.style.fontWeight='700'
   if(props&&present(props,'i'))parent.style.fontStyle='italic'
  }
  if(node.namespaceURI===math){
   if(name==='f'){parent=add(parent,'span');parent.className='dlFraction'}
   if(name==='rad')parent.append('√')
  }
  for(const child of node.children)draw(child,parent,rel)
 }
 for(const part of Object.keys(docs).sort((a,b)=>rank(a)-rank(b))){
  const rel=new Map(),raw=files[part.replace('word/','word/_rels/')+'.rels']
  if(raw){
   const xml=new DOMParser().parseFromString(new TextDecoder().decode(raw),'application/xml')
   for(const link of xml.documentElement.children){
    const dest=link.getAttribute('Target')||''
    if(!/^media\/[\w.-]+\.(?:png|jpe?g)$/i.test(dest))continue
    const payload=files['word/'+dest]
    if(!payload)continue
    rel.set(link.getAttribute('Id'),'data:image/'+(/png$/i.test(dest)?'png':'jpeg')+';base64,'+encodeWord(payload))
   }
  }
  draw(docs[part].documentElement,add(host,'section'),rel)
 }
 function rank(p){return p.includes('header')?0:p.includes('footer')?2:1}
}
