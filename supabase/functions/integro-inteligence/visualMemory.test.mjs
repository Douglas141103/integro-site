import assert from 'node:assert/strict'
import {test} from 'node:test'
import {visualIntent as intent,visualSize as size} from './visualMemory.ts'
let serve
globalThis.Deno={env:{get:()=> 'stub'},serve:fn=>{serve=fn}}
await import('./index.ts')
const example='Gostei da imagem 5 crie um tamplayt em A4 dele para usar em documento'
const thread='8a2434ea-2884-4ec2-9d29-58b56d60c41b'
const series=(n,prefix='A')=>Array.from({length:n},(_,i)=>({id:prefix+(i+1),picture:true,question:'Imagem '+(i+1)+'/'+n+' — faça '+n+' imagens',answer:'Sua imagem está pronta.'}))
const photo=id=>Buffer.from([255,216,255,...Buffer.from(id),255,217]).toString('base64')
async function run(question,{rows=series(10),payload={},denied=false,fail=false}={}){
 const calls=[],pics=[],meter=[],finished=[]
 let uploaded,gen,context,reservation
 globalThis.fetch=async(url,opts)=>{
  if(url.includes('/rpc/')){
   const {cmd,p}=JSON.parse(opts.body)
   calls.push(cmd)
   if(cmd==='turns'){
    assert.equal(p.thread,thread);assert.equal(p.token.length,64)
    return Response.json(denied?{err:'missing'}:{turns:rows})
   }
   if(cmd==='picture'){
    assert.equal(p.thread,thread);assert.equal(p.token.length,64)
    pics.push(p.id);return Response.json({image:photo(p.id)})
   }
   if(cmd==='reserve'){reservation=p;return Response.json({ticket:'id',context:[{question:'x',answer:'NAO COPIAR'}]})}
   if(cmd==='finish'){finished.push(p);meter.push(p.amount)}
   return Response.json({thread,turn:'r',usage:{balance:1},user:{name:'test'}})
  }
  const path=url.split('/v1/')[1]
  calls.push(path)
  if(path==='images/edits'||path==='images/generations'){
   if(path==='images/edits'){
    assert.ok(opts.body instanceof FormData)
    uploaded=Buffer.from(await opts.body.get('image').arrayBuffer()).toString('base64')
    gen=Object.fromEntries(opts.body.entries())
   }else gen=JSON.parse(opts.body)
   if(fail)return Response.json({error:{code:'model_not_found'}},{status:404})
   return Response.json({data:[{b64_json:photo('result')}],usage:{input_tokens:100,output_tokens:10}})
  }
  if(path==='responses')context=JSON.parse(opts.body).input
  return Response.json({usage:{input_tokens:100,output_tokens:10},output:[{content:[{type:'output_text',text:'plan'}]}]})
 }
 const result=await (await serve(new Request('https://test.invalid/',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({op:'ask',lang:'pt-BR',token:'fake',thread,question,...payload})}))).json()
 return {result,calls,pics,gen,context,uploaded,meter,finished,reservation}
}
test('original example, correct fifth JPEG in editor, not a generic previous answer',async()=>{
 const r=await run(example)
 assert.deepEqual(r.pics,['A5']);assert.equal(r.uploaded,photo('A5'))
 assert.equal(r.gen.size,'1120x1584');assert.equal(r.gen.quality,'medium')
 assert.match(r.gen.prompt,/Preserve identidade/);assert.match(r.gen.prompt,/livre para escrita/)
 assert.doesNotMatch(r.gen.prompt,/NAO COPIAR/);assert.equal(r.result.picture,photo('result'))
 assert.deepEqual(r.calls,['limit','turns','picture','reserve','responses','images/edits','finish'])
 assert.equal(r.finished[0].question,example);assert.equal(r.meter.length,1);assert.ok(r.meter[0]>0)
})
test('latest series after other replies and an unnumbered edit',async()=>{
 const r=await run('Transforme a quinta imagem em A4 paisagem',{rows:[...series(10),...series(6,'B'),{question:'outra',picture:true},{question:'texto'}]})
 assert.equal(r.uploaded,photo('B5')); assert.equal(r.gen.size,'1584x1120')
})
test('missing number, ambiguous reference, missing thread, denied read: no provider or charge',async()=>{
 for(const [q,o] of [[example,{rows:[...series(10),...series(3,'B')]}],[example,{denied:true}],[example,{payload:{thread:null}}],['Use a imagem 0',{}],['Use a imagem 5 e a imagem 6',{}],['Use a imagem 5 e 6',{}],['Use a imagem 15',{}]]){
  const r=await run(q,o)
  assert.ok(!r.calls.includes('reserve')&&!r.gen&&!r.pics.length,q)
  assert.ok(r.result.answer||r.result.err)
 }
})
test('explicit attachment, no history fetch',async()=>{
 const r=await run('Faça um template em A4',{payload:{photo:'data:image/jpeg;base64,'+photo('upload'),image:true}})
 assert.equal(r.uploaded,photo('upload'));assert.equal(r.gen.size,'1120x1584');assert.equal(r.pics.length,0)
})
test('preserve format on subsequent edit, only when the last turn is an image',async()=>{
 const row={id:'prev',picture:true,question:'Crie um papel timbrado A4 horizontal'}
 const r=await run('Agora mude a cor de fundo',{rows:[row]})
 assert.equal(r.uploaded,photo('prev'));assert.equal(r.gen.size,'1584x1120')
 const t=await run('Agora mude a cor de fundo',{rows:[row,{question:'texto'}]})
 assert.ok(!t.gen)
})
test('independent batch requests must not fetch one another as edit sources',async()=>{
 const r=await run('Imagem 5/10 — crie 10 imagens de uma floresta em A4\nGere só a imagem 5 da série, sem colagem ou numeração.',{payload:{image:true}})
 assert.equal(r.gen.size,'1120x1584');assert.ok(!r.pics.length);assert.ok(r.calls.includes('images/generations'))
})
test('editor failure never falls back to unreferenced generation',async()=>{
 const r=await run(example,{fail:true})
 assert.equal(r.result.err,'provider');assert.ok(!r.calls.includes('images/generations'));assert.equal(r.calls.at(-1),'fail')
})
test('guest cannot retrieve image and previous attachments are not cross-referenced',async()=>{
 let r=await run(example,{payload:{token:'',visitor:thread}})
 assert.equal(r.result.err,'member');assert.deepEqual(r.calls,['limit'])
})
test('avoid accidental edits and detect sizes',()=>{
 for(const q of ['Gostei da imagem 5','Como transformar a imagem 5 em A4?','Crie uma imagem de 5 pessoas','Crie um artigo de 5 laudas','Crie 5 imagens','Gere uma imagem 1024x1024'])assert.equal(intent(q).wants,false,q)
 for(const q of ['Use a 5ª imagem','Gostei da 5, quero A4','Use a imagem número 5','Pegue a imagem nº 5','Transforme a imagem cinco em A4','Use a imagem #5'])assert.equal(intent(q).target,5,q)
 for(const [q,wh] of [['A4','1120x1584'],['A4 horizontal','1584x1120'],['vertical','1024x1536'],['formato paisagem','1536x1024'],['16:9','1536x864'],['9:16','864x1536'],['foto quadrada','1024x1024'],['paisagem com rio','']])assert.equal(size(intent(q)),wh,q)
 assert.equal(1120*297,1584*210)
})
test('same source for all variations in a new series',async()=>{
 const old=series(10)
 for(let i=1;i<=3;i++){
  const question='Imagem '+i+'/3 — Crie 3 variações da imagem 5 em A4\nGere só a imagem '+i+' da série, sem colagem ou numeração.'
  const r=await run(question,{rows:old,payload:{image:true}})
  assert.equal(r.uploaded,photo('A5'));assert.equal(r.gen.size,'1120x1584')
  old.push({question,id:'B'+i,picture:true})
 }
})
test('no image charge for a question about editing, or an unavailable picture outside history',async()=>{
 const a=await run('Como faço para editar a imagem 5 em A4?')
 assert.ok(!a.gen&&!a.pics.length)
 const b=await run(example,{rows:Array.from({length:60},(_,id)=>({picture:true,question:'arte',id}))})
 assert.ok(!b.gen&&!b.pics.length&&!b.calls.includes('reserve'))
})
test('an earlier unsuccessful A4 variant does not change image 5 in the original set',async()=>{
 const r=await run(example,{rows:[...series(10),{id:'wrong',picture:true,question:example}],payload:{image:true}})
 assert.equal(r.uploaded,photo('A5'));assert.equal(r.gen.size,'1120x1584')
})
test('negated image generation stays in chat, even when the client sets the image flag',async()=>{
 const text='Elabore uma aula completa sobre equações do segundo grau para alunos do 9º ano.\n\nNão pesquise na internet, não gere imagens e não produza arquivos. Responda diretamente no chat.'
 for(const image of [false,true]){
  const r=await run(text,{payload:{image}})
  assert.deepEqual(r.calls,['limit','reserve','responses','finish'])
  assert.equal(r.result.model,'gpt-6-astra')
  assert.equal(r.reservation.imageMode,false)
  assert.deepEqual(r.finished[0].metering.map(x=>x.stage),['chat'])
  assert.ok(!r.gen&&!r.result.kind&&!r.result.picture)
 }
})
test('explicit text instructions override image history, formatting hints and image commands',async()=>{
 for(const q of ['Explique a imagem 5 em A4. Não crie uma nova imagem.', 'Descreva esta imagem. Responda somente em texto.', 'Não quero que você gere nenhuma imagem. Explique como desenhar.', 'Gere um texto sobre imagens, sem criar ilustrações.', 'Não gere\nIMAGENS. Responda no chat.', 'Não gere PDF nem imagens. Responda apenas em texto.', 'Without images, explain the equation.', 'Do not generate images. Explain this diagram.']){
  const r=await run(q,{payload:{image:true}})
  assert.equal(r.reservation?.imageMode,false,q)
  assert.ok(!r.gen&&!r.result.kind&&!r.calls.includes('turns'),q)
 }
})
test('a reference photo can still be analyzed when the user refuses generation',async()=>{
 const data='data:image/jpeg;base64,'+photo('input')
 const r=await run('Analise a foto. Não gere imagens.',{payload:{photo:data,image:true}})
 assert.equal(r.context.at(-1).content[1].image_url,data)
 assert.ok(!r.gen&&!r.result.picture)
})
test('affirmative image creation with unrelated negative constraints still works',async()=>{
 for(const q of ['Crie uma imagem de uma floresta sem texto','Não pesquise na internet. Gere uma imagem de Manaus.', 'Gere uma imagem sem logotipo.', 'Crie um cartaz sem fotos de pessoas.']){
  const r=await run(q)
  assert.ok(r.calls.includes('images/generations'),q)
 }
})
test('guest can ask a textual question without accidentally hitting the image paywall',async()=>{
 const r=await run('Explique as parábolas. Não gere imagens.',{payload:{token:'',visitor:thread}})
 assert.equal(r.result.model,'gpt-6-astra')
 assert.ok(!r.gen&&!r.result.err)
})
