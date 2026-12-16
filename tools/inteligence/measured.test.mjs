import test from 'node:test'
import assert from 'node:assert/strict'
import {measuredLayout} from './measured.js'
const source=()=>{
 const metrics={vertical:[[500,230,930]],lines:[],bands:[[30,70]],solid:[]}
 const p={w:595,h:842,cells:[],metrics}
 const q=(n,x,y)=>[[x,y,7,13,String(n)],[x+7,y,45,13,'. Questão']]
 return [
  {...p,anchors:[...q(1,40,230),...q(4,530,230),...q(2,40,415),...q(5,530,475),...q(3,40,675),...q(6,530,730)]},
  {...p,anchors:[...q(7,40,230),...q(8,530,230)]},
  {...p,anchors:[[135,235,500,20,'Créditos']]}]
}
test('Respects the printed order, separate questions, gutter and final unnumbered material',()=>{
 const v=measuredLayout(source())
 assert.equal(v.total,8)
 assert.equal(v.pages.length,2)
 assert.equal(v.measured,true)
 const items=v.pages[0].boxes.filter(b=>b.k==='item')
 assert.deepEqual(items.map(b=>b.y),[230,415,675,230,475,730])
 for(const b of items)assert.ok(b.x+b.w<500||b.x>500)
 assert.equal(items[0].y+items[0].h,410)
})
test('Rejects ambiguous sequences, missing separators, overlays and fragments',()=>{
 for(const change of [p=>p.anchors[4][4]='1',p=>p.metrics.vertical=[],p=>p.anchors[4][1]=241,p=>p.anchors[4][0]=85]){
  const s=source()
  change(s[0])
  assert.equal(measuredLayout(s),null)
 }
})
