import test from 'node:test';
import assert from 'node:assert/strict';
import {worker} from '../supabase/functions/painel-producao/worker.mjs';
import {prepararParte,limiteMaterialDocumento,reduzirParte,trabalhoDocumento,concluirParte} from '../supabase/functions/painel-producao/secoes.mjs';

const id='00000000-0000-4000-8000-000000000001';
function ambiente(titulo, respostas,registro={},fase='redigir'){
 const gravacoes=[];
 const job={id,numero:1,versao:1,area:'juridico',titulo,fase,token:'reserva',rascunho:'Rascunho completo.'};
 const executar=worker(k=>k==='SUPABASE_URL'?'https://banco.test':'teste',async(url,opt)=>{
  const nome=url.split('/').pop(),body=JSON.parse(opt.body);
  if(nome==='painel_assumir')return Response.json({...job,documento:registro});
  if(nome==='painel_contexto_agente')return Response.json({});
  if(nome==='painel_ler_partes')return Response.json(registro);
  if(nome==='responses'){
   const proxima=respostas.shift();assert.ok(proxima,'chamada inesperada');
   if(proxima==='tempo')throw new DOMException('fim','TimeoutError');
   if(proxima==='limite')return Response.json({status:'incomplete',incomplete_details:{reason:'max_output_tokens'}});
   return Response.json({status:'completed',output:[{content:[{type:'output_text',text:proxima}]}],usage:{input_tokens:8,output_tokens:2}});
  }
  assert.ok(['painel_salvar_partes','painel_finalizar'].includes(nome),nome);
  gravacoes.push({nome,...body});
  if(body.p_partes)registro.partes=body.p_partes;
  return Response.json(true);
 });
 return {gravacoes,async ciclo(){const r=await executar(new Request('https://painel.test',{method:'POST',headers:{'x-painel-ticket':'a'.repeat(64)},body:JSON.stringify({id})}));assert.equal(r.status,204);return gravacoes.at(-1);}};
}

test('documento curto é concluído diretamente',async()=>{
 const a=ambiente('Ofício de reunião',['Texto completo.']);
 const salvo=await a.ciclo();assert.equal(salvo.nome,'painel_finalizar');assert.equal(salvo.p_texto,'Texto completo.');
});

test('estatuto divide a redação, preserva a primeira seção após timeout e entrega um PDF revisado',async()=>{
 const a=ambiente('Estatuto',['{"secoes":["Objetivos","Normas"]}','Art. 1. Objetivos.','tempo','{"secoes":["Competência","Vigência"]}','Art. 2. Competência.','Art. 3. Vigência.']);
 await a.ciclo();await a.ciclo();
 const falha=await a.ciclo();assert.equal(falha.p_partes[0].texto,'Art. 1. Objetivos.');assert.equal(falha.p_partes[1].dividir,true);
 await a.ciclo();await a.ciclo();const salvo=await a.ciclo();
 assert.deepEqual(salvo.p_partes.map(p=>p.texto),['Art. 1. Objetivos.','Art. 2. Competência.','Art. 3. Vigência.']);
 const b=ambiente('Estatuto',['Art. 1. Revisado.','Art. 2. Revisado.','Art. 3. Revisado.'],{redacao:salvo.p_partes},'revisar');
 assert.equal((await b.ciclo()).p_pdf,null);await b.ciclo();
 const entrega=await b.ciclo();assert.ok(atob(entrega.p_pdf).startsWith('%PDF-'));
 assert.deepEqual(entrega.p_partes.map(p=>p.texto),['Art. 1. Revisado.','Art. 2. Revisado.','Art. 3. Revisado.']);
});

test('limite de saída em documento curto prepara divisão antes da nova tentativa',async()=>{
 const a=ambiente('Parecer',['limite','{"secoes":["Objeto","Decisão"]}']);
 assert.ok((await a.ciclo()).p_partes[0].dividir);assert.equal((await a.ciclo()).p_partes.length,2);
});

test('protocolo já interrompido começa pelo índice e divisão da revisão conserva o texto',()=>{
 assert.equal(trabalhoDocumento({titulo:'Análise',fase:'redigir'},{interrompido:true}).modo,'indice');
 const job={titulo:'Parecer',fase:'revisar',rascunho:'Primeira parte. Segunda parte.'};
 const partes=reduzirParte({modo:'inteiro'},job);assert.equal(partes.map(p=>p.base).join(' '),job.rascunho);
 assert.equal(reduzirParte({modo:'indice'},job),null);
});

test('a subdivisão cobre exatamente os artigos existentes e preserva as seções salvas',()=>{
 const anterior=Array.from({length:14},(_,i)=>'**Art. '+(i+9)+'.** Atribuição.').join('\n');
 const pronto={titulo:'Seção anterior',texto:'já escrito'};
 const parte={titulo:'Capítulos III e IV (arts. 9º a 22) — direitos e ofertas',dividir:true,nivel:1};
 const alvo=trabalhoDocumento({fase:'redigir',anterior},{partes:[pronto,parte]});
 assert.equal(alvo.modo,'secao');
 assert.deepEqual(alvo.partes.slice(1).map(p=>p.titulo),['Arts. 9 a 11','Arts. 12 a 15','Arts. 16 a 18','Arts. 19 a 22']);
 assert.ok(alvo.partes.slice(1).every(p=>p.escopo===parte.titulo));assert.deepEqual(alvo.partes[0],pronto);
 assert.equal(trabalhoDocumento({fase:'redigir',anterior:'**Art. 9.**'},{partes:[pronto,parte]}).modo,'indice');
});

test('índice com títulos longos, duplicados e excedentes conserva todos os temas úteis',()=>{
 const guia={modo:'indice',partes:[{titulo:'Manual',dividir:true}],pos:0};
 const titulos=Array.from({length:8},(_,i)=>'Tema '+i+' '+'x'.repeat(380));
 const partes=concluirParte(guia,JSON.stringify({secoes:[...titulos,' ',titulos[0]]}));
 assert.equal(partes.length,6);for(const t of titulos)assert.ok(partes.some(p=>p.titulo.includes(t)));
 assert.equal(concluirParte(guia,'{"secoes":[]}').length,2);
});

test('revisão de versão extensa inclui artigo correspondente e respeita o limite em bytes da requisição',()=>{
 const artigos=Array.from({length:140},(_,i)=>'**Art. '+(i+1)+'.** '+('Matéria anterior com aspas " e acentuação. '.repeat(27)));
 const texto='**Art. 137.** Texto integral em revisão. '+ 'Obrigação específica. '.repeat(60);
 const anterior=artigos.join('\n\n');
 const ajuste='Conservar as decisões do conselho e verificar o art. 137.';
 const fontes=[{url:'https://example.org',titulo:'Referência da revisão'}];
 const partes=[{titulo:'Seção inicial',base:'Conteúdo prévio',texto:'Concluída.'},{titulo:'Competências específicas',base:texto}];
 const dados={proposta_anterior:anterior,rascunho:'R'.repeat(74000),fontes,ajuste};
 const payload={instructions:'Conferir a seção.',input:JSON.stringify(dados)};
 const result=prepararParte(payload,{modo:'secao',partes,pos:1});
 assert.ok(Buffer.byteLength(JSON.stringify(result))<=limiteMaterialDocumento);
 const entrada=JSON.parse(result.input);
 assert.equal(entrada.secao_para_revisar,texto);
 assert.equal(entrada.ajuste,ajuste);assert.deepEqual(entrada.fontes,fontes);
 assert.ok(entrada.proposta_anterior_parcial);
 assert.ok(entrada.proposta_anterior.some(e=>e.texto.includes('Art. 137.')));
 assert.equal(entrada.secao_anterior,'Concluída.');
 assert.equal(JSON.parse(payload.input).proposta_anterior,anterior);
});
