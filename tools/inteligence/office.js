// Downloads stay on this device. No third-party conversion or uploaded files.
import {marked} from 'marked'
function text(tokens){return (tokens||[]).map(t=>t.type==='br'?'\n':t.tokens?text(t.tokens):t.text||'').join('').trim()}
function parse(s){return marked.lexer(s.replace(/\r\n/g,'\n').replace(/^\x60{3}(?:md|markdown)?\n([\s\S]*)\n\x60{3}$/,'$1')).filter(t=>t.type!=='space')}
const tableData=t=>[t.header,...t.rows].map(row=>row.map(cell=>text(cell.tokens)))
const dark='142A20',green='006C46'
function column(i){return (i>=26?column(Math.floor(i/26)-1):'')+String.fromCharCode(65+i%26)}
function cellValue(v,ref){
 const raw=v.replace(/^(R\$|US\$|€|\$)\s*/,'').replace(/%$/,'').trim()
 if(/^-?\d+(?:[.,]\d+)*$/.test(raw)&&!/^0\d/.test(raw)&&raw.length<16){
  const n=raw.includes(',')&&raw.includes('.')?(raw.lastIndexOf(',')>raw.lastIndexOf('.')?raw.replaceAll('.','').replace(',','.'):raw.replaceAll(',','')):raw.replace(',','.')
  if(Number.isFinite(+n))return Number(n)/(v.endsWith('%')?100:1)
 }
 if(!v.startsWith('=')||v.length>420)return v
 let exp=v.slice(1).toUpperCase().replace(/\s/g,'').replaceAll(';',',').replaceAll('SOMA(','SUM(').replaceAll('MÉDIA(','AVERAGE(').replaceAll('SUMME(','SUM(').replaceAll('SUMA(','SUM(')
 // Restrict computational cells to simple arithmetic and local numeric functions.
 if(!exp||!/^[A-Z0-9.$+*,():/^%-]+$/.test(exp)||/(\d|\$)[(]/.test(exp))return v
 const rest=exp.replace(/\b(?:SUM|MIN|MAX|AVERAGE|COUNT|ROUND|ABS|PRODUCT|IFERROR)(?=\()/g,'').replace(/\$?[A-Z]{1,3}\$?[1-9]\d{0,5}/g,'')
 if(/[A-Z$]/.test(rest)||new RegExp('(^|[^A-Z])'+ref+'(?![0-9])').test(exp.replaceAll('$','')))return v
 return {formula:exp}
}
const scripts={}
function loadLib(lib){
 if(!scripts[lib])scripts[lib]=new Promise((ok,fail)=>{
  const tag=document.createElement('script');tag.src=lib+'.js'
  tag.onload=()=>ok(window[lib]);tag.onerror=()=>{delete scripts[lib];fail(Error(lib))}
  document.head.append(tag)
 })
 return scripts[lib]
}
async function book(s,label){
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
  data.forEach((row,i)=>{
   const excel=ws.addRow(row.map((v,j)=>i?cellValue(v,column(j)+(i+1)):v))
   excel.height=Math.min(390,Math.max(i?25:34,...row.map((v,j)=>Math.ceil((v.length+1)/Math.max(10,widths[j]*.8))*17+8)))
   excel.eachCell({includeEmpty:true},(c,k)=>{
    const f=!!c.formula
    c.font={name:'Calibri',size:11,bold:!i||f,color:{argb:'FF'+(!i?'FFFFFF':f?green:dark)}}
    c.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF'+(!i?green:i%2?'E8F6EE':'F8FBFA')}}
    c.alignment={vertical:'middle',wrapText:true,indent:1}
    if(i&&(typeof c.value==='number'||f)){
     const cell=row[k-1]||'',title=data[0][k-1]||''
     if(/%$/.test(cell)||title.includes('%'))c.numFmt='0.00%'
     else if(/R\$|\$|€/.test(title+cell)||f||/[.,]\d\d$/.test(cell))c.numFmt='#,##0.00'
    }
   })
  })
  ws.autoFilter={from:{row:1,column:1},to:{row:data.length,column:data[0].length}}
 }
 return new Uint8Array(await wb.xlsx.writeBuffer())
}
async function word(s){
 const d=await loadLib('WordLib'),body=[]
 const para=(v,size=23,color=dark,bold=false,extra={})=>new d.Paragraph({spacing:{after:145,line:300},...extra,children:v.split(/(\*\*[^*]+\*\*|\n)/g).filter(Boolean).map(f=>new d.TextRun({text:f==='\n'?'':f.replace(/\*\*|\x60/g,''),break:f==='\n'?1:undefined,font:'Calibri',bold:bold||f.startsWith('**'),size,color}))})
 for(const t of parse(s)){
  if(t.type==='heading')body.push(para(text(t.tokens),!body.length?40:t.depth<=2?30:26,green,true,{heading:!body.length?d.HeadingLevel.TITLE:t.depth<=2?d.HeadingLevel.HEADING_1:d.HeadingLevel.HEADING_2,keepNext:true,spacing:{before:body.length?215:0,after:185}}))
  else if(t.type==='list')body.push(...t.items.map((item,k)=>para((t.ordered?Number(t.start||1)+k+'. ':'')+item.text,23,dark,false,t.ordered?{indent:{left:310,hanging:310}}:{bullet:{level:0}})))
  else if(t.type==='table'){
   const rows=tableData(t),width=Math.floor(9360/rows[0].length)
   const tableRows=rows.map((row,i)=>new d.TableRow({tableHeader:!i,cantSplit:true,children:row.map(v=>new d.TableCell({width:{size:width,type:d.WidthType.DXA},margins:{top:80,left:108,right:108,bottom:45},shading:{fill:!i?green:i%2?'E8F6EE':'F8FBFA'},children:[para(v,20,!i?'FFFFFF':dark,!i,{spacing:{after:55}})]}))}))
   body.push(new d.Table({width:{size:9360,type:d.WidthType.DXA},columnWidths:rows[0].map(()=>width),rows:tableRows}),para('',10))
  }else if(t.text)body.push(para(t.text))
 }
 const doc=new d.Document({creator:'Integro Intelligence',sections:[{properties:{page:{margin:{top:1160,bottom:1160,left:1260,right:1260}}},children:body}]})
 return new Uint8Array(await (await d.Packer.toBlob(doc)).arrayBuffer())
}
export async function saveDocument(s,type,label){
 const bytes=await (type==='docx'?word(s):book(s,label))
 const name='Integro-Intelligence-'+Date.now()+'.'+type
 if(window.IntegroApp?.document){
  let raw='';for(let i=0;i<bytes.length;i+=16384)raw+=String.fromCharCode(...bytes.subarray(i,i+16384))
  window.IntegroApp.document(btoa(raw),type);return
 }
 const url=URL.createObjectURL(new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.'+(type==='docx'?'wordprocessingml.document':'spreadsheetml.sheet')}))
 const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),60000)
}
