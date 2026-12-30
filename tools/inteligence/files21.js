import {withDownload} from './downloads.js'
import {warmReader} from './models.js'
import {loadLib,transfer} from './office.js'
import {unzipSync,strFromU8} from 'fflate'
import Pptx from './pptx21.js'
const mime='application/vnd.openxmlformats-officedocument.presentationml.presentation'
export async function deck(d){
 const p=new Pptx()
 p.layout='LAYOUT_WIDE';p.author='Integro Intelligence';p.title=d.titulo
 d.slides.forEach((s,i)=>{
  const a=p.addSlide(),cover=i===0||i===d.slides.length-1
  a.background={color:cover?'003E37':'F5F8F3'}
  const ink=cover?'FFFFFF':'123F39',accent=cover?'9DF1C0':'007653'
  function label(text,x,y,w,h,fontSize,color=ink,bold=false){
   a.addText(String(text),{x,y,w,h,fontSize,color,bold,margin:0,fontFace:'Arial',align:'left',valign:'middle',fit:'shrink',breakLine:false})
  }
  label('INTEGRO   /   '+String(i+1).padStart(2,'0')+'   DE   '+d.slides.length,0.82,.42,11.6,.35,13,accent,true)
  label(s.titulo,.8,1,11.7,1.26,s.titulo.length>52?29:37,ink,true)
  const dy=4.4/s.pontos.length
  s.pontos.forEach((t,j)=>{
   label('0'+(j+1),.84,2.45+j*dy,.72,dy-.12,16,accent,true)
   label(t,1.65,2.45+j*dy,10.7,dy-.12,t.length>110?17:21)
  })
  a.addNotes(s.notas)
 })
 const bytes=await p.write({outputType:'uint8array',compression:true})
 const title=d.titulo.replace(/[^\p{L}\p{N} _-]/gu,' ').trim().slice(0,70)||'Apresentação'
 if(window.IntegroApp)return withDownload('pptx',job=>transfer(bytes,'pptx',title,false,null,job))
 const f=new File([bytes],title+'.pptx',{type:mime})
 document.dispatchEvent(new CustomEvent('studio-file',{detail:f}))
 download(f)
}
export function download(f){
 const a=document.createElement('a');a.download=f.name;a.href=URL.createObjectURL(f);document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
export const types='.pdf,.docx,.odt,.pptx,.xlsx,.csv,.tsv,.txt,.md,.json,.srt,.vtt,.wav,.mp3,.m4a,.ogg,.webm,.aac,audio/*'
export async function library(owner,action,data){
 if(!owner)throw Error('Entre para usar a biblioteca.')
 const db=await new Promise((ok,no)=>{
  const r=indexedDB.open('integro-biblioteca-v1',1)
  r.onupgradeneeded=()=>r.result.createObjectStore('docs',{keyPath:['owner','id']}).createIndex('owner','owner')
  r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)
 })
 return new Promise((ok,no)=>{
  const tx=db.transaction('docs',action==='list'?'readonly':'readwrite'),store=tx.objectStore('docs')
  const r=action==='list'?store.index('owner').getAll(owner):action==='remove'?store.delete([owner,data]):store.put({...data,owner})
  tx.oncomplete=()=>ok(r.result);tx.onabort=()=>no(Error('Sem espaço para salvar neste dispositivo.'));db.close()
 })
}
export function csv(txt){
 const first=txt.split(/\r?\n/)[0]
 const sep=first.includes('\t')?'\t':first.includes(';')?';':','
 const rows=[];let row=[],value='',quoted=false,count=0
 for(let i=0;i<=txt.length;i++){
  const c=txt[i]??'\n'
  if(c==='"'){if(quoted&&txt[i+1]==='"'){value+='"';i++}else quoted=!quoted}
  else if(!quoted&&(c===sep||c==='\n')){
   row.push(value.trim());value=''
   if(++count>250000)throw Error('Selecione um recorte menor da tabela.')
   if(c==='\n'){if(row.some(Boolean))rows.push(row);row=[]}
  }else value+=c
 }
 return rows
}
export const number=v=>{
 if(typeof v==='number')return Number.isFinite(v)?v:NaN
 let s=String(v??'').replace(/^R\$\s*/,'').trim()
 if(!s)return NaN
 if(s.includes(','))s=s.replace(/\./g,'').replace(',','.')
 return /^[+-]?\d+(\.\d+)?%?$/.test(s)?parseFloat(s)/(s.endsWith('%')?100:1):NaN
}
export const fmt=v=>Number.isFinite(v)?v.toLocaleString('pt-BR',{maximumFractionDigits:6}):'—'
export function stats(rows,k){
 const values=rows.slice(1).map(x=>number(x[k])).filter(Number.isFinite).sort((a,b)=>a-b),n=values.length
 if(!n)return null
 const sum=values.reduce((a,b)=>a+b,0),m=sum/n
 return {'Válidos':n,'Ignorados':rows.length-1-n,'Soma':sum,'Média':m,'Mediana':(values[Math.floor(n/2)]+values[Math.floor((n-1)/2)])/2,'Mínimo':values[0],'Máximo':values[n-1],'Desvio padrão populacional':Math.sqrt(values.reduce((a,x)=>a+(x-m)**2,0)/n)}
}
export const describe=o=>Object.entries(o||{}).map(([k,v])=>k+' '+fmt(v)).join(' · ')
function summarize({title,rows}){
 if(!rows.length)return ''
 const metrics=rows[0].slice(0,24).map((key,k)=>{const s=stats(rows,k);return s?key+' — '+describe(s):''}).filter(Boolean)
 return title+' ('+(rows.length-1)+' registros)\n'+metrics.join('\n')+'\n'+rows.slice(0,1501).map(row=>row.slice(0,70).join('\t')).join('\n')
}
function unpack(bytes,excel){
 let total=0,n=0
 return unzipSync(bytes,{filter:f=>{
  total+=f.originalSize
  if(++n>1800||total>30000000||!Number.isSafeInteger(total)||f.originalSize<0)throw Error('O documento descompactado é muito grande.')
  return !excel&&/^(?:word\/(?:document|header\d+|footer\d+)|content|ppt\/slides\/slide\d+|ppt\/notesSlides\/notesSlide\d+)\.xml$/.test(f.name)
 }})
}
function documentText(bytes){
 const zip=unpack(bytes,false)
 return Object.keys(zip).sort((a,b)=>a.localeCompare(b,'pt',{numeric:true})).map(k=>{
  const str=strFromU8(zip[k]);if(/<!DOCTYPE/i.test(str))throw Error('XML inválido.')
  const xml=new DOMParser().parseFromString(str,'application/xml')
  return k+'\n'+Array.from(xml.getElementsByTagNameNS('*','p'),p=>p.textContent).join('\n')
 }).join('\n')
}
async function audioFile(buffer,recognize){
 const ac=new AudioContext()
 try{
  const sound=await ac.decodeAudioData(buffer)
  if(sound.duration>600)throw Error('Use um trecho de áudio de até 10 minutos.')
  const ch=sound.getChannelData(0)
  let peak=0,silence=0,energy=0
  for(let i=0;i<ch.length;i+=4){const v=Math.abs(ch[i]);peak=Math.max(peak,v);energy+=v*v;if(v<.01)silence++}
  let text='Análise acústica do primeiro canal. Duração em segundos '+fmt(sound.duration)+', canais '+sound.numberOfChannels+', amostragem '+sound.sampleRate+' Hz, pico '+fmt(peak)+', RMS '+fmt(Math.sqrt(4*energy/ch.length))+', amostras de baixa amplitude '+fmt(400*silence/ch.length)+'%.'
  if(!recognize)return text+' Sem transcrição. Não infira falas.'
  const Speech=window.SpeechRecognition||window.webkitSpeechRecognition
  if(!Speech||!('processLocally' in Speech.prototype)||!navigator.mediaDevices||!('MediaStreamTrack' in window))throw Error('Transcrição indisponível. Anexe uma legenda SRT ou TXT.')
  const source=ac.createBufferSource(),out=ac.createMediaStreamDestination()
  source.buffer=sound;source.connect(out)
  const track=out.stream.getAudioTracks()[0]
  const words=await new Promise((ok,no)=>{
   const r=new Speech();r.processLocally=true;r.lang='pt-BR';r.continuous=true
   let result='',ended=false
   r.onresult=e=>{result=Array.from(e.results,t=>t[0].transcript).join(' ')}
   r.onstart=()=>source.start()
   source.onended=()=>{ended=true;setTimeout(()=>r.stop(),400)}
   r.onerror=()=>no(Error('O navegador não conseguiu transcrever o áudio.'))
   r.onend=()=>{track.stop();result?ok((ended?'':'[trecho parcial] ')+result):no(Error('Nenhuma fala reconhecida.'))}
   r.start(track)
  })
  return text+'\nTranscrição automática, confira com a gravação.\n'+words
 }finally{await ac.close()}
}
export async function extract(file,transcribe=false){
 const name=file.name,ext=name.split('.').pop().toLowerCase()
 if(!file.size||file.size>12582912)throw Error('Use arquivos de até 12 MB, com conteúdo.')
 let text='',tables=[],partial=false
 const buffer=await file.arrayBuffer(),bytes=new Uint8Array(buffer)
 if(ext==='pdf'){
  const {pdf,worker}=await warmReader(),doc=await pdf.getDocument({data:bytes,worker,isEvalSupported:false}).promise
  try{
   for(let i=1;i<=doc.numPages;i++){
    if(i>100||text.length>64000){partial=true;break}
    const page=await doc.getPage(i),data=await page.getTextContent()
    const s=data.items.map(x=>x.str+(x.hasEOL?'\n':' ')).join('').trim()
    if(s)text+='\nPágina '+i+'\n'+s;else partial=true
    page.cleanup()
   }
  }finally{await doc.destroy()}
 }else if(['docx','pptx','odt'].includes(ext))text=documentText(bytes)
 else if(ext==='xlsx'){
  unpack(bytes,true)
  const lib=await loadLib('ExcelJS'),wb=new lib.Workbook()
  await wb.xlsx.load(buffer,{ignoreNodes:['drawing','picture','conditionalFormatting','dataValidations']})
  let count=0
  wb.eachSheet(sheet=>{
   if(sheet.state!=='visible')return
   const rows=[]
   sheet.eachRow(row=>{
    if(row.hidden)return
    const cells=[]
    row.eachCell((c,col)=>{
     if(++count>250000||col>500)throw Error('Reduza o tamanho da tabela.')
     const v=c.value
     cells[col-1]=v instanceof Date?v.toISOString().slice(0,10):v?.formula||v?.sharedFormula?v.result??'[sem resultado]':c.text
    })
    if(cells.length)rows.push(Array.from(cells,x=>x??''))
   })
   if(rows.length)tables.push({title:sheet.name,rows})
  })
 }else if(/^(csv|tsv)$/.test(ext))tables=[{title:name,rows:csv(await file.text())}]
 else if(/^(txt|md|json|vtt|srt)$/.test(ext))text=await file.text()
 else if(/^(mp3|m4a|aac|wav|ogg|webm|flac|opus)$/.test(ext)||file.type.startsWith('audio/'))text=await audioFile(buffer,transcribe)
 else throw Error('Formato não compatível. Use PDF, Office moderno, texto ou áudio.')
 if(tables.length){
  const per=Math.floor(58000/tables.length)
  text=tables.map(t=>{const s=summarize(t);if(s.length>per||t.rows.length>1501||t.rows.some(r=>r.length>70))partial=true;return s.slice(0,per)}).join('\n\n')
 }
 if(!text.trim())throw Error('Sem texto legível. Para uma página digitalizada, use o anexo de foto.')
 return {name,text:text.slice(0,58000),partial:partial||text.length>58000,tables,file}
}
