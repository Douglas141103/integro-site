import assert from 'node:assert/strict'
import {test} from 'node:test'
import {needsSearch,webAnswer,sourceUrl} from './webSearch.ts'
let serve
globalThis.Deno={env:{get:()=> 'stub'},serve:fn=>{serve=fn}}
await import('./index.ts')
const url='https://www.gov.br/educacao/artigo?origem=portal&edital=2026'
const label='([gov.br]('+url+'))'
const start='📚 Confira o edital. '
const ref={type:'url_citation',url,start_index:[...start].length,end_index:[...start+label].length}
const sample=(annotations=[ref],text=start+label,calls=1)=>({
 status:'completed',usage:{input_tokens:100,output_tokens:10},
 output:[...Array.from({length:calls},()=>({type:'web_search_call',status:'completed',action:{type:'search',queries:['test']}})),
 {type:'message',phase:'final_answer',content:[{type:'output_text',text,annotations}]}]
})
async function run(question,{payload={},result=sample(),available=1800000,failFirst=false}={}){
 const rpc=[],requests=[]
 globalThis.fetch=async(url,opt)=>{
  const body=JSON.parse(opt.body)
  if(url.includes('/rpc/')){
   rpc.push(body)
   return Response.json(body.cmd==='reserve'?{ticket:'abc',available,economy:available<300000,context:[]}:{usage:{balance:available},thread:'stub',turn:'n'})
  }
  requests.push(body)
  if(failFirst&&requests.length===1)return Response.json({error:{code:'model_not_found'}},{status:404})
  if(body.tools)return Response.json(result)
  const text=body.text?JSON.stringify({title:'Medidas de tempo',intro:'Resolva.',items:[{prompt:'Qual é a metade de uma hora?',space:'math',choices:[]}]}):'Resposta simples'
  return Response.json({usage:{input_tokens:100,output_tokens:10},output:[{type:'message',content:[{type:'output_text',text}]}]})
 }
 const output=await (await serve(new Request('https://local.invalid',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({op:'ask',lang:'pt-BR',question,token:'test',...payload})}))).json()
 return {output,requests,rpc,finished:rpc.find(x=>x.cmd==='finish')?.p}
}
test('search intent for live questions and requests for sources',()=>{
 for(const q of ['Pesquise na internet sobre polinômios','Pesquise mais','Qual a previsão do tempo em Manaus?','Quem é o atual prefeito?','Teve chamamento para o concurso?','Saiu o edital da Seduc?','Faça um artigo de 9 laudas sobre integrais','Quero uma revisão bibliográfica com fontes','Compare com fontes oficiais','Resuma https://exemplo.org','Busque livros sobre educação','Qual a cotação do dólar?','Search the web','Qual a última versão do Android?'])assert.equal(needsSearch(q),true,q)
 for(const q of ['Sem pesquisar na internet, qual o preço atual?','Não pesquise na web','Quanto é 10+5?','Faça um comunicado para hoje','Reescreva as notícias da escola','Como pesquisar na internet?','Olá','O que são integrais?','Resolva as questões do texto acima','Sem usar a internet, busque na memória','Crie um plano de aula'])assert.equal(needsSearch(q),false,q)
})
test('live search required, citations persisted, charge calls once plus normal token usage',async()=>{
 const {output,requests,finished}=await run('Pesquise na internet o edital da Seduc',{result:sample([ref],start+label,2)})
 assert.equal(requests.length,1);const opt=requests[0]
 assert.equal(opt.store,false);assert.equal(opt.tool_choice,'required');assert.equal(opt.max_tool_calls,3)
 assert.deepEqual(opt.tools,[{type:'web_search',external_web_access:true}])
 assert.equal(finished.amount,21500);assert.equal(finished.metering[1].calls,2)
 assert.equal(finished.rawIn,100);assert.equal(finished.rawOut,10)
 assert.equal(output.answer,finished.answer);assert.equal(output.answer.trim(),start+' [gov.br]('+url+')')
})
test('source links survive unicode, nested citations, untrusted titles and unusual paths',()=>{
 const result=webAnswer(sample([{type:'url_citation',url_citation:{url:'https://site.org.cn/a(b)',title:'[x](javascript:alert())',start_index:0,end_index:4}}],'Leis em vigor. [Falso](https://spam.org/)'),'pt-BR')
 assert.ok(result.includes('[site.org.cn](https://site.org.cn/a%28b%29)'))
 assert.ok(result.includes('Leis'));assert.ok(!result.includes('spam.org'));assert.ok(!result.includes('javascript'))
 for(const u of ['data:text/html,test','javascript:foo','https://one@two.com/','https://localhost/','http://127.0.0.1','https://a.b/\n#'])assert.equal(sourceUrl(u),'')
})
test('no citation or no search never returns a made-up web answer or debits a user',async()=>{
 for(const result of [sample([]),sample([ref],'Fake',0),sample([{...ref,url:'javascript:foo'}])]){
  const {output,requests,finished,rpc}=await run('Pesquise o edital',{result})
  assert.equal(requests.length,1);assert.equal(finished,undefined)
  assert.match(output.answer,/Não consegui confirmar/);assert.equal(rpc.at(-2).cmd,'fail')
 }
})
test('guest and economy limits, depleted balance',async()=>{
 const guest=await run('Pesquise sobre o Amazonas',{payload:{token:'',visitor:crypto.randomUUID()},available:22500})
 assert.equal(guest.requests[0].model,'gpt-6-astra');assert.equal(guest.requests[0].max_tool_calls,1)
 assert.equal(guest.finished.amount,11500)
 assert.equal((await run('Pesquise sobre Manaus',{available:250000})).requests[0].max_tool_calls,2)
 const denied=await run('Pesquise sobre Manaus',{available:9000})
 assert.equal(denied.output.err,'quota');assert.equal(denied.requests.length,0)
})
test('retry a missing model with web search still required',async()=>{
 const r=await run('Pesquise na internet e compare estudos científicos sobre ensino',{failFirst:true})
 assert.deepEqual(r.requests.map(x=>x.model),['gpt-6.3-astra','gpt-6-astra'])
 assert.equal(r.requests.length,2);assert.ok(r.requests.every(x=>x.tool_choice==='required'))
 assert.equal(r.finished.metering.length,2)
})
test('a regular conversation and an explicit opt-out do not call web search',async()=>{
 for(const q of ['Olá','Sem pesquisar, qual é a cotação?']){
  const r=await run(q)
  assert.equal(r.output.answer,'Resposta simples');assert.ok(!r.requests.some(x=>x.tools))
 }
})
test('research DOCX, PDF and spreadsheet',async()=>{
 for(const file of ['docx','pdf','xlsx']){
  const r=await run('Faça um artigo científico sobre integrais',{payload:{file}})
  assert.equal(r.finished.kind,file);assert.ok(r.output.answer.includes(url));assert.match(r.output.answer,file==='xlsx'?/## Fontes/:/gov.br/)
 }
})
test('worksheet reuses one search for planning and composition',async()=>{
 const r=await run('Atividade',{payload:{reasoningEffort:'high',file:'activity',worksheet:{topic:'Pesquise na internet sobre horas',grade:'5º ano',level:'regular',layout:'math',count:1}}})
 assert.deepEqual(r.requests.map(x=>x.reasoning.effort),['low','low','high'])
 assert.equal(r.requests.length,3);assert.equal(r.requests.filter(x=>x.tools).length,1)
 assert.ok(r.requests.every(x=>x.model==='gpt-6-astra'))
 assert.ok(r.requests.slice(1).every(x=>x.input.includes('www.gov.br')))
 assert.match(r.output.answer,/Pesquisa e fontes/);assert.equal(r.output.worksheet.items.length,1)
})
test('redacts common credentials and private identifiers in research prompts',async()=>{
 const r=await run('Pesquise editais do Amazonas, meu e-mail é qa@example.org, CPF 000.000.000-00, token=123456')
 const sent=JSON.stringify(r.requests)
 assert.doesNotMatch(sent,/qa@example.org|000.000.000-00|token=123456/)
 assert.match(sent,/Amazonas/)
})
test('instructional question about the feature is answered without automatic search',async()=>{
 const r=await run('Como pesquisar na internet?')
 assert.equal(r.requests.length,1)
 assert.ok(!r.requests[0].tools);assert.match(r.requests[0].instructions,/pesquise na internet/)
})

test('advanced worksheet automatically selects Astra 6.3 for final composition only',async()=>{
 const r=await run('Atividade',{payload:{file:'activity',worksheet:{topic:'Demonstração formal de um teorema',grade:'Superior',level:'advanced',layout:'math',count:1}}})
 assert.deepEqual(r.requests.map(x=>x.model),['gpt-6-astra','gpt-6.3-astra'])
 assert.equal(r.finished.model,'gpt-6.3-astra')
})
test('simple lookup never silently upgrades to a paid model',async()=>{
 const r=await run('Pesquise o edital da Seduc',{failFirst:true})
 assert.deepEqual(r.requests.map(x=>x.model),['gpt-6-astra'])
 assert.equal(r.finished,undefined)
})

test('web answers follow the selected reasoning level',async()=>{
 const r=await run('Pesquise na internet sobre horas',{payload:{reasoningEffort:'xhigh'}})
 assert.equal(r.requests[0].reasoning.effort,'xhigh')
})
