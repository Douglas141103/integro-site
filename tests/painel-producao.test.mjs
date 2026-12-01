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
