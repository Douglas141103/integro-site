import {europeMap} from './europe.js'
import {colonyMap} from './colonies.js'
import {oldColonyMap} from './legacyMaps.js'
import {mapOptions,brazilMap} from './brazil.js'
import {drawChart} from './chart.js'
import {geoEquirectangular,geoPath,geoNaturalEarth1} from 'd3-geo'
import {feature} from 'topojson-client'
import atlas from 'world-atlas/countries-50m.json'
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
 const dx=greek?9.8:Math.min(360,Math.max(s.composed ? .01 : 3.5,(Math.max(...lons)-Math.min(...lons))*1.38))
 const dy=greek?6.75:Math.min(175,Math.max(s.composed ? .01 : 3.1,(Math.max(...lats)-Math.min(...lats))*1.36))
 const small=w/h>1.8,pad=small?8:13
 const legend=Math.max(34,h*.08),title=greek||s.composed?0:Math.min(54,h*.13)
 const y0=title,mh=h-legend-y0
 const scale=Math.min((w-pad*2-(s.compact?w*.55:0))/dx/squeeze,(mh-pad*2)/dy)*180/Math.PI
 const projection=geoEquirectangular().center(mid).translate([w/(2*squeeze),y0+mh/2]).scale(scale).clipExtent([[0,y0],[w/squeeze,y0+mh]])
 const point=(lon,lat)=>{const [a,b]=projection([lon,lat]);return [a*squeeze,b]}
 c.fillStyle=sea;c.fillRect(0,y0,w,mh)
 c.save();c.scale(squeeze,1)
 coastline||=feature(atlas,atlas.objects.land)
 c.beginPath();geoPath(projection,c)(coastline)
 c.fillStyle='#f6e8c8';c.fill();c.lineWidth=1.65;c.strokeStyle='#8b805b';c.stroke()
 c.restore()
 if(title)write(c,s.title,w/2,title/2,title*.55,'bold',ink,'center',w-18)
 const fs=s.compact?19:small?Math.min(w*.036,h*.070):Math.min(w*.037,h*.048)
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
 }else if(s.compact){
  // Dense clusters get two label rails. Never discard a name for lack of room.
  const sorted=pts.map(p=>{const [x,y]=point(p.lon,p.lat);return {...p,x,y}}).sort((a,b)=>a.x-b.x)
  for(const [i,side] of [sorted.slice(0,Math.ceil(sorted.length/2)),sorted.slice(Math.ceil(sorted.length/2))].entries()){
   const step=(mh-83)/side.length
   side.sort((a,b)=>a.y-b.y).forEach(({label,mark,x,y},j)=>{
    const Y=y0+76+(j+.5)*step,X=i?w*.76:w*.24
    line(c,[[x,y],[X,Y]],'#526968',1.5)
    write(c,label,i?w-8:8,Y,21,'bold',mark==='sea'?'#125678':mark==='city'?rust:teal,i?'right':'left',w*.23-9,true)
   })
  }
  for(const {x,y,mark} of sorted)if(mark==='city'||mark==='island')symbol(c,x,y,mark,5.6)
 }else{
  const taken=[]
  const pins=s.composed?pts.filter(b=>['island','city'].includes(b.mark)).map(b=>point(b.lon,b.lat)):[]
  for(const b of pts.slice(0,24)){
   const [x,y]=point(b.lon,b.lat)
   if(!Number.isFinite(x+y))continue
   const pin=b.mark==='city'||b.mark==='island'
   if(pin)symbol(c,x,y,b.mark,fs*.30)
   c.font='bold '+fs+'px Arial,sans-serif'
   const tw=Math.min(w*.34,c.measureText(b.label).width+14)
   let box
   for(const [ox,oy] of [[0,pin?-1:0],[0,1.05],[1,0],[-1,0],[0,-2.1],[0,2.1]]){
    const a=range(x+ox*tw*.68,tw/2+4,w-tw/2-4),t=range(y+oy*fs*1.18,y0+fs*.7,h-legend-fs*.65)
    if(!pins.some(([u,v])=>Math.abs(a-u)<tw/2+8&&Math.abs(t-v)<fs*.85)&&
     !(s.composed&&a+tw/2>w-61&&t<y0+84)&&!taken.some(r=>Math.abs(r.a-a)<(tw+r.tw)/2&&Math.abs(r.t-t)<fs*1.02)){box={a,t,tw};break}
   }
   if(!box){if(s.composed)return false;continue}
   taken.push(box)
   if(pin&&(Math.abs(y-box.t)>fs*1.6||Math.abs(x-box.a)>fs))line(c,[[x,y],[box.a,box.t]],ink,1)
   write(c,b.label,box.a,box.t,fs,'bold',b.mark==='sea'?'#125678':pin?rust:ink,'center',tw-4,true)
  }
 }
 const compass=w-30,top=y0+18
 write(c,'N',compass,top,21,'bold',ink,'center',30,true)
 line(c,[[compass,top+13],[compass-10,top+45],[compass,top+38],[compass+10,top+45]],ink,2,true)
 const Y=h-legend*.5,sz=Math.min(24,legend*.58)
 let x=18
 const [city,island,credit]=({en:['City','Island','Map data'],es:['Ciudad','Isla','Base cartográfica'],de:['Stadt','Insel','Kartendaten']})[s.lang]||['Cidade','Ilha','Base cartográfica']
 for(const [k,t] of [['city',city],['island',island]]){
  if(!greek&&!pts.some(p=>p.mark===k))continue
  symbol(c,x,Y,k,sz*.40);write(c,t,x+16,Y,sz,'bold',ink,'left')
  x+=k==='city'?129:94
 }
 write(c,credit+' · Natural Earth',w-12,Y,sz*.88,500,ink,'right',w-x-18)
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
 const top=s.composed?6:Math.min(72,h*.19)
 c.fillStyle='#f4f7f4';c.fillRect(0,0,w,h)
 if(!s.composed)write(c,s.title,w/2,top*.5,Math.min(33,top*.56),'bold',ink,'center',w-36)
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
export function drawStudy(s,aspect=1.75,sheet){
 const br=mapOptions(s,sheet)
 if(br)return brazilMap(s,br,null)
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

// A themed vignette shares the title block. It never covers the cartography,
// plotted values, labels or legend. Scene illustrations retain the original JPEG.
const labels={
 'pt-BR':['Mapa','Gráfico','Esquema','Sequência','Comparação','Texto de apoio'],
 en:['Map','Chart','Diagram','Sequence','Comparison','Reading'],
 es:['Mapa','Gráfico','Esquema','Secuencia','Comparación','Texto de apoyo'],
 de:['Karte','Diagramm','Schema','Abfolge','Vergleich','Lesetext']
}
// Modern political outlines. Select whole polygons, so overseas possessions
// do not shrink the mainland and the sheet never clips a country at its edge.
let political
function countries(p){
 political||=feature(atlas,atlas.objects.countries)
 const world=p.layer==='world'
 const south=p.layer==='southAmerica'
 const bounds=south?[-94,-57,-30,13]:[-26,-36,53,38]
 const polygons=[]
 for(const f of political.features){
  const g=f.geometry
  for(const shape of (g.type==='Polygon'?[g.coordinates]:g.coordinates)){
   const [lon,lat]=shape[0][0]
   if(!world&&(lon<bounds[0]||lon>bounds[2]||lat<bounds[1]||lat>bounds[3]))continue
   if(!world&&!south&&f.properties.name==='N. Cyprus')continue
   if(!world&&!south&&['724','620','380','792','376','400','682','887','196','300','470','422','760','275','368','364','414','512','784','634','048'].includes(f.id))continue
   if(south&&['528','239','188','591','558','222','340','320','084','214','332','780','533','531','535','308','670'].includes(f.id))continue
   polygons.push(shape)
  }
 }
 if(!polygons.length)throw Error('Missing boundaries')
 const geom={type:'MultiPolygon',coordinates:polygons}
 const w=world?1650:south?900:1110,h=world?965:1100
 const canvas=document.createElement('canvas')
 canvas.width=w*2;canvas.height=h*2
 const c=canvas.getContext('2d');c.scale(2,2)
 c.fillStyle='white';c.fillRect(0,0,w,h)
 const projection=(world?geoNaturalEarth1():geoEquirectangular()).fitExtent([[24,96],[w-24,h-72]],geom)
 c.strokeStyle='#152428';c.lineJoin='round';c.lineWidth=world?1.6:2.7
 c.beginPath();geoPath(projection,c)(geom);c.stroke()
 write(c,p.title,20,44,34,700,ink,'left',w-45)
 line(c,[[20,78],[w-20,78]],ink,1.8)
 write(c,'Base cartográfica · Natural Earth',w-20,h-25,21,500,ink,'right')
 const data=canvas.toDataURL('image/png').split(',')[1];canvas.width=0
 return {kind:'map',title:p.title,before:p.before,printMap:true,description:p.title,width:w,height:h,data}
}
export async function composeFigure(p,photo,lang='pt-BR',sheet){
 const base={title:p.title,kind:p.kind,before:p.before,description:p.description||p.title}
 if(p.layer==='eu27')return europeMap(p)
 if(['africa','southAmerica','world'].includes(p.layer))return countries(p)
 if(p.layer==='colonies1775'||oldColonyMap(p,sheet))return colonyMap(p)
 let im=null
 if(photo){
  im=new Image()
  im.src='data:image/jpeg;base64,'+photo
  await im.decode()
  if(p.kind==='scene')return {...base,printMap:p.layer==='atlas',width:im.naturalWidth,height:im.naturalHeight,data:photo}
 }
 const br=mapOptions(p,sheet)
 if(br)return brazilMap(p,br,im)
 const w=760,scene=p.kind==='scene',region=p.kind==='map',stat=!!p.points
 const ix=scene?5:region?0:stat?1:p.kind==='sequence'?3:p.kind==='compare'?4:2
 const tag=(labels[lang]||labels['pt-BR'])[ix]
 const c=document.createElement('canvas').getContext('2d')
 const offset=im?136:96
 const lines=scene?wrap(c,p.description,w-64,26):[]
 const inner=scene?40+lines.length*35:region?508:stat?Math.max(390,p.points.length*58):p.nodes.length>3?500:312
 const h=offset+inner
 const dpi=region||stat?3:2
 c.canvas.width=w*dpi;c.canvas.height=h*dpi;c.scale(dpi,dpi)
 c.fillStyle='white';c.fillRect(0,0,w,h)
 const lead=im?offset+17:23
 if(im){
  const size=offset-12,k=size/Math.max(im.width,im.height)
  c.drawImage(im,(offset-k*im.width)/2,(offset-k*im.height)/2,im.width*k,im.height*k)
 }
 const rem=w-lead-19
 const head=tag+(p.unit?'   ·   '+p.unit:'')
 write(c,head.toLocaleUpperCase(lang),lead,im?28:23,22,'bold',teal,'left',rem)
 const titles=wrap(c,p.title,rem,32)
 if(im&&titles.length===2)titles.forEach((t,i)=>write(c,t,lead,67+i*39,32,'bold',ink,'left',rem))
 else write(c,p.title,lead,im?82:60,34,'bold',ink,'left',rem)
 c.save();c.translate(0,offset)
 const useOutline=stat&&/\b(?:pint\w*|colori\w*|sem preenchimento|paint|colour in)\b/.test(norm([sheet?.items?.[p.before-1]?.prompt,p.title,p.outline?'pintar':''].join(' ')))
 const spec={...p,composed:true,lang,useOutline}
 if(scene)lines.forEach((s,i)=>write(c,s,32,34+35*i,26,500,ink,'left',w-64))
 else if(stat)drawChart(c,w,inner,spec,write,line,lang)
 else if(region){
  // Retry with additional space for labels, never drop an unplaced label.
  if(!map(c,w,inner,spec)){
   const ok=map(c,w,inner,{...spec,compact:true})
   if(!ok)throw Error('mapLabels')
  }
 }else if(!scheme(c,w,inner,spec))throw Error('scheme')
 c.restore()
 line(c,[[0,offset],[w,offset]],'#b3c7c2',1.8)
 c.strokeStyle='#9bb3aa';c.lineWidth=2;c.strokeRect(1,1,w-2,h-2)
 const data=c.canvas.toDataURL('image/png').split(',')[1]
 c.canvas.width=0
 return {...base,width:w,height:h,data}
}
