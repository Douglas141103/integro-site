import {formatoRespostaConsulta,prepararConsulta,prepararTramite} from './tramite.mjs';

const limiteTrecho=15500;
function cortar(texto,limite){
 const partes=[];
 while(texto.length>limite){
  let fim=texto.lastIndexOf('\n',limite);
  if(fim<limite/2)fim=texto.lastIndexOf(' ',limite);
  if(fim<limite/2)fim=limite;
  if(/[\uD800-\uDBFF]/.test(texto[fim-1]))fim--;
  partes.push(texto.slice(0,fim));texto=texto.slice(fim);
 }
 if(texto)partes.push(texto);
 return partes;
}

function iniciar(job,material,fontes,chave){
 const blocos=[];
 const incluir=(rotulo,texto)=>{
  if(!texto)return;
  for(const trecho of cortar(texto,limiteTrecho))blocos.push({rotulo,trecho});
 };
 const {documento,evidencias,...contexto}=material;
 incluir('Documento integral, na ordem da versão entregue',documento);
 if(evidencias)for(const e of evidencias)incluir(e.id+' · '+e.rotulo,typeof e.conteudo==='string'?e.conteudo:JSON.stringify(e.conteudo));
 incluir('Pedido, fontes e histórico de tramitação',JSON.stringify(contexto,null,1));
 return {chave,blocos,fontes:fontes?.map(({id,rotulo})=>({id,rotulo}))||[],versao:job.versao};
}

export function prepararConferencia(job,contexto,forcar=false){
 const consulta=job.modo==='responder_duvida';
 const preparar=porPartes=>consulta?prepararConsulta(job,contexto,porPartes):{payload:prepararTramite(job,contexto,porPartes)};
 const chave=JSON.stringify([job.versao,job.revisor,job.modo,job.respondente,job.pergunta,job.esclarecimento,job.consultas||[]]);
 let estado=job.leitura?.chave===chave?job.leitura:null;
 if(!estado&&!forcar&&(job.texto||'').length<24000){
  try{
   const direta=preparar(false);
   if(!consulta||!JSON.parse(direta.payload.input).acervo_parcial)return {...direta,modo:'direto'};
  }catch(e){if(!(e instanceof RangeError))throw e;}
 }
 const {payload,fontes}=preparar(true);
 if(!estado)estado=iniciar(job,JSON.parse(payload.input),fontes,chave);
 let pos=estado.blocos.findIndex(b=>!b.nota);
 const base={titulo:job.titulo,pedido:job.pedido,revisor:job.revisor,respondente:job.respondente,pergunta:job.pergunta,versao:job.versao};
 if(pos<0){
  const achados=estado.blocos.map((b,i)=>({parte:i+1,origem:b.rotulo,achados:b.nota}));
  const catalogo=consulta?estado.fontes:undefined;
  const input=JSON.stringify({...base,catalogo_das_fontes_lidas:catalogo,achados,pareceres:job.pareceres,esclarecimento:job.esclarecimento});
  if(new TextEncoder().encode(input).length<=55000){
   // The saved catalog identifies the evidence actually read even if the live source list has changed.
   const formato=consulta?{text:{format:{...payload.text.format,schema:formatoRespostaConsulta(catalogo)}}}:{};
   return {modo:'final',estado,fontes:estado.fontes,payload:{...payload,...formato,input,instructions:payload.instructions+' Emita um único resultado considerando as notas de todas as partes. Reconcilie remissões e contradições. Avalie as ressalvas à luz das demais partes. Diferencie falhas verificadas de pendências já autorizadas. Fundamente com as referências registradas.'}};
  }
  const grupos=cortar(achados.map(a=>'Parte '+a.parte+' ('+a.origem+'): '+a.achados).join('\n\n'),limiteTrecho);
  estado={...estado,etapas:[...(estado.etapas||[]),estado.blocos],blocos:grupos.map(trecho=>({rotulo:'Consolidação de notas anteriores',trecho}))};pos=0;
 }
 const bloco=estado.blocos[pos];
 const instructions=payload.instructions+' Nesta chamada faça APENAS uma nota de leitura em texto livre de até 220 palavras. Registre fatos, artigos ou IDs de fontes, lacunas comprovadas, conflitos a confrontar e correções já atendidas. Uma ausência neste trecho pode estar coberta em outra parte. O resultado formal será emitido após a leitura completa.';
 const {text:formato,...parcial}=payload;
 return {modo:'parte',estado,pos,payload:{...parcial,instructions,max_output_tokens:1100,input:JSON.stringify({...base,parte:pos+1,total:estado.blocos.length,origem:bloco.rotulo,trecho:bloco.trecho})}};
}

export function registrarNota(tarefa,nota){
 if(!nota.trim())throw Error('A leitura terminou sem observações.');
 const blocos=tarefa.estado.blocos.slice();
 blocos[tarefa.pos]={...blocos[tarefa.pos],nota:nota.trim()};
 return {...tarefa.estado,blocos};
}

export function reduzirLeitura(tarefa,job){
 if(tarefa.modo==='direto')return prepararConferencia(job,job.contexto,true).estado;
 if(tarefa.modo!=='parte')return null;
 const blocos=tarefa.estado.blocos.slice(),b=blocos[tarefa.pos];
 if(b.trecho.length<1600)return null;
 const menores=cortar(b.trecho,Math.ceil(b.trecho.length/2));
 blocos.splice(tarefa.pos,1,...menores.map(trecho=>({rotulo:b.rotulo,trecho})));
 return {...tarefa.estado,blocos};
}
