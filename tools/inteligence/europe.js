import {geoAzimuthalEqualArea,geoPath,geoContains} from 'd3-geo'
import {feature,merge} from 'topojson-client'
// Natural Earth 50m admin_0_countries + Crimea, admin_0_breakaway_disputed_areas.
import ukraine from './ukraine.json' with {type:'json'}
import atlas from 'world-atlas/countries-50m.json'
// ISO 3166-1, Natural Earth ID, interior anchor. Neighbours are included
// without revealing membership through fill, stroke or typography.
export const anchors={
 DE:['276',10.4,51.1],AT:['040',14.2,47.6],BE:['056',4.65,50.65],BG:['100',25.1,42.6],
 CY:['196',33.2,35.05],HR:['191',16.2,45.6],DK:['208',9.3,56.2],SK:['703',19.7,48.65],
 SI:['705',14.9,46.15],ES:['724',-3.5,40],EE:['233',25.6,58.6],FI:['246',27.5,64.7],
 FR:['250',2.45,46.65],GR:['300',21.8,39.4],HU:['348',19.5,47.1],IE:['372',-8,53.3],
 IT:['380',12.6,42.8],LV:['428',25.8,56.84],LT:['440',23.7,55.25],LU:['442',6.1,49.8],
 MT:['470',14.43,35.89],NL:['528',5.65,52.26],PL:['616',19.4,52.1],PT:['620',-8.04,39.65],
 CZ:['203',15.5,49.8],RO:['642',24.8,45.85],SE:['752',15.4,60.35],
 GB:['826',-2.0,53.4],NO:['578',8.65,60.9],CH:['756',8.2,46.85],RS:['688',20.9,44.15],UA:['804',31.2,49]
}
const items=atlas.objects.countries.geometries
const all=feature(atlas,atlas.objects.countries).features
const island=merge(atlas,items.filter(f=>f.id==='196'||f.properties.name==='N. Cyprus'))
const w=1170,h=1040
const frame=geoAzimuthalEqualArea().rotate([-14,-52]).scale(1325).translate([509,553]).clipExtent([[12,85],[w-12,h-58]])
const shapes={}
for(const [code,[id,x,y]] of Object.entries(anchors)){
 const shape=code==='UA'?ukraine:code==='CY'?island:all.find(f=>f.id===id)
 if(!shape||!geoContains(shape,[x,y]))throw Error('Invalid atlas anchor '+code)
 shapes[code]=shape
}
export function europeMap(p){
 const outsiders=['GB','NO','CH','RS','UA']
 const include=code=>!outsiders.includes(code)||!p.compare?.length||p.compare.includes(code)
 const canvas=document.createElement('canvas')
 canvas.width=w*2;canvas.height=h*2
 const c=canvas.getContext('2d');c.scale(2,2);c.lineJoin='round';c.lineCap='round'
 const ink='#111e22'
 const rect=(x,y,a,b,fill='white',stroke='',sw=2)=>{
  c.fillStyle=fill;c.fillRect(x,y,a,b)
  if(stroke){c.lineWidth=sw;c.strokeStyle=stroke;c.strokeRect(x,y,a,b)}
 }
 function text(s,x,y,pt=24,weight=600,align='center',tone=ink){
  c.fillStyle=tone;c.font=weight+' '+pt+'px Arial,sans-serif';c.textAlign=align;c.textBaseline='middle';c.fillText(s,x,y)
 }
 function path(shape,projection,fill,stroke,sw){
  c.beginPath();geoPath(projection,c)(shape)
  c.fillStyle=fill;c.fill();c.lineWidth=sw;c.strokeStyle=stroke;c.stroke()
 }
 rect(0,0,w,h)
 const heading=p.title||'Europa  /  União Europeia'
 c.font='700 36px Arial,sans-serif'
 text(heading,18,40,Math.min(36,36*860/c.measureText(heading).width),700,'left')
 text('Divisão política',w-18,40,25,500,'right')
 rect(12,80,w-24,2,ink)
 for(const f of all)path(f,frame,'#dfe3e4','#9da8ab',1.25)
 for(const [code,shape] of Object.entries(shapes)){
  if(include(code))path(shape,frame,'white',ink,2.45)
  else if(code==='UA')path(shape,frame,'#dfe3e4','#9da8ab',1.25)
 }
 for(const [code,[,lon,lat]] of Object.entries(anchors)){
  if(p.blank||!include(code))continue
  const [x,y]=frame([lon,lat])
  const to=({LU:[-92,24],MT:[-66,15],CY:[-1,-57],PT:[-56,-3],HR:[32,32],BE:[-70,1],NL:[-30,-59],SI:[-66,36],DK:[-54,-36]})[code]
  if(to){
   c.beginPath();c.moveTo(x,y);c.lineTo(x+to[0]*.74,y+to[1]*.74);c.lineWidth=1.65;c.strokeStyle=ink;c.stroke()
  }
  const a=x+(to?.[0]||0)+(code==='IT'?3:code==='SE'?3:code==='GB'?3:0),b=y+(to?.[1]||0)+(code==='SK'?2:code==='GB'?-6:code==='IT'?2:0)
  c.font='700 19px Arial,sans-serif';c.textBaseline='middle';c.textAlign='center'
  c.strokeStyle='white';c.lineWidth=2.5;c.strokeText(code,a,b)
  text(code,a,b,19,700)
 }
 if(p.legend!=='none'){
  rect(18,92,313,192,'white','#627275')
  text('Legenda',36,120,27,700,'left')
  for(const [i,s] of ['Membro da UE','Fora da UE'].entries()){
   rect(37,151+i*65,47,43,'white',ink,2.5)
   if(p.legend==='write')rect(101,190+i*65,208,1.6,ink)
   else text(s,101,174+i*65,25,500,'left')
  }
 }
 text('N',1037,130,25,700)
 c.beginPath();c.moveTo(1037,149);c.lineTo(1023,196);c.lineTo(1037,186);c.lineTo(1051,196);c.closePath();c.fill()
 for(const [i,code] of ['LU','MT','CY'].entries()){
  const y=403+185*i,x=951
  rect(x,y,195,170,'white','#647579',1.8)
  const [,lon,lat]=anchors[code]
  const pr=geoAzimuthalEqualArea().rotate([-lon,-lat]).fitExtent([[x+14,y+43],[x+181,y+156]],shapes[code])
  path(shapes[code],pr,'white',ink,2.8)
  text(p.blank?'Ampliação':code+'  ·  ampliação',x+98,y+23,21)
 }
 rect(12,h-53,w-24,1.6,ink)
 text('Recorte europeu · Natural Earth',18,h-25,21,500,'left')
 text(p.outline?(p.blank?'Pinte somente os países em branco.':'Pinte somente os países com sigla.'):'Divisas nacionais',w-18,h-25,22,600,'right')
 const data=canvas.toDataURL('image/png').split(',')[1]
 return {kind:'map',before:p.before,title:p.title,description:heading+(p.legend==='none'?'':', com legenda para completar.'),width:w,height:h,printMap:true,data}
}
