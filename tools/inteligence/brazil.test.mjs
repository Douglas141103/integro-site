import {test} from 'node:test'
import assert from 'node:assert/strict'
import mesh from './brMesh.json' with {type:'json'}
import {mapOptions,boundaries,states} from './brazil.js'
const map={kind:'map',title:'Brasil: limites estaduais e regionais',before:2,
 nodes:['Amazonas','Pernambuco','Minas Gerais','Mato Grosso do Sul','Santa Catarina'].map(label=>({label}))}
const sheet={title:'Brasil: regiões e legendas',items:[{}, {prompt:'No mapa, pinte cada região com uma cor diferente.'},{prompt:'Em qual região fica o Distrito Federal?'}]}
test('As 27 UFs têm contornos fechados e formam cinco regiões',()=>{
 assert.deepEqual(Object.keys(mesh),Object.keys(states))
 assert.deepEqual([1,2,3,4,5].map(r=>Object.keys(mesh).filter(k=>k[0]===String(r)).length),[7,9,4,3,4])
 for(const rings of Object.values(mesh)){
  assert.ok(rings.length)
  for(const ring of rings)assert.equal(ring.at(-1),ring[0])
 }
 for(const group of Object.values(boundaries()))assert.ok(group.length>100)
})
test('Uma atividade salva com os cinco estados ganha limites e legenda',()=>{
 const o=mapOptions(map,sheet)
 assert.ok(o.regional&&o.coloring&&o.legend&&!o.blank&&!o.onlyRegions)
 assert.deepEqual(new Set(o.names),new Set(['AM','PE','MG','MS','SC','DF']))
 const extra=mapOptions({...map,nodes:[]},{...sheet,items:[...sheet.items,{prompt:'Localize Amazonas e Minas Gerais.'}]})
 assert.deepEqual(extra.names,['AM','MG','DF'])
})
test('Respeita mapa mudo, regiões sem estados e mapa de UFs',()=>{
 const o=mapOptions(map,{title:'Mapa mudo do Brasil para colorir, apenas as regiões'})
 assert.ok(o.blank&&o.onlyRegions&&o.legend)
 assert.ok(!mapOptions({kind:'map',title:'Brasil e seus estados'}).regional)
 assert.ok(mapOptions({kind:'map',title:'Brasil',regional:true,outline:true}).legend)
})
test('Não aplica a divisão política a outros mapas ou gráficos',()=>{
 assert.equal(mapOptions({...map,title:'Biomas do Brasil'},sheet),null)
 assert.equal(mapOptions({kind:'map',title:'Grécia Antiga'}),null)
 assert.equal(mapOptions({...map,kind:'column'},sheet),null)
})
