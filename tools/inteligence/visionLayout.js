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
export async function pageImages(doc,text=[]){
 if(doc.numPages>16)return []
 const pages=[]
 for(let i=1;i<=doc.numPages;i++){
  const page=await doc.getPage(i),v=page.getViewport({scale:1}),long=Math.max(v.width,v.height)
  const vp=page.getViewport({scale:1650/long}),c=canvas(Math.ceil(vp.width),Math.ceil(vp.height))
  await page.render({canvasContext:c.getContext('2d'),viewport:vp}).promise
  const factor=Math.min(1,2400/long)
  const anchors=(text[i-1]||(await page.getTextContent()).items).filter(t=>t.str?.trim()&&t.transform).slice(0,180).map(t=>{
   const [x,y]=v.convertToViewportPoint(t.transform[4],t.transform[5])
   return [Math.round(1000*x/v.width),Math.round(1000*(y-t.height)/v.height),Math.round(1000*t.width/v.width),Math.round(1250*t.height/v.height),t.str.slice(0,60)]
  })
  pages.push({metrics:measurePage(c),anchors:anchors.length?anchors:scanAnchors(c),cells:pageGeometry(c),w:clamp(v.width*factor,100,2400),h:clamp(v.height*factor,100,2400),data:compress(c,Math.floor(1760000/doc.numPages))})
  c.width=0;page.cleanup()
 }
 return pages
}
export async function photoPage(file,preview){
 const pic=await createImageBitmap(file),scale=1650/Math.max(pic.width,pic.height)
 const c=canvas(Math.round(pic.width*scale),Math.round(pic.height*scale))
 c.getContext('2d').drawImage(pic,0,0,c.width,c.height);pic.close()
 if(preview){preview.width=c.width;preview.height=c.height;preview.getContext('2d').drawImage(c,0,0);preview.hidden=false}
 return [{anchors:scanAnchors(c),cells:pageGeometry(c),w:clamp(c.width*842/1650,100,842),h:clamp(c.height*842/1650,100,842),data:compress(c,1760000)}]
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
  return {w,h,header:clamp(pg?.header,0,650),boxes}
 })
 return {v:2,pages,description:String(result.description||'').slice(0,600)}
}
export async function eraseFields(source,layout){
 const pages=[]
 for(const [i,p] of layout.pages.entries()){
  const img=await bitmap(source[i].data),cv=canvas(img.width,img.height),c=cv.getContext('2d')
  c.drawImage(img,0,0)
  for(const b of p.boxes){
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
  pages.push(compress(cv,Math.floor(1770000/source.length)))
  cv.width=0
 }
 return pages
}
export function reviewMap(root,visual,source,scope){
 let page=0,sel=0,drag
 root.hidden=false
 root.innerHTML='<p>Confira as áreas marcadas. O conteúdo delas será substituído. Arraste para mover ou puxe o canto para redimensionar. O restante será mantido.</p><div class="pageArrows"><button type="button">‹</button><b></b><button type="button">›</button></div><div class="mapCanvas"><img alt="Página do modelo"><div></div></div><div class="mapControls"><select aria-label="Função da área"></select><input maxlength="85" placeholder="Descrição do campo"><button type="button">+ Área</button><button type="button">Excluir área</button></div><label>Fim do cabeçalho (%)<input class="headerEnd" type="number" min="0" max="65" step="0.1"></label>'
 const hit=selector=>root.querySelector(selector)
 const surface=hit('.mapCanvas'),layer=hit('.mapCanvas div'),select=hit('select'),input=hit('.mapControls input'),header=hit('.headerEnd')
 const arrows=root.querySelectorAll('.pageArrows button'),buttons=root.querySelectorAll('.mapControls button')
 const kinds={item:'Questão',title:'Título',text:'Conteúdo',school:'Escola',blank:'Apagar'}
 for(const [k,label] of Object.entries(kinds))select.add(new Option(label,k))
 const current=()=>visual.pages[page],boxes=()=>current().boxes,selected=()=>boxes()[sel]
 function position(el,b){Object.assign(el.style,{left:b.x/10+'%',top:b.y/10+'%',width:b.w/10+'%',height:b.h/10+'%'})}
 function focus(){
  const b=selected()
  select.disabled=input.disabled=buttons[1].disabled=!b
  input.value=b?.label||'';select.value=b?.k||''
  ;[...layer.children].forEach((el,i)=>el.classList.toggle('selected',i===sel))
 }
 function draw(){
  const p=current()
  hit('.pageArrows b').textContent=(page+1)+' / '+source.length
  arrows[0].disabled=!page;arrows[1].disabled=page===source.length-1
  hit('img').src='data:image/jpeg;base64,'+source[page].data
  header.value=p.header/10;layer.replaceChildren()
  for(const [i,b] of boxes().entries()){
   const el=document.createElement('button')
   el.type='button';el.textContent=i+1;el.setAttribute('aria-label',kinds[b.k]+' '+(i+1))
   const corner=document.createElement('i');el.append(corner)
   position(el,b);layer.append(el)
   el.onclick=()=>{sel=i;focus()}
   el.onpointerdown=e=>{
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
  focus()
 }
 input.oninput=()=>selected().label=input.value
 select.onchange=()=>selected().k=select.value
 header.oninput=()=>{current().header=clamp(header.value*10,0,650)}
 arrows.forEach((a,i)=>a.onclick=()=>{page+=i?1:-1;sel=0;draw()})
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
