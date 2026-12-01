import {documento} from '../../../portal/relatorio-institucional.mjs';

export const registrar={
 type:'function',name:'protocolar_propostas',strict:true,
 description:'Encaminha propostas finalizadas da própria coordenação para decisão da direção no Painel. Uma entrada por decisão independente. Use quando a direção pedir registro, envio ao protocolo ou encaminhamento de propostas para análise.',
 parameters:{type:'object',additionalProperties:false,required:['propostas'],properties:{propostas:{type:'array',items:{type:'object',additionalProperties:false,required:['titulo','texto','existente'],properties:{
 titulo:{type:'string',description:'Título específico do caso, até 160 caracteres.'},
 texto:{type:'string',description:'Proposta integral e autônoma em português: objetivo, escopo, responsáveis, prazo se definido, critérios e decisão pedida. Preserve os termos já discutidos e as fontes conhecidas.'},
 existente:{type:['string','null'],description:'UUID de protocolos_da_sala apenas se for exatamente a mesma proposta já protocolada. Use null para um novo caso. Um assunto relacionado por si só não é a mesma proposta.'}
 }}}}}
};
export async function protocolar(call,task,token,rpc){
 const {propostas}=JSON.parse(call.arguments);
 if(!Array.isArray(propostas)||!propostas.length||propostas.length>12)throw Error('Número de propostas inválido.');
 const novos=propostas.filter(p=>!p.existente);
 for(const p of propostas)if(!p.titulo?.trim()||p.titulo.length>160||(!p.existente&&!p.texto?.trim()))throw Error('Proposta incompleta.');
 const numeros=novos.length?await rpc('painel_numerar_sala',{p_tarefa:task.id,p_token:token,p_total:novos.length}):[];
 let i=0;
 const docs=propostas.map(p=>{
  if(p.existente)return {titulo:p.titulo,existente:p.existente};
  const numero=numeros[i++];if(!Number.isSafeInteger(numero))throw Error('Número indisponível.');
  return {...p,numero,pdf:documento({numero,area:task.responsavel,titulo:p.titulo,versao:1},p.texto)};
 });
 return rpc('painel_protocolar_e_responder',{p_tarefa:task.id,p_token:token,p_docs:docs});
}
