import {test} from 'node:test'
import assert from 'node:assert/strict'
import {numeric,sheetValues} from './spreadsheet.mjs'

test('Moedas, percentuais, códigos e campos vazios',()=>{
 for(const [s,v,h='',lang='pt-BR'] of [
  ['R$ 1.250',1250],['1.250',1250,'Preço (R$)','en'],['12.345,67',12345.67],
  ['12,345.67',12345.67],['1,250',1250,'USD','en'],['-12,95 €',-12.95,'Preis','de'],
  ['1 000,50',1000.50],['0.125',0.125],['0,7%',.007],['12%',.12],['0',0],['',null],
  ['00123','00123'],['235985','235985','Matrícula'],['11/12/2026','11/12/2026'],['1.2.3','1.2.3']
 ])assert.ok(Math.abs(numeric(s,h,lang)-v)<1e-12&&typeof numeric(s,h,lang)==='number'&&typeof v==='number'||numeric(s,h,lang)===v,s)
})
test('Totais editáveis e resultados para leitores que não recalculam',()=>{
 const v=sheetValues([
  ['Produto','Quantidade','Preço (R$)','Subtotal (R$)','Desconto (%)'],
  ['Cadeira','2','R$ 1.250','=B2*C2','10%'],
  ['Mesa','3','2.500,75','=B3*C3','7,5%'],
  ['Total','','','=SOMA(D2:D3)','=MÉDIA(E2:E3)']
 ])
 assert.deepEqual(v[3][3],{formula:'SUM(D2:D3)',result:10002.25})
 assert.deepEqual(v[3][4],{formula:'AVERAGE(E2:E3)',result:0.0875})
})
test('Referências locais, arredondamento, erros e ordem de cálculo',()=>{
 const rows=sheetValues([['Valor','Resultado'],['2','=B3+$A$2'],['5','=PRODUTO(A2:A3)'],['0','=SEERRO(A2/A4;0)'],
  ['3','=ARRED(-1,005;2)'],['','=MITTELWERT(A2:A3)'],['','=SUMA(A2:A4)*10%'],['','=COUNT(A2:A6)'],
  ['','=2+3*4-6/2'],['','=ABS(-2)^3'],['','=MAX(A2:A5)-MIN(A2:A5)']])
 assert.deepEqual(rows.slice(1).map(r=>r[1].result),[12,10,0,-1.01,3.5,.7,4,11,8,5])
})
test('Fórmulas não previstas são texto. Ciclos não geram resultados inventados',()=>{
 for(const s of ['=A2+1','=SUM(A1:A5)','=SOMA(B2:B3','=Other!B2','=HYPERLINK("url")','=XFE1','=CUSTOM(2)','=1+2foo']){
  assert.equal(sheetValues([['A'],[s]])[1][0],s)
 }
 const row=sheetValues([['A','B'],['=B2','=A2']])[1]
 assert.ok(row.every(v=>!('result' in v)))
})
