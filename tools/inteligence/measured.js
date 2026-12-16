// Use the printed question numbers as anchors instead of estimating grouped
// rectangles. Only handle continuous, unambiguous, evenly aligned sequences.
export function measurePage(cv){
 const {width:w,height:h}=cv,buf=cv.getContext('2d').getImageData(0,0,w,h).data
 const at=(x,y)=>buf[(y*w+x)*4+1]
 const solid=[],bands=[],rows=[],pos=n=>Math.round(n*1000/h)
 let top=-1,last=-1
 for(let y=0;y<h;y++){
  let dark=0,shade=0,longest=0,n=0
  for(let x=0;x<w;x++){
   const g=at(x,y)
   if(g<180){dark++;longest=Math.max(longest,++n)}else n=0
   if(g<244)shade++
  }
  if(longest>w*.5){if(y-last>3)solid.push(pos(y));last=y}
  if(shade>w*.65&&dark<w*.32){
   if(top===-1)top=y
  }else if(top>=0){
   if(pos(y-top)>12)bands.push([pos(top),pos(y)])
   top=-1
  }
  if(dark>w*.015)rows.push(y)
 }
 const groups=[]
 for(const y of rows){
  if(!groups.length||y>groups.at(-1)[1]+5)groups.push([y,y])
  else groups.at(-1)[1]=y
 }
 const lines=groups.filter(([a,b])=>b-a>6).map(([a,b])=>[pos(a),pos(b)])
 const vertical=[]
 for(let x=0;x<w;x++){
  let run=0,longest=0,end=0
  for(let y=0;y<h;y++){
   if(at(x,y)<174){if(++run>longest){longest=run;end=y}}else run=0
  }
  if(longest>h*.32)vertical.push([Math.round(x*1000/w),pos(end-longest+1),pos(end)])
 }
 return {solid,bands,lines,vertical}
}
function markers(page){
 const all=page.anchors
 const hits=[]
 for(const [i,a] of all.entries()){
  const [x,y,w,h,t]=a,next=all[i+1]
  if(!t||h<5||h>60||x>845||!/^\s*\d{1,2}/.test(t))continue
  let value=t.trim()
  if(/^\d{1,2}$/.test(value)&&next&&Math.abs(next[1]-y)<4&&Math.abs(next[0]-x-w)<8)value+=next[4]
  const match=value.match(/^(\d{1,2})\s*[.)](?!\d)/)
  if(match&&Number(match[1])>0)hits.push({x,y,n:+match[1]})
 }
 return hits
}
export function measuredLayout(source){
 if(!source?.length||!source[0].metrics)return null
 const first=source[0],starts=markers(first)
 const div=first.metrics.vertical.find(([x])=>Math.abs(x-500)<48)
 if(!div||starts.length<2||!starts.some(h=>h.n===1))return null
 const left=starts.find(h=>h.n===1).x,mid=div[0],right=starts.find(h=>h.x>mid&&h.x-mid<110)?.x
 if(left<10||left>170||!right||right-mid>110||right-mid<8)return null
 const y0=starts.find(h=>h.n===1).y
 const pages=[],blocks=[]
 let total=0
 for(const [i,p] of source.entries()){
  const divider=p.metrics?.vertical.find(([x])=>Math.abs(x-mid)<8)
  let hits=markers(p).filter(h=>Math.min(Math.abs(h.x-left),Math.abs(h.x-right))<=6)
  if(!hits.length&&i)break
  if(!divider||!hits.length)return null
  hits.sort((a,b)=>(a.x>mid)-(b.x>mid)||a.y-b.y)
  if(!hits.every((hit,j)=>hit.n===total+1+j))return null
  const boxes=[],start=i?divider[1]:y0,end=Math.min(971,divider[2])
  if(!i){
   const rows=p.cells.filter(([x,y,w,h])=>x<left+10&&w>790&&y+h<y0)
   const table=rows.length>=3&&rows.length<=9&&rows.at(-1)[1]+rows.at(-1)[3]>y0-65
   const stop=table?rows[0][1]-6:start-12
   const band=p.metrics.bands.find(([a,b])=>a<stop&&b<stop&&b-a>18)
   if(!band&&!table)return null
   const head=band||p.metrics.lines.find(([a,b])=>a<stop&&b<stop&&b-a>10)
   if(head)boxes.push({k:'title',x:left+10,y:head[0],w:1000-left*2-20,h:head[1]-head[0],label:'Título'})
   if(table){
    const lines=p.metrics.solid.filter(n=>n<=stop&&n>stop-95)
    // Blank entry lines in a letterhead are protected as a whole, including any logo.
    const school=lines.length>=3&&lines.at(-1)-lines.at(-2)<17&&lines.at(-2)-lines.at(-3)>14
    if(school)boxes.push({k:'school',x:left+90,y:lines.at(-3)+2,w:600,h:lines.at(-2)-lines.at(-3)-4,label:'Escola'})
    const labels=['Título do quadro de consulta','Conceito','Expressão ou exemplo']
    for(const [j,[x,y,w,h]] of rows.entries()){
     if(h<10)return null
     const sub=j===0?1:2
     for(let k=0;k<sub;k++){
      const label=labels[j===0?0:j===1?k+1:99]||((k?'Exemplo curto com fórmula':'Nome do conceito')+' '+(j-1))
      boxes.push({k:'text',x:x+Math.floor(k*w/sub),y:y-2,w:Math.floor(w/sub),h:h+4,label})
     }
    }
   }
   blocks.push({stop,rows:table?rows:[],band:head})
  }else blocks.push({stop:start-5,rows:[]})
  for(const [j,hit] of hits.entries()){
   const col=hit.x>mid
   const below=hits[j+1],next=below&&(below.x>mid)===col?below.y:end
   const w=col?1000-left-right:mid-left-(right-mid)
   if(next-hit.y<44||w<190)return null
   boxes.push({k:'item',label:'Questão '+hit.n,x:col?right:left,y:hit.y,w,h:next-hit.y-5})
  }
  pages.push({w:p.w,h:p.h,header:i?0:blocks[0].stop,boxes})
  total+=hits.length
 }
 if(total<4||total>60)return null
 return {v:2,measured:true,total,pages,blocks,description:'Questões numeradas em duas colunas, lidas de cima para baixo. Preserve os espaços de resolução e adapte o quadro de consulta ao assunto.'}
}
export async function measuredBackgrounds(source,v){
 const pages=[]
 for(const [i,p] of v.pages.entries()){
  const img=new Image()
  img.src='data:image/jpeg;base64,'+source[i].data;await img.decode()
  const cv=document.createElement('canvas');cv.width=img.width;cv.height=img.height
  const c=cv.getContext('2d',{willReadFrequently:true}),w=cv.width,h=cv.height,guide=v.blocks[i]
  c.fillStyle='#fff';c.fillRect(0,0,w,h)
  if(!i){
   const end=Math.floor(h*guide.stop/1000)
   c.drawImage(img,0,0,w,end,0,0,w,end)
   if(guide.band){
    const b=p.boxes.find(b=>b.k==='title')
    const x=Math.round(w*b.x/1000),y=Math.round(h*b.y/1000)
    const rgb=c.getImageData(x+3,y+5,1,1).data
    c.fillStyle='rgb('+Array.from(rgb.slice(0,3)).join(',')+')'
    c.fillRect(x,y,Math.round(w*b.w/1000),Math.round(h*b.h/1000))
   }
  }else{
   const footer=source[i].anchors.filter(a=>a[1]>925&&a[0]>650&&a[4]&&a[4].length>3)
   for(const [x,y,sw,sh] of footer){
    const r=[Math.floor(x*w/1000)-2,Math.floor(y*h/1000)-3,Math.ceil(sw*w/1000)+5,Math.ceil(sh*h/1000)+6]
    c.drawImage(img,...r,...r)
   }
  }
  // Reconstruct the reference grid from the actual edges and original paper
  // colors. No letters, fraction bars, old exercises or figures are carried over.
  c.scale(w/1000,h/1000)
  if(guide.rows.length){
   for(const [j,[x,y,ww,hh]] of guide.rows.entries()){
    const a=x-4,b=y-5,width=ww+8,height=hh+10
    c.drawImage(img,Math.floor((x+2)*w/1000),Math.floor((y+hh/2)*h/1000),1,1,a,b,width,height)
    c.strokeStyle='#000';c.lineWidth=.78;c.strokeRect(a,b,width,height)
    if(j){c.beginPath();c.moveTo(a+width/2,b);c.lineTo(a+width/2,b+height);c.stroke()}
   }
  }
  const data=cv.toDataURL('image/jpeg',.97).split(',')[1]
  pages.push(data)
  cv.width=0
 }
 return pages
}
