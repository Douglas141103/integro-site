import assert from 'node:assert/strict'
import test from 'node:test'
import {mappedPages,snapMap} from './visionLayout.js'
import {patternPages} from './pdfPattern.mjs'
import {patternPaper} from './sheetLayout.js'

test('Ajusta previsões de IA às bordas reais de uma tabela em paisagem',()=>{
 const source=[{w:850,h:600,cells:[[20,210,410,450],[440,210,530,450]]}]
 const map=mappedPages({pages:[{boxes:[{k:'text',x:24,y:222,w:427,h:90},{k:'text',x:503,y:221,w:555,h:94}]}]},source)
 assert.equal(map.pages[0].boxes[1].w,497)
 const boxes=snapMap(map,source).pages[0].boxes
 assert.deepEqual(boxes.map(b=>[b.x,b.y,b.w,b.h]),source[0].cells)
})
test('Mantém a leitura por coluna e só abre as páginas necessárias',()=>{
 const v={grid:{y:[130,340,550],byColumn:true},pages:[[],[[80,340,1],[380,620,1]]]}
 const sheet={title:'Teste',intro:'Resolva.',spec:{paper:{number:1}},items:Array.from({length:5},(_,i)=>({prompt:String(i),choices:[]}))}
 const pages=patternPages(v,sheet)
 assert.equal(pages.length,2)
 assert.deepEqual(pages[0].grid,[['a) 0','c) 2'],['b) 1','d) 3']])
 assert.equal(pages[1].blocks[0].text,'2) 4')
 sheet.items.pop()
 assert.equal(patternPages(v,sheet).length,1)
})
test('Modelo de duas colunas respeita série, histórico e configuração manual',()=>{
 const v={v:2,pages:[{header:150,boxes:[{k:'item',x:10,y:300,w:400},{k:'item',x:500,y:300,w:400}]}]}
 assert.equal(patternPaper({},'3º ano',v).useSource,false)
 assert.equal(patternPaper({header:false,columns:1},'8º ano',v).columns,2)
 assert.equal(patternPaper({useSource:false,header:false},'8º ano',v).header,false)
 assert.equal(patternPaper({useSource:true},'6º ano',null).useSource,undefined)
})
