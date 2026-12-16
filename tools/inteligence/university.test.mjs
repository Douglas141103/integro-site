import assert from 'node:assert/strict'
import {test} from 'node:test'
import {universityRequest,readUniversityActivity} from './university.mjs'
import {readAcademic,higherRules,academicDocument,points,unwrapUniversity,questionBlocks} from '../../supabase/functions/integro-inteligence/academic.ts'
const meta={course:'Administração',subject:'Estatística',term:'3º semestre',degree:'Graduação',topic:'Inferência',description:'Análise de dados',level:'Intermediária',format:'Mista',layout:'mixed',count:3,points:10,key:true,art:'no',duration:'90 minutos',school:'Faculdade de teste',scope:'Plano de aula'}
const one=(kind,patch={})=>universityRequest({...meta,kind,label:kind,...patch},s=>s)
const example={title:'Amostras',intro:'Leia os cenários.',items:['choice','lines','math'].map((space,i)=>({space,prompt:'Problema '+i,choices:i?[]:['7','8','9','10'],solution:'RESPOSTA '+i}))}
test('Distribui pontuação sem erro de arredondamento',()=>{
 for(let n=1;n<=16;n++)for(const cents of [1000,725,100000,n])assert.equal(Array.from({length:n},(_,i)=>Math.round(+points(cents,n,i,'en')*100)).reduce((a,b)=>a+b),cents)
})
test('Não interfere na educação básica',()=>{
 for(const g of ['5º ano','Ensino Médio','EJA','Ensino Fundamental'])assert.equal(higherRules(g,'Visita à universidade',null),'')
 assert.ok(higherRules('','Crie um plano para graduação em Direito',null))
})
test('Limites de questões, tipo e precisão',()=>{
 for(const bad of [{count:0},{count:1},{count:17},{count:1.3},{layout:'auto'},{cents:-1},{cents:1},{cents:1.5}]){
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

const nested="Atividade 1 · Atividade · Ensino superior · Graduação · 1º semestre\nEngenharia / Cálculo diferencial\nDerivadas de funções polinomiais\nAplicação prática com situações da área e critérios de entrega.\nQuantas questões? 15 · Mista · Progressiva\nGabarito em arquivo separado\nensino superior · Progressiva · Mista · 16 questões"
test('Recupera o pedido universitário original sem o segundo assistente',()=>{
 const v=readUniversityActivity(nested,s=>s)
 assert.deepEqual([v.kind,v.count,v.subject,v.topic,v.level,v.key,v.layout],['activity',15,'Cálculo diferencial','Derivadas de funções polinomiais','Progressiva',true,'mixed'])
 assert.equal(readUniversityActivity('Atividade · 9º ano',s=>s),null)
 const p=unwrapUniversity({mode:'pedagogy',file:'activity',question:nested,worksheet:{topic:nested.split(' · ').slice(1).join(' · ').split('\n').slice(0,-1).join('\n'),count:16},edu:{art:'auto',modelId:'old'}})
 assert.equal(p.edu.academic.count,15)
 assert.ok(!p.worksheet&&!p.question.includes('16 questões')&&!p.edu.modelId)
 assert.equal(p.edu.key,true)
})
test('Intervalos completos de questões',()=>{
 for(let n=9;n<=16;n++){
  const ids=questionBlocks(n).flatMap(({start,end})=>Array.from({length:end-start+1},(_,i)=>start+i))
  assert.deepEqual(ids,Array.from({length:n},(_,i)=>i+1))
 }
})
for(const total of [15,16])test('Cálculo I com '+total+' questões e interrupção do primeiro planejamento',async()=>{
 const real=globalThis.fetch
 let reservation=0,finished=0,plans=0,blocks=0
 try {
  globalThis.fetch=async(url,init)=>{
   const b=JSON.parse(init.body)
   if(url.startsWith('mock/rest')){
    if(b.cmd==='reserve')reservation++
    if(b.cmd==='finish')finished++
    return Response.json({models:[],ticket:'mock'})
   }
   let doc
   if(b.text.format.name==='plan'){
    if(!plans++)throw new DOMException('timeout','TimeoutError')
    assert.ok(!b.text.format.schema.properties.panels)
    doc={type:'activity',grade:'Graduação',outline:'Derivadas, taxas de variação, primitivas e áreas',overview:'Cálculo I',template:0,art:'',caption:''}
   }else{
    const m=b.instructions.match(/apenas as questões (\d+) a (\d+) de um total de (\d+)/)
    assert.equal(+m[3],total)
    const from=+m[1],to=+m[2]
    const items=Array.from({length:to-from+1},(_,k)=>{
     const j=from+k
     return {space:k%2?'math':'choice',prompt:'Determine a derivada de '+j+'x.',choices:k%2?[]:[String(j),'0','x','-1'],solution:'Resposta correta '+j}
    })
    blocks++
    doc={title:'Derivadas e integrais',intro:'Resolva as questões.',items}
   }
   return Response.json({output:[{content:[{type:'output_text',text:JSON.stringify(doc)}]}],usage:{input_tokens:500,output_tokens:200}})
  }
  const {options,question}=one('activity',{subject:'Cálculo diferencial',course:'Engenharia',term:'1º semestre',topic:'Derivadas de funções polinomiais',count:total,level:'Progressiva',art:'auto'})
  const body={op:'ask',mode:'pedagogy',token:'mock',question,lang:'pt-BR',edu:{...options,workflow:2,composition:2,figures:1}}
  if(total===15)Object.assign(body,{question:nested,file:'activity',worksheet:{topic:nested.split('\n').slice(0,-1).join('\n'),count:16},edu:{workflow:2,composition:2,figures:1,art:'auto'}})
  const res=await handle(new Request('http://localhost/',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}))
  const out=await res.json()
  assert.ok(!out.err,JSON.stringify(out))
  assert.deepEqual([reservation,finished,plans,blocks],[1,1,2,3])
  assert.equal(out.answer.match(/Determine a derivada/g).length,total)
  assert.ok(!out.answer.includes('Resposta correta'))
  assert.equal(out.teaching.key.match(/Resposta correta/g).length,total)
 }finally{globalThis.fetch=real}
})
