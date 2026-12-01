const maxPartes = 32;
const indice = {
 type: 'json_schema', name: 'indice_documento', strict: true,
 schema: {type:'object', additionalProperties:false, required:['secoes'], properties:{
  secoes:{type:'array', items:{type:'string'}}
 }}
};

function dividirTexto(texto) {
 const centro = Math.floor(texto.length / 2);
 const trecho = texto.slice(Math.floor(centro/2), Math.ceil(centro*1.5));
 const limites = [...trecho.matchAll(/\n\s*\n|\n|\.\s+|\s+/g)];
 if (!limites.length) return [texto];
 const melhor = limites.reduce((a,b)=>Math.abs(b.index-trecho.length/2)<Math.abs(a.index-trecho.length/2)?b:a);
 const corte = Math.floor(centro/2)+melhor.index+melhor[0].length;
 return [texto.slice(0,corte).trim(),texto.slice(corte).trim()].filter(Boolean);
}

function seccionarRevisao(titulo, texto, forcar=false) {
 const blocos = [texto];
 while (blocos.length < maxPartes) {
  const pos = blocos.reduce((a,b,i)=>b.length>blocos[a].length?i:a,0);
  if (blocos[pos].length <= 4000 && !(forcar && blocos.length===1)) break;
  const dois = dividirTexto(blocos[pos]);
  if (dois.length!==2) break;
  blocos.splice(pos,1,...dois);
 }
 return blocos.map((base,i)=>({titulo:titulo+' · trecho '+(i+1),base}));
}

export function trabalhoDocumento(job,registro) {
 if (!registro) throw Error('A reserva de produção do documento expirou.');
 let partes = registro.partes;
 const longo = registro.interrompido || /\b(estatuto|regimento|manual completo|regulamento completo)\b/i.test(job.titulo||'') ||
  (job.anterior||'').length>8500 || (job.rascunho||'').length>8500 || (job.plano||'').length>5000;
 if (!partes && job.fase==='revisar' && registro.redacao) partes=registro.redacao.map(p=>({titulo:p.titulo,base:p.texto}));
 if (!partes && !longo) return {modo:'inteiro'};
 if (!partes && job.fase==='revisar') partes=seccionarRevisao(job.titulo,job.rascunho,true);
 if (!partes) partes=[{titulo:job.titulo,dividir:true}];
 const pos=partes.findIndex(p=>!p.texto);
 if(pos<0)throw Error('Etapa de documento já concluída.');
 return {modo:partes[pos].dividir?'indice':'secao',partes,pos};
}

export function prepararParte(payload,t) {
 if(t.modo==='inteiro')return payload;
 const atual=t.partes[t.pos];
 const dados=JSON.parse(payload.input);
 const indices=t.partes.map(p=>p.titulo);
 if(atual.base) {
  dados.secao_para_revisar=atual.base;
  // Large reviews retain their complete target and the headings/references of the other sections.
  if((dados.rascunho||'').length>24000) dados.rascunho=t.partes.map(p=>({titulo:p.titulo,referencias:(p.base||'').split('\n').filter(l=>/^\s*(?:#|capítulo|art\.\s*\d|seção)/i.test(l)).map(l=>l.slice(0,100)).slice(0,35)}));
 }
 dados.indice_do_documento=indices;
 dados.secao_atual=atual.titulo;
 dados.secao_anterior=t.pos?t.partes[t.pos-1].texto?.slice(-1800):null;
 const orientacao=t.modo==='indice'
 ? 'Nesta chamada produza somente um índice ordenado com 2 a '+Math.min(6,maxPartes-t.partes.length+1)+' seções distintas para o escopo da seção atual. Cada título deve indicar conteúdo concreto e suficiente para redigir sua parte. Cubra todos os requisitos desse escopo. Preserve a estrutura e numeração já definidas pelo pedido ou versão anterior.'
 : 'Entregue somente o texto final da seção atual, em português. Considere a posição no índice, o fim da seção anterior, o pedido e as fontes. Preserve nomes, números, referências e continuidade entre partes. Evite repetir introduções e encerramentos. Na revisão confira o trecho integral com as outras seções, inclusive sequência de artigos, cálculos, remissões e contradições. Preserve tabelas e passagens que continuam válidas. Use um título pertinente somente onde o documento pede.';
 const out={...payload,input:JSON.stringify(dados),instructions:payload.instructions+' '+orientacao,reasoning:{effort:'low'},max_output_tokens:t.modo==='indice'?1100:2900};
 if(t.modo==='indice'){delete out.tools;delete out.parallel_tool_calls;out.text={format:indice};}
 return out;
}

export function concluirParte(t,texto) {
 const partes=t.partes.slice();
 const atual=partes[t.pos];
 if(t.modo==='indice'){
  const nomes=JSON.parse(texto).secoes;
  if(!Array.isArray(nomes)||nomes.length<2||nomes.length>Math.min(6,maxPartes-partes.length+1)||nomes.some(n=>typeof n!=='string'||!n.trim()||n.length>350)||new Set(nomes.map(n=>n.trim().toLowerCase())).size!==nomes.length)throw Error('O índice retornado contém seções inválidas.');
  partes.splice(t.pos,1,...nomes.map(n=>({titulo:n.trim(),nivel:(atual.nivel||0)+1})));
 }else partes[t.pos]={...atual,texto:texto.trim()};
 return partes;
}

export function reduzirParte(t,job) {
 if(t.modo==='inteiro')return job.fase==='revisar'?seccionarRevisao(job.titulo,job.rascunho,true):[{titulo:job.titulo,dividir:true}];
 if(t.modo==='indice'||t.partes.length>=maxPartes)return null;
 const p=t.partes[t.pos];
 if((p.nivel||0)>=3)return null;
 const partes=t.partes.slice();
 if(p.base){
  const blocos=dividirTexto(p.base);
  if(blocos.length!==2)return null;
  partes.splice(t.pos,1,...blocos.map((base,i)=>({titulo:p.titulo+' ('+(i+1)+'/2)',base,nivel:(p.nivel||0)+1})));
 }else partes[t.pos]={...p,dividir:true};
 return partes;
}
