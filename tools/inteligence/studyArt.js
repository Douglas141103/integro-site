import {geoEquirectangular,geoPath} from 'd3-geo'
import {feature} from 'topojson-client'
import atlas from 'world-atlas/land-50m.json'
let coastline
const ink='#12333b',sea='#d6edf3',teal='#006558',rust='#96451d'
const short=s=>String(s||'').replace(/[\r\n\u0000-\u001f]/g,' ').trim()
const norm=s=>short(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
function write(c,s,x,y,size,weight,color=ink,align='center',limit=1000,halo=false){
 c.font=weight+' '+size+'px Arial,sans-serif'
 c.textAlign=align;c.textBaseline='middle';c.lineJoin='round'
 if(halo){c.strokeStyle='#fffdf1';c.lineWidth=Math.max(2,size*.21);c.strokeText(s,x,y,limit)}
 c.fillStyle=color;c.fillText(s,x,y,limit)
}
function line(c,points,color,width=2,close=false){
 c.beginPath();points.forEach(([x,y],i)=>c[i?'lineTo':'moveTo'](x,y))
 if(close){c.closePath();c.fillStyle=color;c.fill()}
 else{c.strokeStyle=color;c.lineWidth=width;c.stroke()}
}
function symbol(c,x,y,k,r){
 const island=k==='island'
 c.save();c.translate(x,y);c.beginPath()
 if(island){c.rotate(Math.PI/4);c.rect(-r*.8,-r*.8,1.6*r,1.6*r)}
 else c.arc(0,0,r,0,Math.PI*2)
 c.fillStyle=island?teal:'#b03d19';c.fill()
 c.strokeStyle='#fff';c.lineWidth=2;c.stroke();c.restore()
}
function map(c,w,h,s){
 const greek=s.kind==='aegean'
 const pts=s.nodes.filter(b=>Number.isFinite(b.lon)&&Number.isFinite(b.lat)&&Math.abs(b.lon)<=180&&Math.abs(b.lat)<=90)
 if(!greek&&!pts.length)return false
 const lats=pts.map(n=>n.lat),lons=pts.map(n=>n.lon)
 const mean=a=>(Math.min(...a)+Math.max(...a))/2
 const mid=greek?[24.6,37.47]:[mean(lons),mean(lats)]
 const squeeze=Math.max(.38,Math.cos(mid[1]*Math.PI/180))
 const dx=greek?9.8:Math.min(360,Math.max(3.5,(Math.max(...lons)-Math.min(...lons))*1.38))
 const dy=greek?6.75:Math.min(175,Math.max(3.1,(Math.max(...lats)-Math.min(...lats))*1.36))
 const small=w/h>1.8,pad=small?8:13
 const legend=Math.max(34,h*.08),title=greek?0:Math.min(54,h*.13)
 const y0=title,mh=h-legend-y0
 const scale=Math.min((w-pad*2)/dx/squeeze,(mh-pad*2)/dy)*180/Math.PI
 const projection=geoEquirectangular().center(mid).translate([w/(2*squeeze),y0+mh/2]).scale(scale).clipExtent([[0,y0],[w/squeeze,y0+mh]])
 const point=(lon,lat)=>{const [a,b]=projection([lon,lat]);return [a*squeeze,b]}
 c.fillStyle=sea;c.fillRect(0,y0,w,mh)
 c.save();c.scale(squeeze,1)
 coastline||=feature(atlas,atlas.objects.land)
 c.beginPath();geoPath(projection,c)(coastline)
 c.fillStyle='#f6e8c8';c.fill();c.lineWidth=1.65;c.strokeStyle='#8b805b';c.stroke()
 c.restore()
 if(title)write(c,s.title,w/2,title/2,title*.55,'bold',ink,'center',w-18)
 const fs=small?Math.min(w*.036,h*.070):Math.min(w*.037,h*.048)
 const range=(n,low,high)=>Math.max(low,Math.min(high,n))
 if(greek){
  const label=(t,x,y,k=1,col=ink)=>{
   const [a,b]=point(x,y)
   write(c,t,a,b,fs*k,'bold',col,'center',w*.32,true)
  }
  label('GRÉCIA',21.55,39.76,.96)
  label('CONTINENTAL',21.55,39.32,.84)
  label('ÁSIA MENOR',28.22,38.23,.95)
  label('Mar Egeu',25.77,37.54,1,'#125678')
  label('Peloponeso',21.2,37.75,.83)
  label('Ática',23.79,38.55,.86)
  for(const [t,lon,lat,tx,ty,k] of [['Atenas',23.73,37.98,25.42,38.17,'city'],['Esparta',22.43,37.07,21.45,36.30,'city'],['Creta',24.93,35.22,26.7,35.14,'island']]){
   const [x,y]=point(lon,lat),[a,b]=point(tx,ty)
   line(c,[[x,y],[a,b]],ink,1.7)
   symbol(c,x,y,k,fs*.31)
   write(c,t,a,b,fs,'bold',k==='island'?teal:rust,'center',w*.20,true)
  }
 }else{
  const taken=[]
  for(const b of pts.slice(0,9)){
   const [x,y]=point(b.lon,b.lat)
   if(!Number.isFinite(x+y))continue
   const pin=b.mark==='city'||b.mark==='island'
   if(pin)symbol(c,x,y,b.mark,fs*.30)
   const tw=Math.min(w*.34,fs*b.label.length*.56+10)
   let box
   for(const [ox,oy] of [[0,pin?-1:0],[0,1.05],[1,0],[-1,0],[0,-2.1],[0,2.1]]){
    const a=range(x+ox*tw*.68,tw/2+4,w-tw/2-4),t=range(y+oy*fs*1.18,y0+fs*.7,h-legend-fs*.65)
    if(!taken.some(r=>Math.abs(r.a-a)<(tw+r.tw)/2&&Math.abs(r.t-t)<fs*1.02)){box={a,t,tw};break}
   }
   if(!box)continue
   taken.push(box)
   if(pin&&Math.abs(y-box.t)>fs*1.6)line(c,[[x,y],[box.a,box.t]],ink,1)
   write(c,b.label,box.a,box.t,fs,'bold',b.mark==='sea'?'#125678':pin?rust:ink,'center',tw-4,true)
  }
 }
 const compass=w-30,top=y0+18
 write(c,'N',compass,top,21,'bold',ink,'center',30,true)
 line(c,[[compass,top+13],[compass-10,top+45],[compass,top+38],[compass+10,top+45]],ink,2,true)
 const Y=h-legend*.5,sz=Math.min(24,legend*.58)
 let x=18
 for(const [k,t] of [['city','Cidade'],['island','Ilha']]){
  if(!greek&&!pts.some(p=>p.mark===k))continue
  symbol(c,x,Y,k,sz*.40);write(c,t,x+16,Y,sz,'bold',ink,'left')
  x+=k==='city'?129:94
 }
 write(c,'Base cartográfica · Natural Earth',w-12,Y,sz*.88,500,ink,'right',w-x-18)
 return true
}
function pictogram(c,s,x,y,r,i){
 const t=norm(s)
 c.save();c.translate(x,y);c.scale(r/30,r/30)
 c.fillStyle=i%2?rust:teal;c.beginPath();c.arc(0,0,30,0,Math.PI*2);c.fill()
 c.lineCap='round'
 const path=pts=>line(c,pts,'#fff',2.5)
 if(/agora|acropole|atenas|templo/.test(t)){
  path([[-18,-7],[0,-18],[18,-7],[-18,-7]])
  for(let k=-12;k<=12;k+=8)path([[k,-3],[k,11]])
  path([[-17,14],[17,14]])
 }else if(/campo|cultivo|agric/.test(t)){
  path([[0,17],[0,-3]])
  path([[0,4],[-12,1],[-17,-10],[-7,-9],[0,4]])
  path([[0,-3],[4,-14],[17,-17],[14,-6],[0,-3]])
  path([[-16,17],[-7,13],[9,13],[16,17]])
 }else if(/esparta/.test(t)){
  path([[-15,-13],[0,-18],[15,-13],[14,2],[10,11],[0,18],[-10,11],[-14,2],[-15,-13]])
  path([[-7,7],[0,-8],[7,7]])
 }else write(c,String(i+1),0,1,31,'bold','#fff')
 c.restore()
}
function wrap(c,text,w,size){
 c.font='500 '+size+'px Arial,sans-serif'
 const lines=[]
 for(const word of short(text).split(/\s+/)){
  const t=lines.length?lines.at(-1)+' '+word:word
  if(!lines.length||c.measureText(t).width>w)lines.push(word)
  else lines[lines.length-1]=t
 }
 return lines
}
function scheme(c,w,h,s){
 const nodes=s.nodes.slice(0,6),n=nodes.length
 if(!n)return false
 const top=Math.min(72,h*.19)
 c.fillStyle='#f4f7f4';c.fillRect(0,0,w,h)
 write(c,s.title,w/2,top*.5,Math.min(33,top*.56),'bold',ink,'center',w-36)
 const cols=n<=3?n:n===4?2:3,rows=Math.ceil(n/cols)
 const cw=(w-18)/cols,rh=(h-top-8)/rows
 for(const [i,b] of nodes.entries()){
  const left=9+(i%cols)*cw,y=top+Math.floor(i/cols)*rh,mid=left+cw/2
  c.fillStyle=i%2?'#f6e6d1':'#dceddf';c.fillRect(left+5,y,cw-10,rh-9)
  const radius=Math.min(rh*.16,rh>390?56:37)
  const offset=Math.max(0,(rh-300)*.3)
  pictogram(c,b.label,mid,y+radius+11+offset,radius,i)
  const yText=y+offset+radius*2+(rh>370?51:30)
  write(c,b.label,mid,yText,Math.min(31,rh*.137),'bold',i%2?rust:teal,'center',cw-26)
  let size=Math.min(rh>370?30:26,rh*.117),lines
  do{lines=wrap(c,b.detail,cw-30,size);if(yText+30+size*1.14*lines.length<y+rh-7||size<=14)break;size--}while(true)
  if(yText+30+size*1.14*lines.length>y+rh)return false
  lines.forEach((t,j)=>write(c,t,mid,yText+34+j*size*1.14,size,500,ink,'center',cw-24))
  if(s.kind==='sequence'&&i%cols<cols-1&&i<n-1)write(c,'→',left+cw,y+rh*.47,30,'bold',ink,'center',34,true)
 }
 return true
}
export function drawStudy(s,aspect=1.75){
 const w=760,h=Math.round(w/Math.min(2.36,Math.max(.92,aspect)))
 const canvas=document.createElement('canvas');canvas.width=w*2;canvas.height=h*2
 const c=canvas.getContext('2d');c.scale(2,2)
 c.fillStyle='white';c.fillRect(0,0,w,h)
 const ok=(s.kind==='map'||s.kind==='aegean'?map:scheme)(c,w,h,s)
 if(!ok)return null
 c.strokeStyle='#9bb3aa';c.lineWidth=2;c.strokeRect(1,1,w-2,h-2)
 const data=canvas.toDataURL('image/png').split(',')[1]
 canvas.width=0
 return {data,width:w,height:h,title:s.title,kind:s.kind}
}
