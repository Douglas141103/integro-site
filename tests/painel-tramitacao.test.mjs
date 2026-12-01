import {test} from 'node:test';
import assert from 'node:assert/strict';
import {worker} from '../supabase/functions/painel-producao/worker.mjs';
import {prepararTramite} from '../supabase/functions/painel-producao/tramite.mjs';

const id='97ecdc1f-1f9f-47c2-8e0c-c29be108645f';
const dados={id,numero:4,versao:2,area:'financas',revisor:'qualidade',fase:'redigir',token:'token-de-teste',org:'org-teste',projeto:'proj-teste',titulo:'Custos de material',
  texto:'Definir o limite orçamentário do material.',pedido:'Separar critérios pedagógicos de custos.',fontes:[],pareceres:[],
  vinculos:[{numero:7,area:'pedagogico',relacao:'Competência pedagógica sobre a escolha dos materiais.'}]};
const memoria={memoria:[{correcao:'Conferir a versão corrigida do custo.'}],esclarecimentos:[{pergunta:'Qual período?',resposta:'Fevereiro de 2026.'}]};
const parecer=resultado=>[{content:[{type:'output_text',text:JSON.stringify({resultado,destino:null,parecer:'A responsabilidade pela escolha do material compete ao Pedagógico.'})}]}];

async function executar({job=dados,output=parecer('ajuste'),status='completed',tramite=true}={}){
  const consultas=[];
  const nomes=[];
  const modelo=[];
  async function enviar(url,opcoes){
    const nome=new URL(url).pathname.split('/').pop();
    const corpo=JSON.parse(opcoes.body);
    consultas.push({nome,corpo});
    nomes.push(nome);
    if(nome==='painel_assumir'||nome==='painel_tramite_assumir')return Response.json(job);
    if(nome==='painel_contexto_agente')return Response.json(memoria);
    if(nome==='responses'){
      modelo.push(corpo);
      return Response.json({status,output,usage:{input_tokens:850,output_tokens:90}});
    }
    if(['painel_tramite_concluir_roteado','painel_tramite_esclarecer','painel_perguntar','painel_finalizar'].includes(nome))return Response.json(true);
    throw new Error('Chamada inesperada '+nome);
  }
  const executar=worker(k=>k==='SUPABASE_URL'?'https://dados.test':'chave-ficticia',enviar);
  const resposta=await executar(new Request('https://painel.test',{method:'POST',headers:{[tramite?'x-tramite-ticket':'x-painel-ticket']:'a'.repeat(64)},body:JSON.stringify({id})}));
  return {consultas,nomes,modelo,resposta};
}

test('parecer avalia a versão entregue e utiliza a memória da área revisora',async()=>{
  const r=await executar();
  assert.equal(r.resposta.status,204);
  assert.deepEqual(r.nomes,['painel_tramite_assumir','painel_contexto_agente','responses','painel_tramite_concluir_roteado']);
  assert.equal(r.consultas[1].corpo.p_area,'qualidade');
  assert.equal(r.consultas[1].corpo.p_protocolo,id);
  const payload=JSON.parse(r.modelo[0].input);
  assert.equal(payload.area_autora,'financas');
  assert.equal(payload.versao,2);
  assert.equal(payload.documento,dados.texto);
  assert.deepEqual(payload.vinculos,dados.vinculos);
  assert.match(r.modelo[0].input,/versão corrigida do custo/);
  assert.equal(r.consultas.at(-1).corpo.p_resultado,'ajuste');
  assert.ok(r.consultas.at(-1).corpo.p_custo>0);
});

test('saída incompleta ou sem fundamentação mantém o trâmite bloqueado',async()=>{
  for(const alternativas of [{status:'incomplete'},{output:[{content:[{type:'output_text',text:'{"resultado":"conforme","parecer":""}'}]}]}]){
    const r=await executar(alternativas);
    const registro=r.consultas.at(-1);
    assert.equal(registro.nome,'painel_tramite_concluir_roteado');
    assert.equal(registro.corpo.p_resultado,null);
    assert.ok(registro.corpo.p_erro);
  }
  const r=await executar({job:{pausa:true}});
  assert.deepEqual(r.nomes,['painel_tramite_assumir']);
  assert.equal(r.modelo.length,0);
});

test('revisor não pode validar o próprio trabalho nem aprovar leitura truncada',()=>{
  assert.throws(()=>prepararTramite({...dados,area:'qualidade'},memoria));
  assert.throws(()=>prepararTramite({...dados,texto:'a'.repeat(65000)},memoria));
});

test('pergunta do autor pausa o documento sem publicá-lo como versão pronta',async()=>{
  const pergunta='Qual é a data de corte da nova tabela?';
  const r=await executar({tramite:false,output:[{type:'function_call',name:'solicitar_esclarecimento',arguments:JSON.stringify({pergunta})}]});
  assert.deepEqual(r.nomes,['painel_assumir','painel_contexto_agente','responses','painel_perguntar']);
  assert.match(r.modelo[0].input,/Fevereiro de 2026/);
  assert.equal(r.consultas.at(-1).corpo.p_pergunta,pergunta);
  assert.ok(r.consultas.at(-1).corpo.p_custo>0);
});


test('a Qualidade endereça uma dúvida técnica a Finanças sem transferir a decisão',async()=>{
 const output=[{content:[{type:'output_text',text:JSON.stringify({resultado:'duvida',destino:'financas',parecer:'Qual período e fonte sustentam o custo indicado no documento?'})}]}];
 const r=await executar({output});
 assert.equal(r.resposta.status,204);
 assert.equal(r.consultas.at(-1).corpo.p_destino,'financas');
 assert.equal(r.consultas.at(-1).corpo.p_resultado,'duvida');
});
const perguntaFinanceira={...dados,modo:'responder_duvida',respondente:'financas',pergunta:'Qual valor aparece no balanço?',
 balancos:[{titulo:'Balanço de teste',data_corte:'2026-11-30',paginas:[{pagina:9,texto:'Total do período de teste: R$ 200.'}]}],contexto_area:{origem:'Totais consolidados',valor:200}};
function respostaTecnica(resultado,texto,fontes){
 return [{content:[{type:'output_text',text:JSON.stringify({resultado,texto,fontes})}]}];
}
test('resposta técnica inclui a página realmente lida, é debitada e retorna à revisão',async()=>{
 const r=await executar({job:perguntaFinanceira,output:respostaTecnica('respondida','O balanço registra R$ 200 no período indicado.',['B1P1'])});
 assert.deepEqual(r.nomes,['painel_tramite_assumir','painel_contexto_agente','responses','painel_tramite_esclarecer']);
 const material=JSON.parse(r.modelo[0].input);
 assert.equal(material.respondente,'financas');
 assert.equal(r.consultas[1].corpo.p_area,'financas');
 assert.equal(material.evidencias.find(f=>f.id==='B1P1').conteudo,'Total do período de teste: R$ 200.');
 const registro=r.consultas.at(-1).corpo;
 assert.equal(registro.p_resultado,'respondida');
 assert.match(registro.p_texto,/Balanço de teste.*pág. 9/);
 assert.ok(registro.p_custo>0);
});
test('fonte inventada não vira resposta; ausência de evidência ou decisão humana pode ser escalada',async()=>{
 const semFonte=await executar({job:perguntaFinanceira,output:respostaTecnica('respondida','O valor é R$ 200.',['B99'])});
 assert.ok(semFonte.consultas.at(-1).corpo.p_erro);
 assert.equal(semFonte.consultas.at(-1).corpo.p_resultado,null);
 const r=await executar({job:perguntaFinanceira,output:respostaTecnica('escalar','O balanço não inclui o extrato. A Direção pode indicar o extrato desta movimentação?',['B1P1'])});
 assert.equal(r.consultas.at(-1).corpo.p_resultado,'escalar');
 assert.equal(r.consultas.at(-1).corpo.p_erro,null);
});
test('novo parecer recebe a resposta dada pelo setor e respeita a decisão humana',async()=>{
 const job={...dados,consultas:[{destinatario:'financas',pergunta:'Que valor aparece?',resposta:'R$ 200 na página 9.',resultado:'respondida'}]};
 const r=await executar({job,output:[{content:[{type:'output_text',text:JSON.stringify({resultado:'duvida',destino:'direcao',parecer:'Considerando o valor verificado, qual limite a Direção pretende autorizar?'})}]}]});
 assert.deepEqual(JSON.parse(r.modelo[0].input).consultas_entre_areas,job.consultas);
 assert.equal(r.consultas.at(-1).corpo.p_destino,'direcao');
});

test('a nova versão usa o texto anterior e o diálogo técnico; a Direção conserva decisões não respondidas',async()=>{
 const {preparar}=await import('../supabase/functions/painel-producao/worker.mjs');
 const contexto={...memoria,continuar_com_pendencias:true,
   historico_autoria:[{versao:2,tipo:'tramite_ajuste',autor:'Qualidade',detalhe:'Separar a decisão sobre os materiais.'}],
   consultas_anteriores:[{versao:2,destinatario:'pedagogico',pergunta:'Quem avalia?',resposta:'A Coordenação Pedagógica apresenta critérios à Direção.'}],
   dependencias_documentais:[{versao:2,area:'financas',pergunta:'Há lançamento de custo?',resposta:null}]};
 const entrada={...dados,contexto,anterior:'Versão anterior completa do protocolo de teste.',orientacao:'Preservar a pendência e corrigir o escopo.'};
 for(const fase of ['redigir','revisar']){
   const payload=preparar({...entrada,fase}),material=JSON.parse(payload.input);
   assert.equal(material.proposta_anterior,entrada.anterior);assert.equal(material.ajuste,entrada.orientacao);
   assert.deepEqual(material.historico_da_autoria,contexto.historico_autoria);
   assert.deepEqual(material.consultas_das_versoes,contexto.consultas_anteriores);
   assert.deepEqual(material.dependencias_documentais,contexto.dependencias_documentais);
   assert.equal(material.dependencias_documentais[0].resposta,null);
   assert.equal(payload.tools,undefined);
 }
 const obrigatoria=preparar({...entrada,contexto:{...contexto,continuar_com_pendencias:false}});
 assert.equal(obrigatoria.tools[0].name,'solicitar_esclarecimento');
 const pesquisa=preparar({...entrada,tema:'Tema público',fase:'pesquisar'});
 assert.equal(pesquisa.input,JSON.stringify('Tema público'));
 assert.doesNotMatch(JSON.stringify(pesquisa),/Quem avalia|Há lançamento|Versão anterior completa/);
 const revisor=JSON.parse(prepararTramite(entrada,contexto).input);
 assert.deepEqual(revisor.dependencias_documentais,contexto.dependencias_documentais);
 assert.equal(revisor.continuar_com_pendencias,true);
});
