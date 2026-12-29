import {test} from 'node:test'
import assert from 'node:assert/strict'
let handler
globalThis.Deno={env:{get:()=> 'stub'},serve:fn=>{handler=fn}}
await import('./index.ts')

async function ask(question,{unavailable=false,economy=false,guest=false,file='',details={}}={}){
 const sent=[],settled=[]
 globalThis.fetch=async(url,opts)=>{
  const body=JSON.parse(opts.body)
  if(url.includes('/rpc/')){
   if(body.cmd==='reserve')return Response.json({ticket:'id',economy,context:[]})
   if(['fail','finish'].includes(body.cmd))settled.push(body)
   return Response.json({usage:{balance:1}})
  }
  if(url.endsWith('/decisions'))return Response.json({answers:[{choice:'expert'}],usage:{input_tokens:10,output_tokens:2}})
  assert.ok(url.endsWith('/responses'))
  sent.push(body.model)
  if(unavailable&&sent.length===1)return Response.json({error:{code:'model_not_found'}},{status:404})
  return Response.json({usage:{input_tokens:1000,output_tokens:100,input_tokens_details:details},output:[{type:'message',content:[{type:'output_text',text:'OK'}]}]})
 }
 const data={op:'ask',lang:'pt-BR',token:guest?'':'test',visitor:crypto.randomUUID(),question,file}
 const reply=await (await handler(new Request('https://test.invalid/',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(data)}))).json()
 assert.equal(reply.answer,'OK')
 assert.equal(settled.length,1)
 assert.equal(settled[0].cmd,'finish')
 assert.equal(settled[0].p.model,reply.model)
 return {sent,charge:settled[0].p}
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
test('classifier-selected expert document uses same Astra',async()=>{
 const {sent,charge}=await ask('Redija um documento comparando principais tipos de raciocínio lógico.',{file:'docx'})
 assert.deepEqual(sent,['gpt-6-astra'])
 assert.equal(charge.amount,15002)
 assert.equal(charge.kind,'docx')
})
test('other routes and lower-budget mode remain unchanged',async()=>{
 for(const [q,opts,id] of [['Olá',{},'gpt-6-luna'],['Explique frações',{},'gpt-6.1-terra'],['Resolva a integral',{},'gpt-6.2-sol'],[expert,{guest:true},'gpt-6-luna'],[expert,{economy:true},'gpt-6-luna']]){
  assert.deepEqual((await ask(q,opts)).sent,[id])
 }
})
test('unavailable Astra keeps the prior fallback and meters only the successful model',async()=>{
 const {sent,charge}=await ask(expert,{unavailable:true})
 assert.deepEqual(sent,['gpt-6-astra','gpt-5.4'])
 assert.equal(charge.amount,4000)
})
