// Downloads stay on this device. No third-party conversion or uploaded files.
import {separate,raster} from './formulas.js'
import {marked} from 'marked'
import {sheetValues} from './spreadsheet.mjs'
function text(tokens){return (tokens||[]).map(t=>t.type==='br'||(t.type==='html'&&/^<br\s*\/?\s*>$/i.test(t.text))?'\n':t.tokens?text(t.tokens):t.text||'').join('').trim()}
function parse(s){return marked.lexer(s.replace(/\r\n/g,'\n').replace(/^\x60{3}(?:md|markdown)?\n([\s\S]*)\n\x60{3}$/,'$1')).filter(t=>t.type!=='space')}
const tableData=t=>[t.header,...t.rows].map(row=>row.map(cell=>text(cell.tokens)))
const dark='142A20',green='006C46'
const scripts={}
function loadLib(lib){
 if(!scripts[lib])scripts[lib]=new Promise((ok,fail)=>{
  const tag=document.createElement('script');tag.src=lib+'.js?v=130'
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
async function word(s,items,meta,image){
 const d=await loadLib('WordLib'),body=[]
 const green=meta?.color==='blue'?'185890':meta?.color==='mono'?'222222':'006C46'
 const glyphs=(value,style)=>String(value).split(/(⟬II\d+⟭|\n)/g).map(text=>{
  const item=items[Number(text.match(/^⟬II(\d+)⟭$/)?.[1])-1]
  if(item?.png){
   const scale=Math.min(item.display?10.2:8,550/item.w,90/item.h)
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
 function append(tokens,level=0){
  for(const t of tokens){
   if(t.type==='heading'){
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
const types={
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
async function transfer(bytes,type,base,share,base64){
 if(window.IntegroApp){
  if(!base64){
   let raw='';for(let i=0;i<bytes.length;i+=16384)raw+=String.fromCharCode(...bytes.subarray(i,i+16384))
   base64=btoa(raw)
  }
  if(share&&window.IntegroApp.share){window.IntegroApp.share(base64,type,base);return}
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
 const url=URL.createObjectURL(file)
 const a=document.createElement('a');a.href=url;a.download=file.name
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)
 return share?'downloaded':'saved'
}
export async function savePicture(data,share){
 return transfer(null,data.startsWith('iVBOR')?'png':'jpg','Intelligence-'+suffix(),share,data)
}
function forWord(w){
 const [name,group,date,calc,response]=({
  en:['Name','Class','Date','Calculations','Answer'],es:['Nombre','Clase','Fecha','Cálculos','Respuesta'],
  de:['Name','Klasse','Datum','Rechenweg','Antwort']
 })[w.lang]||['Nome','Turma','Data','Cálculos','Resposta']
 const lines=['# '+w.title,w.spec.grade,name+'  '+'_'.repeat(38)+'   '+group+'  ______   '+date+'   ___/___/____',w.intro]
 for(const [i,t] of w.items.entries()){
  lines.push('**'+(i+1)+'.** '+t.prompt)
  if(t.space==='choice')lines.push(t.choices.map((s,i)=>'(   ) '+String.fromCharCode(65+i)+') '+s).join('\n'))
  else{
   if(t.space==='math')lines.push('**'+calc+'**\n\n\u00a0\n\n\u00a0\n\n\u00a0')
   lines.push(response+'  '+'_'.repeat(53)+'\n'+('_'.repeat(62)+'\n').repeat(t.space==='math'?1:3))
  }
 }
 return lines.join('\n\n').replaceAll('_','\\_')
}
export async function saveDocument(s,type,label,lang='pt-BR',share=false,worksheet=null,teaching=null,image=null){
 const items=[]
 const prep=v=>separate(String(v||'').replace(/[\u{1F300}-\u{1FAFF}\uFE0F\u200D]/gu,'').trim().replace(/^→\s+/,''),items)
 if(worksheet)worksheet={...worksheet,title:prep(worksheet.title),intro:prep(worksheet.intro),items:worksheet.items.map(t=>({...t,prompt:prep(t.prompt),choices:(t.choices||[]).map(prep)}))}
 else if(type!=='xlsx')s=prep(s)
 let tokens=parse(worksheet?'':s),bytes
 if(items.length)await raster(items)
 if(type==='pdf'){
  const [printer]=await Promise.all(['PrintLib','PDFLib','fontkit'].map(loadLib))
  bytes=await printer.generate(tokens,worksheet,lang,items,teaching,image)
 }else if(type==='docx')bytes=await word(worksheet?forWord(worksheet):s,items,teaching,image)
 else bytes=await book(s,label,lang)
 const title=tokens.find(t=>t.type==='heading')
 return transfer(bytes,type,fileName((worksheet?.title||(title?text(title.tokens):'')).replace(/⟬II\d+⟭/g,'')),share)
}
