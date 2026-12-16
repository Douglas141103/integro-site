import {catalog,description,example,findPreset} from './catalog.js'
import assert from 'node:assert/strict'
import test from 'node:test'

test('24 modelos independentes, com 12 opções por finalidade',()=>{
 const all=[...catalog.activity,...catalog.plan]
 assert.equal(new Set(all.map(d=>d.preset)).size,24)
 assert.equal(new Set(all.map(d=>d.pattern)).size,24)
 for(const scope of ['activity','plan']){
  assert.equal(catalog[scope].length,12)
  for(const d of catalog[scope]){
   assert.equal(d.kind,scope)
   assert.equal(findPreset(d.preset),d)
   const e=example(description(d))
   if(scope==='activity'){
    assert.ok(e.sheet.items.length>=2)
    for(const t of e.sheet.items)if(t.space==='choice')assert.equal(t.choices.length,4)
    assert.ok(d.count>0&&d.count<=15)
   }else{
    assert.ok(d.sections.split('|').every(s=>e.text.includes('## '+s)))
    assert.equal(d.sections.split('|').length,d.sample.split('|').length)
   }
  }
 }
})
test('Prévia do modelo da escola usa os campos revisados',()=>{
 const sample=example({kind:'plan',header:'Escola',name:'Semanal',pattern:'Objetivos e avaliação',grade:'8º ano'})
 assert.equal(sample.meta.header,'Escola')
 assert.ok(sample.text.includes('Objetivos e avaliação'))
})
