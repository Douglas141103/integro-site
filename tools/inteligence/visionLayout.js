import {annotate,fontInfo,separateFigures} from './themeLayout.js'
import {auxiliary,intersect} from './structural.js'
import {measurePage} from './measured.js'
// Coordinates are stored as thousandths of the visible page, independent of pixel density.
const clamp=(n,min,max)=>Math.max(min,Math.min(max,Math.round(Number(n)||0)))
const bitmap=async data=>{const im=new Image();im.src='data:image/jpeg;base64,'+data;await im.decode();return im}
function canvas(w,h){
 const c=document.createElement('canvas');c.width=w;c.height=h
 const ctx=c.getContext('2d')
 ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h)
 return c
}
function compress(cv,budget){
 let c=cv
 for(const quality of [.9,.79,.62,.55,.5,.42,.37,.32]){
  const data=c.toDataURL('image/jpeg',quality).split(',')[1]
  if(data.length<=budget)return data
  if(quality<.7){
   c=canvas(Math.round(c.width*.82),Math.round(c.height*.82))
   c.getContext('2d').drawImage(cv,0,0,c.width,c.height)
  }
 }
 throw Error('size')
}
// Read image placements using the same transform as the page renderer. This
// also handles images inside scaled or translated PDF forms.
function imageBounds(canvas){
 const ctx=canvas.getContext('2d'),draw=ctx.drawImage,figures=[]
 ctx.drawImage=function(pic,...a){
  const [x,y,w,h]=a.length===2?[...a,pic.width,pic.height]:a.slice(-4)
  const matrix=this.getTransform(),corners=[[x,y],[x+w,y],[x,y+h],[x+w,y+h]].map(([x,y])=>matrix.transformPoint({x,y}))
  const xs=corners.map(p=>1000*p.x/canvas.width),ys=corners.map(p=>1000*p.y/canvas.height)
  const left=clamp(Math.min(...xs),0,1000),top=clamp(Math.min(...ys),0,1000)
  const width=clamp(Math.max(...xs),0,1000)-left,height=clamp(Math.max(...ys),0,1000)-top
  if(width>48&&height>23&&width*height<550000&&figures.length<200)figures.push({x:left,y:top,w:width,h:height})
  return draw.call(this,pic,...a)
 }
 return figures
}
// Repaint the original PDF leaving out the glyphs assigned to editable slots.
// Preserve school marks and rules. Reserve body graphics for the new topic.
export async function structureBackgrounds(doc,pages,layout){
 const out=[]
 for(const [i,p] of layout.pages.entries()){
  const original=pages[i],page=await doc.getPage(original.pageNumber),v=page.getViewport({scale:1})
  const vp=page.getViewport({scale:1650/Math.max(v.width,v.height)}),cv=canvas(Math.ceil(vp.width),Math.ceil(vp.height)),ctx=cv.getContext('2d')
  const fields=p.boxes.filter(b=>b.k!=='school')
  const erased=new Set()
  for(const fn of ['fillText','strokeText']){
   const paint=ctx[fn]
   ctx[fn]=function(t,x,y,...args){
    const at=this.getTransform().transformPoint({x,y}),u=1000*at.x/vp.width,b=1000*at.y/vp.height
    const box=fields.find(r=>u>=r.x-1&&u<r.x+r.w&&b>=r.y&&b<=r.y+r.h+1)
    if(box){erased.add(box);return}
    return paint.call(this,t,x,y,...args)
   }
  }
  await page.render({canvasContext:ctx,viewport:vp}).promise
  // Some fonts are converted to paths. Never superimpose new text if the page
  // could not be separated. Use the measured regions only for those fields.
  for(const r of fields)if(!erased.has(r)&&original.anchors.some(([x,y,w,h])=>x>=r.x-1&&x<r.x+r.w&&y+.8*h>r.y&&y+.8*h<r.y+r.h)){
   clearBox(cv,r)
  }
  separateFigures(cv,p,i===0)
  out.push(compress(cv,Math.floor(1770000/pages.length)))
  cv.width=0;page.cleanup()
 }
 return out
}
export async function pageImages(doc,text=[]){
 if(doc.numPages>16)return []
 const pages=[]
 for(let i=1;i<=doc.numPages;i++){
  const page=await doc.getPage(i),v=page.getViewport({scale:1}),long=Math.max(v.width,v.height)
  const vp=page.getViewport({scale:1650/long}),c=canvas(Math.ceil(vp.width),Math.ceil(vp.height))
  const figures=imageBounds(c)
  await page.render({canvasContext:c.getContext('2d'),viewport:vp}).promise
  const factor=Math.min(1,2400/long)
  const anchors=(text[i-1]||(await page.getTextContent()).items).filter(t=>t.str?.trim()&&t.transform).slice(0,3600).map(t=>{
   const [x,y]=v.convertToViewportPoint(t.transform[4],t.transform[5])
   return [Math.round(1000*x/v.width),Math.round(1000*(y-t.height)/v.height),Math.round(1000*t.width/v.width),Math.round(1250*t.height/v.height),t.str.slice(0,300),fontInfo(page,t,factor)]
  })
  // Sample ink at native text runs. The darkest pixels avoid antialias fringes.
  if(anchors.length){
   const ctx=c.getContext('2d'),pixels=ctx.getImageData(0,0,c.width,c.height).data
   for(const [x,y,w,h,_,f] of anchors){
    let min=735,ink
    for(let row=Math.max(0,Math.round(y*c.height/1000));row<Math.min(c.height,Math.round((y+h)*c.height/1000));row+=2)
     for(let col=Math.max(0,Math.round(x*c.width/1000));col<Math.min(c.width,Math.round((x+w)*c.width/1000),Math.round(x*c.width/1000)+190);col+=2){
      const j=(row*c.width+col)*4,d=pixels[j]+pixels[j+1]+pixels[j+2]
      if(d<min){min=d;ink=j}
     }
    if(ink!=null&&min<550)f[6]=[pixels[ink],pixels[ink+1],pixels[ink+2]].map(n=>n.toString(16).padStart(2,'0')).join('').toUpperCase()
   }
  }
  pages.push({pageNumber:i,figures,nativeText:anchors.length>0,auxiliary:auxiliary({anchors}),metrics:measurePage(c),anchors:anchors.length?anchors:scanAnchors(c),cells:pageGeometry(c),w:clamp(v.width*factor,100,2400),h:clamp(v.height*factor,100,2400),data:compress(c,Math.floor(1760000/doc.numPages))})
  c.width=0;page.cleanup()
 }
 return pages
}
export async function photoPage(file,preview){
 const pic=await createImageBitmap(file),scale=1650/Math.max(pic.width,pic.height)
 const c=canvas(Math.round(pic.width*scale),Math.round(pic.height*scale))
 c.getContext('2d').drawImage(pic,0,0,c.width,c.height);pic.close()
 if(preview){preview.width=c.width;preview.height=c.height;preview.getContext('2d').drawImage(c,0,0);preview.hidden=false}
 return [{metrics:measurePage(c),anchors:scanAnchors(c),cells:pageGeometry(c),w:clamp(c.width*842/1650,100,842),h:clamp(c.height*842/1650,100,842),data:compress(c,1760000)}]
}
// Text formats lack PDF page coordinates. Rebuild their text/table structure for visual analysis.
export async function textPages(text,logo,landscape=false){
 const w=landscape?842:595,h=landscape?595:842,pages=[]
 let y,cv,c
 function fresh(){
  if(cv){pages.push({anchors:scanAnchors(cv),cells:pageGeometry(cv),w,h,data:compress(cv,109900)});cv.width=0}
  cv=canvas(2*w,2*h);c=cv.getContext('2d');c.scale(2,2);c.font='12px Arial';c.fillStyle='#111';y=34
 }
 fresh()
 if(logo)try{
  const im=await createImageBitmap(new Blob([logo]))
  const k=Math.min(100/im.width,62/im.height)
  c.drawImage(im,36,y,im.width*k,im.height*k);y+=im.height*k+7;im.close()
 }catch{}
 for(const row of text.split('\n')){
  if(pages.length>=16)return []
  const cells=row.startsWith('|')?row.split('|').slice(1,-1):[row]
  if(!cells.length)continue
  const width=(w-72)/cells.length
  const lines=cells.map(cell=>{
   const out=['']
   for(const word of cell.trim().split(/\s+/)){
    const combined=(out.at(-1)+' '+word).trim()
    if(c.measureText(combined).width>width-10&&out.at(-1))out.push(word)
    else out[out.length-1]=combined
   }
   return out
  })
  const height=Math.max(cells.length>1?50:24,Math.max(...lines.map(a=>a.length))*16+9)
  if(y+height>h-30)fresh()
  lines.forEach((a,j)=>{
   const x=36+j*width
   if(cells.length>1)c.strokeRect(x,y,width,height)
   a.forEach((line,i)=>c.fillText(line,x+5,y+16+i*16,width-10))
  })
  y+=height
 }
 fresh()
 return pages.length<=16?pages:[]
}
export function mappedPages(result,source){
 const pages=source.map(({w,h},i)=>{
  const pg=result.pages[i]
  const boxes=(pg?.boxes||[]).map(b=>{
   const x=clamp(b.x,0,990),y=clamp(b.y,0,992)
   return {k:b.k,x,y,w:clamp(b.w,10,1000-x),h:clamp(b.h,8,1000-y),label:String(b.label||'').slice(0,85)}
  })
  const skip=source[i].auxiliary||pg?.skip
  return {w,h,header:clamp(pg?.header,0,650),boxes:skip?[]:boxes,...(skip?{skip:true}:{})}
 })
 return {v:2,pages,description:String(result.description||'').slice(0,600)}
}
function clearBox(cv,b){
   const c=cv.getContext('2d')
   const x=b.x*cv.width/1000,y=b.y*cv.height/1000,w=b.w*cv.width/1000,h=b.h*cv.height/1000
   // Use the predominant paper color instead of erasing a shaded cell in white.
   const px=c.getImageData(x,y,Math.max(w,1),Math.max(h,1)).data,count=new Map()
   let fill='#fff',best=0
   for(let j=0;j<px.length;j+=32){
    const color='rgb('+[px[j],px[j+1],px[j+2]].join(',')+')'
    const n=(count.get(color)||0)+1;count.set(color,n)
    if(n>best){best=n;fill=color}
   }
   c.fillStyle=fill;c.fillRect(Math.floor(x),Math.floor(y),Math.ceil(w)+1,Math.ceil(h)+1)
}
export async function eraseFields(source,layout){
 const pages=[]
 for(const [i,p] of layout.pages.entries()){
  const img=await bitmap(source[i].data),cv=canvas(img.width,img.height),c=cv.getContext('2d')
  c.drawImage(img,0,0)
  for(const b of p.boxes){
   clearBox(cv,b)
   // Even a wide manual selection cannot erase half an illustration.
   for(const f of source[i].figures||[])if(intersect(b,f)){
    const r=[Math.floor(f.x*cv.width/1000),Math.floor(f.y*cv.height/1000),Math.ceil(f.w*cv.width/1000)+1,Math.ceil(f.h*cv.height/1000)+1]
    c.drawImage(img,...r,...r)
   }
  }
  if(layout.theme===1){
   if(source[i].anchors)annotate(p,source[i])
   separateFigures(cv,p,i===0)
  }
  pages.push(compress(cv,Math.floor(1770000/source.length)))
  cv.width=0
 }
 return pages
}
export function reviewMap(root,visual,source,scope,update=()=>{}){
 let page=0,sel=0,drag
 root.hidden=false
 root.innerHTML='<div class="pageArrows"><button type="button" aria-label="Página anterior">‹</button><b></b><button type="button" aria-label="Próxima página">›</button></div><div class="mapTools"><button type="button" class="mapPeek">Ver original</button><button type="button" class="mapZoom">Ampliar</button></div><div class="mapScroll"><div class="mapCanvas"><img alt="Página do modelo"><div></div></div></div><div class="mapInfo" role="status"></div><label class="mapKeep"><input type="checkbox">Incluir esta página</label><div class="mapEdit"><div class="mapControls"><select aria-label="Função da área"></select><input maxlength="85" placeholder="Descrição do campo"><button type="button">+ Área</button><button type="button">Excluir área</button></div><details><summary>Ajustes do cabeçalho</summary><label>Fim do cabeçalho (%)<input class="headerEnd" type="number" min="0" max="65" step="0.1"></label></details></div>'
 const hit=selector=>root.querySelector(selector)
 const keep=hit('.mapKeep input'),peek=hit('.mapPeek'),zoom=hit('.mapZoom')
 const info=hit('.mapInfo')
 function restore(){hit('.mapScroll').scrollTo(0,0)}
 zoom.onclick=()=>{zoom.textContent=surface.classList.toggle('larger')?'Reduzir':'Ampliar';restore()}
 peek.onclick=()=>{layer.hidden=!layer.hidden;peek.textContent=layer.hidden?'Ver marcações':'Ver original';hit('.mapEdit').hidden=layer.hidden}
 keep.onchange=()=>{current().skip=!keep.checked;draw()}
 const surface=hit('.mapCanvas'),layer=hit('.mapCanvas div'),select=hit('select'),input=hit('.mapControls input'),header=hit('.headerEnd')
 const arrows=root.querySelectorAll('.pageArrows button'),buttons=root.querySelectorAll('.mapControls button')
 const kinds={item:'Questão',title:'Título',text:'Conteúdo',school:'Escola',blank:'Apagar'}
 if(visual.structured)kinds.follow='Continuação'
 for(const [k,label] of Object.entries(kinds))select.add(new Option(label,k))
 const current=()=>visual.pages[page],boxes=()=>current().boxes,selected=()=>boxes()[sel]
 function position(el,b){Object.assign(el.style,{left:b.x/10+'%',top:b.y/10+'%',width:b.w/10+'%',height:b.h/10+'%'})}
 function focus(){
  const b=selected()
  select.disabled=input.disabled=buttons[1].disabled=!b
  input.value=b?.label||'';select.value=b?.follow?'follow':b?.k||''
  ;[...layer.children].forEach((el,i)=>el.classList.toggle('selected',i===sel))
 }
 function draw(){
  const p=current()
  keep.checked=!p.skip
  const count=boxes().filter(b=>b.k==='item').length
  info.textContent=p.skip?(source[page].auxiliary?'Página de apoio fora da atividade.':'Página fora do modelo.'):count?(count===1?'1 questão':count+' questões')+' · Toque em uma área para ajustar.':'Toque em uma área para ajustar.'
  peek.hidden=!!p.skip;layer.hidden=!!p.skip;peek.textContent='Ver original'
  hit('.mapEdit').hidden=!!p.skip
  visual.total=visual.pages.filter(p=>!p.skip).flatMap(p=>p.boxes).filter(b=>b.k==='item').length
  update()
  hit('.pageArrows b').textContent=(page+1)+' / '+source.length
  arrows[0].disabled=!page;arrows[1].disabled=page===source.length-1
  hit('img').src='data:image/jpeg;base64,'+source[page].data
  header.value=p.header/10;layer.replaceChildren()
  for(const [i,b] of boxes().entries()){
   const el=document.createElement('button')
   el.type='button';el.dataset.kind=b.follow?'follow':b.k
   const number=b.k==='item'&&b.label?.match(/\d+/)?.[0]
   if(number){const tag=document.createElement('span');tag.textContent=number;el.append(tag)}
   el.setAttribute('aria-label',b.label||kinds[b.k]+' '+(i+1))
   const corner=document.createElement('i');el.append(corner)
   position(el,b);layer.append(el)
   el.onclick=()=>{sel=i;focus()}
   el.onpointerdown=e=>{
    if(sel!==i){sel=i;focus();return}
    e.preventDefault();sel=i;focus()
    el.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,b:{...b},size:e.target===corner}
   }
   el.onpointermove=e=>{
    if(!drag||!el.hasPointerCapture(e.pointerId))return
    const r=surface.getBoundingClientRect(),dx=1000*(e.clientX-drag.x)/r.width,dy=1000*(e.clientY-drag.y)/r.height
    if(drag.size){b.w=clamp(drag.b.w+dx,10,1000-b.x);b.h=clamp(drag.b.h+dy,8,1000-b.y)}
    else{b.x=clamp(drag.b.x+dx,0,1000-b.w);b.y=clamp(drag.b.y+dy,0,1000-b.h)}
    position(el,b)
   }
   el.onlostpointercapture=()=>{drag=null}
  }
  for(const f of p.frames||[]){
   const slot=document.createElement('span')
   slot.style.cssText='position:absolute;display:grid;place-items:center;pointer-events:none;border:1px dashed #236977;background:#edf8f6eb;color:#164e58;font-weight:650;font-size:10px;overflow:hidden'
   slot.textContent='Nova figura'
   position(slot,f);layer.append(slot)
  }
  focus()
 }
 input.oninput=()=>selected().label=input.value
 select.onchange=()=>{
  const b=selected()
  b.follow=select.value==='follow'
  b.k=b.follow?'blank':select.value
  draw()
 }
 header.oninput=()=>{current().header=clamp(header.value*10,0,650)}
 arrows.forEach((a,i)=>a.onclick=()=>{page+=i?1:-1;sel=0;restore();draw()})
 buttons[0].onclick=()=>{sel=boxes().push({k:scope==='activity'?'item':'text',x:80,y:420,w:510,h:80,label:''})-1;draw()}
 buttons[1].onclick=()=>{boxes().splice(sel,1);sel=Math.max(0,sel-1);draw()}
 draw()
}

// Locate ruling lines at the actual image resolution. The AI identifies the role
// of each cell, while the measured edges protect borders from approximate boxes.
export function pageGeometry(c){
 const {width:w,height:h}=c,bytes=c.getContext('2d').getImageData(0,0,w,h).data
 const rows=[],cols=[],dark=(x,y)=>bytes[(y*w+x)*4+1]<165
 function scan(vertical){
  const size=vertical?w:h,len=vertical?h:w,out=vertical?cols:rows
  let prev=-10
  for(let j=1;j<size;j++){
   let longest=0,run=0,left=0
   for(let i=0;i<len;i++){
    if(vertical?dark(j,i):dark(i,j)){if(++run>longest){longest=run;left=i+1-run}}else run=0
   }
   if(longest>len*.155){
    if(j-prev>4)out.push([Math.round(j*1000/size),Math.round(left*1000/len),Math.round((left+longest)*1000/len)])
    prev=j
   }
  }
 }
 scan(false);scan(true)
 const cells=[]
 if(rows.length<100&&cols.length<65)for(const [i,[y,a,b]] of rows.entries()){
  const bottom=rows.slice(i+1).find(t=>t[0]>y+16&&t[1]<b-50&&t[2]>a+50)
  if(!bottom)continue
  const end=bottom[0]
  const edges=cols.filter(([x,t,u])=>x>=a-4&&x<=b+4&&t<=y+5&&u>=end-5)
  if(edges.length<2)continue
  for(let j=1;j<edges.length;j++){
   const x=edges[j-1][0],w=edges[j][0]-x
   if(w>33&&w<946&&end-y<850)cells.push([x+4,y+5,w-8,end-y-10])
  }
 }
 return cells.slice(0,125)
}
export function snapMap(visual,source){
 for(const [i,p] of visual.pages.entries()){
  const {cells=[],anchors=[]}=source[i]
  // A table row with the same number of entries can be aligned even if the
  // model returned source pixels instead of normalized coordinates.
  const used=new Set()
  p.boxes=p.boxes.filter(b=>b.k!=='blank'||!p.boxes.some(a=>a.k==='item'&&b.y>=a.y&&b.y+b.h<=a.y+a.h&&b.x>=a.x&&b.x+b.w<=a.x+a.w))
  for(const box of p.boxes){
   if(['item','text'].includes(box.k)&&!used.has(box)){
    const row=p.boxes.filter(b=>b.k===box.k&&Math.abs(b.y-box.y)<24&&!used.has(b))
    const near=cells.filter(c=>c[1]+c[3]>box.y+box.h*.55&&c[1]<box.y+Math.max(55,box.h)&&c[3]>=Math.min(60,box.h*.6))
    const candidates=[...new Set(near.map(c=>c[1]))].map(y=>near.filter(c=>c[1]===y)).filter(g=>g.length===row.length)
    const group=candidates.sort((a,b)=>Math.abs(a[0][1]-box.y)-Math.abs(b[0][1]-box.y))[0]
    if(group&&(group.length>=2||group.length===1&&group[0][3]<400&&group[0][2]<box.w*1.5)){
     row.sort((a,b)=>a.x-b.x).forEach((b,j)=>{
      const [x,y,w,h]=group[j]
      Object.assign(b,{x,y,w,h});used.add(b)
     })
    }
   }
   if(used.has(box))continue
   if(box.k==='title'&&anchors.length){
    const score=([x,y,w,h])=>Math.abs(y+h/2-box.y-box.h/2)+.34*Math.abs(x+w/2-box.x-box.w/2)+.12*Math.abs(w-box.w)
    const line=anchors.filter(a=>a[2]>box.w*.33&&a[2]<box.w*2.1&&a[3]>7).sort((a,b)=>score(a)-score(b))[0]
    if(line&&score(line)<94){
     const [x,y,w,h]=line
     box.x=Math.max(0,x-6);box.y=Math.max(0,y-7)
     box.w=Math.min(1000-box.x,w+12);box.h=Math.min(1000-box.y,h+14)
     continue
    }
   }
   if(box.k==='school'){
    const row=anchors.find(([x,y,w,h,s])=>!s&&Math.abs(y-box.y)<42&&x<box.x&&x+w>box.x)
    if(row){
     box.y=Math.max(0,row[1]-1);box.h=Math.min(1000-box.y,row[3]+10)
     const end=row[0]+row[2]+4
     if(end>box.x+box.w&&end-box.x-box.w<70)box.w=Math.min(1000-box.x,end-box.x)
     continue
    }
   }
   const hits=anchors.filter(([x,y,w,h])=>Math.max(x,box.x)<Math.min(x+w,box.x+box.w)&&Math.max(y,box.y-12)<Math.min(y+h,box.y+box.h+12)&&w<box.w*1.8)
   if(hits.length&&hits.length<=8){
    const right=Math.min(998,Math.max(...hits.map(a=>a[0]+a[2]))+4)
    const bottom=Math.min(998,Math.max(...hits.map(a=>a[1]+a[3]))+5)
    box.x=Math.max(0,Math.min(...hits.map(a=>a[0]))-4)
    box.y=Math.max(0,Math.min(...hits.map(a=>a[1]))-4)
    box.w=Math.max(10,right-box.x);box.h=Math.max(8,bottom-box.y)
   }
  }
 }
 return visual
}

// Approximate line bounds on scanned paper without requiring OCR. Ignore long
// ruling lines when grouping text, including dark frames at both margins.
function scanAnchors(cv){
 const w=cv.width,h=cv.height,pix=cv.getContext('2d').getImageData(0,0,w,h).data
 const ink=(x,y)=>pix[4*(y*w+x)+1]<146
 const vertical=new Set(),result=[]
 for(let x=0;x<w;x++){
  let n=0
  for(let y=0;y<h;y+=3)if(ink(x,y))n++
  if(n>h*.105)vertical.add(x)
 }
 let l=w,r=0,top=-1,last=-1
 function end(){
  if(top>=0&&last-top>h*.003&&r-l>w*.015&&last-top<h*.09)result.push([Math.round(l*1000/w),Math.round(top*1000/h),Math.round((r-l)*1000/w),Math.round((last-top+1)*1000/h)])
  l=w;r=0;top=-1
 }
 for(let y=0;y<h;y++){
  let a=w,b=0,hits=0
  for(let x=0;x<w;x++)if(!vertical.has(x)&&ink(x,y)){a=Math.min(a,x);b=x;hits++}
  if(hits>w*.002&&hits<w*.58){
   if(top===-1)top=y
   last=y;l=Math.min(l,a);r=Math.max(r,b)
  }else if(top>=0&&y-last>h*.003)end()
 }
 end()
 return result.slice(0,180)
}

// For a scan, slice the ink by column before asking for semantic labels.
// IDs live in a temporary margin. No markup is added to the stored page.
export function inkRows(cv,metrics){
 const {width:w,height:h}=cv
 const pixels=cv.getContext('2d').getImageData(0,0,w,h).data
 const dark=(x,y)=>pixels[(w*y+x)*4+1]<172
 const divider=metrics?.vertical?.find(([x])=>x>=355&&x<=645)
 const regions=divider?[[0,0,1000,divider[1]],[0,divider[1],divider[0]-3,1000],[divider[0]+3,divider[1],1000,1000]]:[[0,0,1000,1000]]
 const result=[]
 for(const [column,region] of regions.entries()){
  const [left,top,right,bottom]=region.map((v,i)=>Math.round(v*(i%2?h:w)/1000))
  const borders=new Set()
  for(let x=left;x<right;x++){
   let run=0
   for(let y=top;y<bottom;y+=2){
    run=dark(x,y)?run+2:0
    if(run>h*.09){borders.add(x);break}
   }
  }
  let y0=-1,y1=-1,x0=w,x1=0
  function flush(){
   if(y0>=0&&y1-y0>=h*.0028&&x1-x0>=w*.012){
    const x=clamp(x0*1000/w-2,0,989),y=clamp(y0*1000/h-1,0,992)
    const width=clamp((x1+1)*1000/w+2-x,10,1000-x),height=clamp((y1+1)*1000/h+1-y,8,1000-y)
    result.push({x,y,w:width,h:height,column,art:height>=48})
   }
   y0=-1;x0=w;x1=0
  }
  for(let y=top;y<bottom;y++){
   let a=w,b=0,n=0,run=0,longest=0
   for(let x=left;x<right;x++){
    if(!borders.has(x)&&dark(x,y)){a=Math.min(a,x);b=x;n++;longest=Math.max(longest,++run)}else run=0
   }
   if(n>3&&longest<(right-left)*.63){
    if(y0===-1)y0=y
    x0=Math.min(x0,a);x1=Math.max(x1,b);y1=y
   }else if(y0>=0&&y-y1>1)flush()
  }
  flush()
 }
 return result
}
export async function taggedPages(source){
 const pages=[],rows=[]
 for(const p of source){
  const image=await bitmap(p.data),w=image.width,h=image.height
  const cv=canvas(w,h);cv.getContext('2d').drawImage(image,0,0)
  const bands=inkRows(cv,p.metrics)
  cv.width=0
  if(!bands.length||bands.length>230)return null
  const margin=Math.ceil(w*.062),tag=canvas(w+margin*2,h),ctx=tag.getContext('2d')
  ctx.drawImage(image,margin,0)
  ctx.textBaseline='middle';ctx.textAlign='center'
  const font=Math.max(9,Math.min(17,h*.0105))
  ctx.font='bold '+font+'px sans-serif'
  for(const [i,b] of bands.entries()){
   const right=b.column===2,mid=(b.y+b.h/2)*h/1000
   ctx.fillStyle=b.art?'#aaa':'#004ac0'
   ctx.fillText(String(i+1),right?w+margin*1.5:margin*.5,mid)
   ctx.fillRect(right?w+margin:margin*.83,mid-1,.17*margin,2)
  }
  pages.push(compress(tag,Math.floor(1730000/source.length)))
  tag.width=0
  rows.push(bands)
 }
 return {rows,pages,counts:rows.map(a=>a.length)}
}
export function scanLayout(pages,sources,rows){
 const result={v:2,theme:1,structured:true,scan:true,total:0,columns:1,pages:[],description:'Campos identificados pela ordem das linhas digitalizadas.'}
 let current=false
 for(const [i,p] of pages.entries()){
  const {w,h}=sources[i],bands=rows[i],pg={w,h,header:0,boxes:[]}
  result.pages.push(pg)
  if(p.skip){pg.skip=true;continue}
  pg.frames=bands.filter(a=>a.art&&a.y>pg.header&&a.y>=(i?12:72)).map(({x,y,w,h})=>({x,y,w,h}))
  const groups=[]
  for(const field of p.groups.slice().sort((a,b)=>a.first-b.first)){
   let previous,started=false
   for(let t=field.first;t<=field.last;t++){
    const band=bands[t-1]
    if(!band||band.art){previous=null;continue}
    if(!previous||band.column!==previous.column||band.y-previous.y-previous.h>32){
     const role=started&&field.role==='item'?'follow':field.role
     groups.push({...field,role,first:t,last:t});started=true
    }else groups.at(-1).last=t
    previous=band
   }
  }
  if(bands.some(r=>r.column===2))result.columns=2
  for(const g of groups){
   const parts=bands.slice(g.first-1,g.last)
   const a=parts[0],z=parts.at(-1)
   if(!a||!z||parts.some(b=>b.art||b.column!==a.column))continue
   const x=Math.min(...parts.map(b=>b.x)),right=Math.max(...parts.map(b=>b.x+b.w))
   const b={x,y:a.y,w:right-x,h:z.y+z.h-a.y,k:g.role,label:g.label.slice(0,85)}
   if(g.role==='follow'){if(!current)continue;b.k='blank';b.follow=true}
   if(g.role==='item'){
    b.label='Questão '+(++result.total);b.choice=!!g.choice
    const cell=sources[i].cells?.find(([x,y,w,h])=>b.x>=x-5&&b.x+b.w<=x+w+5&&b.y>=y-5&&b.y+b.h<=y+h+5)
    if(cell)b.w=Math.max(b.w,cell[0]+cell[2]-b.x-6)
   }
   current=!!b.follow||b.k==='item'
   const prev=pg.boxes.at(-1)
   if(prev&&intersect(prev,b)&&prev.y+prev.h-b.y<=2&&b.y-prev.y>=8)prev.h=b.y-prev.y
   pg.boxes.push(b)
  }
  if(p.headerLast>0&&bands[p.headerLast-1])pg.header=Math.min(650,bands[p.headerLast-1].y+bands[p.headerLast-1].h+2)
 }
 return result
}
