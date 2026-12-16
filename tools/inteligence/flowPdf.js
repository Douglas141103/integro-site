import {numberLabel,optionLabel} from './styleFlow.js'

// First measure complete content groups. A normal group can only move as a
// whole. A group taller than an empty column may break between complete lines.
export function paginate(groups,first,rest,columns){
 const pages=[]
 let n=0
 while(n<groups.length){
  const limit=pages.length?rest:first
  const chunks=[]
  for(let col=0;col<columns&&n<groups.length;col++){
   const stack=[]
   let left=limit
   while(n<groups.length){
    const group=groups[n]
    if(group.h>left+.01){
     if(stack.length||group.h<=rest&&limit<rest)break
     let take=0,h=0
     for(const row of group.rows){
      if(h+row.h>left)break
      h+=row.h;take++
     }
     if(!take)throw Error('oversize')
     if(group.rows.length-take===1&&take>2){take--;h-=group.rows[take].h}
     stack.push({rows:group.rows.slice(0,take),h})
     groups[n]={rows:group.rows.slice(take),h:group.h-h}
     break
    }
    stack.push(group);n++;left-=group.h
   }
   chunks.push(stack)
  }
  if(n===groups.length&&columns===2){
   const last=chunks.flat()
   let total=last.reduce((n,g)=>n+g.h,0),left=0,best=Infinity,cut=-1
   for(let i=0;i<last.length-1;i++){
    left+=last[i].h
    const delta=Math.abs(2*left-total)
    if(left<=limit+.01&&total-left<=limit+.01&&best>delta){cut=i+1;best=delta}
   }
   if(cut>0)chunks.splice(0,2,last.slice(0,cut),last.slice(cut))
  }
  pages.push(chunks)
 }
 return pages
}

export async function flowPdf({doc,profile:s,sheet,meta,paper,photo,drawings,normal,bold,wrap,measure,pad,fit,text,rule,rgb,L,select}){
 const W=s.w,H=s.h,M=s.margin,width=W-2*M,pair=paper.columns===2
 const cw=pair?(width-s.gap)/2:width
 const fonts=new Map(),ink=rgb(.07,.09,.1),pencil=rgb(.4,.44,.45),grey=rgb(.74,.77,.77)
 const labels=({es:['Estudiante','Docente','Escuela'],de:['Name','Lehrkraft','Schule'],en:['Student','Teacher','School']})[sheet.lang]||['Estudante','Professor(a)','Escola']
 const nameL=labels[0],teacher=labels[1],school=labels[2]
 const color=hex=>/^([a-f0-9]{6})$/i.test(hex)?rgb(...hex.match(/../g).map(v=>parseInt(v,16)/255)):ink
 const family=async ([name,,heavy,slant])=>{
  if(!slant&&/Inter/i.test(name))return heavy?bold:normal
  const fam=/Times|Cambria|Garamond|Baskerville|Georgia|Palatino|^serif/i.test(name)?'Times':/Courier|mono|Consolas/i.test(name)?'Courier':'Helvetica'
  const suffix=fam==='Times'?(heavy?(slant?'BoldItalic':'Bold'):(slant?'Italic':'Roman')):(heavy?'Bold':'')+(slant?'Oblique':'')
  const id=fam+(suffix?'-'+suffix:'')
  if(!fonts.has(id))fonts.set(id,await doc.embedFont(id))
  return fonts.get(id)
 }
 const roles={}
 for(const role of ['base','heading','subtitle','question','choice']){
  const [name,pt,weight,italic,align,caps,tone]=s[role]
  roles[role]={name,pt,weight,italic,align,caps,tone:color(tone),font:await family(s[role])}
 }
 const rowsFor=(value,role='base',max=cw,opts={})=>{
  const f={...roles[role],...opts}
  const body=f.caps?value.toUpperCase():value
  let font=f.font
  try{font.encodeText(body.replace(/[\r\n]/g,''))}catch{font=f.weight?bold:normal}
  const size=f.pt
  return wrap(body,max,size,font).map(line=>{
   const space=pad(line,size),spare=Math.max(0,max-measure(line,size,font))
   const offset=f.align==='center'?spare/2:f.align==='right'?spare:0
   return {h:size*s.leading+space,paint:(x,y)=>text(line,x+offset,y+space/2,size,font,f.tone,max)}
  })
 }
 const total=rows=>rows.reduce((n,r)=>n+r.h,0)
 const blank=h=>({h,paint:()=>{}})
 const paint=(rows,x,y)=>{for(const row of rows){row.paint(x,y);y+=row.h}return y}
 const subject=sheet.subject&&sheet.lang==='pt-BR'?' de '+sheet.subject:''
 const descriptor=L[0]+subject
 const id=(descriptor+' '+paper.number+'   ·   '+sheet.spec.grade).trim()
 const heading=paper.header&&paper.school?paper.school:''
 const banner=rowsFor(heading||((s.head==='box'?descriptor.toUpperCase():descriptor)+' '+paper.number+'   ·   '+sheet.spec.grade),'subtitle',width-20,{pt:Math.max(10,Math.min(s.heading[1],14)),align:'center',weight:true,font:roles.heading.font})
 const headerH=paper.header?total(banner)+60:0
 const headTitle=rowsFor(sheet.title,'heading',width)
 const intro=sheet.intro?rowsFor(sheet.intro,'base',width,{align:'center',pt:Math.min(11,s.base[1])}):[]
 const top=s.top,first=top+headerH+(headerH?10:0)+total(headTitle)+total(intro)+17,other=top+23
 const end=H-M*.55-22,maxHeight=end-other
 const drawHeader=()=>{
  const field=(value,x,y,w)=>{
   const size=Math.min(11,s.base[1],w/Math.max(1,measure(value,1,normal))*.62)
   text(value,x,y,size,normal,ink,w)
   rule(x+measure(value,size,normal)+4,y+size+1,x+w,y+size+1,pencil,.55)
  }
  if(paper.header){
   const margin=M+8,net=width-16
   if(s.head==='box'){
    rule(M,top,M+width,top,pencil);rule(M,top,M,top+headerH,pencil);rule(W-M,top,W-M,top+headerH,pencil)
   }
   rule(M,top+headerH,W-M,top+headerH,pencil)
   let y=paint(banner,margin+2,top+5)+3
   field(nameL,margin,y,net*.70)
   field(L[3],margin+net*.73,y,net*.27)
   y+=16
   field(teacher,margin,y,net*.70)
   field(L[2],margin+net*.73,y,net*.27)
   y+=16
   if(heading){
    const label=wrap(id,net,9,bold)[0]
    text(label,margin+(net-measure(label,9,bold))/2,y,9,bold,ink,net)
   }else field(school,margin,y,net)
  }
  let y=paint(headTitle,M,top+headerH+(headerH?10:0))
  paint(intro,M,y+4)
 }
 const groups=[]
 function group(rows,gap=13){
  if(!rows.length)return
  const parts=[...rows,blank(gap)]
  groups.push({rows:parts,h:total(parts)})
 }
 const all=[...drawings]
 if(photo)all.push({img:photo,before:meta.photoBefore??1,kind:'photo',title:meta.caption||''})
 function visual(d,max){
  const caption=d.kind==='photo'&&d.title?rowsFor(d.title,'base',cw,{pt:9,align:'center'}):[]
  const h=Math.min(max,cw*d.img.height/d.img.width)
  return [{h,paint:(x,y)=>fit(d.img,x,y,cw,h)},...caption,blank(7)]
 }
 const visualRows=(n,other)=>{
  const pics=all.filter(d=>d.before===n)
  const maxH=Math.min(pics.some(p=>p.printMap)?450:pair?215:275,Math.max(98,(maxHeight-other-28)/Math.max(1,pics.length)-15))
  return pics.flatMap(d=>visual(d,maxH))
 }
 const reading=sheet.reading||[]
 for(const [i,section] of reading.entries()){
  const rows=section.heading?[...rowsFor(section.heading,'subtitle'),blank(5)]:[]
  const textRows=rowsFor(section.text)
  if(!i)rows.push(...visualRows(0,total(rows)+total(textRows)))
  group([...rows,...textRows],12)
 }
 const count=sheet.items.length
 for(const [i,item] of sheet.items.entries()){
  const rows=[]
  const prefix=numberLabel(i+1,s.number)+'  '
  rows.push(...rowsFor(prefix+item.prompt,'question'))
  rows.push(blank(4))
  if(item.space==='choice'){
   for(const [j,c] of item.choices.entries()){
    rows.push(...rowsFor(optionLabel(j,s.option)+' '+c,'choice'),blank(2))
   }
  }else if(item.space==='math'){
   const k=Math.max(8,Math.round(cw/14)),cell=cw/k
   rows.push({h:cell*6+31,paint:(x,y)=>{
    for(let j=0;j<=k;j++)rule(x+cell*j,y+4,x+cell*j,y+4+6*cell,grey,.42)
    for(let j=0;j<=6;j++)rule(x,y+4+j*cell,x+cw,y+4+j*cell,grey,.42)
    const top=y+cell*6+11
    text(L[5],x,top,9,normal,ink)
    rule(x+measure(L[5],9)+6,top+10,x+cw,top+10,pencil,.52)
   }})
  }else{
   const n=Math.max(s.lines,/(?:explique|justifique|compare|escreva|descreva|argumente)/i.test(item.prompt)?4:2)
   const dy=Math.min(23,Math.max(18,s.base[1]*1.8))
   rows.push({h:n*dy+2,paint:(x,y)=>{for(let r=1;r<=n;r++)rule(x,y+dy*r,x+cw,y+dy*r,pencil,.48)}})
  }
  const pics=visualRows(i+1,total(rows))
  if(!i&&!reading.length)pics.unshift(...visualRows(0,total(rows)+total(pics)))
  if(!i&&reading.length)pics.unshift(...rowsFor(L[0],'subtitle'),blank(7))
  group([...pics,...rows],i+1<count?15:4)
 }
 const stacks=paginate(groups,end-first,maxHeight,pair?2:1)
 const label=wrap(meta.footer||sheet.title,width-75,8,normal)[0]
 for(const [idx,columns] of stacks.entries()){
  const page=doc.addPage([W,H]);select(page,H)
  if(s.frame!=='none'){
   const e=Math.min(17,M*.6,top*.6)
   page.drawRectangle({x:e,y:e,width:W-e*2,height:H-e*2,borderColor:ink,borderWidth:1.1,...(s.frame==='dash'?{borderDashArray:[6,3,1.6,3]}:{})})
  }
  const start=idx?other:first
  if(!idx)drawHeader()
  else{
   text(wrap(sheet.title,width-94,9.5,bold)[0],M,top,9.5,bold,ink)
   const nl=L[0]+' '+paper.number
   text(nl,W-M-measure(nl,9,normal),top,9,normal,pencil)
   rule(M,top+16,W-M,top+16,pencil)
  }
  const used=columns.map(col=>total(col)),bottom=Math.max(...used)
  const target=idx===stacks.length-1?bottom:end-start
  let last=start
  for(const [col,parts] of columns.entries()){
   const x=M+col*(cw+s.gap)
   const extra=Math.min(15,Math.max(0,(target-used[col])/Math.max(1,parts.length-1)))
   let y=start
   for(const part of parts){y=paint(part.rows,x,y);last=Math.max(last,y);y+=extra}
  }
  if(s.separator&&columns[1]?.length)rule(W/2,start,W/2,Math.min(end,last-4),pencil,.65)
  const footerY=H-M*.55-13
  text(label,M,footerY,8,normal,pencil)
  const pn=(idx+1)+' / '+stacks.length
  text(pn,W-M-measure(pn,8,bold),footerY,8,bold,pencil)
 }
}
