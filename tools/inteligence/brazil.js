// IBGE, API de Malhas v3, Brasil por UF, qualidade intermediária.
// Each point packs (longitude + 75, 6 - latitude) in millidegrees, radix 50000.
import mesh from './brMesh.json' with {type:'json'}
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
export const states={
 11:['RO','Rondônia',-63,-10.7],12:['AC','Acre',-70.2,-9.25],13:['AM','Amazonas',-64,-4.4],
 14:['RR','Roraima',-61.2,1.85],15:['PA','Pará',-52.9,-4.4],16:['AP','Amapá',-51.9,1.4],
 17:['TO','Tocantins',-48.25,-10.4],21:['MA','Maranhão',-45.3,-5.25],22:['PI','Piauí',-42.9,-7.55],
 23:['CE','Ceará',-39.5,-5.15],24:['RN','Rio Grande do Norte',-36.55,-5.8,745,185],
 25:['PB','Paraíba',-36.5,-7.15,745,217],26:['PE','Pernambuco',-36.2,-8.38,758,253],
 27:['AL','Alagoas',-36.65,-9.57,747,290],28:['SE','Sergipe',-37.35,-10.6,732,325],
 29:['BA','Bahia',-41.7,-12.4],31:['MG','Minas Gerais',-44.5,-18.75],32:['ES','Espírito Santo',-40.6,-19.6,665,542],
 33:['RJ','Rio de Janeiro',-42.65,-22.25,629,606],35:['SP','São Paulo',-48.45,-22],
 41:['PR','Paraná',-51.45,-24.7],42:['SC','Santa Catarina',-50.4,-27.18,555,696],
 43:['RS','Rio Grande do Sul',-53.45,-29.9],50:['MS','Mato Grosso do Sul',-54.8,-20.6],
 51:['MT','Mato Grosso',-55.9,-12.8],52:['GO','Goiás',-49.8,-16.75],53:['DF','Distrito Federal',-47.87,-15.77,420,482]
}
const regions=['Norte','Nordeste','Sudeste','Sul','Centro-Oeste']
const paint=/\b(pint\w*|colori\w*|colora\w*|cores diferentes|uma cor|legenda em branco|paint|colou?r|pinta\w*|ausmal\w*)\b/
export function mapOptions(p,sheet){
 if(p.kind!=='map')return null
 const title=norm(p.title),nodes=(p.nodes||[]).map(n=>norm(n.label))
 const item=sheet?.items?.[p.before-1]?.prompt||sheet?.items?.[0]?.prompt||''
 const task=norm([sheet?.spec?.topic,sheet?.title,sheet?.intro,item].join(' '))
 const text=[title,task,nodes.join(' ')].join(' ')
 const ufs=Object.values(states).filter(([abbr,name])=>nodes.includes(norm(name))||nodes.includes(norm(abbr)))
 const r=regions.filter(t=>nodes.includes(norm(t)))
 const national=/\b(brasil(eir\w*)?|brazil(ian)?)\b/.test(text)||ufs.length>=2||r.length>=3
 const admin=/\b(regi(ao|oes)|estados?|estaduais|estadual|politico|geopolitic\w*|ufs?|federativ\w*|macrorregioes|regions?|states?)\b/.test(text)
 if(!national||!(admin||p.regional||ufs.length>=2||r.length>=3)||/\b(biomas?|relevo|hidrografia|america do sul|continentes?|bacias? hidrograficas?|fusos horarios|climas?)\b/.test(title))return null
 const coloring=p.outline===true||paint.test(task+' '+title)
 const regional=p.regional===true||/regi(ao|oes)|region|macrorreg/.test(text)||r.length>1
 const blank=p.blank===true||/\b(sem (?:os )?(?:nomes|siglas|rotulos|identifica\w*)|mapa mudo|sem texto|sem letras|sem legenda de siglas)\b/.test(task+' '+title)
 const all=/\b(todas as siglas|com siglas|siglas (?:das|dos)|todas as ufs|todos os estados)\b/.test(task)
 const questions=norm((sheet?.items||[]).map(q=>q.prompt).join(' '))
 const names=Object.values(states).filter(state=>{
  const [abbr,name]=state
  if(ufs.includes(state))return true
  if(abbr==='PA')return /\b(?:o|do|no|estado|e) para\b/.test(questions)
  return new RegExp('\\b'+norm(name)+'\\b').test(questions)
 }).map(x=>x[0])
 if(!blank&&/distrito federal|brasilia|\bdf\b/.test(questions)&&!names.includes('DF'))names.push('DF')
 const onlyRegions=p.onlyRegions===true||/sem (?:os )?(?:estados|limites estaduais|divis[oõ]es estaduais)|somente (?:as )?regioes|apenas (?:as )?regioes/.test(task+' '+title)
 return {coloring,regional,onlyRegions,blank,all,names,legend:regional&&(coloring||/legenda/.test(text))&&!/sem legenda\b/.test(task)}
}
const project=(lon,lat)=>[8+(75+lon)*17,87+(6-lat)*17.8]
const unpack=n=>project(Math.floor(n/50000)/1000-75,6-(n%50000)/1000)
let cache
export function boundaries(){
 if(cache)return cache
 const edges=new Map()
 for(const [id,rings] of Object.entries(mesh)){
  for(const points of rings)for(let i=1;i<points.length;i++){
   const a=points[i-1],b=points[i]
   const key=a<b?a+'-'+b:b+'-'+a
   if(!edges.has(key))edges.set(key,{a,b,ids:[]})
   edges.get(key).ids.push(id)
  }
 }
 const lines={internal:[],regional:[],external:[]}
 for(const {a,b,ids} of edges.values()){
  const group=ids.length<2?'external':ids[0][0]===ids[1][0]?'internal':'regional'
  lines[group].push([unpack(a),unpack(b)])
 }
 return cache=lines
}
export function brazilMap(p,options,im){
 const width=1080,height=840
 const canvas=document.createElement('canvas')
 canvas.width=width*2;canvas.height=height*2
 const c=canvas.getContext('2d');c.scale(2,2)
 const ink='#171f23',gray='#596466'
 c.fillStyle='white';c.fillRect(0,0,width,height)
 const label=(s,x,y,pt=20,bold=600,align='left',max=width)=>{
  c.font=bold+' '+pt+'px Arial,sans-serif';c.fillStyle=ink;c.textBaseline='middle';c.textAlign=align;c.fillText(s,x,y,max)
 }
 const path=(pts,color=ink,weight=1.7)=>{
  c.beginPath();pts.forEach(([x,y],i)=>c[i?'lineTo':'moveTo'](x,y))
  c.strokeStyle=color;c.lineWidth=weight;c.stroke()
 }
 if(im){
  const k=79/Math.max(im.width,im.height)
  c.save();c.filter='grayscale(1)';c.drawImage(im,48-im.width*k/2,43-im.height*k/2,im.width*k,im.height*k);c.restore()
 }
 const {regional,onlyRegions,legend,coloring,blank,names,all}=options
 const title=onlyRegions?'Brasil · Grandes Regiões':regional?'Brasil · Estados e Grandes Regiões':'Brasil · Unidades da Federação'
 label(title,im?100:20,44,32,700,'left',680)
 path([[12,87],[1068,87]],gray,1.4)
 const edges=boundaries()
 const stroke=(set,tone,w)=>{
  c.beginPath()
  for(const [a,b] of set){c.moveTo(...a);c.lineTo(...b)}
  c.lineWidth=w;c.lineCap='round';c.strokeStyle=tone;c.stroke()
 }
 if(!onlyRegions)stroke(edges.internal,regional?'#879093':ink,regional?1.55:2.35)
 stroke(edges.regional,ink,regional?4.75:2.35)
 stroke(edges.external,ink,3.35)
 // Include the UF abbreviations when a question asks the pupil to locate states.
 const showAll=all||!names.length&&(!regional||!coloring)
 if(!blank&&!onlyRegions)for(const [code,name,lon,lat,tx,ty] of Object.values(states)){
  if(!showAll&&!names.includes(code))continue
  const [x,y]=project(lon,lat)
  const full=!showAll&&names.length<=8&&code!=='DF'
  const value=full?name:code
  if(tx){
   const left=full&&['PE','PB','AL','RN','SE'].includes(code)
   const X=left?696:tx
   path([[x,y],[code==='DF'?X+31:X-6,ty]],gray,1.6)
   c.fillStyle=ink;c.beginPath();c.arc(x,y,2.5,0,2*Math.PI);c.fill()
   label(value,X,ty,full?18:20,650,'left',left?89:Math.min(192,777-X))
  }else if(full&&['MS','MG','MT','PR','RS','RO','TO','PI','GO','CE','MA','RR','AP','AC'].includes(code)){
   const rows=name==='Mato Grosso do Sul'?['Mato Grosso','do Sul']:name.split(' ')
   rows.forEach((t,i)=>label(t,x,y+19*(i-(rows.length-1)/2),17,650,'center',code==='MS'?91:74))
  }else label(value,x,y,full?21:19,650,'center',full?122:32)
 }
 label('N',65,136,22,700,'center')
 c.beginPath();c.moveTo(65,153);c.lineTo(51,202);c.lineTo(65,191);c.lineTo(79,202);c.closePath();c.fillStyle=ink;c.fill()
 path([[796,111],[796,780]],'#afb8ba',1.4)
 const X=820
 label(legend?'Legenda':'Limites',X,143,27,700)
 if(legend){
  label('Cor',X,191,19);label('Nome da região',X+60,191,19)
  for(let i=0;i<5;i++){
   const y=227+75*i
   c.lineWidth=2;c.strokeStyle=ink;c.strokeRect(X,y,37,37)
   path([[X+55,y+37],[1059,y+37]],gray,1.6)
  }
 }
 const y=legend?637:232
 if(regional){
  path([[X,y],[X+46,y]],ink,4.75)
  label('Região',X+61,y,21)
 }
 if(!onlyRegions){
  path([[X,y+49],[X+46,y+49]],regional?'#879093':ink,regional?1.55:2.35)
  label('Estado ou DF',X+61,y+49,21,600,'left',167)
 }
 if(!regional&&coloring)label('Pinte no mapa.',X,y+155,20,500)
 label('Fonte cartográfica · IBGE, Malhas territoriais por UF',1057,811,17,500,'right')
 const data=canvas.toDataURL('image/png').split(',')[1]
 canvas.width=0
 return {kind:p.kind,title:p.title||title,description:title,before:p.before,printMap:true,width,height,data}
}
