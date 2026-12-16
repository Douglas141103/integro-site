import {anchorFor,useFlow} from './styleFlow.js'
import {getSlots,cleanLegacy} from './themeLayout.js'
const canon=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
const node=(label,detail)=>({label,detail})
// A curated gazetteer for the Aegean exercise. Old conversations predate the
// structured visual plan. Only enable it for explicit geographic references.
export function panelsFor(meta,sheet){
 if(meta?.type==='key'||meta?.artMode==='no')return []
 if(meta?.figureVersion===1)return meta.panels||[]
 const fresh=useFlow(meta,sheet)||meta?.flow===true
 const topic=canon([sheet?.title,sheet?.spec?.topic].join(' '))
 const captions=canon([...(meta?.fills||[]),...(sheet?.items||[]).map(q=>q.prompt)].join(' '))
 const greek=/grecia antiga|territorio grego|grecia classica|mundo grego/.test(topic)
 const panels=(meta?.panels||[]).map(p=>({...p,nodes:p.nodes||[]}))
 if(!fresh&&greek&&/atenas/.test(captions)&&/esparta/.test(captions)&&/mar egeu|creta/.test(captions)&&/mapa/.test(topic+' '+captions)){
  const region=panels.find(p=>p.kind==='map'&&/grecia|egeu|grego|atenas/.test(canon(p.title+JSON.stringify(p.nodes))))
  if(region&&region.nodes.every(n=>/atenas|esparta|creta|mar egeu|asia menor|grecia|peloponeso|atica/.test(canon(n.label))))region.kind='aegean'
  else if(!fresh&&!panels.some(p=>p.kind==='map'||p.kind==='aegean'))panels.unshift({kind:'aegean',title:'Território grego',nodes:[]})
  if(!fresh&&!meta?.panels?.length&&/esquema/.test(captions)){
   if(/agora|acropole/.test(captions))panels.push({title:'Espaços da pólis',kind:'scheme',nodes:[node('Ágora','Praça de comércio e encontros'),node('Acrópole','Área elevada com templos'),node('Campos','Cultivo de alimentos')]})
   if(/comparativo|assembleia/.test(captions))panels.push({title:'Atenas e Esparta',kind:'compare',nodes:[node('Atenas','Na assembleia, os cidadãos debatiam e votavam propostas.'),node('Esparta','A educação dos meninos das famílias cidadãs valorizava a disciplina e a formação militar.')]})
  }
 }
 return panels.slice(0,6)
}
const prepared=new WeakMap()
// The binary envelope is fetched once per turn, separately from the text.
// Preserve null positions even after a partial generation.
export function unpackFigures(panels,blob){
 const bundle=blob?JSON.parse(blob):{v:1,images:panels.map(()=>null)}
 if(bundle?.v!==1||!Array.isArray(bundle.images)||bundle.images.length!==panels.length||
  panels.some((p,i)=>p.generated?!(typeof bundle.images[i]==='string'&&bundle.images[i].startsWith('/9j/')):bundle.images[i]!==null))throw Error('figureData')
 return bundle.images
}
const sets=new WeakMap()
async function composeSet(meta,sheet,loadLib,blob){
 const panels=meta.panels,lang=meta.lang||sheet?.lang||'pt-BR'
 if(!panels?.length||meta.artMode==='no')return []
 const context=JSON.stringify([sheet?.spec?.topic,sheet?.intro,sheet?.title,sheet?.items?.map(q=>q.prompt)])
 const found=sets.get(panels)
 if(found&&found.context===context&&found.blob===blob&&found.lang===lang)return found.job
 const job=(async()=>{
  const bytes=unpackFigures(panels,blob)
  const {composeFigure}=await loadLib('StudyArt')
  const result=[]
  for(const [i,p] of panels.entries()){
   if(p.skip)continue
   const drawing=await composeFigure(p,bytes[i],lang,sheet)
   result.push({...drawing,index:i+1,before:anchorFor(p,sheet,i)})
  }
  return result
 })()
 sets.set(panels,{context,blob,lang,job})
 job.catch(()=>{if(sets.get(panels)?.job===job)sets.delete(panels)})
 return job
}
export async function preparePanels(meta,sheet,loadLib,image){
 if(!meta||meta.type==='key')return meta
 if(meta.figureVersion===1){
  const drawings=await composeSet(meta,sheet,loadLib,image)
  return {...meta,drawings}
 }
 const flow=useFlow(meta,sheet)
 if(!flow)meta=await cleanLegacy(meta)
 const references=panelsFor(meta,sheet)
 const v=meta.visual,slots=flow||sheet?.spec?.paper?.useSource===false?[]:getSlots(v)
 if(!references.length&&!slots.length)return meta
 let fills=meta.fills
 // Recover the space used by an old typographic pseudo-map. Limit expansion
 // to the consecutive map captions in the same column.
 if(slots[0]&&references[0]?.kind==='aegean'&&fills?.length){
  const slot=slots[0];fills=[...fills]
  let i=0,opened=false
  for(const [n,pg] of v.pages.entries())for(const box of pg.boxes)if(box.k==='text'){
   const value=canon(fills[i])
   if(n===slot.page&&Math.abs(slot.x-box.x)<38&&box.y>=slot.y+slot.h-4&&box.y-slot.y-slot.h<24&&
    (/^mapa esquematico|^mapa .{0,55}fora de escala/.test(value)||opened&&/^(?:n\s*[↑]|grecia continental|atica\b|peloponeso\b|legenda\b)/.test(value))){
    slot.h=box.y+box.h-slot.y;fills[i]='';opened=true
   }
   i++
  }
 }
 const drawings=[]
 if(references.length){
  const renderer=await loadLib('StudyArt')
  for(const [i,p] of references.entries()){
   const slot=slots[i],pg=slot&&v.pages[slot.page]
   const ratio=flow?(p.kind==='map'||p.kind==='aegean'?1.27:p.nodes.length>3?1.27:1.86):slot?slot.w*pg.w/(slot.h*pg.h):p.kind==='aegean'?1.25:1.86
   let key=JSON.stringify([p,ratio,sheet?.title,sheet?.spec?.topic,sheet?.intro,sheet?.items?.map(q=>q.prompt)])
   const cacheKey=meta.panels||sheet||meta
   let cache=prepared.get(cacheKey)
   if(!cache){cache=new Map();prepared.set(cacheKey,cache)}
   if(!cache.has(key))cache.set(key,renderer.drawStudy(p,ratio,sheet)||renderer.drawStudy(p,1.05,sheet))
   const pic=cache.get(key)
   if(pic)drawings.push({...pic,...(flow?{before:anchorFor(p,sheet,i)}:{slot})})
  }
 }
 return {...meta,fills,drawings,photoSlot:image?slots[references.length]:null}
}
