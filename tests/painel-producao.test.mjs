import {test} from 'node:test';
import assert from 'node:assert/strict';
import {documento} from '../supabase/functions/painel-producao/pdf.mjs';
import {preparar,worker} from '../supabase/functions/painel-producao/worker.mjs';
import {resposta} from '../supabase/functions/gestao-sala-agente/stream.mjs';
test('pesquisa usa apenas o tema público, sem dados da sala',()=>{
 const args=preparar({area:'financas',fase:'pesquisar',tema:'Capital de giro',pedido:'Saldo confidencial',reuniao:'Aluno particular',anexo:'Dados pessoais'});
 assert.equal(args.input,JSON.stringify('Capital de giro'));assert.equal(args.tools[0].type,'web_search');assert.equal(args.max_tool_calls,2);
 assert.doesNotMatch(JSON.stringify(args),/Saldo confidencial|Aluno particular|Dados pessoais/);
});
test('trabalho requer ticket válido e confirmação do banco antes de usar a API',async()=>{
 let calls=0;const run=worker(()=>'',async()=>{calls++;return Response.json(null);});
 const invalid=await run(new Request('https://example.test',{method:'POST'}));assert.equal(invalid.status,403);assert.equal(calls,0);
 const denied=await run(new Request('https://example.test',{method:'POST',headers:{'x-painel-ticket':'a'.repeat(64)},body:JSON.stringify({id:'a'.repeat(36)})}));assert.equal(denied.status,403);assert.equal(calls,1);
});
test('PDF paginado deixa fontes clicáveis com referências e preserva as versões',()=>{
 const pdf=atob(documento({titulo:'Caixa',area:'financas',numero:7,versao:2,fontes:[{titulo:'Referência',url:'https://example.org/test'}]},'## Estudo\n'+('Parágrafo de análise. 70% → 55%, variação −15 p.p.\n'.repeat(110))));
 assert.ok(pdf.startsWith('%PDF-1.4'));assert.match(pdf,/\/Count [3-9]/);assert.match(pdf,/\/Subtype \/Link/);assert.match(pdf,/Protocolo 7/);
 const offset=Number(pdf.match(/startxref\n(\d+)/)[1]);assert.equal(pdf.slice(offset,offset+4),'xref');
});
test('estado escrevendo vem do primeiro delta textual e o consumo vem da conclusão',async()=>{
 const lines=[{type:'response.created'},{type:'response.output_text.delta',delta:'Olá'},{type:'response.output_text.delta',delta:'!'},{type:'response.completed',response:{status:'completed',usage:{output_tokens:2}}}];
 const response=new Response(lines.map(x=>'data: '+JSON.stringify(x)+'\n\n').join(''),{headers:{'content-type':'text/event-stream'}});
 let count=0;const result=await resposta(response,()=>{count++;});assert.equal(count,1);assert.equal(result.usage.output_tokens,2);
});
test('comentário recebido gera eventos por ordem e uma resposta vinculada à leitura',async()=>{
 const calls=[];const id='18',ticket='a'.repeat(64);
 const mock=async(url,opt)=>{
  const n=url.split('/').pop(),b=JSON.parse(opt.body);
  if(n==='painel_comentario_ler'){assert.equal(b.p_mov,id);assert.equal(b.p_ticket,ticket);return Response.json({token:'t',area:'financas',dados:{comentario:'Confira o trimestre'}});}
  if(n==='painel_contexto_agente')return Response.json({memoria:[],esclarecimentos:[]});
  if(n==='responses'){
   assert.equal(b.stream,true);
   const events=[{type:'response.created'},{type:'response.output_text.delta',delta:'Conferi.'},{type:'response.completed',response:{status:'completed',output:[{content:[{type:'output_text',text:JSON.stringify({resposta:'Conferi.',ajuste:'Corrigir o período no documento.'})}]}],usage:{input_tokens:100,output_tokens:25}}}];
   return new Response(events.map(e=>'data: '+JSON.stringify(e)+'\n\n').join(''),{headers:{'content-type':'text/event-stream'}});
  }
  assert.equal(b.p_token,'t');assert.equal(b.p_mov,id);
  if(n==='painel_comentario_etapa')calls.push(b.p_etapa);
  if(n==='painel_comentario_concluir'){assert.equal(b.p_texto,'Conferi.');assert.equal(b.p_ajuste,'Corrigir o período no documento.');assert.ok(b.p_custo>0);calls.push('respondido');}
  return Response.json(true);
 };
 const run=worker(k=>k==='SUPABASE_URL'?'https://example.test':'test',mock);
 const res=await run(new Request('https://example.test',{method:'POST',headers:{'x-comentario-ticket':ticket},body:JSON.stringify({movimento:id})}));
 assert.equal(res.status,204);assert.deepEqual(calls,['analisando','escrevendo','respondido']);
});
