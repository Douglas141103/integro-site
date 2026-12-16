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
 const {PDFDocument,rgb}=window.PDFLib,doc=await PDFDocument.create()
 doc.registerFontkit(window.fontkit)
 const [normal,bold]=await Promise.all([regular,strong].map(data=>doc.embedFont(data,{subset:true,features:{liga:false}})))
 const L=dict[sheet?.lang||lang]||dict['pt-BR']
 const W=595.28,H=841.89,M=43,B=H-55,A=W-2*M
 const ink=rgb(.085,.16,.18),muted=rgb(.28,.38,.4),green=meta?.color==="blue"?rgb(.08,.31,.54):meta?.color==="mono"?rgb(.1,.1,.1):rgb(.01,.38,.28),light=meta?.color==="blue"?rgb(.93,.96,.99):meta?.color==="mono"?rgb(.95,.95,.95):rgb(.925,.963,.945),line=rgb(.69,.76,.75),grid=rgb(.79,.84,.83),white=rgb(1,1,1)
 const title=sheet?.title||plain(tokens.find(t=>t.type==='heading')?.tokens)||L[7]
 doc.setTitle(title);doc.setCreator('Integro Intelligence')
 let page,y
 for(const item of items)if(item.png)item.img=await doc.embedPng(item.png)
 const data=image&&Uint8Array.from(atob(image),c=>c.charCodeAt(0))
 const photo=image?(image.startsWith('iVBOR')?await doc.embedPng(data):await doc.embedJpg(data)):null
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
  rect(M,y+1,4,12,green)
  const head=meta?.header||'Integro Intelligence',rows=wrap(head,312,10,bold)
  for(const [i,row] of rows.entries())text(row,M+10,y+i*13,10,bold,green)
  const headBottom=y+rows.length*13
  const label=sheet?L[0]+'   /   '+sheet.spec.grade:(meta?.grade||L[7])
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
  const lines=wrap(s,A-indent,size,font),dy=size*1.55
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
 let photoShown=false
 function illustration(){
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
  block(s.title,19,bold,ink,12)
  field(L[6],M,A,y)
  y+=25
  field(L[1],M,A*.50,y);field(L[2],M+A*.53,A*.20,y);field(L[3],M+A*.76,A*.24,y)
  y+=26
  const intro=wrap(s.intro,A-24,10.5)
  const ih=intro.reduce((n,l)=>n+16+pad(l,10.5),17)
  rect(M,y,A,ih,light);rect(M,y,3,ih,green)
  y+=7
  for(const l of intro){const p=pad(l,10.5);text(l,M+12,y+p/2,10.5,normal,ink);y+=16+p}
  y+=25;illustration()
  for(const [i,item] of s.items.entries()){
   const X=M+31,width=A-31
   const lines=wrap(item.prompt,width,11.25)
   const answers=item.choices.map((c,j)=>wrap(String.fromCharCode(65+j)+')  '+c,width-21,10.5))
   const dy=18
   const rows=answers.reduce((n,row)=>n+row.reduce((n,l)=>n+15+pad(l,10.5),6),0)
   const total=lines.reduce((n,l)=>n+dy+pad(l,11.25),12)+(item.space==='choice'?rows:item.space==='math'?185:91)+18
   if(total<B-85)need(total)
   else need(lines.length*dy+38)
   rect(M,y,22,21,green)
   const n=String(i+1).padStart(2,'0')
   text(n,M+(22-measure(n,10,bold))/2,y+3,10,bold,white)
   y+=1
   for(const l of lines){const p=pad(l,11.25);need(dy+p);text(l,X,y+p/2,11.25);y+=dy+p}
   y+=9
   if(item.space==='choice'){
    for(const a of answers){
     need(a.reduce((n,l)=>n+15+pad(l,10.5),6))
     page.drawCircle({x:X+5,y:H-y-7,size:4.4,borderWidth:.8,borderColor:muted})
     for(const l of a){const p=pad(l,10.5);text(l,X+18,y+p/2,10.5);y+=15+p}
     y+=6
    }
   }else if(item.space==='math'){
    need(185);text(L[4],X,y,8.5,bold,green);y+=16
    const step=width/34
    for(let c=0;c<=34;c++)rule(X+c*step,y,X+c*step,y+step*8,grid,.45)
    for(let r=0;r<=8;r++)rule(X,y+r*step,X+width,y+r*step,grid,.45)
    y+=step*8+8
    field(L[5],X,width,y)
    y+=31;rule(X,y,X+width,y);y+=10
   }else{
    need(90)
    for(let k=1;k<=4;k++){y+=21;rule(X,y,X+width,y)}
    y+=8
   }
   y+=17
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
   if(t.type==='heading'){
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
   else if(t.type!=='html'&&t.text)block(t.tokens?plain(t.tokens):t.text,11,normal,ink,10,indent)
  }
 }
 fresh()
 if(sheet)renderSheet(sheet);else{if(tokens[0]?.type!=='heading')illustration();render(tokens)}
 const pages=doc.getPages()
 for(let i=0;i<pages.length;i++){
  page=pages[i];rule(M,H-42,W-M,H-42)
  const caption=wrap(meta?.footer||title,A-80,8.5)[0]
  text(caption,M,H-33,8.5,normal,muted);right((i+1)+' / '+pages.length,W-M,H-33,9,bold,green)
 }
 return await doc.save()
}
