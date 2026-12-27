import test from 'node:test';
import assert from 'node:assert/strict';

const handlers = {};
const names = ['gerar-planejamento','gerar-perfil-aluno','gerar-plano-aluno','analisar-evolucao-aluno'];
for (const name of names) {
  globalThis.Deno = { serve(handler){ handlers[name] = handler; }, env: {get(key){ return key === 'OPENAI_API_KEY' ? 'synthetic-test-only' : undefined; }} };
  await import('../supabase/functions/' + name + '/index.ts');
}
const buffers = {
 'gerar-planejamento': {disciplina:'Matemática',serie:'7º',assunto:'Inteiros',tempo:'50 minutos'},
 'gerar-perfil-aluno': {aluno:'Aluno fictício',serie_ano:'7º',area:'Matemática',requisitos:[{habilidade:'Inteiros',resultado:'Em desenvolvimento'}]},
 'gerar-plano-aluno': {aluno:'Aluno fictício',area:'Matemática',semana:'Semana fictícia',tempo_atendimento:'50 minutos',perfil_pedagogico:'Reconhece inteiros negativos.'},
 'analisar-evolucao-aluno': {aluno:'Aluno fictício',area:'Matemática',semana:'Semana fictícia',o_que_foi_trabalhado:'Inteiros',resposta_aluno:'Resolveu três de cinco.'}
};
const resultTexts = {
 'gerar-planejamento': 'Objetivo: comparar números inteiros.',
 'gerar-perfil-aluno': JSON.stringify({perfil_geral:'Reconhece inteiros.',prioridades_pedagogicas:'Ordenação.',recomendacoes_gerais:'Reta numérica.'}),
 'gerar-plano-aluno':'###PLANO_INTERNO###\nRegistro interno: três de cinco.\n###PLANO_FAMILIA###\nVamos comparar números inteiros.',
 'analisar-evolucao-aluno': JSON.stringify(Object.fromEntries(['summary','strengths','difficulties','next_steps','resultado_semana','decisao_pedagogica','impacto_proximo_plano','recomendacao_proxima_semana','resumo_familia'].map(k=>[k,'Texto fictício: '+k])))
};
async function run(name, opts={}) {
 const calls=[]; const saved=globalThis.fetch;
 globalThis.fetch=async (url,init)=>{
  assert.equal(url,'https://api.openai.com/v1/responses');
  const b=JSON.parse(init.body); calls.push(b);
  if(opts.error && calls.length===1) return Response.json({error:opts.error},{status:opts.status});
  return Response.json({status:opts.providerStatus||'completed',output:[{type:'message',content:[{type:'output_text',text:opts.text??resultTexts[name]}]}],usage:{total_tokens:123}});
 };
 try {
  const response=await handlers[name](new Request('https://test.invalid/',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(opts.body??buffers[name])}));
  return {status:response.status,data:await response.json(),calls};
 } finally {globalThis.fetch=saved;}
}
for(const [modo,modelo,effort,cap] of [['coletivo','gpt-6-luna','low',2200],['individualizado','gpt-6-luna','medium',3000],['intervencao','gpt-5.5','medium',3800]]) {
 test('planejamento '+modo+' mantém formato e orçamento',async()=>{
  const r=await run('gerar-planejamento',{body:{...buffers['gerar-planejamento'],modo}});
  assert.equal(r.status,200); assert.equal(r.data.planejamento,resultTexts['gerar-planejamento']);
  assert.equal(r.data.modelo_usado,modelo); assert.equal(r.calls[0].model,modelo);
  assert.deepEqual(r.calls[0].reasoning,{effort}); assert.equal(r.calls[0].max_output_tokens,cap); assert.equal(r.calls[0].store,false);
 });
}
for (const n of names.slice(1)) {
 test(n+' usa Luna e mantém contrato de saída',async()=>{
  const r=await run(n); assert.equal(r.status,200); assert.equal(r.data.sucesso,true);
  assert.equal(r.data.modelo_usado,'gpt-6-luna'); assert.equal(r.calls.length,1);
  assert.equal(r.calls[0].model,'gpt-6-luna'); assert.deepEqual(r.calls[0].reasoning,{effort:'none'}); assert.equal(r.calls[0].store,false);
  if(n==='gerar-plano-aluno'){assert.equal(r.data.plano_interno,'Registro interno: três de cinco.'); assert.equal(r.data.plano_familia,'Vamos comparar números inteiros.');}
  else {const schema=r.calls[0].text.format; assert.equal(schema.strict,true); assert.equal(schema.schema.additionalProperties,false); for(const k of schema.schema.required){assert.equal(r.data[k],JSON.parse(resultTexts[n])[k]);}}
 });
 test(n+' usa Terra apenas se Luna indisponível',async()=>{
  const r=await run(n,{error:{code:'model_not_found',message:'model not found'},status:404});
  assert.equal(r.status,200); assert.equal(r.data.modelo_usado,'gpt-6.1-terra');
  assert.deepEqual(r.calls.map(x=>x.model),['gpt-6-luna','gpt-6.1-terra']);
 });
 test(n+' não repete chamada em caso de limite ou política',async()=>{
  for(const [status,code] of [[429,'rate_limit_exceeded'],[400,'content_policy_violation']]){
   const r=await run(n,{error:{code,message:'model request failed'},status});
   assert.equal(r.status,status); assert.equal(r.calls.length,1); assert.equal(r.data.sucesso,false);
  }
 });
}
for(const text of ['Registro interno sem marcadores.','###PLANO_INTERNO###\nRegistro interno.','###PLANO_FAMILIA###\nFamília\n###PLANO_INTERNO###\nInterno','###PLANO_INTERNO###\nIgual\n###PLANO_FAMILIA###\nIgual']){
 test('sem separação válida, não devolve plano interno como versão família: '+text.slice(0,28),async()=>{
  const r=await run('gerar-plano-aluno',{text}); assert.equal(r.status,502); assert.equal(r.data.sucesso,false); assert.equal(r.data.plano_familia,undefined);
 });
}
test('plano truncado não é entregue',async()=>{
 const r=await run('gerar-plano-aluno',{providerStatus:'incomplete'}); assert.equal(r.status,502); assert.equal(r.data.plano_familia,undefined);
});
for(const n of names) test(n+' mantém validação de campos obrigatórios',async()=>{
 const r=await run(n,{body:{}}); assert.equal(r.status,400); assert.equal(r.calls.length,0);
});
