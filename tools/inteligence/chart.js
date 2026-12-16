// Numeric geometry is independent from the illustration, locale and print size.
export function geometry(kind,points){
 const values=points.map(p=>p.value)
 if(!values.length||!values.every(Number.isFinite))throw Error('chart')
 if(kind==='pie'){
  const sum=values.reduce((n,t)=>n+t,0)
  if(sum<=0||values.some(t=>t<0))throw Error('chart')
  let total=0
  return points.map((p,i)=>{
   const start=total/sum
   total+=values[i]
   return {...p,start,end:total/sum}
  })
 }
 const lo=Math.min(...values,0),hi=Math.max(...values,0)
 const size=(hi-lo)||1
 const unit=10**Math.floor(Math.log10(size/4))
 const step=([1,2,2.5,5,10].find(n=>n*unit>=size/4)||10)*unit
 const lower=Math.floor(lo/step+1e-9),upper=Math.ceil(hi/step-1e-9)||(lo===0?1:0)
 const span=upper-lower
 const at=v=>(v/step-lower)/span
 return {zero:at(0),items:points.map(p=>({...p,position:at(p.value)})),
  ticks:Array.from({length:span+1},(_,i)=>({value:Number(((i+lower)*step).toPrecision(12)),position:i/span}))}
}
const ink='#12333b',teal='#006858',rust='#9c4316'
const hues=[teal,'#df872e','#497aaa','#864d78','#8baf50','#ac5842','#4f969c','#645b3b']
export function drawChart(c,w,h,p,write,line,lang){
 const data=geometry(p.kind,p.points),n=p.points.length
 const nf=new Intl.NumberFormat(lang||'pt-BR',{maximumSignificantDigits:12})
 const fmt=v=>nf.format(v)
 if(p.kind==='pie'){
  const r=Math.min(w*.222,h*.445),x=w*.245,y=h*.5
  const dy=Math.min((h-20)/n,69),start=(h-n*dy)/2
  for(const [i,t] of data.entries()){
   const a=(t.start*2-.5)*Math.PI,b=(t.end*2-.5)*Math.PI
   if(t.value>0){
    c.beginPath();c.moveTo(x,y);c.arc(x,y,r,a,b);c.closePath()
    c.fillStyle=p.useOutline?'white':hues[i];c.fill();c.lineWidth=3;c.strokeStyle=p.useOutline?ink:'white';c.stroke()
    if(t.end-t.start>.027)write(c,String(i+1),x+Math.cos((a+b)/2)*r*.70,y+Math.sin((a+b)/2)*r*.70,25,'bold',ink,'center',28,true)
   }
   const cy=start+(i+.5)*dy
   if(p.useOutline){c.lineWidth=2;c.strokeStyle=ink;c.strokeRect(w*.50,cy-15,30,30)}
   else{c.fillStyle=hues[i];c.fillRect(w*.50,cy-15,30,30)}
   write(c,String(i+1),w*.50+15,cy,22,'bold',p.useOutline?ink:'white')
   write(c,t.label,w*.50+42,cy,24,600,ink,'left',w*.285)
   write(c,fmt(t.value),w-15,cy,24,'bold',ink,'right',w*.134)
  }
  return
 }
 function plot(x,y,w,h){
  if(!w||!h)return
  if(p.useOutline){c.fillStyle='white';c.fillRect(x,y,w,h);c.strokeStyle=ink;c.lineWidth=2.5;c.strokeRect(x,y,w,h)}
  else c.fillRect(x,y,w,h)
 }
 const bar=p.kind==='bar',trend=p.kind==='line'
 const left=bar?Math.min(218,Math.max(106,...p.points.map(p=>p.label.length*13+18))):Math.min(165,Math.max(53,...data.ticks.map(t=>fmt(t.value).length*12+18)))
 const top=bar?18:40,right=w-(bar?62:22),bottom=h-(bar?48:63)
 const width=right-left,height=bottom-top,dx=width/n,dy=height/n
 const num=a=>bar?left+a*width:bottom-a*height
 const zero=num(data.zero)
 for(const t of data.ticks){
  const v=num(t.position)
  line(c,bar?[[v,top],[v,bottom]]:[[left,v],[right,v]],t.value===0?ink:'#b8cac8',t.value===0?2.7:1.6)
  if(bar)write(c,fmt(t.value),v,bottom+24,22,500,ink,'center',width/(data.ticks.length-1)-5)
  else write(c,fmt(t.value),left-10,v,22,500,ink,'right',left-16)
 }
 if(trend)line(c,data.items.map((t,i)=>[left+dx*(i+.5),num(t.position)]),teal,5)
 for(const [i,t] of data.items.entries()){
  const pos=num(t.position),col=t.value<0?rust:teal
  c.fillStyle=col
  if(bar){
   const y=top+(i+.5)*dy,bh=Math.min(dy*.58,51)
   plot(Math.min(pos,zero),y-bh/2,Math.abs(pos-zero),bh)
   write(c,t.label,left-12,y,24,600,ink,'right',left-19)
   const side=pos>right-30||t.value<0&&pos>left+68
   write(c,fmt(t.value),pos+(side?-9:9),y,24,'bold',ink,side?'right':'left',Math.min(126,side?pos-left-10:right-pos+46),true)
  }else{
   const x=left+dx*(i+.5),bw=Math.min(95,dx*.55)
   if(trend){
    c.beginPath();c.arc(x,pos,8,0,Math.PI*2);c.fill();c.strokeStyle='white';c.lineWidth=2;c.stroke()
   }else plot(x-bw/2,Math.min(pos,zero),bw,Math.abs(pos-zero))
   write(c,fmt(t.value),x,pos+(t.value<0&&pos<bottom-26?20:-21),25,'bold',ink,'center',dx-6,true)
   const words=t.label.split(' ')
   const pair=words.length>1&&t.label.length>dx/13
   const lines=pair?[words.slice(0,Math.ceil(words.length/2)).join(' '),words.slice(Math.ceil(words.length/2)).join(' ')]:[t.label]
   lines.forEach((s,j)=>write(c,s,x,bottom+(pair?18:28)+j*24,23,600,ink,'center',dx-5))
  }
 }
}
