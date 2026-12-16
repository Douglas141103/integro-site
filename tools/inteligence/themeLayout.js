// The reference provides geometry and typography. Keep no topic-dependent
// picture pixels in the reusable body. A saved pre-1.5.7 page has no image
// objects, so also detect dense raster bands in the cleared page.
const lim=(a,b,n)=>Math.max(a,Math.min(b,n))
export function fontInfo(page,item,scale){
 let f
 try{if(page.commonObjs.has(item.fontName))f=page.commonObjs.get(item.fontName)}catch{}
 const name=String(f?.name||f?.fallbackName||'').replace(/^[A-Z]{6}\+/,'').replace(/[^a-zA-Z0-9 .,_()-]/g,'').slice(0,55)
 const bold=f?.bold||/bold|black|heavy|semibold|demi/i.test(name),slant=f?.italic||/italic|oblique/i.test(name)
 return [name,Math.round(item.height*scale*10)/10,+!!bold,+!!slant]
}
export function annotate(page,source){
 for(const b of page.boxes){
  const entries=source.anchors.filter(([x,y,w,h,s])=>s&&x+w*.5>=b.x&&x+w*.5<=b.x+b.w&&y+h*.72>=b.y&&y+h*.72<=b.y+b.h)
  const line=entries.find(a=>a[4].length>4)||entries[0]
  if(!line?.[5])continue
  const mid=b.x+b.w/2,centered=Math.abs(line[0]+line[2]/2-mid)<16&&line[0]>b.x+15
  const caps=entries.every(a=>a[4].toUpperCase()===a[4])&&/[A-ZÀ-Ú]{3}/.test(line[4])
  b.face=[...line[5].slice(0,4),centered||b.k==='title'?'center':line[0]>b.x+b.w*.24&&Math.abs(line[0]+line[2]-b.x-b.w)<10?'right':'left',+caps]
 }
 const cut=page.header||source.metrics?.vertical?.find(a=>a[0]>330&&a[0]<670)?.[1]||0
 page.frames=(source.figures||[]).filter(r=>r.y+r.h>cut+3&&r.w>=60&&r.h>=32&&r.y+r.h/2<955)
}
function overlap(a,b){
 return a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y
}
export function separateFigures(cv,pg,first=false){
 const ctx=cv.getContext('2d',{willReadFrequently:true}),W=cv.width,H=cv.height,buf=ctx.getImageData(0,0,W,H).data
 const boxes=pg.boxes||[],frames=(pg.frames||[]).filter(f=>f.y+f.h*.35>=(pg.header||0)).map(f=>({...f}))
 const split=boxes.some(b=>b.x>478&&b.w>220)&&boxes.some(b=>b.x+b.w<512&&b.w>200)
 const top=Math.max(pg.header||0,first?Math.min(280,Math.max(65,Math.min(...boxes.filter(b=>b.k==='item'||b.k==='text').map(b=>b.y),170)-6)):15)
 const x=n=>Math.round(W*n/1000),y=n=>Math.round(H*n/1000)
 const add=f=>{
  if(!frames.some(a=>overlap(a,f)))frames.push(f)
 }
 for(const [a,z] of split?[[12,495],[505,988]]:[[12,988]]){
  const x0=x(a),x1=x(z),width=x1-x0
  let start=-1,last=-1,l=W,r=0,ink=0,rows=0
  function end(){
   const n=last-start+1
   if(start>=0&&n>=H*.031&&r-l>=W*.075&&rows>n*.49&&ink>n*(r-l)*.045){
    const X=Math.max(a,Math.floor(1000*l/W)-5),Y=Math.max(top,Math.floor(1000*start/H)-5)
    const f={x:X,y:Y,w:Math.min(z,Math.ceil(1000*r/W)+6)-X,h:Math.min(988,Math.ceil(1000*last/H)+6)-Y}
    if(f.w>0&&f.h>0&&!boxes.some(b=>overlap(f,b)&&Math.min(f.y+f.h,b.y+b.h)-Math.max(f.y,b.y)>Math.min(f.h,b.h)*.35))add(f)
   }
   start=-1;l=W;r=0;ink=rows=0
  }
  for(let j=y(top);j<y(966);j++){
   let cnt=0,lo=W,hi=0,run=0,longest=0
   for(let i=x0;i<x1;i++){
    const k=4*(j*W+i)
    if(Math.min(buf[k],buf[k+1],buf[k+2])<214){lo=Math.min(lo,i);hi=i;cnt++;longest=Math.max(longest,++run)}
    else run=0
   }
   if(cnt>width*.025&&longest<width*.99){
    if(start<0)start=j
    last=j;l=Math.min(l,lo);r=Math.max(r,hi);ink+=cnt;rows++
   }else if(start>=0&&j-last>H*.006)end()
  }
  end()
 }
 frames.sort((a,b)=>split?(a.x>499)-(b.x>499)||a.y-b.y:a.y-b.y)
 for(const f of frames){
  ctx.fillStyle='white'
  const left=Math.floor(W*f.x/1000),t=Math.floor(H*f.y/1000)
  ctx.fillRect(left-1,t-1,Math.ceil(W*f.w/1000)+3,Math.ceil(H*f.h/1000)+3)
 }
 // Add writing rules only where the inspected pixels below the last
 // question of the column are empty. Never trace over existing print.
 for(const [j,b] of boxes.entries()){
  if(b.k!=='item'||b.choice||boxes[j+1]?.follow)continue
  const y0=b.y+b.h
  if(y0>=924||[...boxes,...frames].some(a=>a!==b&&a.x<b.x+b.w&&a.x+a.w>b.x&&a.y+a.h>y0+2))continue
  const bottom=Math.min(949,y0+210)
  let free=true
  for(let v=y(y0+2);v<y(bottom)&&free;v++)for(let u=x(b.x+1);u<x(b.x+b.w-1);u++){
   if(buf[4*(v*W+u)]<205){free=false;break}
  }
  if(free)b.lines=Math.min(7,Math.floor((bottom-y0)/24))
 }
 pg.frames=frames.slice(0,16)
 return frames
}
const cache=new WeakMap()
export function cleanLegacy(meta){
 const v=meta?.visual,pages=meta?.backgrounds
 if(!pages||v?.v!==2||v.measured||v.theme===1||meta.type==='key'||meta.type==='plan')return Promise.resolve(meta)
 let request=cache.get(pages)
 if(!request){
  request=(async()=>{
   const backgrounds=[],layout=[]
   for(const [i,data] of pages.entries()){
    const pg={...v.pages[i],boxes:v.pages[i].boxes.map(b=>({...b}))},img=new Image()
    img.src='data:image/jpeg;base64,'+data;await img.decode()
    const cv=document.createElement('canvas');cv.width=img.width;cv.height=img.height
    cv.getContext('2d',{willReadFrequently:true}).drawImage(img,0,0)
    const frames=separateFigures(cv,pg,i===0)
    layout.push(pg);backgrounds.push(frames.length?cv.toDataURL('image/jpeg',.95).split(',')[1]:data)
    cv.width=0
   }
   return {backgrounds,layout}
  })()
  cache.set(pages,request)
  request.catch(()=>cache.delete(pages))
 }
 return request.then(({backgrounds,layout})=>({...meta,backgrounds,visual:{...v,pages:layout,theme:1}}))
}
export function getSlots(v){
 const slots=[]
 if(v?.v===2)for(const [index,pg] of v.pages.entries())for(const f of pg.frames||[]){
  const slot={...f,page:index}
  // Prevent a renderer from drawing over a nearby exercise even if a scan
  // supplied a padded image rectangle.
  for(const b of pg.boxes){
   if(!overlap(slot,b))continue
   if(b.y>=slot.y+slot.h*.64)slot.h=b.y-slot.y-2
   else if(b.y+b.h<=slot.y+slot.h*.36){const d=b.y+b.h-slot.y+2;slot.y+=d;slot.h-=d}
   else slot.h=0
  }
  if(slot.w>=100&&slot.h>=50)slots.push(slot)
 }
 return slots
}
