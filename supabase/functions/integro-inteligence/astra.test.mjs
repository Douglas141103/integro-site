import {test} from 'node:test'
import assert from 'node:assert/strict'
let handler
globalThis.Deno={env:{get:()=> 'stub'},serve:fn=>{handler=fn}}
await import('./index.ts')

async function ask(question,{unavailable=false,economy=false,guest=false,file='',reasoningEffort,details={},context=[]}={}){
 const sent=[],settled=[],requests=[]
 globalThis.fetch=async(url,opts)=>{
  const body=JSON.parse(opts.body)
  if(url.includes('/rpc/')){
   if(body.cmd==='reserve')return Response.json({ticket:'id',economy,context})
   if(['fail','finish'].includes(body.cmd))settled.push(body)
   return Response.json({usage:{balance:1}})
  }
  assert.ok(!url.endsWith('/decisions'))
  assert.ok(url.endsWith('/responses'))
  sent.push(body.model);requests.push(body)
  if(unavailable&&sent.length===1)return Response.json({error:{code:'model_not_found'}},{status:404})
  return Response.json({usage:{input_tokens:1000,output_tokens:100,input_tokens_details:details},output:[{type:'message',content:[{type:'output_text',text:'OK'}]}]})
 }
 const data={op:'ask',lang:'pt-BR',token:guest?'':'test',visitor:crypto.randomUUID(),question,file,reasoningEffort}
 const reply=await (await handler(new Request('https://test.invalid/',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(data)}))).json()
 assert.equal(reply.answer,'OK')
 assert.equal(settled.length,1)
 assert.equal(settled[0].cmd,'finish')
 assert.equal(settled[0].p.model,reply.model)
 return {sent,requests,charge:settled[0].p}
}
const expert='Resolva equações diferenciais'
test('local expert uses GPT-6 Astra and list rates',async()=>{
 const {sent,charge}=await ask(expert)
 assert.deepEqual(sent,['gpt-6-astra'])
 assert.equal(charge.amount,15000)
})
test('Astra charges cache reads and writes exactly once',async()=>{
 const {charge}=await ask(expert,{details:{cached_tokens:300,cache_write_tokens:200}})
 assert.equal(charge.amount,12800)
 assert.equal(charge.metering[0].written,200)
 assert.equal(charge.rawIn,1000)
})
test('real classroom question and everyday prompts go directly to Astra 6',async()=>{
 for(const q of ['Me explique integrais e calculo diferencial e suas diferenças','Explique frações','Olá','Resolva a integral','O que é uma revisão sistemática?','Qual a diferença entre 6 Astra e 6.3 Astra?','Como funciona um sistema distribuído?']){
  const {sent,charge}=await ask(q)
  assert.deepEqual(sent,['gpt-6-astra'],q)
  assert.equal(charge.metering.length,1)
 }
})
const complex='Faça uma demonstração rigorosa do teorema fundamental do cálculo.'
test('automatic escalation for complex math, code, research and multistep reasoning',async()=>{
 for(const q of [complex,'Depure o deadlock em um sistema distribuído','Analise cenários e valide as hipóteses do modelo','Desenvolva um projeto de doutorado em educação','Resolva equações diferenciais parciais']){
  const {sent,charge}=await ask(q)
  assert.deepEqual(sent,['gpt-6.3-astra'],q)
  assert.equal(charge.amount,12000)
 }
})
test('advanced cache rates and file routing',async()=>{
 const r=await ask(complex,{file:'docx',details:{cached_tokens:300,cache_write_tokens:200}})
 assert.deepEqual(r.sent,['gpt-6.3-astra'])
 assert.equal(r.charge.kind,'docx')
 assert.equal(r.charge.amount,10120)
})
test('follow-up can inherit difficulty, new topic starts fresh',async()=>{
 const context=[{question:complex,answer:'Etapa inicial'}]
 assert.deepEqual((await ask('Continue.',{context})).sent,['gpt-6.3-astra'])
 assert.deepEqual((await ask('Explique a derivada',{context})).sent,['gpt-6-astra'])
})
test('guest and low balances never use Terra',async()=>{
 assert.deepEqual((await ask(complex,{guest:true})).sent,['gpt-6-astra'])
 assert.deepEqual((await ask('Explique derivadas',{economy:true})).sent,['gpt-6-astra'])
 assert.deepEqual((await ask(complex,{economy:true})).sent,['gpt-6.3-astra'])
})
test('unavailable advanced model falls back only to Astra 6',async()=>{
 const {sent,charge}=await ask(complex,{unavailable:true})
 assert.deepEqual(sent,['gpt-6.3-astra','gpt-6-astra'])
 assert.equal(charge.amount,15000)
})

test('the five reasoning levels never trigger upgrades by themselves',async()=>{
 for(const reasoningEffort of ['low','medium','high','xhigh','max']){
  const {requests}=await ask('Explique frações',{reasoningEffort})
  assert.deepEqual(requests.map(x=>[x.model,x.reasoning.effort]),[['gpt-6-astra',reasoningEffort]])
  assert.ok(requests[0].max_output_tokens<=7200)
 }
})
test('reasoning respects fallback, automatic escalation and token limits',async()=>{
 const {requests}=await ask(complex,{unavailable:true,reasoningEffort:'high'})
 assert.deepEqual(requests.map(x=>[x.model,x.reasoning.effort]),[['gpt-6.3-astra','high'],['gpt-6-astra','high']])
 assert.equal((await ask(complex)).requests[0].reasoning.effort,'high')
 for(const value of [undefined,'ultra','gpt-6.3-astra',{},['high']]){
  assert.equal((await ask('Olá',{reasoningEffort:value})).requests[0].reasoning.effort,'high')
 }
 assert.equal((await ask('Olá',{guest:true,reasoningEffort:'max'})).requests[0].max_output_tokens,750)
 assert.equal((await ask('Olá',{economy:true,reasoningEffort:'max'})).requests[0].max_output_tokens,1500)
 assert.equal((await ask('Olá',{file:'pdf',reasoningEffort:'max'})).requests[0].reasoning.effort,'max')
})
test('all legacy and first-time users start high',async()=>{
 for(const flags of [{guest:true},{economy:true},{}]){
  assert.equal((await ask('Olá',flags)).requests[0].reasoning.effort,'high')
 }
})
