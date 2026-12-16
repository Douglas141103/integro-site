import assert from 'node:assert/strict'
import test from 'node:test'
import {canPair,paperOf,activityTitle} from './sheetLayout.js'

test('Oferece duas colunas a partir do 4º ano',()=>{
 for(const grade of ['4º ano','4° Ano do Fundamental','4º','Quarto ano','4. Klasse','EF04','8º ano','1º ano do ensino médio','6th grade','12th grade','4º B','4a série','2ª série EM']){
  assert.equal(canPair(grade),true,grade)
  assert.equal(paperOf({columns:2},grade).columns,2)
 }
})
test('Mantém uma coluna para crianças menores e etapas indefinidas',()=>{
 for(const grade of ['1º ano','2º ano','3° ano','Educação Infantil','Pré-escola','3º e 4º anos','1º ano EF','3º ano em tempo integral','3rd grade','EJA','Maternal 4','Infantil 5','6 anos de idade','']){
  assert.equal(canPair(grade),false,grade)
  assert.equal(paperOf({columns:2},grade).columns,1)
 }
})
test('Conserva a identificação da atividade sem repetir o número no título',()=>{
 assert.deepEqual(paperOf({header:true,school:'  Escola   Municipal  ',number:12,columns:2},'8º ano'),{header:true,school:'Escola Municipal',number:12,columns:2})
 assert.equal(paperOf({header:false,number:0},'6º ano').number,1)
 assert.equal(activityTitle('Atividade 2 — Polinômios'),'Polinômios')
 assert.equal(activityTitle('Atividade nº 17 - Frações'),'Frações')
 assert.equal(activityTitle('Atividade com números primos'),'Atividade com números primos')
})
