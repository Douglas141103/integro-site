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

// Only use existing article numbers when every article in the requested range exists.
function indiceDeArtigos(parte, anterior, vagas) {
 const faixa = parte.titulo.match(/\barts?\.\s*(\d+)[º°]?\s*(?:a|até|[-–])\s*(\d+)\b/i);
 if (!faixa || !anterior || vagas < 2) return null;
 const inicio = Number(faixa[1]), fim = Number(faixa[2]);
 const total = fim - inicio + 1;
 if (total < 2 || total > 300) return null;
 const artigos = new Set([...anterior.matchAll(/^\s*(?:[#*_-]+\s*)*Art\.\s*(\d+)\b/gim)].map(m=>Number(m[1])));
 if (!Array.from({length:total},(_,i)=>artigos.has(inicio+i)).every(Boolean)) return null;
 const grupos = Math.min(vagas, Math.max(2,Math.ceil(total/4)),6);
 return Array.from({length:grupos},(_,i)=>{
  const de=inicio+Math.floor(i*total/grupos), ate=inicio+Math.floor((i+1)*total/grupos)-1;
  return de===ate?'Art. '+de:'Arts. '+de+' a '+ate;
 });
}

function filhos(parte, titulos) {
 return titulos.map(titulo=>({titulo,nivel:(parte.nivel||0)+1,escopo:[parte.escopo,parte.titulo].filter(Boolean).join(' / ')}));
}

function acomodarIndice(texto,atual,vagas) {
 let sugestoes;
 try { sugestoes=JSON.parse(texto).secoes; } catch { sugestoes=[]; }
 const unicas=new Map();
 for(const item of Array.isArray(sugestoes)?sugestoes:[]){
  if(typeof item!=='string')continue;
  const titulo=item.trim().replace(/\s+/g,' ');
  if(titulo)unicas.set(titulo.toLocaleLowerCase('pt-BR'),titulo);
 }
 const lista=[...unicas.values()];
 if(lista.length<2){
  const temas=atual.titulo.split(/\s*;\s*/).filter(Boolean);
  if(temas.length>=2)lista.splice(0,lista.length,...temas);
  else {
   const escopo=lista[0]||atual.titulo;
   lista.splice(0,lista.length,'Primeira parte de '+escopo+' (abertura e disposições iniciais)','Continuação de '+escopo+' (disposições restantes e encerramento)');
  }
 }
 const n=Math.min(vagas,6,lista.length);
 return Array.from({length:n},(_,i)=>lista.slice(Math.floor(i*lista.length/n),Math.floor((i+1)*lista.length/n)).join(' · '));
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
 let pos=partes.findIndex(p=>!p.texto);
 if(pos<0)throw Error('Etapa de documento já concluída.');
 if(partes[pos].dividir){
  const titulos=indiceDeArtigos(partes[pos],job.anterior,maxPartes-partes.length+1);
  if(titulos){
   partes=partes.slice();
   partes.splice(pos,1,...filhos(partes[pos],titulos));
  }
 }
 return {modo:partes[pos].dividir?'indice':'secao',partes,pos};
}

export const limiteMaterialDocumento=125000;
const tamanhoEmBytes=valor=>new TextEncoder().encode(JSON.stringify(valor)).length;

function palavras(texto){
 return new Set((texto||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().match(/[a-z0-9]{4,}/g)||[]);
}

// Paragraphs following an article (including its tables) keep the article's reference.
function trechosAnteriores(texto,atual){
 const termos=palavras(atual.titulo),termosBase=palavras(atual.base);
 const artigos=new Set([...((atual.base||'')+'\n'+atual.titulo).matchAll(/\bart\.\s*(\d+)/gi)].map(m=>m[1]));
 let artigo='',cabecalho='';
 const blocos=[];
 for(const paragrafo of texto.split(/\n\s*\n|\n(?=\s*(?:#{1,6}\s|\*{0,2}Art\.))/i)){
  if(!paragrafo.trim())continue;
  if(/^\s*#{1,6}\s/.test(paragrafo)){artigo='';cabecalho=paragrafo.split('\n')[0];}
  const inicio=paragrafo.match(/^\s*[*_]*Art\.\s*(\d+)/i);
  if(inicio)artigo=inicio[1];
  for(const trecho of paragrafo.match(/[\s\S]{1,1600}/gu)||[]){
   const termosTrecho=palavras(cabecalho+' '+trecho);
   let pontos=artigo&&artigos.has(artigo)?1000:0;
   for(const termo of termosTrecho)pontos+=(termos.has(termo)?8:0)+(termosBase.has(termo)?1:0);
   blocos.push({ordem:blocos.length,pontos,trecho});
  }
 }
 return blocos.sort((a,b)=>b.pontos-a.pontos||a.ordem-b.ordem);
}

function ajustarMaterial(out,dados,atual){
 if(tamanhoEmBytes(out)<=limiteMaterialDocumento)return out;
 // Preserve the current section, requested adjustments and evidence. Eliminate redundant draft context first.
 if(atual.base)dados.rascunho='A seção em revisão está integralmente em secao_para_revisar. A ordem das demais consta em indice_do_documento.';
 out.input=JSON.stringify(dados);
 if(tamanhoEmBytes(out)<=limiteMaterialDocumento||!dados.proposta_anterior)return out;
 const anterior=dados.proposta_anterior;
 dados.proposta_anterior=[];
 dados.proposta_anterior_parcial=true;
 out.instructions+=' A proposta anterior está representada por excertos numerados na ordem original, selecionados para esta seção. Limite a comparação ao material disponível. Preserve as fontes, as ressalvas e o escopo da seção atual.';
 out.input=JSON.stringify(dados);
 let disponivel=limiteMaterialDocumento-tamanhoEmBytes(out)-16;
 for(const bloco of trechosAnteriores(anterior,atual)){
  const excerto={ordem:bloco.ordem+1,texto:bloco.trecho};
  // input is JSON encoded inside the request; include both levels of escaping and the comma.
  const custo=tamanhoEmBytes(JSON.stringify(excerto))+1;
  if(custo>disponivel)continue;
  dados.proposta_anterior.push(excerto);
  disponivel-=custo;
 }
 dados.proposta_anterior.sort((a,b)=>a.ordem-b.ordem);
 out.input=JSON.stringify(dados);
 return out;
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
 if(atual.escopo)dados.escopo_da_secao_mae=atual.escopo;
 dados.secao_anterior=t.pos?t.partes[t.pos-1].texto?.slice(-1800):null;
 const orientacao=t.modo==='indice'
 ? 'Nesta chamada produza somente um índice ordenado com 2 a '+Math.min(6,maxPartes-t.partes.length+1)+' seções distintas para o escopo da seção atual. Use títulos curtos e concretos, de até 120 caracteres. Cubra todos os requisitos desse escopo. Preserve a estrutura e numeração já definidas pelo pedido ou versão anterior.'
 : 'Entregue somente o texto final da seção atual, em português. Se ela delimita artigos, redija exclusivamente a faixa indicada. Distribua os requisitos da seção mãe pelos artigos pertinentes, preservando os títulos de capítulo e quadros na posição aplicável. Evite repetir o material das seções irmãs. Considere a posição no índice, o fim da seção anterior, o pedido e as fontes. Preserve nomes, números, referências e continuidade entre partes. Evite repetir introduções e encerramentos. Na revisão confira o trecho integral com as outras seções, inclusive sequência de artigos, cálculos, remissões e contradições. Preserve tabelas e passagens que continuam válidas. Use um título pertinente somente onde o documento pede.';
 const out={...payload,input:JSON.stringify(dados),instructions:payload.instructions+' '+orientacao,reasoning:{effort:'low'},max_output_tokens:t.modo==='indice'?1100:2900};
 if(t.modo==='indice'){delete out.tools;delete out.parallel_tool_calls;out.text={format:indice};}
 return ajustarMaterial(out,dados,atual);
}

export function concluirParte(t,texto) {
 const partes=t.partes.slice();
 const atual=partes[t.pos];
 if(t.modo==='indice'){
  const vagas=maxPartes-partes.length+1;
  if(vagas<2)throw Error('O documento atingiu o limite de seções.');
  partes.splice(t.pos,1,...filhos(atual,acomodarIndice(texto,atual,vagas)));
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
