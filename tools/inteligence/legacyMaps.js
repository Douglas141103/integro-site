const folded=t=>String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
const colonies=/\b(?:treze|13|thirteen|trece)\s+(?:colonias|colonies)\b/
export function oldColonyMap(panel,sheet){
 if(panel.kind!=='map'||panel.layer)return false
 const title=folded(panel.title)
 const names=folded((panel.nodes||[]).map(n=>n.label).join(' '))
 return colonies.test(title)||colonies.test(folded(sheet?.title+' '+sheet?.spec?.topic))&&/massachusetts|rhode island|virginia|maryland|nova jersey|carolina do|new hampshire|connecticut/.test(names)
}
// Do not edit stored conversations or renumber the binary attachments. Replace
// only obsolete instructions that refer to the two parts of the same map.
export function restoreMap(turn){
 const {teaching:m,worksheet:s}=turn
 if(!s?.items||!m?.panels?.length||m?.workflow===2||m?.figureVersion!==1)return turn
 const maps=m.panels.filter(p=>oldColonyMap(p,s))
 if(!maps.length)return turn
 const fix=t=>t.replace(/nos dois trechos do mapa/gi,'No mapa').replace(/(?:nos|os) dois mapas/gi,t=>t.toLowerCase().startsWith('n')?'no mapa':'o mapa').replace(/o marcador de cada colônia/gi,'a área de cada colônia').replace(/os marcadores das colônias/gi,'as áreas das colônias').replace(/(?:crie|faça) uma legenda com três cores/gi,'Complete a legenda com as três cores')
 const seen=new Set()
 const panels=m.panels.map(p=>{
  if(!maps.includes(p))return p
  const skip=seen.has(p.before);seen.add(p.before)
  return {...p,skip,layer:'colonies1775',title:'As Treze Colônias em 1775',blank:/mapa mudo|sem (?:os )?nomes/.test(folded(s.spec?.topic))}
 })
 return {...turn,answer:fix(turn.answer),worksheet:{...s,items:s.items.map(it=>({...it,prompt:fix(it.prompt)}))},teaching:{...m,panels}}
}
