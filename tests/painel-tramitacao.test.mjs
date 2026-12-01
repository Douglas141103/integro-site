import {test} from 'node:test';
import assert from 'node:assert/strict';
import {worker} from '../supabase/functions/painel-producao/worker.mjs';
import {prepararTramite} from '../supabase/functions/painel-producao/tramite.mjs';

const id='97ecdc1f-1f9f-47c2-8e0c-c29be108645f';
const dados={id,numero:4,versao:2,area:'financas',revisor:'qualidade',fase:'redigir',token:'token-de-teste',org:'org-teste',projeto:'proj-teste',titulo:'Custos de material',
  texto:'Definir o limite orçamentário do material.',pedido:'Separar critérios pedagógicos de custos.',fontes:[],pareceres:[],
  vinculos:[{numero:7,area:'pedagogico',relacao:'Competência pedagógica sobre a escolha dos materiais.'}]};
const memoria={memoria:[{correcao:'Conferir a versão corrigida do custo.'}],esclarecimentos:[{pergunta:'Qual período?',resposta:'Fevereiro de 2026.'}]};
const parecer=resultado=>[{content:[{type:'output_text',text:JSON.stringify({resultado,parecer:'A responsabilidade pela escolha do material compete ao Pedagógico.'})}]}];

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
    if(['painel_tramite_concluir','painel_perguntar','painel_finalizar'].includes(nome))return Response.json(true);
    throw new Error('Chamada inesperada '+nome);
  }
  const executar=worker(k=>k==='SUPABASE_URL'?'https://dados.test':'chave-ficticia',enviar);
  const resposta=await executar(new Request('https://painel.test',{method:'POST',headers:{[tramite?'x-tramite-ticket':'x-painel-ticket']:'a'.repeat(64)},body:JSON.stringify({id})}));
  return {consultas,nomes,modelo,resposta};
}

test('parecer avalia a versão entregue e utiliza a memória da área revisora',async()=>{
  const r=await executar();
  assert.equal(r.resposta.status,204);
  assert.deepEqual(r.nomes,['painel_tramite_assumir','painel_contexto_agente','responses','painel_tramite_concluir']);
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
    assert.equal(registro.nome,'painel_tramite_concluir');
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
