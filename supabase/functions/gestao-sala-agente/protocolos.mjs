import {perfis} from './perfis.mjs';
import {documento} from '../../../portal/relatorio-institucional.mjs';

export const registrar={
 type:'function',name:'protocolar_propostas',strict:true,
 description:'Abre propostas próprias para tramitação e atribui a produção de demandas relacionadas às áreas competentes. Uma entrada por decisão independente. Use quando a direção pedir registro, envio ao protocolo ou encaminhamento de propostas para análise.',
 parameters:{type:'object',additionalProperties:false,required:['propostas'],properties:{propostas:{type:'array',items:{type:'object',additionalProperties:false,required:['titulo','texto','existente','area','grupo','operacao_dados'],properties:{
 operacao_dados:{type:'boolean',description:'Verdadeiro para pedido de permissão ou de consulta, criação, alteração ou exclusão de dados ou documentos do Instituto que exija liberação institucional. Uma proposta a ser redigida, por si só, não é operação sobre registros.'},
 area:{type:['string','null'],enum:[...Object.keys(perfis),null],description:'Setor responsável pela decisão ou entrega. Null indica a própria área. Se for de outra área, o texto será um briefing para ela produzir e assinar.'},
 grupo:{type:['string','null'],description:'Informe a mesma chave curta em demandas vinculadas deste lote. Use null para casos independentes.'},
 titulo:{type:'string',description:'Título específico do caso, até 160 caracteres.'},
 texto:{type:'string',description:'Proposta integral e autônoma em português: objetivo, escopo, responsáveis, prazo se definido, critérios e decisão pedida. Preserve os termos já discutidos e as fontes conhecidas.'},
 existente:{type:['string','null'],description:'UUID de protocolos_da_sala apenas se for exatamente a mesma proposta já protocolada. Use null para um novo caso. Um assunto relacionado por si só não é a mesma proposta.'}
 }}}}}
};
export async function protocolar(call,task,token,rpc){
 const {propostas}=JSON.parse(call.arguments);
 if(!Array.isArray(propostas)||!propostas.length||propostas.length>12)throw Error('Número de propostas inválido.');
 const novos=propostas.filter(p=>!p.existente);
 for(const p of propostas){
  if(p.area!=null&&!Object.hasOwn(perfis,p.area))throw Error('Área inválida.');
  if(p.grupo!=null&&(typeof p.grupo!=='string'||p.grupo.length>80))throw Error('Grupo inválido.');
 }
 for(const p of propostas)if(!p.titulo?.trim()||p.titulo.length>160||(!p.existente&&!p.texto?.trim()))throw Error('Proposta incompleta.');
 const numeros=novos.length?await rpc('painel_numerar_sala',{p_tarefa:task.id,p_token:token,p_total:novos.length}):[];
 let i=0;
 const docs=propostas.map(p=>{
  if(p.existente)return {titulo:p.titulo,existente:p.existente,...(p.area?{area:p.area}:{}),...(p.grupo?{grupo:p.grupo}:{})};
  const numero=numeros[i++];if(!Number.isSafeInteger(numero))throw Error('Número indisponível.');
  const area=p.area||task.responsavel;
  return {...p,area,numero,...(area===task.responsavel?{pdf:documento({numero,area,titulo:p.titulo,versao:1},p.texto)}:{})};
 });
 return rpc('painel_protocolar_e_responder',{p_tarefa:task.id,p_token:token,p_docs:docs});
}
