import test from 'node:test';
import assert from 'node:assert/strict';
import {prepararConferencia,registrarNota,reduzirLeitura} from '../supabase/functions/painel-producao/conferencia.mjs';
import {worker} from '../supabase/functions/painel-producao/worker.mjs';

const texto=('Art. 1º. Conferir as atribuições e os documentos correspondentes.\n').repeat(940)+'FIM DO ESTATUTO';
const job={id:'8b31823d-40e3-45ad-b2c8-cb9b68d5de2d',titulo:'Estatuto',area:'juridico',revisor:'qualidade',versao:5,modo:'revisar',pedido:'Conferir as competências',texto,pareceres:[],token:'teste'};
test('cada trecho é lido por inteiro e a decisão ocorre somente após todas as notas',async()=>{
 const req=()=>new Request('https://teste.test',{method:'POST',headers:{'x-tramite-ticket':'a'.repeat(64)},body:JSON.stringify({id:job.id})});
 let leitura,decisoes=0;const trechos=[];
 const run=worker(k=>k==='SUPABASE_URL'?'https://supabase.test':'teste',async(url,opt)=>{
  const nome=url.split('/').pop(),b=JSON.parse(opt.body);
  if(nome==='painel_tramite_assumir')return Response.json({...job,leitura});
  if(nome==='painel_contexto_agente')return Response.json({memoria:[]});
  if(nome==='responses'){
   const material=JSON.parse(b.input);
   if(material.trecho&&material.origem.startsWith('Documento'))trechos.push(material.trecho);
   if(!material.trecho)assert.equal(material.achados.length,leitura.blocos.length);
   const saida=material.trecho?'Achado referente à parte '+material.parte:JSON.stringify({resultado:'conforme',parecer:'Todas as partes foram confrontadas.',destino:null});
   return Response.json({status:'completed',usage:{input_tokens:40,output_tokens:20},output:[{content:[{type:'output_text',text:saida}]}]});
  }
  if(nome==='painel_tramite_salvar_leitura'){assert.ok(b.p_custo>0);leitura=b.p_leitura;return Response.json(true);}
  assert.equal(nome,'painel_tramite_concluir_roteado');assert.ok(leitura.blocos.every(b=>b.nota));assert.equal(b.p_resultado,'conforme');decisoes++;return Response.json(true);
 });
 for(let i=0;i<20&&!decisoes;i++)assert.equal((await run(req())).status,204);
 assert.equal(decisoes,1);assert.equal(trechos.join(''),texto);
});
test('uma interrupção reduz somente o trecho pendente, e nova versão ou consulta não herda notas',()=>{
 const a=prepararConferencia(job,{}),leitura=registrarNota(a,'Achado salvo.');
 const b=prepararConferencia({...job,leitura},{});assert.equal(b.pos,1);
 const menor=reduzirLeitura(b,job);assert.equal(menor.blocos[0].nota,'Achado salvo.');
 assert.ok(menor.blocos.length>leitura.blocos.length);
 assert.equal(prepararConferencia({...job,leitura,versao:6},{}).pos,0);
 assert.equal(prepararConferencia({...job,leitura,esclarecimento:'Resposta recebida'},{}).pos,0);
});
test('consulta extensa mantém as referências e a Secretaria mantém as restrições da decisão',()=>{
 const c={...job,modo:'responder_duvida',respondente:'financas',pergunta:'Qual a fonte?',balancos:[{titulo:'Balanço',resumo:'Registro financeiro.'}]};
 const e=prepararConferencia(c,{}).estado;e.blocos.forEach(b=>b.nota='Ver D1 e B1.');
 const f=prepararConferencia({...c,leitura:e},{});assert.deepEqual(f.fontes.map(i=>i.id),['D1','B1']);
 const g={...job,rito_institucional:true,revisor:'secretaria_geral',pareceres:[{revisor:'juridico',resultado:'inconsistente'}]};
 const h=prepararConferencia(g,{}).estado;h.blocos.forEach(b=>b.nota='Inconsistência.');
 const final=prepararConferencia({...g,leitura:h},{});assert.deepEqual(final.payload.text.format.schema.properties.resultado.enum,['vetar']);
});

test('a síntese cita exclusivamente o catálogo das partes lidas, mesmo quando o acervo muda',()=>{
 const c={...job,modo:'responder_duvida',respondente:'pedagogico',pergunta:'Quais páginas?',balancos:[{titulo:'Balanço',paginas:[{pagina:5,texto:'Avaliação inicial.'}]}]};
 const e=prepararConferencia(c,{}).estado;e.blocos.forEach(b=>b.nota='Conferidos o art. 10 e a referência bibliográfica [3].');
 const f=prepararConferencia({...c,leitura:e,balancos:[]},{});
 assert.equal(f.modo,'final');
 assert.deepEqual(JSON.parse(f.payload.input).catalogo_das_fontes_lidas,e.fontes);
 assert.deepEqual(f.payload.text.format.schema.properties.fontes.items.enum,['D1','B1P1']);
 const curta=prepararConferencia({...c,texto:'Texto curto'},{});
 assert.equal(curta.modo,'direto');
 assert.deepEqual(curta.payload.text.format.schema.properties.fontes.items.enum,['D1','B1P1']);
});
test('consulta curta com evidências extensas também preserva e fragmenta todas as fontes',()=>{
 const c={...job,texto:'Texto curto',modo:'responder_duvida',respondente:'pedagogico',pergunta:'Qual a evidência?',balancos:[{titulo:'Balanço',paginas:[{pagina:5,texto:'e'.repeat(64000)+'FIM'}]}]};
 const r=prepararConferencia(c,{});assert.equal(r.modo,'parte');
 assert.ok(r.estado.blocos.filter(b=>b.rotulo.startsWith('B1P1')).map(b=>b.trecho).join('').endsWith('FIM'));
});
