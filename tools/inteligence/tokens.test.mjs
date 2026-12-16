import assert from "node:assert/strict"
let serve,rpc=[],price=2990
globalThis.Deno={env:{get:()=> 'stub'},serve:(fn)=>serve=fn}
globalThis.fetch=async (url,r)=>{
 const data=JSON.parse(r.body)
 if(url.endsWith('/responses')){
  const text=data.text?.format?.name==='plan'?JSON.stringify({type:'activity',grade:'5º ano',template:0,overview:'Modelo',outline:'Plano',art:'Um relógio',caption:'Relógio'}):data.text?JSON.stringify({title:'Medidas de tempo',intro:'Resolva.',items:[{prompt:'Qual é a metade de uma hora?',space:'math',choices:[]}]}):'Plano de aula'
  return Response.json({usage:{input_tokens:100,output_tokens:10,input_tokens_details:{cached_tokens:50}},output:[{content:[{type:'output_text',text}]}]})
 }
 if(url.endsWith('/decisions'))return Response.json({usage:{input_tokens:100,output_tokens:1},answers:[{choice:'normal'}]})
 if(url.endsWith('/images/generations'))return Response.json({data:[{b64_json:'/9j/a'}],usage:{input_tokens:100,output_tokens:50,input_tokens_details:{image_tokens:70,cached_tokens:20,cached_tokens_details:{image_tokens:10}}}})
 if(!url.startsWith('stub/rest/v1/'))throw Error('unexpected network')
 rpc.push(data)
 if(data.cmd==='models')return Response.json({models:[]})
 if(data.cmd==='reserve_art')return Response.json({ok:true})
 return Response.json(data.cmd==='create'?{status:'pending'}:{ticket:'id'})
}
const esbuild=await import('esbuild')
const entry=process.env.II_ENTRY||new URL('../../supabase/functions/integro-inteligence/index.ts',import.meta.url).pathname
const source=await esbuild.build({entryPoints:[entry],bundle:true,platform:'node',format:'esm',write:false})
await import('data:text/javascript;base64,'+Buffer.from(source.outputFiles[0].contents).toString('base64'))
const test=async b=>(await (await serve(new Request('https://test.invalid/',{method:'POST',body:JSON.stringify(b),headers:{'content-type':'application/json'}}))).json())
const q={op:'ask',lang:'pt-BR',token:'stub',question:'Oi'}
const last=()=>{let v=rpc.at(-1);assert.equal(v.cmd,'finish');return v.p}
await test(q)
assert.equal(last().amount,11)
assert.equal(last().rawIn,100)
assert.equal(last().rawOut,10)
await test({...q,question:'Explique as razões matemáticas desta afirmação de forma simples.'})
assert.equal(last().amount,113)
assert.equal(last().rawIn,200)
assert.equal(last().rawOut,11)
await test({...q,image:true})
assert.equal(last().rawIn,200);assert.equal(last().rawOut,60)
assert.equal(last().amount,2123)
assert.equal(last().artCost,0)
const sheet={...q,question:'Atividade',file:'activity',worksheet:{topic:'horas',grade:'5º ano',level:'regular',layout:'math',count:1}}
let a=await test(sheet)
assert.equal(a.worksheet.items.length,1)
assert.equal(last().amount,308)
assert.deepEqual(last().metering.map(e=>e.stage),['plan','document'])
let worksheet=await test({...sheet,mode:'pedagogy',edu:{type:'activity',art:'yes'}})
assert.equal(worksheet.teaching.artStatus,'ready')
assert.equal(last().amount,308)
assert.equal(last().artCost,2112)
assert.equal(last().rawIn,300)
assert.equal(last().rawOut,70)
assert.deepEqual(last().metering.map(e=>e.stage),['plan','document','illustration'])
let order={op:'buy',request:crypto.randomUUID(),token:'stub',amount:price,tokens:1800000}
assert.equal((await test({...order,tokens:0})).err,'input')
assert.equal((await test({...order,tokens:999.9})).err,'input')
assert.equal((await test({...order,tokens:undefined,pack:'mini'})).err,'input')
assert.equal((await test(order)).status,'pending')
assert.equal(rpc.at(-1).p.tokens,1800000)
console.log('Mocked requests passed for chat, routing, cache, image, planning, worksheet, validation and order')

// Simulate the payment provider. No external requests or actual charges.
const paymentId='pay_fixture151',qr='staticFixture151abc',id=crypto.randomUUID()
let issued,settled=0,payment
globalThis.fetch=async (url,opt)=>{
 const req=opt.body?JSON.parse(opt.body):{}
 if(url.endsWith('/finance_asaas_service'))return Response.json({enabled:true,api_key:'stub'})
 if(url.endsWith('/inteligence_app')&&req.cmd==='limit')return Response.json({})
 if(url.endsWith('/intelligence_pay')){
  const {cmd,p}=req
  if(cmd==='create'){
   assert.equal(p.amount,2990)
   assert.equal(p.tokens,1800000)
   return Response.json({create:true,id,amount:p.amount,tokens:p.tokens})
  }
  if(cmd==='store')return Response.json({id,amount:2990,status:'pending',tokens:1800000,expires:p.expires,png:p.png,payload:p.payload})
  if(cmd==='check')return Response.json({check:true,amount:2990,qr,id,expires:new Date(Date.now()+1800000).toISOString()})
  if(cmd==='settle'){
   assert.deepEqual([p.qr,p.amount,p.payment],[qr,2990,paymentId])
   settled++
   return Response.json({status:'paid'})
  }
 }
 if(url.includes('/pix/addressKeys?'))return Response.json({data:[{type:'EVP',status:'ACTIVE',key:'test'}]})
 if(url.endsWith('/pix/qrCodes/static')){
  issued=req
  return Response.json({id:qr,externalReference:req.externalReference,allowsMultiplePayments:false,payload:'000201mock',encodedImage:'iVBORw0KGgoAAAANSUhEUgAAAAEAAAAB'})
 }
 if(url.includes('/payments?pixQrCodeId='+qr))return Response.json({data:payment?[payment]:[],hasMore:false})
 throw Error('unexpected payment step')
}
assert.equal((await test(order)).status,'pending')
assert.equal(issued.value,29.90)
assert.equal(issued.externalReference,'intelligence:'+id)
assert.equal(issued.allowsMultiplePayments,false)
const verify=()=>test({op:'check',id,token:'stub'})
const ok={id:paymentId,billingType:'PIX',pixQrCodeId:qr,status:'RECEIVED',externalReference:issued.externalReference,value:29.9}
assert.equal((await verify()).status,'pending')
for(const bad of [{status:'PENDING'},{value:29.89},{value:29.91},{externalReference:'other'},{pixQrCodeId:'wrong'},{billingType:'BOLETO'},{deleted:true},{refunds:[{}]}]){
 payment={...ok,...bad}
 assert.equal((await verify()).status,'pending')
}
assert.equal(settled,0)
payment=ok
assert.equal((await verify()).status,'paid')
assert.equal(settled,1)
console.log('Pix simulation passed for issue, pending, mismatches, refunds and confirmed receipt')
