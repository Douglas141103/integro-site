import {flowPdf} from './flowPdf.js'
import {useFlow,profileOf} from './styleFlow.js'
import {patternPages} from './pdfPattern.mjs'
import regular from './fonts/400Regular.ttf'
import strong from './fonts/700Bold.ttf'
const dict={
 'pt-BR':['Atividade','Nome','Turma','Data','Cálculos','Resposta','Escola','Documento'],
 es:['Actividad','Nombre','Clase','Fecha','Cálculos','Respuesta','Escuela','Documento'],
 de:['Arbeitsblatt','Name','Klasse','Datum','Rechenweg','Antwort','Schule','Dokument'],
 en:['Worksheet','Name','Class','Date','Calculations','Answer','School','Document']
}
function tidy(s){
 return String(s||'').normalize('NFC').replace(/[\u0000-\u0009\u000b-\u001f]/g,' ').replace(/\\(?:frac|dfrac)\{([^{}]+)\}\{([^{}]+)\}/g,'($1)/($2)').replace(/\\times\b/g,'×').replace(/\\div\b/g,'÷').replace(/\\sqrt\{([^{}]*)\}/g,'√($1)').replace(/\\cdot\b/g,'·').replace(/\\(?:\(|\)|\[|\])/g,'').replace(/\^2\b/g,'²').replace(/\^3\b/g,'³')
}
const plain=t=>(t||[]).map(o=>o.type==='br'||/^<br\s*\/?>$/i.test(o.raw)?'\n':o.type==='html'?'':o.tokens?plain(o.tokens):o.text||'').join('')
export async function generate(tokens,sheet,lang,items=[],meta=null,image=null){
 const {PDFDocument,rgb}=globalThis.PDFLib,doc=await PDFDocument.create()
 doc.registerFontkit(globalThis.fontkit)
 const [normal,bold]=await Promise.all([regular,strong].map(data=>doc.embedFont(data,{subset:true,features:{liga:false}})))
 const L=dict[sheet?.lang||lang]||dict['pt-BR']
 let H=841.89
 const W=595.28,M=43,B=H-55,A=W-2*M
 const ink=rgb(.085,.16,.18),muted=rgb(.28,.38,.4),green=({plum:rgb(.42,.23,.51),teal:rgb(.015,.38,.44),amber:rgb(.54,.28,.065)})[meta?.color]|| (meta?.color==="blue"?rgb(.08,.31,.54):meta?.color==="mono"?rgb(.1,.1,.1):rgb(.01,.38,.28)),light=({plum:rgb(.96,.94,.98),teal:rgb(.92,.97,.98),amber:rgb(.995,.96,.90)})[meta?.color]|| (meta?.color==="blue"?rgb(.93,.96,.99):meta?.color==="mono"?rgb(.95,.95,.95):rgb(.925,.963,.945)),line=rgb(.69,.76,.75),grid=rgb(.79,.84,.83),white=rgb(1,1,1)
 const paper=sheet?.spec?.paper||meta?.paper
 const numbered=L[0]+(paper?' '+paper.number:'')
 const title=sheet?.title||plain(tokens.find(t=>t.type==='heading')?.tokens)||L[7]
 doc.setTitle(paper?numbered+' · '+title:title);doc.setCreator(paper?(paper.header?paper.school:''):'Integro Intelligence')
 let page,y
 for(const item of items)if(item.png)item.img=await doc.embedPng(item.png)
 const data=image&&Uint8Array.from(atob(image),c=>c.charCodeAt(0))
 const photo=image?(image.startsWith('iVBOR')?await doc.embedPng(data):await doc.embedJpg(data)):null
 const drawings=await Promise.all((meta?.drawings||[]).map(async d=>({...d,img:await (d.data.startsWith('/9j/')?doc.embedJpg(d.data):doc.embedPng(d.data))})))
 const fit=(img,x,top,width,height)=>{
  const scale=Math.min(width/img.width,height/img.height),w=img.width*scale,h=img.height*scale
  page.drawImage(img,{x:x+(width-w)/2,y:H-top-(height+h)/2,width:w,height:h})
 }
 function putArt(img,slot,pg){
  fit(img,slot.x*pg.w/1000,slot.y*pg.h/1000,slot.w*pg.w/1000,slot.h*pg.h/1000)
 }
 function supplement(list){
  let top=H
  for(const d of list){
   const height=Math.min(340,d.img.height*A/d.img.width)
   if(top+height>H-M){page=doc.addPage([W,H]);top=M}
   fit(d.img,M,top,A,height);top+=height+18
  }
 }
 const frags=s=>String(s).split(/(⟬II\d+⟭)/g).filter(Boolean)
 const itemFor=part=>items[Number(part.match(/^⟬II(\d+)⟭$/)?.[1])-1]
 const scale=(item,size)=>Math.min(size*.52,size*2.75/item.h,(A-16)/item.w)
 const measure=(s,size,font=normal)=>frags(s).reduce((n,part)=>{
  const f=itemFor(part)
  return n+(f?.img?scale(f,size)*f.w:font.widthOfTextAtSize(f?.raw||part,size))
 },0)
 function pad(s,size){
  let h=size*1.40
  for(const part of frags(s)){
   const f=itemFor(part)
   if(f?.img)h=Math.max(h,scale(f,size)*f.h+4)
  }
  return Math.max(0,h-size*1.40)
 }
 function wrap(s,w,size=11,font=normal){
  const lines=[]
  for(const para of tidy(s).split('\n')){
   let cur=''
   for(let part of para.trim().split(/\s+/)){
    if(!part)continue
    const next=cur?cur+' '+part:part
    if(measure(next,size,font)<=w){cur=next;continue}
    if(cur)lines.push(cur)
    cur=''
    if(measure(part,size,font)<=w)cur=part
    else for(const ch of part.match(/⟬II\d+⟭|./gu)||[]){
     if(cur&&measure(cur+ch,size,font)>w){lines.push(cur);cur=''}
     cur+=ch
    }
   }
   lines.push(cur)
  }
  return lines
 }
 function rule(x,y1,x2,y2,c=line,d=.65){
  page.drawLine({start:{x,y:H-y1},end:{x:x2,y:H-y2},thickness:d,color:c})
 }
 function rect(x,top,w,h,color){page.drawRectangle({x,y:H-top-h,width:w,height:h,color})}
 function text(s,x,top,size=11,font=normal,color=ink,maxWidth=A){
  for(const part of frags(tidy(s))){
   const f=itemFor(part)
   if(f?.img){
    const k=scale(f,size),width=Math.min(k*f.w,maxWidth),height=f.h*width/f.w
    page.drawImage(f.img,{x,y:H-top-size*.63-height/2,width,height})
    x+=width
   }else{
    const literal=f?.raw||part
    page.drawText(literal,{x,y:H-top-size,size,font,color})
    x+=font.widthOfTextAtSize(literal,size)
   }
  }
 }
 function right(s,x,top,size,font=normal,c=muted){text(s,x-measure(s,size,font),top,size,font,c)}
 function fresh(){
  page=doc.addPage([W,H]);y=32
  if(paper?.header===false){y=39;return}
  rect(M,y+1,4,12,green)
  const head=paper?.school||meta?.header||(sheet?L[6]:'Integro Intelligence'),rows=wrap(head,312,10,bold)
  for(const [i,row] of rows.entries())text(row,M+10,y+i*13,10,bold,green)
  const headBottom=y+rows.length*13
  const label=paper?numbered+'   /   '+(sheet?.spec.grade||meta?.grade||''):sheet?L[0]+'   /   '+sheet.spec.grade:(meta?.grade||L[7])
  const tags=wrap(label,172,9,bold)
  for(const tag of tags){right(tag,W-M,y+1,9,bold,green);y+=13}
  y=Math.max(y,headBottom)
  rule(M,y+9,W-M,y+9,green,1.1)
  y+=22
 }
 const need=h=>{if(y+h>B)fresh()}
 function block(s,size=11,font=normal,color=ink,gap=8,indent=0,keep=0){
  if(/\[\[(MATH|LINES)\]\]/.test(s)){
   const parts=s.split(/(\[\[(?:MATH|LINES)\]\])/g)
   for(const part of parts)if(part.startsWith('[[')){
    const math=part==='[[MATH]]',X=M+indent,w=A-indent
    if(math){
     need(150);text(L[4],X,y,9,bold,green);y+=17
     for(let c=0;c<=36;c++)rule(X+w*c/36,y,X+w*c/36,y+96,grid,.45)
     for(let r=0;r<=7;r++)rule(X,y+r*96/7,X+w,y+r*96/7,grid,.45)
     y+=106;field(L[5],X,w,y);y+=26
    }else{need(86);for(let i=0;i<4;i++){y+=19;rule(X,y,X+w,y)}y+=10}
   }else if(part.trim())block(part.trim(),size,font,color,gap,indent,keep)
   return
  }
  const lines=wrap(s,A-indent,size,font),dy=size*(meta?.type==='key'?1.47:1.55)
  need(Math.min(2,lines.length)*dy+keep)
  for(const l of lines){
   const f=itemFor(l.trim())
   if(f?.img){
    const k=Math.min(size*.68,(A-indent-12)/f.w,100/f.h),width=f.w*k,height=f.h*k
    need(height+14);y+=6
    page.drawImage(f.img,{x:M+indent+(A-indent-width)/2,y:H-y-height,width,height});y+=height+7
   }else{const p=pad(l,size);need(dy+p);text(l,M+indent,y+p/2,size,font,color,A-indent);y+=dy+p}
  }
  y+=gap
 }
 function field(label,x,w,top){
  text(label,x,top,9,bold,muted)
  rule(x+measure(label,9,bold)+7,top+11,x+w,top+11,muted)
 }
 const attached=meta?.figureVersion===1&&meta.type!=='key'
 let photoShown=false,drawn=false
 function illustration(){
  if(!attached&&!drawn)for(const d of drawings){
   const h=Math.min(d.kind==='map'||d.kind==='aegean'?247:171,d.img.height*A/d.img.width)
   need(h+17);fit(d.img,M,y,A,h);y+=h+14
  }
  drawn=true
  if(!photo||photoShown)return
  photoShown=true
  const k=Math.min(220/photo.width,126/photo.height),width=k*photo.width,height=k*photo.height
  const rows=meta?.caption?wrap(meta.caption,A-40,9):[]
  need(height+rows.length*13+24)
  page.drawImage(photo,{x:M+(A-width)/2,y:H-y-height,width,height})
  y+=height+4
  for(const row of rows){text(row,M+(A-measure(row,9))/2,y,9,normal,muted);y+=13}
  y+=13
 }
 function renderSheet(s){
  block(paper&&!paper.header?numbered+' · '+s.title:s.title,18,bold,ink,12)
  if(paper?.header!==false){
   field(L[1],M,A*.50,y);field(L[2],M+A*.53,A*.20,y);field(L[3],M+A*.76,A*.24,y)
   y+=26
  }
  const intro=wrap(s.intro,A-24,10.5)
  const ih=intro.reduce((n,l)=>n+16+pad(l,10.5),17)
  rect(M,y,A,ih,light);rect(M,y,3,ih,green)
  y+=7
  for(const l of intro){const p=pad(l,10.5);text(l,M+12,y+p/2,10.5,normal,ink,A-24);y+=16+p}
  y+=24;illustration()
  const pair=paper?.columns===2, gutter=22, column=pair?(A-gutter)/2:A
  const inset=pair?25:31, width=column-inset, size=pair?10.5:11.25, lineHeight=pair?15.5:18
  const gridCols=pair?18:34, step=width/gridCols, nRows=pair?6:7, gridHeight=nRows*step
  const rowTotal=ls=>ls.reduce((n,l)=>n+l.h,0)
  function layout(item,i){
   const parts=[]
   const lines=wrap(item.prompt,width,size)
   const linesOf=(records,sz,dy,indent,mark=false)=>records.map((l,j)=>{
    const p=pad(l,sz)
    return {h:dy+p,paint:(x,top)=>{
     if(mark&&!j)page.drawCircle({x:x+5,y:H-top-7-p/2,size:4,borderWidth:.8,borderColor:muted})
     text(l,x+indent,top+p/2,sz,normal,ink,width-indent)
    }}
   })
   parts.push(...linesOf(lines,size,lineHeight,0))
   parts[parts.length-1].h+=9
   if(item.space==='choice'){
    for(const [idx,answer] of item.choices.entries()){
     const rows=linesOf(wrap(String.fromCharCode(65+idx)+')  '+answer,width-19,10.25),10.25,15,18,true)
     rows[rows.length-1].h+=5;parts.push(...rows)
    }
   }else if(item.space==='math'){
    parts.push({h:16+gridHeight+8+38,paint:(x,top)=>{
     text(L[4],x,top,8.5,bold,green)
     const start=top+16
     for(let c=0;c<=gridCols;c++)rule(x+c*step,start,x+c*step,start+gridHeight,grid,.45)
     for(let r=0;r<=nRows;r++)rule(x,start+r*step,x+width,start+r*step,grid,.45)
     const end=start+gridHeight+8
     field(L[5],x,width,end)
     rule(x,end+31,x+width,end+31)
    }})
   }else{
    parts.push({h:90,paint:(x,top)=>{
     for(let k=1;k<=4;k++)rule(x,top+k*21,x+width,top+k*21)
    }})
   }
   if(attached){
    const pics=drawings.filter(d=>(d.before||1)===i+1)
    const max=Math.max(88,Math.min(pics.some(d=>d.printMap)?450:pair?205:265,(B-118-rowTotal(parts))/Math.max(1,pics.length)-12))
    const rows=pics.map(({img})=>{
     const h=Math.min(max,img.height*width/img.width)
     return {h:h+10,paint:(x,top)=>fit(img,x,top,width,h)}
    })
    parts.unshift(...rows)
   }
   return {i,parts,height:rowTotal(parts)+1}
  }
  const tasks=s.items.map(layout),gap=pair?12:16
  let start=y,col=0,left=M,firstPage=true
  function resume(){
   if(pair&&!col){col=1;left=M+column+gutter;y=start}
   else{fresh();start=y;col=0;left=M}
  }
  function draw(task){
   const n=String(task.i+1).padStart(2,'0'),badge=pair?19:22
   rect(left,y,badge,badge,green)
   text(n,left+(badge-measure(n,9.5,bold))/2,y+(pair?2:3),9.5,bold,white)
   y++
   for(const row of task.parts){
    if(y+row.h>B+.01)resume()
    row.paint(left+inset,y);y+=row.h
   }
  }
  // Keep a question and its answer space together. Balance the last two columns.
  function fits(from,limit){
   let end=from,total=0
   while(end<tasks.length){
    const next=total+(end>from?gap:0)+tasks[end].height
    if(next>limit)break
    total=next;end++
   }
   return end
  }
  const used=(a,b)=>tasks.slice(a,b).reduce((t,v)=>t+gap+v.height,-gap)
  let n=0
  while(n<tasks.length){
   const cap=B-start
   let middle=fits(n,cap),end=pair?fits(middle,cap):middle
   if(middle===n){
    if(firstPage&&tasks[n].height>B-115&&start<240){firstPage=false}
    if(firstPage){firstPage=false;fresh();start=y;col=0;left=M;continue}
    draw(tasks[n++])
   }else{
    if(pair&&end===tasks.length&&end-n>1){
     let best=Infinity
     for(let k=n+1;k<end;k++){
      const a=used(n,k),b=used(k,end)
      if(Math.max(a,b)<=cap&&Math.abs(a-b)<=best){best=Math.abs(a-b);middle=k}
     }
    }
    for(let j=n;j<end;j++){
     if(j===middle)resume()
     else if(j!==n)y+=gap
     draw(tasks[j])
    }
    if(pair&&end>middle)rule(M+A/2,start,M+A/2,start+Math.max(used(n,middle),used(middle,end)),line,.55)
    n=end
   }
   if(n<tasks.length){firstPage=false;fresh();start=y;col=0;left=M}
  }
 }
 function table(t){
  const data=[t.header,...t.rows].map(row=>row.map(cell=>plain(cell.tokens)))
  const blocks=Math.max(1,Math.ceil((t.header.length-1)/4))
  for(let k=0;k<blocks;k++){
   const columns=Array.from({length:t.header.length},(_,i)=>i).filter(i=>i===0||i>=k*4+1&&i<=k*4+4)
   if(columns.length===1&&k)continue
   const weights=columns.map(j=>Math.max(8,Math.min(45,Math.max(...data.map(row=>(row[j]||'').length)))))
   const widths=weights.map(v=>A*v/weights.reduce((a,b)=>a+b))
   function row(values,h,idx){
    const font=h?bold:normal
    let cells=columns.map((j,i)=>wrap(values[j],widths[i]-14,9.5,font))
    let count=Math.max(...cells.map(c=>c.length))
    while(count){
     const step=Math.max(14,...cells.flat().map(l=>pad(l,9.5)+14))
     let part=Math.min(Math.floor((B-200)/step),count),height=part*step+13
     if(y+height+(h?28:0)>B){fresh();if(!h)row(data[0],true,0)}
     rect(M,y,A,height,h?green:idx%2?light:white)
     let x=M
     for(const [i,c] of cells.entries()){
      for(const [r,line] of c.splice(0,part).entries())text(line,x+7,y+5+r*step+(step-14)/2,9.5,font,h?white:ink,widths[i]-14)
      x+=widths[i]
     }
     y+=height;count-=part
    }
   }
   data.forEach((r,i)=>row(r,!i,i));y+=14
  }
 }
 function render(tokens,indent=0){
  for(const t of tokens){
   const tag=attached&&t.type==='paragraph'&&t.text?.trim().match(/^\[\[FIG([1-4])\]\]$/)
   if(tag&&drawings[tag[1]-1]){
    const {img,printMap}=drawings[tag[1]-1],h=Math.min(printMap?422:267,img.height*A/img.width)
    need(h+98);fit(img,M,y,A,h);y+=h+12
   }else if(t.type==='heading'){
    const size=t.depth===1?21:t.depth===2?15:12.5
    if(y>80)y+=5
    block(plain(t.tokens),size,bold,t.depth===1?ink:green,10,indent,34)
    illustration()
   }else if(t.type==='list'){
    for(const [i,it] of t.items.entries()){
     const label=t.ordered?String(Number(t.start)+i)+'.':'•'
     need(25);text(label,M+indent,y,11,bold,green)
     render(it.tokens,indent+22)
    }
   }else if(t.type==='table')table(t)
   else if(t.type==='blockquote')render(t.tokens,indent+13)
   else if(t.type==='hr'){need(20);rule(M,y,W-M,y);y+=16}
   else if(t.type!=='html'&&t.text)block(t.tokens?plain(t.tokens):t.text,11,normal,ink,meta?.type==='key'?6:10,indent)
  }
 }
 async function measuredPrint(v){
  const black=rgb(.025,.025,.025),gray=rgb(.26,.26,.26),lightLine=rgb(.55,.55,.55)
  let seq=0,field=0,index=0
  const imgs=await Promise.all(meta.backgrounds.map(data=>doc.embedJpg(data)))
  const calc={en:'Calculations',es:'Cálculos',de:'Rechenweg'}[lang]||'Cálculos'
  const reply={en:'Answer',es:'Respuesta',de:'Antwort'}[lang]||'Resposta'
  function fieldText(s,b,pg){
   if(!s)return
   const w=b.w*pg.w/1000-5,h=b.h*pg.h/1000
   const font=b.k==='title'||b.k==='text'&&field<=3?bold:normal
   for(let size=b.k==='title'?14:b.k==='school'?10:10.5;size>=7;size-=.25){
    const lines=wrap(s,w,size,font),height=lines.reduce((acc,l)=>acc+size*1.22+pad(l,size),0)
    if(height>h+1)continue
    let top=b.y*pg.h/1000+(h-height)/2
    for(const l of lines){
     const gap=pad(l,size)
     text(l,b.x*pg.w/1000+2.5+(b.k==='school'?0:Math.max(0,(w-measure(l,size,font))/2)),top+gap/2,size,font,black,w)
     top+=size*1.22+gap
    }
    return
   }
   throw Error('fieldOverflow')
  }
  function exercise(t,n,x,y,w,limit){
   const s=n+'. '+t.prompt+t.choices.map((c,j)=>'\n'+String.fromCharCode(97+j)+') '+c).join('')
   const math=t.space==='math',choice=t.choices.length>0
   for(let size=10.5;size>=8.5;size-=.5){
    const lines=wrap(s,w,size)
    const height=lines.reduce((a,l)=>a+1.32*size+pad(l,size),0)
    if(height>limit-y-(choice?6:27))continue
    let top=y
    for(const l of lines){
     const gap=pad(l,size)
     text(l,x,top+gap/2,size,normal,black,w)
     top+=1.32*size+gap
    }
    if(choice)return true
    if(math&&limit-top>=66){
     const start=top+8,bottom=limit-22
     page.drawRectangle({x,y:H-bottom,width:w,height:bottom-start,borderColor:gray,borderWidth:.5})
     rect(x+7,start-4,measure(calc,8)+7,9,white)
     text(calc,x+10,start-5,8,normal,gray)
     text(reply,x,limit-13,9,normal,black)
     rule(x+measure(reply,9)+6,limit-3,x+w,limit-3,gray,.5)
    }else{
     for(let z=top+18;z<limit;z+=19)rule(x,z,x+w,z,lightLine,.5)
    }
    return true
   }
   return false
  }
  while(seq<sheet.items.length){
   const before=seq,src=Math.min(index,v.pages.length-1),pg=v.pages[src]
   H=pg.h;page=doc.addPage([pg.w,H])
   if(index<v.pages.length||src>0)page.drawImage(imgs[src],{x:0,y:0,width:pg.w,height:H})
   if(!index){
    if(!paper.header)rect(0,0,pg.w,pg.header*H/1000,white)
    for(const b of pg.boxes){
     if(b.k==='title')fieldText(title+(paper.number>1?' · '+paper.number:''),b,pg)
     if(b.k==='school'&&paper.header)fieldText(paper.school,b,pg)
     if(b.k==='text')fieldText(meta.fills?.[field++],b,pg)
    }
   }
   const boxes=pg.boxes.filter(b=>b.k==='item')
   const left=boxes.filter(b=>b.x<440),right=boxes.filter(b=>b.x>=440)
   if(!left.length||!right.length)throw Error('layout')
   const start=index&&!src?36:Math.min(...boxes.map(b=>b.y))*H/1000
   const end=Math.min(H-(index?56:31),Math.max(...boxes.map(b=>b.y+b.h+5))*H/1000)
   const mid=((left[0].x+left[0].w)+right[0].x)*pg.w/2000
   rule(mid,start,mid,end,black,.6)
   const remaining=sheet.items.length-seq,full=remaining>=boxes.length
   const counts=full?[left.length,right.length]:[Math.ceil(remaining/2),Math.floor(remaining/2)]
   for(const [c,col] of [left,right].entries()){
    const x=col[0].x*pg.w/1000,w=col[0].w*pg.w/1000
    let y=start
    for(let r=0;r<counts[c]&&seq<sheet.items.length;r++){
     const original=full&&index===0&&col.length===counts[c]
     const bottom=original&&r+1<col.length?col[r+1].y*H/1000:start+(end-start)*(r+1)/counts[c]
     if(!exercise(sheet.items[seq],seq+1,x,y,w,bottom-10)){
      if(!exercise(sheet.items[seq],seq+1,x,y,w,end-10))break
      seq++;break
     }
     seq++;y=bottom
    }
   }
   if(seq===before)throw Error('fieldOverflow')
   index++
  }
  H=841.89
  if(photo){
   page=doc.addPage([W,H])
   const scale=Math.min(A/photo.width,560/photo.height)
   page.drawImage(photo,{x:(W-photo.width*scale)/2,y:H-M-photo.height*scale,width:photo.width*scale,height:photo.height*scale})
   if(meta.caption)fieldText(meta.caption,{x:60,y:760,w:880,h:150},{w:W,h:H})
  }
 }
 async function fillMappedPages(v){
  if(meta.backgrounds?.length!==v.pages.length)throw Error('layout')
  const black=rgb(0,0,0),extra=[]
  // Resolve native typography to the embedded Inter faces or a PDF standard
  // metric-compatible serif / sans / fixed-width face. Unicode stays embedded.
  const faces=new Map(),assigned=new Map()
  for(const pg of v.pages)for(const b of pg.boxes){
   if(!b.face)continue
   const [name,,heavy,slant]=b.face
   if(!slant&&/Inter/i.test(name))continue
   const family=/Times|Cambria|Garamond|Baskerville|Georgia|Palatino|^serif/i.test(name)?'Times':/Courier|mono|consolas/i.test(name)?'Courier':'Helvetica'
   const suffix=family==='Times'?(heavy?(slant?'BoldItalic':'Bold'):(slant?'Italic':'Roman')):(heavy?'Bold':'')+(slant?'Oblique':'')
   const id=family+(suffix?'-'+suffix:'')
   if(!faces.has(id))faces.set(id,await doc.embedFont(id))
   assigned.set(b,faces.get(id))
  }
  function fontFor(b,s,fat=false){
   const font=assigned.get(b)
   if(font)try{font.encodeText(s.replace(/\n/g,' '));return font}catch{}
   return b.face?b.face[2]?bold:normal:fat?bold:normal
  }
  const nominal=(b,fallback)=>Math.min(22,Math.max(8,b.face?.[1]||fallback))
  const aligned=(b,s,w,size,font,center=false)=>{
   const spare=Math.max(0,w-measure(s,size,font))
   return b.face?.[4]==='right'?spare:b.face?.[4]==='center'||!b.face&&center?spare/2:0
  }
  let task=0,field=0
  const prompt=(it,i)=>(i+1)+') '+it.prompt+it.choices.map((c,j)=>'\n'+String.fromCharCode(65+j)+') '+c).join('')
  // Place the whole group in a dry run. When a picture or column interrupts
  // a question, the following region receives only the remaining complete lines.
  const placements=new Map()
  if(v.structured&&sheet){
   const groups=[]
   let chain
   for(const pg of v.pages)for(const b of pg.boxes){
    if(b.follow&&chain)chain.push({pg,b})
    else{
     chain=b.k==='item'?[{pg,b}]:null
     if(chain)groups.push(chain)
    }
   }
   for(const [n,slots] of groups.entries()){
    const it=sheet.items[n]
    if(!it)break
    const firstBox=slots[0].b
    const initial=firstBox.face?.[5]?prompt(it,n).toUpperCase():prompt(it,n),font=fontFor(firstBox,initial)
    const width=Math.min(...slots.map(({pg,b})=>pg.w*b.w/1000-2.4))
    let done=false
    for(const compact of [false,true]){
     if(done||compact&&!it.choices.length)break
     const str=compact?initial.replace(/\n/g,'  '):initial
     for(let size=nominal(firstBox,10.5);size>=8;size-=.25){
      const lines=wrap(str,width,size,font),trial=[]
      const fullHeight=lines.reduce((h,line)=>h+size*1.22+pad(line,size),.4)-size*.08
      const fits=slots.find(({pg,b})=>fullHeight<=pg.h*b.h/1000+.2)
      if(!fits&&slots.length>1&&size>8.5&&slots.some(({pg,b})=>pg.h*b.h/1000>fullHeight*.77))continue
      let offset=0
      for(const {pg,b} of (fits?[fits]:slots)){
       const limit=pg.h*b.h/1000
       let top=.4
       while(offset<lines.length){
        const line=lines[offset],gap=pad(line,size)
        if(top+size*1.14+gap>limit+.2)break
        trial.push({b,top:top+gap/2,line,size,font})
        top+=size*1.22+gap;offset++
       }
      }
      if(offset!==lines.length)continue
      for(const {b} of slots)placements.set(b,[])
      for(const line of trial){
       placements.get(line.b).push(line)
      }
      done=true;break
     }
    }
    if(!done)placements.set(slots[0].b,null)
   }
  }
  function place(s,box,pg){
   const inset=box.k==='school'?5:1.2
   const x=box.x*pg.w/1000+inset,y=box.y*pg.h/1000+1,w=box.w*pg.w/1000-inset-1.2,h=box.h*pg.h/1000-2
   const subtitle=v.structured&&box.k==='text'&&/^Subtítulo/.test(box.label)
   if(box.face?.[5])s=s.toUpperCase()
   const heading=box.k==='title'||subtitle,font=fontFor(box,s,heading)
   for(let size=nominal(box,subtitle?10:heading?16:v.structured?10.5:11.5);size>=8;size-=.25){
    const lines=wrap(s,w,size,font)
    const step=size*1.25
    if(lines.reduce((acc,line)=>acc+step+pad(line,size),0)-size*.18>h+(v.structured?.8:0))continue
    let top=y
    for(const line of lines){
     const gap=pad(line,size)
     text(line,x+aligned(box,line,w,size,font,heading),top+gap/2,size,font,black,w)
     top+=step+gap
    }
    return
   }
   const n=extra.push(s)
   if(h>=7&&w>=13)text('['+n+']',x,y,8,bold,black,w)
  }
  for(const [idx,pg] of v.pages.entries()){
   const bg=await doc.embedJpg(meta.backgrounds[idx])
   H=pg.h
   page=doc.addPage([pg.w,pg.h])
   page.drawImage(bg,{x:0,y:0,width:pg.w,height:pg.h})
   if(paper&&!paper.header&&pg.header)rect(0,0,pg.w,pg.h*pg.header/1000,white)
   for(const d of drawings)if(d.slot?.page===idx)putArt(d.img,d.slot,pg)
   if(photo&&meta.photoSlot?.page===idx)putArt(photo,meta.photoSlot,pg)
   for(const b of pg.boxes){
    let value=''
    if(b.k==='title')value=title+(paper?.number>1?' · '+paper.number:'')
    if(b.k==='school'&&paper?.header!==false)value=paper?.school||meta.header||(v.structured?'':'____________________')
    if(b.k==='text')value=meta.fills?.[field++]||''
    if(placements.get(b)){
     if(b.k==='item'&&b.lines&&sheet?.items[task]?.space==='lines'){
      for(let j=1;j<=b.lines;j++){
       const ty=(b.y+b.h+j*24)*pg.h/1000
       if(ty<pg.h*.96)rule(b.x*pg.w/1000,ty,(b.x+b.w)*pg.w/1000,ty,muted,.48)
      }
     }
     if(b.k==='item')task++
     const x=b.x*pg.w/1000+1.2
     for(const t of placements.get(b))text(t.line,x+aligned(b,t.line,b.w*pg.w/1000-2.4,t.size,t.font),b.y*pg.h/1000+t.top,t.size,t.font,black,b.w*pg.w/1000-2.4)
     continue
    }
    if(b.k==='item'&&sheet?.items[task])value=prompt(sheet.items[task],task++)
    if(value)place(value,b,pg)
   }
  }
  H=841.89
  while(sheet?.items[task])extra.push(prompt(sheet.items[task],task++))
  supplement(drawings.filter(d=>!d.slot))
  if(photo&&!meta.photoSlot){
   page=doc.addPage([W,H])
   const k=Math.min(A/photo.width,550/photo.height)
   page.drawImage(photo,{x:(W-photo.width*k)/2,y:H-M-photo.height*k,width:photo.width*k,height:photo.height*k})
   if(meta.caption)extra.push(meta.caption)
  }
  if(extra.length){
   page=doc.addPage([W,H]);let top=M
   for(const [i,value] of extra.entries()){
    const extraItem=sheet&&/^\d+\) /.test(value)
    const lines=wrap(extraItem?value:'['+(i+1)+'] '+value,A,12)
    if(extraItem&&top+lines.length*18+66>B&&top>M){page=doc.addPage([W,H]);top=M}
    for(const line of lines){
     const gap=pad(line,12)
     if(top+gap+20>B){page=doc.addPage([W,H]);top=M}
     text(line,M,top+gap/2,12,normal,black,A)
     top+=18+gap
    }
    if(extraItem&&!/\n[A-D]\) /.test(value)){
     for(let j=0;j<4&&top+24<B;j++){top+=21;rule(M,top,W-M,top,line,.5)}
    }
    top+=extraItem?28:20
   }
  }
 }
 if(useFlow(meta,sheet)){
  await flowPdf({doc,profile:profileOf(meta.visual),sheet,meta,paper,photo,drawings,normal,bold,wrap,measure,pad,fit,text,rule,rgb,L,select:(p,h)=>{page=p;H=h}})
  return await doc.save()
 }
 if(meta?.visual?.v===2&&meta.type!=='key'&&paper?.useSource!==false){
  if(meta.visual.measured&&sheet){await measuredPrint(meta.visual);supplement(drawings)}
  else await fillMappedPages(meta.visual)
  return await doc.save()
 }
 async function printPattern(v){
  const black=rgb(0,0,0),left=v.left,width=(v.frame?.[2]||W-24)-left-7,top=(v.frame?.[1]||24)+24
  function nextPage(){
   page=doc.addPage([W,H])
   if(v.frame){
    const [l,t,r,b,dash]=v.frame
    for(const [x,y,u,z] of [[l,t,r,t],[r,t,r,b],[r,b,l,b],[l,b,l,t]]){
     page.drawLine({start:{x,y:H-y},end:{x:u,y:H-z},thickness:1.9,color:black,...(dash?{dashArray:[6,2,1.6,2]}:{})})
    }
   }
   if(v.footer)single(v.footer.text,v.footer.x,v.footer.y,W-v.footer.x-30,11,normal,rgb(.28,.28,.28))
  }
  function single(value,x,baseline,w,size=12,font=normal,c=black){
   size=Math.min(size,size*w/Math.max(measure(value,size,font),1))
   text(value,x??(W-measure(value,size,font))/2,baseline-size,size,font,c,w)
  }
  const deferred=[]
  function content(value,x,baseline,w,bottom,reply){
   let size=12,lines,height
   for(;size>=9;size-=.5){
    lines=wrap(value,w,size)
    height=lines.reduce((sum,line)=>sum+size*(reply?1.82:1.36)+pad(line,size),0)
    if(height+(reply?size*1.4:0)<=bottom-baseline+size)break
   }
   if(size<9){
    // Never clip a long question or draw on the next worksheet cell.
    const ref='['+(deferred.push({value,reply}))+']'
    single(value.split(' ')[0]+' '+ref,x,baseline,w)
    return
   }
   let y=baseline-size
   for(const line of lines){
    const extra=pad(line,size)
    text(line,x,y+extra/2,size,normal,black,w)
    y+=size*(reply?1.82:1.36)+extra
   }
   if(reply)text('R:',x,y,size,normal,black)
  }
  for(const p of patternPages(v,sheet)){
   nextPage()
   if(p.head){
    const [x,y,w,h]=p.head.box
    page.drawImage(await doc.embedJpg(p.head.data),{x,y:H-y-h,width:w,height:h})
    if(p.head.field&&paper.school){
     const [a,b,c]=p.head.field
     single(paper.school,a,b-1,c,11)
    }
   }
   if(p.title)single(p.title,null,v.titleY,width,16,bold)
   if(p.grid){
    single(p.instruction,left,v.start,width)
    const {x,y}=v.grid
    for(const u of x)rule(u,y[0],u,y.at(-1),black,.6)
    for(const z of y)rule(x[0],z,x[2],z,black,.6)
    p.grid.forEach((row,i)=>row.forEach((value,j)=>{
     if(value)content(value,x[j]+5.5,y[i]+14.5,x[j+1]-x[j]-11,y[i+1]-10,false)
    }))
   }
   if(p.section)single(p.section,left,top,width)
   for(const q of p.blocks)content(q.text,left,q.y,width,q.bottom,q.response)
  }
  if(photo){
   nextPage()
   const k=Math.min(width/photo.width,510/photo.height)
   page.drawImage(photo,{x:(W-photo.width*k)/2,y:H-top-photo.height*k,width:photo.width*k,height:photo.height*k})
   if(meta.caption)content(meta.caption,left,top+photo.height*k+24,width,785,false)
  }
  for(const [i,q] of deferred.entries()){
   nextPage()
   let y=top
   for(const line of wrap('['+(i+1)+'] '+q.value,width,12)){
    const extra=pad(line,12)
    if(y+extra+20>(v.frame?.[3]||810)){nextPage();y=top}
    text(line,left,y-12+extra/2,12,normal,black,width)
    y+=17+extra
   }
   if(q.reply)text('R:',left,y-12,12,normal,black)
  }
 }
 if(sheet&&meta?.visual?.v===1&&paper?.useSource===true){
  await printPattern(meta.visual);supplement(drawings)
  return await doc.save()
 }
 fresh()
 if(sheet)renderSheet(sheet);else{if(tokens[0]?.type!=='heading')illustration();render(tokens)}
 const pages=doc.getPages()
 for(let i=0;i<pages.length;i++){
  page=pages[i];rule(M,H-42,W-M,H-42)
  const caption=wrap(meta?.footer||(paper?numbered+' · '+title:title),A-80,8.5)[0]
  text(caption,M,H-33,8.5,normal,muted);right((i+1)+' / '+pages.length,W-M,H-33,9,bold,green)
 }
 return await doc.save()
}
