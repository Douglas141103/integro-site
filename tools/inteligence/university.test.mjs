import assert from 'node:assert/strict'
import {test} from 'node:test'
import {universityRequest} from './university.mjs'
import {readAcademic,higherRules,academicDocument,points} from '../../supabase/functions/integro-inteligence/academic.ts'
const meta={course:'Administração',subject:'Estatística',term:'3º semestre',degree:'Graduação',topic:'Inferência',description:'Análise de dados',level:'Intermediária',format:'Mista',layout:'mixed',count:3,points:10,key:true,art:'no',duration:'90 minutos',school:'Faculdade de teste',scope:'Plano de aula'}
const one=(kind,patch={})=>universityRequest({...meta,kind,label:kind,...patch},s=>s)
const example={title:'Amostras',intro:'Leia os cenários.',items:['choice','lines','math'].map((space,i)=>({space,prompt:'Problema '+i,choices:i?[]:['7','8','9','10'],solution:'RESPOSTA '+i}))}
test('Distribui pontuação sem erro de arredondamento',()=>{
 for(let n=1;n<=15;n++)for(const cents of [1000,725,100000,n])assert.equal(Array.from({length:n},(_,i)=>Math.round(+points(cents,n,i,'en')*100)).reduce((a,b)=>a+b),cents)
})
test('Não interfere na educação básica',()=>{
 for(const g of ['5º ano','Ensino Médio','EJA','Ensino Fundamental'])assert.equal(higherRules(g,'Visita à universidade',null),'')
 assert.ok(higherRules('','Crie um plano para graduação em Direito',null))
})
test('Limites de questões, tipo e precisão',()=>{
 for(const bad of [{count:0},{count:1},{count:16},{count:1.3},{layout:'auto'},{cents:-1},{cents:1},{cents:1.5}]){
  assert.equal(readAcademic({...one('quiz').options.academic,...bad},'exam'),null)
 }
 assert.equal(readAcademic(one('exam').options.academic,'activity'),null)
})
test('Valida a composição antes de exportar',()=>{
 const a=one('exam').options.academic
 for(const items of [example.items.slice(1),Array(3).fill(example.items[0]),[{...example.items[0],choices:['A','A','B','C']},...example.items.slice(1)],[{...example.items[0],solution:''},...example.items.slice(1)]])assert.equal(academicDocument(a,{...example,items},true,'pt-BR'),null)
 for(const lang of ['pt-BR','de','es','en']){
  const doc=academicDocument(a,example,true,lang)
  assert.ok(!doc.document.includes('RESPOSTA')&&doc.key.includes('RESPOSTA 2'))
  assert.match(doc.document,/A\) 7/)
  assert.equal(academicDocument(a,example,false,lang).key,'')
 }
})
let handle
globalThis.Deno={env:{get:()=> 'mock'},serve:f=>handle=f}
await import('../../supabase/functions/integro-inteligence/index.ts')
let kind,attempts,requests,saved
globalThis.fetch=async(url,init)=>{
 const body=JSON.parse(init.body)
 if(url.startsWith('mock/rest')){
  if(body.cmd==='finish')saved=body.p
  return Response.json({models:[],ticket:'mock'})
 }
 assert.ok(url.endsWith('/responses'))
 requests.push(body)
 const plan=body.text.format.name==='plan'
 const value=plan?{type:'auto',outline:'Tópicos',grade:'Graduação',overview:'Desenvolver competências',template:0,art:'',caption:''}:kind==='plan'?{document:'# Plano semestral\n\n## Ementa',key:''}:attempts++?example:{...example,items:[]}
 return Response.json({output:[{content:[{type:'output_text',text:JSON.stringify(value)}]}],usage:{input_tokens:5,output_tokens:3}})
}
for(const type of ['plan','activity','exam','quiz'])test('Fluxo completo '+type,async()=>{
 kind=type;attempts=0;requests=[];saved=null
 const {options,question}=one(kind)
 const res=await handle(new Request('http://localhost/',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({op:'ask',mode:'pedagogy',token:'mock',question,lang:'pt-BR',edu:{...options,workflow:2,composition:2,figures:1}})}))
 const material=await res.json()
 assert.ok(!material.err,JSON.stringify(material))
 assert.equal(material.kind,'material')
 assert.equal(material.teaching.header,meta.school)
 assert.equal(saved.answer,material.answer)
 assert.ok(requests.every(r=>r.instructions.includes('Ensino superior')&&r.input.includes('Estatística')))
 assert.equal(requests.length,type==='plan'?2:3)
 assert.equal(material.teaching.type,options.type)
 if(type!=='plan'){
  assert.match(material.teaching.key,/RESPOSTA 2/)
  assert.ok(!material.answer.includes('RESPOSTA'))
  assert.match(material.answer,/\[\[LINES\]\]/)
  assert.match(material.answer,/\[\[MATH\]\]/)
 }else assert.equal(material.teaching.key,'')
})
