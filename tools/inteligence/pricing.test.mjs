import test from 'node:test'
import assert from 'node:assert/strict'
import {isPricing,priceFor,tokensFor,centsFromText} from './pricing.mjs'
const cases=[[180000,490],[450000,990],[900000,1690],[1800000,2990],[3600000,5490]]
const t={version:2,enabled:true,base:1800000,min:180000,max:18000000,points:cases.map(([tokens,cents])=>({tokens,cents}))}

test('A tabela precisa estar ativada e em ordem crescente',()=>{
 assert.ok(isPricing(t))
 for(const change of [{enabled:false},{version:1},{points:[]},{min:1},{points:[...t.points].reverse()},{points:[t.points[0],t.points[0]]}]){
  assert.equal(isPricing({...t,...change}),false)
 }
})
test('Os cinco pacotes correspondem aos mesmos centavos nas duas direções',()=>{
 for(const [q,p] of cases){
  assert.equal(priceFor(q,t),p)
  assert.equal(tokensFor(p,t),q)
 }
})
test('Quantidade personalizada e preço acima de 200%',()=>{
 for(const [q,p] of [[180001,491],[315000,740],[500000,1068],[675000,1340],[1080000,1950],[1350000,2340],[1800001,2991],[2700000,4240],[3600001,5491],[5400000,8235],[18000000,27450]]){
  assert.equal(priceFor(q,t),p)
 }
 for(const n of [0,179999,18000000.1,18000001,NaN,'180000',180001.5])assert.equal(priceFor(n,t),null)
 for(const p of [0,489,490.5,27451,Infinity])assert.equal(tokensFor(p,t),null)
})
test('Todo valor Pix permitido compra a maior quantidade dentro do orçamento',()=>{
 for(let p=490;p<=27450;p++){
  const q=tokensFor(p,t)
  assert.equal(priceFor(q,t),p)
  if(q<t.max)assert.equal(priceFor(q+1,t),p+1)
 }
})
test('Aceita centavos com vírgula ou ponto sem aproximar a entrada',()=>{
 for(const s of ['4,9','4.90',' 04,90 '])assert.equal(centsFromText(s),490)
 for(const s of ['4.909','3e2','-4','4,9,9','',',','R$ 50'])assert.equal(centsFromText(s),null)
})
