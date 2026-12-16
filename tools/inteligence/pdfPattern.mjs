// Read page geometry in PDF points. Store only the letterhead and layout, never a
// screenshot of a completed question behind the new exercises.
const r=n=>Math.round(n*10)/10
const one=xs=>xs.map(r).sort((a,b)=>a-b).filter((x,i,a)=>!i||x-a[i-1]>3)
const marker=/^(\d{1,2}|[a-z])[.)]\s*/i
const answer=/^(?:r|resp(?:osta)?|answer|respu[eé]sta)\s*[:.]/i
function entries(page,items){
 const v=page.getViewport({scale:1})
 return items.filter(x=>x.str?.trim()&&x.transform).map(x=>{
  const [a,b]=v.convertToViewportPoint(x.transform[4],x.transform[5])
  return {x:r(a),y:r(b),w:r(x.width),s:r(x.height),str:x.str.trim()}
 }).sort((a,b)=>Math.abs(a.y-b.y)<1?a.x-b.x:a.y-b.y)
}
function scan(ctx){
 const {width:w,height:h}=ctx.canvas,px=ctx.getImageData(0,0,w,h).data
 const ink=(x,y)=>px[(y*w+x)*4+1]<155
 function line(x,y,dx,dy,n){
  let sum=0,runs=0,prev=false
  for(let i=0;i<n;i++){
   const hit=ink(x+i*dx,y+i*dy)
   if(hit){sum++;if(!prev)runs++}
   prev=hit
  }
  return {fill:sum/n,runs}
 }
 function edges(n,other,dx,dy,end){
  for(let i=3;i<n*.115;i++){
   const pos=end?n-i:i
   const v=line(dy?pos:0,dy?0:pos,dx,dy,other)
   if(v.fill>.39&&(v.runs<5||v.runs>28))return {pos:r(pos/2),dash:v.runs>28}
  }
 }
 const l=edges(w,h,0,1,false),rt=edges(w,h,0,1,true),t=edges(h,w,1,0,false),b=edges(h,w,1,0,true)
 const frame=l&&rt&&t&&b?[l.pos, t.pos,rt.pos,b.pos,l.dash&&rt.dash?1:0]:null
 function longLines(vertical){
  const out=[],a=vertical?w:h,n=vertical?h:w
  for(let j=0;j<a;j++){
   const q=line(vertical?j:0,vertical?0:j,vertical?0:1,vertical?1:0,n)
   if(q.fill>(vertical?.36:.60)&&q.runs<7)out.push(j/2)
  }
  return one(out)
 }
 return {frame,x:longLines(true),y:longLines(false)}
}
function cropHead(src,box){
 const [x,y,w,h]=box,cv=document.createElement('canvas')
 for(const scale of [2,1.65,1.35,1]){
  cv.width=Math.round(w*scale);cv.height=Math.round(h*scale)
  cv.getContext('2d').drawImage(src,2*x,2*y,2*w,2*h,0,0,cv.width,cv.height)
  const encoded=cv.toDataURL('image/jpeg',scale===2?.88:.82).split(',')[1]
  if(encoded.length<=24500)return encoded
 }
 return ''
}
export async function readPattern(doc,textPages){
 if(!doc.numPages||doc.numPages>10||textPages.length!==doc.numPages)return null
 const page=await doc.getPage(1),v=page.getViewport({scale:1})
 if(v.rotation||Math.abs(v.width-595)>10||Math.abs(v.height-842)>12)return null
 const all=[]
 for(let i=0;i<doc.numPages;i++){
  const p=i===0?page:await doc.getPage(i),view=p.getViewport({scale:1})
  if(view.rotation||Math.abs(view.height-v.height)>2||Math.abs(view.width-v.width)>2)return null
  all.push(entries(p,textPages[i]))
 }
 const first=all[0],start=first.find(it=>/^0?1[.)]\s*/.test(it.str)&&it.y<450)
 if(!start)return null
 const title=first.filter(it=>it.y<start.y&&it.y>30&&it.s>=11&&Math.abs(it.x+it.w/2-v.width/2)<50&&!/_{3,}/.test(it.str)).at(-1)
 const cv=document.createElement('canvas'),vp=page.getViewport({scale:2})
 cv.width=Math.ceil(vp.width);cv.height=Math.ceil(vp.height)
 const ctx=cv.getContext('2d',{willReadFrequently:true})
 await page.render({canvasContext:ctx,viewport:vp}).promise
 const geom=scan(ctx),frame=geom.frame
 const floor=frame?.[3]||v.height-39
 const foot=first.find(it=>it.y>floor&&it.y>v.height-65&&it.str.length<=105)
 const headTop=(frame?.[1]||0)+(frame?2:0)
 const headBottom=r((title||start).y-(title||start).s-5)
 let head=null
 if(headBottom-headTop>12&&headBottom<285){
  const x=(frame?.[0]||0)+(frame?2:0),w=r((frame?.[2]||v.width)-x-(frame?2:0))
  const box=[x,headTop,w,r(headBottom-headTop)]
  const school=first.find(it=>it.y<headBottom&&/^escola\s*:?\s*_{4}/i.test(it.str))
  let field=null
  if(school){
   const lead=school.str.indexOf('_'),tail=school.str.slice(lead).match(/^_+/)[0]
   field=[r(school.x+lead*school.s*.62+.5),school.y,r(Math.min(tail.length*school.s*.6,w-110))]
  }
  const data=cropHead(cv,box)
  if(data)head={box,data,field}
 }
 let grid=null
 const letters=first.filter(it=>it.y>start.y&&it.y<floor&&/^[a-z][.)]/i.test(it.str))
 const xs=one(letters.map(p=>p.x)),ys=one(letters.map(p=>p.y))
 if(xs.length===2&&ys.length>=2&&ys.length<=8&&letters.length===2*ys.length){
  const x=geom.x.filter(a=>a>=xs[0]-30&&a<=xs[0]+1).at(-1)
  const mid=geom.x.filter(a=>a>=xs[1]-30&&a<=xs[1]+1).at(-1)
  const end=geom.x.find(a=>a>xs[1]+100)
  const rows=ys.map(y=>geom.y.filter(b=>b<y-3&&b>y-35).at(-1))
  const bottom=geom.y.find(y=>y>ys.at(-1)+24)
  if(x&&mid&&end&&bottom&&rows.every(Boolean)&&ys[0]>start.y&&rows[0]>start.y){
   const byColumn=letters.find(p=>/^b[.)]/i.test(p.str))?.x===xs[0]
   grid={x:[x,mid,end],y:[...rows,bottom],byColumn}
  }
 }
 const pages=[]
 for(const [i,items] of all.entries()){
  const hits=items.filter(p=>p.y>=((i===0&&grid)?grid.y.at(-1):i?20:start.y)&&p.y<floor-6&&p.x<120&&marker.test(p.str))
  const slots=[]
  for(const [j,h] of hits.entries()){
   const next=hits[j+1]?.y||floor+6
   const resp=items.find(p=>p.y>h.y&&p.y<next&&answer.test(p.str))
   const letter=/^[a-z]/i.test(h.str)
   if(!resp&&!letter&&hits[j+1]&&/^[a-z]/i.test(hits[j+1].str))continue
   if(next-h.y<35)continue
   slots.push([h.y,Math.min(floor-4,r(next-19)),letter?1:0])
  }
  if((i||!grid)&&!slots.length)return null
  pages.push(slots)
 }
 const cells=grid?2*(grid.y.length-1):0,total=cells+pages.reduce((n,a)=>n+a.length,0)
 if(!total||total>60||(!grid&&!all.some(items=>items.some(p=>answer.test(p.str)))))return null
 return {v:1,frame,head,grid,pages,total,left:r(start.x),start:r(start.y),titleY:title?.y||0,
  title:title?.str.slice(0,120)||'',footer:foot?{text:foot.str,x:foot.x,y:foot.y}:null}
}

// The same order and labels are used for the preview, PDF and Word.
export function patternPages(v,sheet){
 const {paper}=sheet.spec
 const words=({en:['Solve the following exercises.','Solve the following problems.'],de:['Bearbeite die Aufgaben.','Löse die folgenden Aufgaben.'],es:['Resuelve los ejercicios.','Resuelve los siguientes problemas.']})[sheet.lang]||['Resolva os itens e registre os cálculos.','Resolva os problemas a seguir.']
 const pages=[],items=sheet.items,letter=i=>String.fromCharCode(97+i%26)+')'
 let index=0,number=0,sub=0
 const caption=(prefix,task)=>prefix+' '+task.prompt+task.choices.map((c,i)=>'\n'+String.fromCharCode(65+i)+') '+c).join('')
 const first=v.grid,rows=first?first.y.length-1:0
 const start=(v.frame?.[1]||24)+24,end=(v.frame?.[3]||810)-10
 const title=sheet.title+(paper.number>1?' · '+paper.number:'')
 for(let i=0;index<items.length;i++){
  const page={blocks:[]}
  if(!i){
   if(paper.header&&v.head)page.head=v.head
   if(v.titleY)page.title=title
  }
  if(!i&&first){
   const cells=Array.from({length:rows},()=>['',''])
   const intro=sheet.intro.replace(/^1[.)]\s*/,'')
   page.instruction='1) '+(intro.length<=79?intro:words[0])
   number=1
   for(let j=0;j<2*rows&&index<items.length;j++){
    const a=first.byColumn?j%rows:Math.floor(j/2),b=first.byColumn?Math.floor(j/rows):j%2
    cells[a][b]=caption(letter(j),items[index++])
   }
   page.grid=cells
  }
  const slots=v.pages[i]||Array.from({length:4},(_,n)=>[start+n*(end-start)/4,start+(n+1)*(end-start)/4-10,0])
  for(const [y,bottom,part] of slots){
   if(index>=items.length)break
   const firstPart=part&&!sub
   const group=part&&(!firstPart||index+1<items.length)
   if(!group||firstPart)number++
   if(group&&firstPart&&i&&y>=start+32)page.section=number+') '+words[1]
   let label=number+')'
   if(group)label=(firstPart&&!page.section?number+' ':'')+letter(sub++)
   else sub=0
   const item=items[index++]
   page.blocks.push({y:!group&&firstPart&&i&&page.blocks.length===0?start:y,bottom,text:caption(label,item),response:!item.choices.length})
  }
  pages.push(page)
 }
 return pages
}
