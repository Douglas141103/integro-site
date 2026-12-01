import {test} from 'node:test';
import assert from 'node:assert/strict';
import {makeHandler} from '../supabase/functions/gestao-sala-agente/handler.mjs';

const taskId='104635ef-52b4-4339-b018-ebd926abbda4';
const roomId='f5e6ad48-e1c3-46dc-b889-b1cc246884fe';
const request=()=>new Request('https://example.test',{method:'POST',headers:{Authorization:'Bearer staff-test'},body:JSON.stringify({tarefa_id:taskId})});
function fixture({area='financas',memory={memoria:[],esclarecimentos:[]},credit=true,reserved=true,status=200,claimed=true,anexo=false,historico=[],output,estado='completed',gravar=true}={}) {
  const writes=[], upstream=[];
  const ok=(data,code=200)=>new Response(JSON.stringify(data),{status:code});
  const http=async (url,opts)=>{
    if (url==='https://api.openai.com/v1/responses') {
      upstream.push(opts);
      return ok({status:estado,usage:{input_tokens:500,output_tokens:30},output:output??[{content:[{type:'output_text',text:'Parecer sintético.'}]}]},status);
    }
    const p=new URL(url).pathname;
    if (p==='/auth/v1/user') return ok({id:taskId});
    if (p.endsWith('/gestao_referencias')) return ok(['financas','pedagogico','tecnologia'].map(area=>({area,titulo:'Balanço '+area,data_corte:'2026-11-30',resumo:'Síntese de teste',paginas:['Parecer da coordenação']})));
    if (p.endsWith('/gestao_reuniao_pdfs')) {
      assert.equal(opts.headers.authorization,'Bearer staff-test');
      assert.equal(new URL(url).searchParams.get('reuniao_id'),'eq.'+roomId);
      return ok([{nome:'Caixa.pdf',trecho:'Pág. 1 — Caixa de teste'}]);
    }
    if (p.endsWith('/gestao_reunioes')) return ok([{titulo:'Conselho',pauta:'Dezembro'}]);
    if (p.endsWith('/gestao_reuniao_itens')) return ok(url.includes('id=eq.'+taskId)?[{id:taskId,reuniao_id:roomId,responsavel:area,status:'pendente',texto:'Produza um parecer.',anexo_id:anexo?roomId:null}]:historico);
    if (p.endsWith('/painel_pauta_secretaria')) {
      assert.equal(area,'secretaria_geral');
      return ok([{numero:44,pendencia:'Aguardando decisão da Direção'}]);
    }
    if (p.endsWith('/painel_contexto_agente')) {
      assert.equal(JSON.parse(opts.body).p_area,area);
      return ok(memory);
    }
    if (p.endsWith('/painel_protocolos_na_reuniao')) {
      assert.equal(opts.headers.authorization,'Bearer staff-test'); return ok([]);
    }
    writes.push([p.split('/').pop(),JSON.parse(opts.body)]);
    if (p.endsWith('/gestao_cota_disponivel')) return ok(credit?[{organizacao:'org-teste',projeto:'proj_teste'}]:[]);
    if (p.endsWith('/gestao_assumir_tarefa')) return ok(claimed?taskId:null);
    if (p.endsWith('/gestao_reservar_credito')) return ok(reserved);
    if (p.endsWith('/gestao_liquidar_credito') || p.endsWith('/gestao_resolver_tarefa')) return ok(true);
    if (p.endsWith('/painel_numerar_sala')) return ok(Array.from({length:JSON.parse(opts.body).p_total},(_,i)=>3+i));
    if (p.endsWith('/painel_protocolar_e_responder')) return ok(gravar?JSON.parse(opts.body).p_docs.map(d=>({id:d.existente||roomId,titulo:d.titulo})):[]);
    throw new Error('unexpected request '+p);
  };
  const env=k=>k==='SUPABASE_URL'?'https://database.test':'synthetic';
  return {run:async()=>(await makeHandler(env,http)(request())).json(),upstream,writes};
}
test('cota ausente, reserva negada e tarefa já assumida não chamam modelo',async()=>{
  for(const opt of [{credit:false},{reserved:false},{claimed:false}]) {
    const f=fixture(opt);await f.run();assert.equal(f.upstream.length,0);
  }
});
test('resposta anotada na tarefa uma vez usando o projeto e a organização verificados',async()=>{
  const f=fixture();assert.equal((await f.run()).estado,'concluida');assert.equal(f.upstream.length,1);
  const source=JSON.parse(JSON.parse(f.upstream[0].body).input);
  assert.deepEqual(source.balancos.map(d=>d.area),['financas','pedagogico','tecnologia']);
  assert.equal(source.paginas_de_referencia.length,3);
  assert.equal(f.upstream[0].headers['OpenAI-Organization'],'org-teste');
  assert.equal(f.upstream[0].headers['OpenAI-Project'],'proj_teste');
  assert.equal(f.writes.filter(([name])=>name==='gestao_resolver_tarefa').length,1);
  assert.equal(f.writes.at(-1)[1].p_resultado,'Parecer sintético.');
});
test('limite do provedor mantém tarefa em fila e não troca de modelo ou chave',async()=>{
  const f=fixture({status:429});assert.equal((await f.run()).estado,'pendente');
  assert.equal(f.upstream.length,1);assert.equal(f.writes.at(-1)[1].p_resultado,null);
});

test('anexo do pedido e anexo recente entram no contexto com sua origem e acesso de gestão',async()=>{
  for (const opt of [{anexo:true},{historico:[{anexo_id:roomId,tipo:'mensagem',texto:'Documento anexo.'}]}]) {
    const f=fixture(opt); assert.equal((await f.run()).estado,'concluida');
    const body=JSON.parse(f.upstream[0].body), context=JSON.parse(body.input);
    assert.match(context.anexo.trecho,/Caixa de teste/);
    assert.equal(context.anexo.origem,opt.anexo?'pedido atual':'anexo recente da conversa');
    assert.match(body.instructions,/conversa de trabalho/);
  }
});

const registrar=propostas=>[{type:'function_call',name:'protocolar_propostas',arguments:JSON.stringify({propostas})}];
test('abre um PDF institucional por proposta e confirma o lote uma única vez',async()=>{
  const propostas=['Bolsas','Investimentos','Caixa'].map(titulo=>({titulo,texto:'Analisar '+titulo,existente:null}));
  const f=fixture({output:registrar(propostas)});
  assert.equal((await f.run()).estado,'concluida');
  const body=JSON.parse(f.upstream[0].body);
  assert.equal(body.tools[0].strict,true);
  const docs=f.writes.find(([n])=>n==='painel_protocolar_e_responder')[1].p_docs;
  assert.deepEqual(docs.map(d=>d.numero),[3,4,5]);
  assert.deepEqual(docs.map(d=>d.titulo),propostas.map(p=>p.titulo));
  for(const d of docs)assert.equal(Buffer.from(d.pdf,'base64').subarray(0,5).toString(),'%PDF-');
  assert.ok(!f.writes.some(([n])=>n==='gestao_resolver_tarefa'));
});
test('reutiliza protocolo existente sem gerar outro número ou PDF',async()=>{
  const f=fixture({output:registrar([{titulo:'Caixa',texto:'',existente:roomId}])});
  assert.equal((await f.run()).estado,'concluida');
  assert.ok(!f.writes.some(([n])=>n==='painel_numerar_sala'));
  assert.deepEqual(f.writes.at(-1)[1].p_docs,[{titulo:'Caixa',existente:roomId}]);
});
test('falha de gravação ou resposta incompleta mantém a tarefa pendente',async()=>{
  for(const options of [{gravar:false},{estado:'incomplete'}]){
    const f=fixture({...options,output:registrar([{titulo:'Piloto',texto:'Teste',existente:null}])});
    assert.equal((await f.run()).estado,'pendente');
    assert.equal(f.writes.at(-1)[1].p_resultado,null);
    if(options.estado)assert.ok(!f.writes.some(([n])=>n==='painel_numerar_sala'));
  }
});


test('novas áreas recebem sua tarefa e a correção de referência na conversa',async()=>{
  for(const area of ['juridico','qualidade','secretaria_geral','pedagogico']){
    const memory={memoria:[{numero:19,versao:2,correcao:'Usar a tabela retificada de fevereiro'}],esclarecimentos:[]};
    const f=fixture({area,memory});
    assert.equal((await f.run()).estado,'concluida',area);
    assert.equal(f.upstream.length,1);
    const contexto=JSON.parse(f.upstream[0].body).input;
    assert.match(contexto,/tabela retificada de fevereiro/);
    assert.equal(contexto.includes('Aguardando decisão da Direção'),area==='secretaria_geral');
  }
});

test('sala separa uma solicitação mista em entregas vinculadas com autoria própria',async()=>{
  const grupo='material-escolar';
  const f=fixture({output:registrar([
    {titulo:'Orçamento',texto:'Reservar o valor deliberado.',existente:null,area:'financas',grupo},
    {titulo:'Plano pedagógico',texto:'Escolher a metodologia para a turma.',existente:null,area:'pedagogico',grupo}
  ])});
  assert.equal((await f.run()).estado,'concluida');
  const docs=f.writes.find(([nome])=>nome==='painel_protocolar_e_responder')[1].p_docs;
  assert.equal(docs.length,2);
  assert.equal(docs[0].grupo,docs[1].grupo);
  assert.equal(docs[0].area,'financas');
  assert.equal(docs[1].area,'pedagogico');
  assert.ok(docs[0].pdf);
  assert.equal(docs[1].pdf,undefined);
});
