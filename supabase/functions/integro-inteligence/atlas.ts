// The planner owns the geographic scope and teaching goal. Lookup and rendering
// are deterministic. No model-supplied URLs, paths, executable code or borders.
import {catalog,layerData,totals} from './atlasPack.ts'
import {glyphs} from './letters.ts'
import {encode} from './encoder.js'
type Obj=Record<string,any>
type Row=[string,string,string,string,number[][]]
type Point=[number,number]
const nrm=(x:string)=>x.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()
const safe=(x:unknown,max=52)=>typeof x==='string'?x.replace(/[^\p{L}\p{N} .,()/'·–—-]/gu,' ').replace(/\s+/g,' ').trim().slice(0,max):''
const codes=(a:unknown)=>Array.isArray(a)?Array.from(new Set(a.slice(0,260).map(x=>safe(x,14).toUpperCase()).filter(Boolean))):[]
const check=(ok:unknown)=>{if(!ok)throw Error('mapCoverage')}
async function decode(value:string){
 const bytes=Uint8Array.from(atob(value),c=>c.charCodeAt(0))
 return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json()
}
const named=Object.entries(catalog).flatMap(([key,names])=>names.map(name=>[key,nrm(name||'')])).filter(([,s])=>s.length>=3).sort((a,b)=>b[1].length-a[1].length)
export function locations(text:string){
 let rest=' '+nrm(text)+' '
 const found=new Set<string>()
 for(const [key,s] of named){
  if(rest.includes(' '+s+' ')){found.add(key);rest=rest.replaceAll(' '+s+' ','  ')}
 }
 return Array.from(found)
}
export const atlasCount=(code:string)=>totals[code]||0
export const noModern=/\b(?:colonias?|colonial|antiguidade|antiga|imperios?|historico|historica|medieval|biomas?|clima|relevo|municipios?|distritos? escolares|bac[ií]as?|hidrografia|vegetacao|placas tectonicas|fusos|bairros?|rodovias?|capitanias|historical|ancient|empires?|colonies)\b/
export function atlasPlan(p:Obj,request:string){
 const spec=p.geography||{},match=locations(request)
 const inferred=locations(safe(p.title))
 const level=spec.level==='countries'?'countries':'admin1'
 const globe=level==='countries'
 const key=safe(spec.country,3).toUpperCase()
 const country=globe?'WORLD':match.length===1?match[0]:key||inferred[0]
 check(!noModern.test(request)&&country&&Object.hasOwn(layerData,country))
 if(!globe&&key&&match.length===1&&key!==country&&Object.hasOwn(layerData,key))throw Error('mapCoverage')
 const selected=codes(spec.units)
 if(globe)check(selected.length>=2&&match.every(k=>selected.includes(k)))
 const blank=/mapa mudo|sem (?:as? |os? )?(?:numeros|rotulos|identificacao)/.test(request)||spec.labels==='off'&&!/numerad/.test(request)
 const paint=!!p.outline
 const legend=/sem (?:a )?legenda/.test(request)?'none':/legenda (?:em branco|vazia)|preench\w* (?:os )?nomes/.test(request)?'write':
   spec.legend==='none'&&!paint&&!/legenda/.test(request)?'none':spec.legend==='write'?'write':'names'
 const groups=(Array.isArray(spec.groups)?spec.groups:[]).slice(0,12).map((g:Obj)=>({label:safe(g?.label,36),units:codes(g?.units)}))
 const title=safe(p.title)
 return {kind:'map',layer:'atlas',country,level,title:!title||/mundi|world map|indisponivel/.test(nrm(title))||!globe&&!inferred.includes(country)?catalog[country]?.[0]||'Divisão política':title,
  outline:paint,before:p.before,selected,groups,blank,legend}
}
let font:Promise<any>|undefined
const deg=Math.PI/180
// Project around the selected data, including regions crossing longitude 180.
function project(rows:Row[]){
 let ax=0,ay=0,az=0
 const shapes=rows.map(r=>r[4].map(path=>{
  let a=0,b=0
  const ring:Point[]=[]
  for(let i=0;i<path.length;i+=2){
   a+=path[i];b+=path[i+1]
   const x=a*deg/10000,y=b*deg/10000
   ring.push([x,y])
  }
  const [x,y]=ring[0]
  let size=0
  for(let j=1;j<ring.length;j++){
   const u=ring[j-1],v=ring[j]
   size+=(u[0]-x)*(v[1]-y)-(v[0]-x)*(u[1]-y)
  }
  const weight=Math.abs(size)*Math.cos(y)
  ax+=weight*Math.cos(y)*Math.cos(x);ay+=weight*Math.cos(y)*Math.sin(x);az+=weight*Math.sin(y)
  return ring
 }))
 const lon=Math.atan2(ay,ax),lat=Math.atan2(az,Math.hypot(ax,ay)),cs=Math.cos(lat),sn=Math.sin(lat)
 const broad=shapes.some(area=>area.some(([[x,y]])=>cs*Math.cos(y)*Math.cos(x-lon)+sn*Math.sin(y)<0.08))
 for(const area of shapes)for(const ring of area)for(const pt of ring){
  const [x,y]=pt
  if(broad){pt[0]=x*Math.cos(y*.6);pt[1]=-y;continue}
  const u=Math.cos(y)*Math.cos(x-lon),v=Math.sin(y),k=Math.sqrt(2/(1+sn*v+cs*u))
  pt[0]=k*Math.cos(y)*Math.sin(x-lon);pt[1]=k*(sn*u-cs*v)
 }
 return shapes
}
function fit(paths:Point[][][],x:number,y:number,w:number,h:number){
 let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity
 for(const area of paths)for(const ring of area)for(const [a,b] of ring){
  x0=Math.min(a,x0);y0=Math.min(b,y0);x1=Math.max(a,x1);y1=Math.max(b,y1)
 }
 const k=Math.min(w/(x1-x0),h/(y1-y0))
 check(Number.isFinite(k)&&k>0)
 return paths.map(area=>area.map(ring=>ring.map(([u,v])=>[x+w/2+(u-(x0+x1)/2)*k,y+h/2+(v-(y0+y1)/2)*k] as Point)))
}
const ink=[17,35,43],green=[0,92,74],gray=[96,115,119],white=[255,255,255]
// Only synchronous drawing occurs between acquiring and encoding a surface.
// Reuse bounded scratch space across panels and reset it before each draw.
let pixels=new Uint8Array(0),ownersBuffer=new Uint16Array(0),distBuffer=new Uint16Array(0)
function sheet(w:number,h:number,alphabet:Obj){
 if(pixels.length<w*h*4)pixels=new Uint8Array(w*h*4)
 const data=pixels.subarray(0,w*h*4).fill(255)
 function dot(x:number,y:number,c:number[],alpha=255){
  if(x<0||y<0||x>=w||y>=h)return
  const i=(y*w+x)*4
  for(let k=0;k<3;k++)data[i+k]=alpha===255?c[k]:(data[i+k]*(255-alpha)+c[k]*alpha)/255
 }
 function line(x0:number,y0:number,x1:number,y1:number,c=ink,t=3){
  const n=Math.ceil(Math.max(Math.abs(x1-x0),Math.abs(y1-y0)))||1
  for(let i=0;i<=n;i++){
   const x=Math.round(x0+(x1-x0)*i/n),y=Math.round(y0+(y1-y0)*i/n)
   for(let a=0;a<t;a++)for(let b=0;b<t;b++)dot(x+a-(t>>1),y+b-(t>>1),c)
  }
 }
 function box(x:number,y:number,a:number,b:number,c=ink,t=3){
  line(x,y,x+a,y,c,t);line(x+a,y,x+a,y+b,c,t);line(x+a,y+b,x,y+b,c,t);line(x,y+b,x,y,c,t)
 }
 function label(s:string,x:number,y:number,px:number,max:number,bold=false,align='left',color=ink){
  const abc=bold?alphabet.bold:alphabet.regular
  const letters=Array.from(s).map(ch=>abc[ch]||abc[ch.normalize('NFD')[0]]||abc['?'])
  const size=letters.reduce((n,r)=>n+r[4],0),k=Math.min(px/44,max/size)
  x-=align==='right'?size*k:align==='center'?size*k*.5:0
  for(const g of letters){
   const [a,b,c,d,adv]=g
   const bitmap=g.bytes??(g.bytes=atob(g[5]))
   for(let j=0;j<d*k;j++)for(let i=0;i<c*k;i++){
    const alpha=bitmap.charCodeAt(Math.floor(j/k)*c+Math.floor(i/k))
    if(alpha)dot(Math.round(x+a*k+i),Math.round(y+b*k+j),color,alpha)
   }
   x+=adv*k
  }
 }
 function outline(area:Point[][],t=3){
  for(const ring of area){
   let last=ring[ring.length-1]
   for(const pt of ring){line(last[0],last[1],pt[0],pt[1],ink,t);last=pt}
  }
 }
 function jpeg(){
  const bytes=encode({width:w,height:h,data},90).data
  data.fill(255)
  let raw=''
  for(let i=0;i<bytes.length;i+=16384)raw+=String.fromCharCode(...bytes.subarray(i,i+16384))
  return btoa(raw)
 }
 return {line,box,label,outline,jpeg}
}
// Scanline even–odd fill with a distance transform for interior labels.
// The central point of a bounding box could be in an adjacent state or at sea.
function anchors(shapes:Point[][][],w:number,h:number){
 if(ownersBuffer.length<w*h){ownersBuffer=new Uint16Array(w*h);distBuffer=new Uint16Array(w*h)}
 const owners=ownersBuffer.subarray(0,w*h).fill(0),dist=distBuffer.subarray(0,w*h).fill(0)
 shapes.forEach((area,j)=>{
  const cuts:number[][]=[]
  for(const ring of area){
   let [u,v]=ring.at(-1)!
   for(const [x,y] of ring){
    for(let row=Math.ceil(Math.min(v,y));row<Math.max(v,y);row++){
     (cuts[row]??=[]).push(u+(row-v)*(x-u)/(y-v))
    }
    u=x;v=y
   }
  }
  cuts.forEach((xs,row)=>{
   xs.sort((a,b)=>a-b)
   for(let i=1;i<xs.length;i+=2)owners.fill(j+1,row*w+Math.ceil(xs[i-1]),row*w+Math.ceil(xs[i]))
  })
 })
 const best=shapes.map(area=>({x:area[0][0][0],y:area[0][0][1],r:0}))
 for(let i=w;i<owners.length-w;i++){
  const n=owners[i]
  if(n)dist[i]=n===owners[i-1]&&n===owners[i-w]?Math.min(dist[i-1],dist[i-w])+1:1
 }
 for(let i=owners.length-w-1;i>=w;i--){
  const n=owners[i]
  if(!n)continue
  const r=dist[i]=n===owners[i+1]&&n===owners[i+w]?Math.min(dist[i],dist[i+1]+1,dist[i+w]+1):1
  if(r>best[n-1].r)best[n-1]={x:i%w,y:Math.floor(i/w),r}
 }
 return best
}
export async function drawAtlas(p:Obj){
 const [atlas,abc]=await Promise.all([decode(layerData[p.country]) as Promise<Row[]>,font??=decode(glyphs)])
 const rows=atlas.filter(r=>!p.selected.length||p.selected.includes(r[0]))
 check(rows.length>=2&&(!p.selected.length||rows.length===p.selected.length))
 const names=rows.map(r=>rows.some(a=>a!==r&&a[1]===r[1])?r[2]:r[1])
 const ids=rows.map(r=>r[0])
 const groups=p.groups as {label:string,units:string[]}[]
 const grouped=groups.length>0
 if(grouped){
  const all=groups.flatMap(g=>g.units)
  check(groups.every(g=>g.label&&g.units.length)&&all.length===rows.length&&ids.every(id=>all.includes(id)))
 }
 const dense=rows.length>56
 if(dense&&!grouped&&p.legend!=='none')p.legend='write'
 const numbers=!p.blank&&!dense
 const entries=p.legend==='none'?[]:grouped?groups.map(g=>g.label):dense?Array.from({length:Math.min(12,Math.ceil(Math.sqrt(rows.length)))},()=> ''):names
 const side=entries.length>0&&entries.length<=11
 const cols=entries.length<=18?2:entries.length<=36?3:4
 const w=1664,h=side?1264:1254+Math.ceil(entries.length/cols)*52
 const right=side?1112:w-20,bot=side?h-80:1090
 const shapes=project(rows)
 const area=fit(shapes,62,156,right-116,bot-206)
 const map=sheet(w,h,abc)
 const {line,label,outline,box}=map
 label(p.title,30,68,49,1220,true)
 label(p.outline?'Mapa para colorir':'Mapa político',w-28,65,30,370,false,'right',green)
 line(28,95,w-28,95,green,4)
 for(const a of area)outline(a,rows.length>42?2:4)
 const marks=anchors(area,w,bot)
 const small=marks.map((pt,i)=>({...pt,i})).filter(pt=>pt.r<23).sort((a,b)=>a.r-b.r)
 const insets=side&&entries.length<=9&&!p.blank?small.slice(0,Math.min(2,Math.floor((1100-entries.length*76)/245))):[]
 const offsets:{x:number,y:number}[]=[]
 if(numbers){
  for(const [i,{x,y,r}] of marks.entries()){
   const text=String(i+1),size=rows.length>30?24:33
   let tx=x,ty=y
   if(r<size*.8){
    let cost=Infinity
    for(let rad=44;rad<=210;rad+=18)for(let a=0;a<16;a++){
     const X=x+rad*Math.cos(a*Math.PI/8),Y=y+rad*Math.sin(a*Math.PI/8)
     if(X<50||Y<132||X>right-36||Y>bot-28)continue
     if(offsets.some(pt=>Math.abs(pt.x-X)<54&&Math.abs(pt.y-Y)<40)||marks.some(pt=>Math.abs(pt.x-X)<47&&Math.abs(pt.y-Y)<38))continue
     const score=rad+Math.abs(Y-y)*.2
     if(score<cost){cost=score;tx=X;ty=Y}
    }
    if(tx!==x||ty!==y){
     line(x,y,x+(tx-x)*.63,y+(ty-y)*.63,gray,2)
     box(x-1,y-1,2,2,ink,2)
    }
   }
   offsets.push({x:tx,y:ty})
   for(const [a,b] of [[-2,0],[2,0],[0,-2],[0,2]])label(text,tx+a,ty+size*.36+b,size,52,true,'center',white)
   label(text,tx,ty+size*.36,size,52,true,'center')
  }
 }
 if(entries.length){
  const x=side?right+32:32,top=side?158:1127
  if(side)line(right,130,right,bot,gray,2)
  else line(32,1076,w-32,1076,gray,2)
  label('Legenda',x,top,34,250,true,'left',green)
  const step=side?Math.min(91,Math.floor((bot-top-42-235*insets.length)/entries.length)):52
  entries.forEach((s,i)=>{
   const Y=top+62+(side?i:Math.floor(i/cols))*step
   const width=side?w-x-29:Math.floor((w-56)/cols)-14
   const X=x+(side?0:(i%cols)*(width+14))
   const key=numbers&&!grouped
   const L=X+(key?94:54)
   box(X,Y-28,35,35,ink,3)
   if(key)label(String(i+1),X+69,Y,26,42,true,'center')
   if(p.legend==='write'||!s)line(L,Y+4,X+width-10,Y+4,gray,2)
   else{
    const space=width-(L-X)-8
    if(side&&s.length>=25&&s.includes(' ')){
     const ix=s.lastIndexOf(' ',22)
     label(s.slice(0,ix),L,Y-9,26,space)
     label(s.slice(ix+1),L,Y+20,26,space)
    }else label(s,L,Y,side?27:25,space)
   }
  })
  insets.forEach(({i},j)=>{
   const y=bot-(insets.length-j)*232
   box(x,y,w-x-32,214,gray,2)
   label('Ampliação '+(i+1),x+18,y+41,25,440,true,'left',green)
   outline(fit([shapes[i]],x+36,y+62,w-x-104,132)[0],3)
  })
 }
 line(30,h-61,w-30,h-61,gray,2)
 label('Base cartográfica · Natural Earth',30,h-22,24,620,false,'left',gray)
 label(insets.length?'Ampliações em escalas diferentes':p.outline?'Use as áreas delimitadas para pintar.':'Limites simplificados para estudo',w-28,h-22,24,890,false,'right',gray)
 p.units=rows.map(([id,,,type],i)=>({id,name:names[i],type,...numbers?{number:i+1}:{}}))
 p.legendEntries=p.legend==='write'||(dense&&!grouped)?entries.map(()=> ''):entries
 p.enlarged=insets.map(s=>s.i+1)
 p.blank=!numbers
 p.description=p.title+' · '+rows.length+' áreas com contornos individuais.'+(numbers?' Números no mapa.':' Sem números.')+
  (entries.length?' Legenda com '+entries.length+' quadrados em branco.':' Sem legenda.')+(insets.length?' Ampliações dos números '+p.enlarged.join(', ')+'.':'')
 delete p.selected
 return map.jpeg()
}

// Equal parts cannot be left to an image generator. The diagram is bound to
// a question by the same index and sent through the same final visual review.
export async function drawParts(p:Obj){
 const {form,columns,rows,copies}=p
 const abc=await (font??=decode(glyphs))
 const wide=form==='bar',across=wide?1:Math.min(copies,2)
 const bands=Math.ceil(copies/across)
 const w=wide||across===2?1576:1140
 const step=wide?222:across===1?768:640
 const h=180+step*bands
 const {label,box,line,jpeg}=sheet(w,h,abc)
 label(p.title,36,65,41,w-72,true,'left',green)
 line(32,96,w-32,96,green)
 for(let i=0;i<copies;i++){
  const cx=w/across*(i%across+.5),cy=127+step*(Math.floor(i/across)+.5),a=(step-66)/2
  if(form==='circle'){
   const point=(k:number):Point=>[cx+a*Math.sin(k*Math.PI*2),cy-a*Math.cos(k*Math.PI*2)]
   for(let j=0;j<720;j++){
    const u=point(j/720),v=point((j+1)/720)
    line(u[0],u[1],v[0],v[1],ink,5)
   }
   for(let j=0;j<columns;j++){const [x,y]=point(j/columns);line(cx,cy,x,y,ink,4)}
  }else{
   const width=wide?w-124:2*a
   box(cx-width/2,cy-a,width,2*a,ink,5)
   for(let j=1;j<columns;j++){const x=cx-width/2+j*width/columns;line(x,cy-a,x,cy+a,ink,4)}
   for(let j=1;j<rows;j++){const y=cy-a+j*2*a/rows;line(cx-width/2,y,cx+width/2,y,ink,4)}
  }
 }
 return jpeg()
}
