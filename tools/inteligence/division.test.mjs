import test from 'node:test'
import assert from 'node:assert/strict'
import {separate} from './formulas.js'
import {divisionSigns} from './division.js'
test('Arithmetic division is an obelus, including stored LaTeX and escaped commands',()=>{
 const items=[]
 const s=separate('Calcule \\(12 \\div 4\\), $15 \\\\div 5$, \\[18 ÷ 3\\] ou 24 \\div 6.',items)
 assert.deepEqual(items.map(x=>x.raw),['12 ÷ 4','15 ÷ 5','18 ÷ 3'])
 assert.match(s,/24 ÷ 6/)
 assert.equal(divisionSigns('18 : 2 = 9'),'18 ÷ 2 = 9')
 assert.equal(divisionSigns('6 / 3'),'6 ÷ 3')
})
test('Keep fractions, dates, units, code, chemistry and vector operators intact',()=>{
 for(const text of ['\\frac{12}{4}','3/4','10:30','01/02/2026','\\mathrm{m/s}','\\ce{2H2 + O2 -> 2H2O}','\\divergence{F}'])assert.equal(divisionSigns(text),text)
 assert.equal(divisionSigns('\\div \\vec{F}'),'\\divergence \\vec{F}')
 const s='Aula 10:30. 3/4. \x60a / b\x60'
 assert.equal(separate(s),s)
})
