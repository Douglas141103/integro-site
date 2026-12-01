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
 if p_acao not in ('comentario','aceito','recusado','conselho','revisao','retomar') or p_acao is null then raise exception 'Ação inválida.'; end if;
 if length(coalesce(p_texto,'')) > (case when p_acao in ('comentario','revisao') then 12000 else 3000 end) then
  raise exception 'Texto acima do limite de % caracteres.',case when p_acao in ('comentario','revisao') then 12000 else 3000 end;
 end if;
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

CREATE OR REPLACE FUNCTION gestao_sala_interna.devolver_autoria(p_id uuid, p_versao integer, p_motivo text, p_chave uuid, p_origem text, p_autor uuid, p_continuar boolean)
 RETURNS integer
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare p gestao_sala_interna.protocolos%rowtype; d gestao_sala_interna.devolucoes%rowtype; motivo text:=btrim(p_motivo); rotulo text;
begin
 if p_chave is null or coalesce(length(motivo),0) not between 1 and 12000 or p_versao is null then raise exception 'Informe versão, chave de envio e motivo de até 12.000 caracteres.';end if;
 select * into strict p from gestao_sala_interna.protocolos where id=p_id for update;
 select * into d from gestao_sala_interna.devolucoes where chave=p_chave;
 if found then
  if (d.protocolo,d.versao,d.motivo,d.origem,d.autor) is distinct from (p_id,p_versao,motivo,p_origem,p_autor) then raise exception 'Chave de devolução já utilizada em outro encaminhamento.';end if;
  return d.nova_versao;
 end if;
 if p.versao<>p_versao or p.estado not in('entregue','conselho') or not exists(select 1 from gestao_sala_interna.entregas where protocolo=p_id and versao=p_versao) then raise exception 'A versão mudou ou está fora da etapa de devolução. Atualize o protocolo.';end if;
 insert into gestao_sala_interna.devolucoes(chave,protocolo,versao,nova_versao,motivo,origem,autor,continuar_com_pendencias)
 values(p_chave,p_id,p.versao,p.versao+1,motivo,p_origem,p_autor,p_continuar);
 -- Entradas pendentes tornam-se históricas. Tokens já consumidos permanecem
 -- reconhecíveis até o retorno do provedor, exclusivamente para liquidar o custo.
 update gestao_sala_interna.tramite_passo set estado='superado',ticket_hash=null,expira=null,atualizado=now()
 where protocolo=p_id and versao=p.versao and estado not in ('conforme','ajuste','superado');
 update gestao_sala_interna.tramite_consulta set resultado='superada'
 where protocolo=p_id and versao=p.versao and resultado is null;
 rotulo=case when p_origem='portal' then 'Devolução da Direção' else 'Encaminhamento administrativo solicitado no chat' end;
 insert into gestao_sala_interna.movimentos(protocolo,versao,tipo,detalhe,autor) values
 (p_id,p.versao,case when p_origem='portal' then 'revisao' else 'revisao_encaminhada' end,motivo,p_autor),
 (p_id,p.versao+1,'retorno_autoria',rotulo||' à área '||p.area||' para corrigir a versão '||p.versao||'. '||motivo,p_autor);
 update gestao_sala_interna.protocolos set versao=p.versao+1,estado='producao',fase='redigir',orientacao=rotulo||' sobre a versão '||p.versao||': '||motivo,
 rascunho=null,token=null,ticket_hash=null,expira=null,tentativa=0,erro=null,proxima=now(),atualizado=now() where id=p_id;
 return p.versao+1;
end $function$
;

CREATE OR REPLACE FUNCTION public.painel_contexto_agente(p_area text, p_protocolo uuid, p_consulta text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select jsonb_build_object('memoria',gestao_sala_interna.memoria(p_area,p_consulta),
 'continuar_com_pendencias',coalesce((select d.continuar_com_pendencias from gestao_sala_interna.devolucoes d join gestao_sala_interna.protocolos p on (p.id,p.versao)=(d.protocolo,d.nova_versao) where d.protocolo=p_protocolo),false),
 'dependencias_documentais',gestao_sala_interna.pendencias_do_documento(p_protocolo),
 'consultas_anteriores',coalesce((select jsonb_agg(to_jsonb(q) order by q.versao,q.criado) from (
  select q.versao,t.revisor,q.destinatario,q.pergunta,q.resposta,q.resultado,q.criado from gestao_sala_interna.tramite_consulta q
  join gestao_sala_interna.tramite_passo t using(protocolo,versao,ordem) join gestao_sala_interna.protocolos p on p.id=q.protocolo
  where q.protocolo=p_protocolo and q.versao>=greatest(1,p.versao-1) order by q.criado desc limit 8) q),'[]'),
 'historico_autoria',coalesce((select jsonb_agg(to_jsonb(h)-'id' order by h.id) from (
  select m.id,m.versao,m.tipo,case when m.tipo in ('comentario','revisao','revisao_encaminhada','retorno_autoria','orientacao_complementar') then m.detalhe else left(m.detalhe,3000) end detalhe,coalesce(a.full_name,case when m.tipo='revisao_encaminhada' then 'Encaminhamento administrativo pelo chat' else null end) autor,m.criado,left(j.resposta,2400) resposta
  from gestao_sala_interna.movimentos m left join gestao_sala_interna.atendimento j on j.movimento=m.id left join public.profiles a on a.id=m.autor
  where m.protocolo=p_protocolo and m.tipo in('orientacao_complementar','revisao','revisao_encaminhada','retorno_autoria','revisao_coordenacao','comentario','duvida','esclarecimento','tramite_ajuste','tramite_duvida','tramite_resposta','consulta_setor','consulta_respondida','tramite_conforme','pendencia_documental','pendencia_esclarecida','desmembramento_pedagogico')
  order by m.id desc limit 16) h),'[]'),
 'esclarecimentos',coalesce((select jsonb_agg(to_jsonb(t) order by t.versao,t.ordem) from (
   select d.id ordem,d.versao,left(d.detalhe,1200) pergunta,left(r.detalhe,2400) resposta from
   gestao_sala_interna.movimentos d join lateral (
    select a.detalhe from gestao_sala_interna.movimentos a where a.protocolo=d.protocolo and a.versao=d.versao and a.id>d.id and a.tipo='esclarecimento'
    order by a.id limit 1) r on true
   where d.protocolo=p_protocolo and d.tipo='duvida' order by d.id desc limit 6) t),'[]'));
$function$
;
