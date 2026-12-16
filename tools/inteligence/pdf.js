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
export async function generate(tokens,sheet,lang){
 const {PDFDocument,rgb}=window.PDFLib,doc=await PDFDocument.create()
 doc.registerFontkit(window.fontkit)
 const [normal,bold]=await Promise.all([regular,strong].map(data=>doc.embedFont(data,{subset:true,features:{liga:false}})))
 const L=dict[sheet?.lang||lang]||dict['pt-BR']
 const W=595.28,H=841.89,M=43,B=H-55,A=W-2*M
 const ink=rgb(.085,.16,.18),muted=rgb(.28,.38,.4),green=rgb(.01,.38,.28),light=rgb(.925,.963,.945),line=rgb(.69,.76,.75),grid=rgb(.79,.84,.83),white=rgb(1,1,1)
 const title=sheet?.title||plain(tokens.find(t=>t.type==='heading')?.tokens)||L[7]
 doc.setTitle(title);doc.setCreator('Integro Intelligence')
 let page,y
 const measure=(s,size,font=normal)=>font.widthOfTextAtSize(s,size)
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
    else for(const ch of part){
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
 function text(s,x,top,size=11,font=normal,color=ink){
  if(s)page.drawText(tidy(s),{x,y:H-top-size,size,font,color})
 }
 function right(s,x,top,size,font=normal,c=muted){text(s,x-measure(s,size,font),top,size,font,c)}
 function fresh(){
  page=doc.addPage([W,H]);y=32
  rect(M,y+1,4,12,green)
  text('Integro Intelligence',M+10,y,10,bold,green)
  const label=sheet?L[0]+'   /   '+sheet.spec.grade:L[7]
  const tags=wrap(label,315,9,bold)
  for(const tag of tags){right(tag,W-M,y+1,9,bold,green);y+=13}
  rule(M,y+9,W-M,y+9,green,1.1)
  y+=22
 }
 const need=h=>{if(y+h>B)fresh()}
 function block(s,size=11,font=normal,color=ink,gap=8,indent=0,keep=0){
  const lines=wrap(s,A-indent,size,font),dy=size*1.43
  need(Math.min(2,lines.length)*dy+keep)
  for(const l of lines){need(dy);text(l,M+indent,y,size,font,color);y+=dy}
  y+=gap
 }
 function field(label,x,w,top){
  text(label,x,top,9,bold,muted)
  rule(x+measure(label,9,bold)+7,top+11,x+w,top+11,muted)
 }
 function renderSheet(s){
  block(s.title,19,bold,ink,12)
  field(L[6],M,A,y)
  y+=25
  field(L[1],M,A*.50,y);field(L[2],M+A*.53,A*.20,y);field(L[3],M+A*.76,A*.24,y)
  y+=26
  const intro=wrap(s.intro,A-24,10.5)
  rect(M,y,A,intro.length*15+17,light);rect(M,y,3,intro.length*15+17,green)
  y+=7
  for(const l of intro){text(l,M+12,y,10.5,normal,ink);y+=15}
  y+=25
  for(const [i,item] of s.items.entries()){
   const X=M+31,width=A-31
   const lines=wrap(item.prompt,width,11.25)
   const answers=item.choices.map((c,j)=>wrap(String.fromCharCode(65+j)+')  '+c,width-21,10.5))
   const dy=16
   const rows=answers.reduce((n,row)=>n+row.length*15+6,0)
   const total=lines.length*dy+12+(item.space==='choice'?rows:item.space==='math'?185:91)+18
   if(total<B-85)need(total)
   else need(lines.length*dy+38)
   rect(M,y,22,21,green)
   const n=String(i+1).padStart(2,'0')
   text(n,M+(22-measure(n,10,bold))/2,y+3,10,bold,white)
   y+=1
   for(const l of lines){need(dy);text(l,X,y,11.25);y+=dy}
   y+=9
   if(item.space==='choice'){
    for(const a of answers){
     need(a.length*15+6)
     page.drawCircle({x:X+5,y:H-y-7,size:4.4,borderWidth:.8,borderColor:muted})
     for(const l of a){text(l,X+18,y,10.5);y+=15}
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
     let part=Math.min(29,count),height=part*13+13
     if(y+height+(h?28:0)>B){fresh();if(!h)row(data[0],true,0)}
     rect(M,y,A,height,h?green:idx%2?light:white)
     let x=M
     for(const [i,c] of cells.entries()){
      for(const [r,line] of c.splice(0,part).entries())text(line,x+7,y+5+r*13,9.5,font,h?white:ink)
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
 if(sheet)renderSheet(sheet);else render(tokens)
 const pages=doc.getPages()
 for(let i=0;i<pages.length;i++){
  page=pages[i];rule(M,H-42,W-M,H-42)
  const caption=wrap(title,A-80,8.5)[0]
  text(caption,M,H-33,8.5,normal,muted);right((i+1)+' / '+pages.length,W-M,H-33,9,bold,green)
 }
 return await doc.save()
}
