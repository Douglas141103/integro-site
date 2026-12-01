alter table gestao_sala_interna.protocolos add column operacao_dados boolean not null default false;
alter table gestao_sala_interna.tramite_passo add column resultado_institucional text check (resultado_institucional in ('regular','inconsistente','liberar','vetar'));
;

CREATE OR REPLACE FUNCTION gestao_sala_interna.tramitar(p_id uuid, p_versao integer)
 RETURNS void
 LANGUAGE sql
 SET search_path TO ''
AS $function$
 insert into gestao_sala_interna.tramite_passo(protocolo,versao,ordem,revisor)
 select p.id,p_versao,r.ord,r.area from gestao_sala_interna.protocolos p
 cross join lateral unnest(case when p.operacao_dados or p.area='secretaria_geral' then array['juridico','secretaria_geral'] else gestao_sala_interna.rota(p.area) end) with ordinality as r(area,ord)
 where p.id=p_id on conflict do nothing
$function$
;

CREATE OR REPLACE FUNCTION public.painel_tramite_assumir(p_id uuid, p_ticket text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare p gestao_sala_interna.protocolos%rowtype; r gestao_sala_interna.tramite_passo%rowtype; c gestao_sala_interna.cota%rowtype; t uuid:=gen_random_uuid();
begin
 select * into p from gestao_sala_interna.protocolos where id=p_id and estado='entregue' for update;
 if not found then return null;end if;
 select * into r from gestao_sala_interna.tramite_passo where protocolo=p_id and versao=p.versao and estado<>'conforme' order by ordem limit 1 for update;
 if not found or r.estado not in ('pendente','duvida') or (r.estado='duvida' and (r.destinatario is null or r.destinatario='direcao')) or r.expira is null or r.expira<=now() or r.ticket_hash is distinct from encode(sha256(convert_to(coalesce(p_ticket,''),'UTF8')),'hex') then return null;end if;
 select * into c from gestao_sala_interna.cota where ativo and somente_promocional and vence_em>now()+interval '3 minutes' and saldo_verificado_usd-comprometido_usd>=0.18 limit 1 for update;
 if not found then
  update gestao_sala_interna.tramite_passo set estado='sem_cota',ticket_hash=null,expira=null,atualizado=now() where(protocolo,versao,ordem)=(p.id,p.versao,r.ordem);return '{"pausa":true}'::jsonb;
 end if;
 update gestao_sala_interna.cota set comprometido_usd=comprometido_usd+0.18 where ciclo=c.ciclo;
 insert into gestao_sala_interna.reservas(token,ciclo,valor) values(t,c.ciclo,0.18);
 update gestao_sala_interna.tramite_passo set estado=case when r.estado='duvida' then 'respondendo' else 'analisando' end,ticket_hash=null,token=t,atualizado=now() where (protocolo,versao,ordem)=(p.id,p.versao,r.ordem);
 return jsonb_build_object('rito_institucional',(p.operacao_dados or p.area='secretaria_geral'),'id',p.id,'numero',p.numero,'versao',p.versao,'area',p.area,'revisor',r.revisor,'modo',case when r.estado='duvida' then 'responder_duvida' else 'revisar' end,'respondente',case when r.estado='duvida' then r.destinatario end,'pergunta',r.pergunta,
 'consultas',coalesce((select jsonb_agg(jsonb_build_object('destinatario',cns.destinatario,'pergunta',cns.pergunta,'resposta',cns.resposta,'resultado',cns.resultado) order by cns.criado) from gestao_sala_interna.tramite_consulta cns where (cns.protocolo,cns.versao,cns.ordem)=(p.id,p.versao,r.ordem) and cns.resultado is not null),'[]'),
 'balancos',case when r.estado='duvida' then coalesce((select jsonb_agg(jsonb_build_object('titulo',g.titulo,'area',g.area,'data',g.data_corte,'resumo',left(g.resumo,1500),'paginas',(select jsonb_agg(jsonb_build_object('pagina',n,'texto',left(txt,3200)) order by n) from (
 select txt,n from jsonb_array_elements_text(to_jsonb(g.paginas)) with ordinality seg(txt,n)
 order by ts_rank(to_tsvector('portuguese',txt),websearch_to_tsquery('portuguese',regexp_replace(left(r.pergunta,450),'[[:space:]]+',' OR ','g'))) desc,n limit 5) trechos))) from public.gestao_referencias g where g.area=r.destinatario),'[]') end,
 'contexto_area',case when r.estado='duvida' and r.destinatario='financas' then jsonb_build_object('livro_mensal_agregado',(select coalesce(jsonb_agg(to_jsonb(s) order by mes),'[]') from (
 select mes,sum(entrada) entradas_livro,sum(saida) despesas_vigentes from (
 select date_trunc('month',entry_date)::date mes,sum(amount_paid) entrada,0::numeric saida from public.finance_entries where school_id='da5d33a5-616a-4abc-8f88-78f5ecb85cd4' and entry_date>=date_trunc('month',now() at time zone 'America/Manaus')-interval '11 months' group by 1
 union all select date_trunc('month',expense_date)::date,0,sum(amount) from public.finance_expenses where school_id='da5d33a5-616a-4abc-8f88-78f5ecb85cd4' and expense_date>=date_trunc('month',now() at time zone 'America/Manaus')-interval '11 months' group by 1) x group by mes) s),'data_consulta',now() at time zone 'America/Manaus') end,'titulo',p.titulo,'pedido',p.pedido,
 'texto',e.texto,'fontes',e.fontes,'esclarecimento',case when r.resposta is not null then r.pergunta||chr(10)||r.resposta end,
 'pareceres',coalesce((select jsonb_agg(jsonb_build_object('revisor',a.revisor,'resultado',a.resultado_institucional,'parecer',a.parecer) order by a.ordem) from gestao_sala_interna.tramite_passo a where (a.protocolo,a.versao)=(p.id,p.versao) and a.ordem<r.ordem),'[]'::jsonb),
 'vinculos',coalesce((select jsonb_agg(jsonb_build_object('numero',outro.numero,'area',outro.area,'titulo',outro.titulo,'relacao',v.descricao)) from gestao_sala_interna.tramite_vinculos v join gestao_sala_interna.protocolos outro on outro.id=case when v.principal=p.id then v.complementar else v.principal end where p.id in(v.principal,v.complementar)),'[]'::jsonb),
 'token',t,'org',c.organizacao,'projeto',c.projeto) from gestao_sala_interna.entregas e where(e.protocolo,e.versao)=(p.id,p.versao);
end $function$
;

CREATE OR REPLACE FUNCTION public.painel_tramite_concluir_roteado(p_id uuid, p_token uuid, p_resultado text, p_parecer text, p_custo numeric, p_erro text, p_destino text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare p gestao_sala_interna.protocolos%rowtype; r gestao_sala_interna.tramite_passo%rowtype; decisao text:=p_resultado; relato text:=btrim(p_parecer);destino text:=nullif(btrim(p_destino),''); repetido boolean;
begin
 select * into p from gestao_sala_interna.protocolos where id=p_id for update;
 select * into r from gestao_sala_interna.tramite_passo where protocolo=p_id and token=p_token and estado='analisando' for update;
 if not found then return gestao_sala_interna.encerrar_chamada_superada(p_id,p_token,p_custo);end if;
 if p_custo is not null then perform public.gestao_liquidar_credito(p_token,p_custo); end if;
 if p_erro is not null or p.estado<>'entregue' or p.versao<>r.versao then
  update gestao_sala_interna.tramite_passo set estado='pausado',parecer=left(coalesce(p_erro,'A versão mudou durante a conferência.'),500),atualizado=now(),token=null,expira=null where(protocolo,versao,ordem)=(p_id,r.versao,r.ordem);
  return true;
 end if;
 if p.operacao_dados or p.area='secretaria_geral' then
  if coalesce(length(relato),0) not between 5 and 6000 then raise exception 'Informe o fundamento do parecer ou da decisão.'; end if;
  if r.ordem=1 and r.revisor='juridico' and decisao in ('regular','inconsistente') then
   update gestao_sala_interna.tramite_passo set estado='conforme',resultado_institucional=decisao,parecer=relato,token=null,ticket_hash=null,expira=null,atualizado=now()
    where (protocolo,versao,ordem)=(p.id,p.versao,r.ordem);
   insert into gestao_sala_interna.movimentos(protocolo,versao,tipo,detalhe)
    values(p.id,p.versao,'parecer_juridico','Parecer jurídico ('||decisao||'). '||relato);
   return true;
  end if;
  if r.ordem<>2 or r.revisor<>'secretaria_geral' or decisao is null or decisao not in ('liberar','vetar') then raise exception 'Decisão incompatível com a etapa institucional.';end if;
  if not exists(select 1 from gestao_sala_interna.tramite_passo j where (j.protocolo,j.versao,j.ordem)=(p.id,p.versao,1) and j.revisor='juridico' and j.estado='conforme' and (j.resultado_institucional='regular' or (j.resultado_institucional='inconsistente' and decisao='vetar'))) then
   raise exception 'Liberação exige parecer jurídico regular sobre a mesma versão.';end if;
  update gestao_sala_interna.tramite_passo set estado='conforme',resultado_institucional=decisao,parecer=relato,token=null,ticket_hash=null,expira=null,atualizado=now()
   where (protocolo,versao,ordem)=(p.id,p.versao,r.ordem);
  update gestao_sala_interna.protocolos set estado=case decisao when 'liberar' then 'aceito' else 'recusado' end,atualizado=now() where id=p.id;
  insert into gestao_sala_interna.movimentos(protocolo,versao,tipo,detalhe)
   values(p.id,p.versao,case decisao when 'liberar' then 'aceito' else 'recusado' end,relato);
  return true;
 end if;
 if decisao is null or decisao not in ('conforme','ajuste','duvida') or coalesce(length(relato),0) not between 1 and 6000 then raise exception 'Resultado da conferência inválido.';end if;
 select exists(select 1 from gestao_sala_interna.tramite_passo ant where ant.protocolo=p_id and ant.revisor=r.revisor and ant.versao=p.versao-1 and ant.estado='ajuste') into repetido;
 if decisao='ajuste' and repetido and r.resposta is null then
  decisao='duvida';destino=p.area;
  -- Uma versão ajustada após consulta técnica já teve a chance de corrigir o ponto.
  if exists(select 1 from gestao_sala_interna.tramite_consulta ant where ant.protocolo=p_id and ant.versao=p.versao-1 and ant.destinatario=p.area and ant.resultado is not null) then
   destino='direcao';relato=left('Após consulta ao setor e emissão de nova versão, persiste uma pendência. Que encaminhamento a Direção prefere? '||relato,6000);
  else relato=left('A área autora pode esclarecer ou documentar o ponto apontado na conferência? '||relato,6000); end if;
 end if;
 if decisao='duvida' then
  destino=coalesce(nullif(destino,''),'direcao');
  if destino='autor' then destino=p.area;end if;
  if destino=r.revisor then destino=p.area;end if;
  if destino<>'direcao' and not exists(select 1 from gestao_sala_interna.orgaos where area=destino) then raise exception 'Destinatário de consulta inválido.';end if;
  if destino<>'direcao' then
   insert into gestao_sala_interna.tramite_consulta(protocolo,versao,ordem,destinatario,pergunta) values(p.id,p.versao,r.ordem,destino,relato) on conflict do nothing;
   if not found then destino='direcao';relato=left('A área competente já foi consultada nesta versão. Que orientação a Direção deseja dar sobre o ponto que permanece aberto? '||relato,6000);end if;
  end if;
 else destino=null;end if;
 update gestao_sala_interna.tramite_passo set estado=decisao,parecer=relato,destinatario=case when decisao='duvida' then destino else destinatario end,resposta_por=case when decisao='duvida' then null else resposta_por end,tentativas=0,pergunta=case when decisao='duvida' then relato else pergunta end,
 resposta=case when decisao='duvida' then null else resposta end,atualizado=now(),token=null,expira=null where (protocolo,versao,ordem)=(p.id,p.versao,r.ordem);
 insert into gestao_sala_interna.movimentos(protocolo,versao,tipo,detalhe) values(p.id,p.versao,case when decisao='duvida' and destino<>'direcao' then 'consulta_setor' else 'tramite_'||decisao end,(select nome from gestao_sala_interna.orgaos where area=r.revisor)||case when decisao='duvida' then ' → '||destino else '' end||' — '||relato);
 if decisao='ajuste' then
  update gestao_sala_interna.protocolos set estado='producao',versao=p.versao+1,fase='redigir',orientacao='Devolução de '||r.revisor||' sobre a versão '||p.versao||': '||relato,rascunho=null,erro=null,proxima=now(),tentativa=0,expira=null,token=null,ticket_hash=null,atualizado=now() where id=p.id;
 elsif decisao='conforme' and not exists(select 1 from gestao_sala_interna.tramite_passo where protocolo=p.id and versao=p.versao and estado<>'conforme') then
  insert into gestao_sala_interna.movimentos(protocolo,versao,tipo,detalhe) values(p.id,p.versao,'pronto_direcao','Conferências concluídas. A versão está disponível para decisão da Direção.');
 end if;
 return true;
end $function$
;

CREATE OR REPLACE FUNCTION gestao_sala_interna.emitir_despacho(m gestao_sala_interna.movimentos)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare p gestao_sala_interna.protocolos%rowtype; setor text; titulo text; corpo text; nome text; inicio gestao_sala_interna.despachos%rowtype;
begin
 if m.tipo not in ('entregue','aceito','recusado','revisao','conselho','em_aplicacao','finalizado') then return;end if;
 select * into strict p from gestao_sala_interna.protocolos where id=m.protocolo;
 titulo=case m.tipo when 'entregue' then 'Despacho de encaminhamento da proposta'
  when 'aceito' then 'Despacho de aceite' when 'recusado' then 'Despacho de recusa'
  when 'revisao' then 'Despacho de revisão' when 'conselho' then 'Encaminhamento ao conselho'
  when 'em_aplicacao' then 'Despacho de início da aplicação' else 'Release de execução' end;
 if m.tipo='entregue' then
  setor=p.area;
  select texto into strict corpo from gestao_sala_interna.entregas where protocolo=p.id and versao=m.versao;
 elsif m.tipo in ('aceito','recusado') and m.autor is null and (p.operacao_dados or p.area='secretaria_geral') and exists (
  select 1 from gestao_sala_interna.tramite_passo t where (t.protocolo,t.versao)=(p.id,m.versao) and t.revisor='secretaria_geral' and t.resultado_institucional=case m.tipo when 'aceito' then 'liberar' else 'vetar' end) then
  setor='secretaria_geral';
  titulo=case m.tipo when 'aceito' then 'Liberação pela Secretaria-Geral' else 'Veto da Secretaria-Geral' end;
  corpo=m.detalhe;
 else
  setor='direcao';
  select full_name into nome from public.profiles where id=m.autor;
  corpo=case m.tipo when 'aceito' then 'A Direção aceitou a proposta.'
   when 'recusado' then 'A Direção recusou a proposta.'
   when 'conselho' then 'A Direção encaminhou a proposta ao conselho para análise.'
   when 'revisao' then 'A Direção solicitou a revisão da proposta.'
   when 'em_aplicacao' then '## Início da aplicação' else '## Resultado da execução' end
   ||case when nullif(m.detalhe,'') is null then '' else chr(10)||chr(10)||m.detalhe end;
  if m.tipo='finalizado' then
   select * into strict inicio from gestao_sala_interna.despachos where protocolo=p.id and tipo='em_aplicacao' and versao=m.versao order by movimento desc limit 1;
   corpo='## Período de execução'||chr(10)||'De '||to_char(inicio.ocorrido at time zone 'America/Manaus','DD/MM/YYYY HH24:MI')||' a '||to_char(m.criado at time zone 'America/Manaus','DD/MM/YYYY HH24:MI')||' (Manaus).'||chr(10)||chr(10)||inicio.texto||chr(10)||chr(10)||corpo;
  end if;
 end if;
 insert into gestao_sala_interna.despachos(movimento,protocolo,versao,tipo,titulo,texto,setor,assinatura,responsavel,ocorrido)
 values(m.id,p.id,m.versao,m.tipo,titulo,corpo,setor,case when setor='direcao' then 'INTDR9P3C' else (select o.assinatura from gestao_sala_interna.orgaos o where o.area=setor) end,nome,m.criado)
 on conflict(movimento) do nothing;
end $function$
;

CREATE OR REPLACE FUNCTION gestao_sala_interna.registrar_propostas(p_tarefa uuid, p_docs jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare i public.gestao_reuniao_itens%rowtype; d jsonb; p gestao_sala_interna.protocolos%rowtype;
 setor text; titulo_doc text; corpo text; grupo text; grupos jsonb:='{}'; principal uuid; recibos jsonb:='[]'; novo_id uuid;
begin
 select * into strict i from public.gestao_reuniao_itens where id=p_tarefa and tipo='tarefa' and responsavel in(select area from gestao_sala_interna.orgaos) for update;
 if i.protocolos_abertos<>'[]'::jsonb then return i.protocolos_abertos;end if;
 if jsonb_typeof(p_docs) is distinct from 'array' or jsonb_array_length(p_docs) not between 1 and 12 then raise exception 'Lote de propostas inválido.';end if;
 perform pg_advisory_xact_lock(hashtextextended(i.reuniao_id::text,0));
 for d in select value from jsonb_array_elements(p_docs) loop
  titulo_doc=btrim(d->>'titulo');corpo=btrim(d->>'texto');setor=coalesce(nullif(btrim(d->>'area'),''),i.responsavel);
  grupo=nullif(btrim(d->>'grupo'),'');
  if length(grupo)>80 or coalesce(length(titulo_doc),0) not between 1 and 160 or not exists(select 1 from gestao_sala_interna.orgaos where area=setor) then raise exception 'Área, título ou grupo inválido.';end if;
  if nullif(d->>'existente','') is not null then
   select * into strict p from gestao_sala_interna.protocolos x where x.reuniao=i.reuniao_id and x.area=setor and x.id=(d->>'existente')::uuid;
  else
   select * into p from gestao_sala_interna.protocolos x where x.reuniao=i.reuniao_id and x.area=setor and lower(x.titulo)=lower(titulo_doc) order by x.numero limit 1;
   if not found then
    if coalesce(length(corpo),0) not between 1 and 24000 then raise exception 'Proposta vazia ou muito longa.';end if;
    novo_id=gen_random_uuid();
    insert into gestao_sala_interna.protocolos(id,numero,area,titulo,pedido,tema,reuniao,autor,operacao_dados,estado,fase) overriding system value
     values(novo_id,(d->>'numero')::bigint,setor,titulo_doc,left(corpo,7000),'',i.reuniao_id,i.created_by,coalesce((d->>'operacao_dados')::boolean,false),
       case when setor=i.responsavel then 'entregue' else 'producao' end,case when setor=i.responsavel then 'finalizado' else 'planejar' end) returning * into p;
    insert into gestao_sala_interna.movimentos(protocolo,versao,tipo,detalhe) values(p.id,1,'aberto','Encaminhamento da área '||i.responsavel||' na sala de reunião para '||setor||'.');
    if setor=i.responsavel then
     if left(coalesce(d->>'pdf',''),6)<>'JVBERi' then raise exception 'Proposta sem PDF institucional.';end if;
     insert into gestao_sala_interna.entregas(protocolo,versao,texto,fontes,pdf,modelo) values(p.id,1,corpo,'[]',d->>'pdf','balanco-1');
     insert into gestao_sala_interna.movimentos(protocolo,versao,tipo,detalhe) values(p.id,1,'entregue','Versão em PDF protocolada para tramitação.');
    end if;
   end if;
  end if;
  if grupo is not null then
   principal=(grupos->>grupo)::uuid;
   if principal is null then grupos=grupos||jsonb_build_object(grupo,p.id);
   elsif principal<>p.id then
    insert into gestao_sala_interna.tramite_vinculos(principal,complementar,descricao) values(principal,p.id,'Entregas complementares do mesmo encaminhamento em reunião.') on conflict do nothing;
   end if;
  end if;
  if not recibos @> jsonb_build_array(jsonb_build_object('id',p.id)) then
   recibos=recibos||jsonb_build_array(jsonb_build_object('id',p.id,'numero',p.numero,'titulo',p.titulo,'area',p.area,'estado',p.estado));end if;
 end loop;
 update public.gestao_reuniao_itens set protocolos_abertos=recibos where id=p_tarefa;
 return recibos;
end $function$
;

create function public.painel_abrir_operacao_dados(p_id uuid,p_area text,p_titulo text,p_pedido text,p_tema text,p_reuniao uuid,p_tarefa uuid) returns uuid
language plpgsql security definer set search_path='' as $$
declare novo uuid;
begin
 novo=public.painel_abrir(p_id,p_area,p_titulo,p_pedido,p_tema,p_reuniao,p_tarefa);
 if exists(select 1 from gestao_sala_interna.protocolos where id=novo and operacao_dados) then return novo; end if;
 update gestao_sala_interna.protocolos set operacao_dados=true where id=novo and novo=p_id and autor=auth.uid() and estado='producao' and versao=1
 and not exists(select 1 from gestao_sala_interna.entregas where protocolo=novo);
 if not found then raise exception 'A tarefa já pertence a outro protocolo. Consulte o registro existente.';end if;
 return novo;
end $$;
revoke all on function public.painel_abrir_operacao_dados(uuid,text,text,text,text,uuid,uuid) from public,anon;
grant execute on function public.painel_abrir_operacao_dados(uuid,text,text,text,text,uuid,uuid) to authenticated;;

CREATE OR REPLACE FUNCTION public.painel_acao(p_id uuid, p_versao integer, p_estado text, p_acao text, p_texto text DEFAULT ''::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare p gestao_sala_interna.protocolos%rowtype; papel text:=gestao_sala_interna.perfil();
begin
 if papel is null then raise exception 'Acesso restrito à gestão.'; end if;
 if p_acao in ('aceito','recusado','conselho','revisao') and papel not in ('diretor','integro_admin') then raise exception 'A decisão cabe à direção.'; end if;
 if p_acao not in ('comentario','aceito','recusado','conselho','revisao','retomar') or p_acao is null or length(coalesce(p_texto,''))>3000 then raise exception 'Ação inválida.'; end if;
 if p_acao in ('comentario','revisao') and btrim(coalesce(p_texto,''))='' then raise exception 'Escreva seu comentário ou pedido de ajuste.'; end if;
 if p_acao='revisao' then
   if p_estado is null or p_estado not in ('entregue','conselho') then raise exception 'Etapa incompatível com a devolução.';end if;
   select * into strict p from gestao_sala_interna.protocolos where id=p_id for update;
   if p.versao=p_versao and p.estado<>p_estado then raise exception 'O estado do documento mudou.';end if;
   perform public.painel_devolver_autoria(p_id,p_versao,p_texto,md5(concat_ws('/',p_id::text,p_versao::text,auth.uid()::text,btrim(p_texto),'revisao'))::uuid);
   return;
 end if;
 select * into strict p from gestao_sala_interna.protocolos where id=p_id for update;
 if p.versao is distinct from p_versao or p.estado is distinct from p_estado then raise exception 'O protocolo mudou. Atualize para decidir sobre a versão atual.'; end if;
 if p_acao in ('aceito','recusado','conselho') and (p.area='secretaria_geral' or p.operacao_dados) then raise exception 'A decisão deste protocolo cabe à Secretaria-Geral após parecer jurídico.'; end if;
 if p_acao in ('aceito','recusado','conselho','revisao') and exists (
 select 1 from gestao_sala_interna.tramite_passo t where t.protocolo=p.id and t.versao=p.versao and t.estado<>'conforme') then
 raise exception 'Esta versão ainda depende de conferência antes da decisão da Direção.';end if;
 if p_acao='retomar' then
   if p.estado not in ('pausado','aguardando_cota') then raise exception 'Este trabalho não está pausado.'; end if;
   update gestao_sala_interna.protocolos set estado='producao',erro=null,tentativa=0,proxima=now(),atualizado=now() where id=p_id;
 elsif p_acao<>'comentario' then
   if p.estado not in ('entregue','conselho') or p_acao=p.estado then raise exception 'Decisão indisponível nesta etapa.'; end if;
   if p_acao='revisao' then
     update gestao_sala_interna.protocolos set versao=versao+1,estado='producao',fase='planejar',orientacao=p_texto,plano=null,rascunho=null,pesquisa=null,fontes='[]',proxima=now(),tentativa=0,atualizado=now() where id=p_id;
   else update gestao_sala_interna.protocolos set estado=p_acao,atualizado=now() where id=p_id; end if;
 end if;
 insert into gestao_sala_interna.movimentos(protocolo,versao,tipo,detalhe,autor) values(p_id,p.versao,p_acao,btrim(coalesce(p_texto,'')),auth.uid());
end $function$
;

CREATE OR REPLACE FUNCTION gestao_sala_interna.tramite_status_documental(p gestao_sala_interna.protocolos)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 select jsonb_build_object(
 'rito_institucional',(p.operacao_dados or p.area='secretaria_geral'),'etapa', case when p.estado not in ('entregue','conselho','aceito','recusado','em_aplicacao','finalizado') then 'producao'
 when p.estado in ('aceito','recusado','em_aplicacao','finalizado') then 'encerrado'
 when pend.revisor is not null then 'revisao' else 'direcao' end,
 'responsavel',case when p.estado not in ('entregue','conselho','aceito','recusado','em_aplicacao','finalizado') then p.area
 when p.estado in ('aceito','recusado','em_aplicacao','finalizado') then null when pend.estado='duvida' then coalesce(nullif(pend.destinatario,'direcao'),pend.revisor) when pend.estado in ('respondendo','pausado','sem_cota') and pend.destinatario is not null and pend.resposta is null then pend.destinatario else coalesce(pend.revisor,'direcao') end,
 'pode_devolver',p.estado in ('entregue','conselho') and exists(select 1 from gestao_sala_interna.entregas e where (e.protocolo,e.versao)=(p.id,p.versao)),
 'pode_decidir',p.estado in ('entregue','conselho') and pend.revisor is null and not (p.operacao_dados or p.area='secretaria_geral'),
 'destinatario',case when pend.estado='duvida' then coalesce(pend.destinatario,'direcao') else pend.destinatario end,'revisor',pend.revisor,'estado',pend.estado,'atualizado',pend.atualizado)
 from (values(1)) base(n) left join lateral (
 select r.revisor,r.estado,r.atualizado,r.destinatario,r.resposta from gestao_sala_interna.tramite_passo r where r.protocolo=p.id and r.versao=p.versao and r.estado<>'conforme' order by ordem limit 1) pend on true
$function$
;

-- O parecer anterior permanece no histórico. O rito agora exige conclusão explícita sobre o pedido original.
do $$
declare p gestao_sala_interna.protocolos%rowtype;
begin
 select * into p from gestao_sala_interna.protocolos where numero=8 and area='secretaria_geral' and titulo='CRIAÇÃO DE UMA MEDIDA PROVISÓRIA' and estado='entregue' and versao=1 for update;
 if found then
  perform gestao_sala_interna.tramitar(p.id,p.versao);
  if exists(select 1 from gestao_sala_interna.tramite_passo where protocolo=p.id and versao=p.versao and token is not null) then raise exception 'Conferência em andamento.';end if;
  insert into gestao_sala_interna.movimentos(protocolo,versao,tipo,detalhe)
   select protocolo,versao,'parecer_anterior',parecer from gestao_sala_interna.tramite_passo where protocolo=p.id and versao=p.versao and revisor='juridico' and parecer is not null;
  update gestao_sala_interna.tramite_passo set estado='pendente',parecer=null,expira=null,ticket_hash=null,tentativas=0,atualizado=now()
   where protocolo=p.id and versao=p.versao and revisor in ('juridico','secretaria_geral');
 end if;
end $$;
notify pgrst,'reload schema';