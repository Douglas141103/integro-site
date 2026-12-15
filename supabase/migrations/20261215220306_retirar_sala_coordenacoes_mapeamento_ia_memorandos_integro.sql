-- Desativação da sala e dos documentos personalizados do Instituto Integro.
-- Interrompe a operação caso o módulo passe a conter dados de outra escola.
set local lock_timeout = '5s';
do $retirar$
declare tarefa record;
begin
  if to_regclass('public.gestao_reunioes') is not null then
    if exists(select 1 from public.gestao_reunioes where school_id is distinct from 'da5d33a5-616a-4abc-8f88-78f5ecb85cd4') then
      raise exception 'Reunião de outra escola encontrada';
    end if;
  end if;
  if to_regclass('cron.job') is not null then
    for tarefa in select jobid from cron.job where jobname in ('gestao-painel-fila','gestao-painel-comentarios','gestao-painel-tramitacao')
       and command ~* 'gestao_sala_interna|painel-producao' loop
      perform cron.unschedule(tarefa.jobid);
      delete from cron.job_run_details where jobid=tarefa.jobid;
    end loop;
  end if;
end;
$retirar$;

-- Preserva saldo conferido, recursos de aula e relatório de tradução.
CREATE OR REPLACE FUNCTION public.gestao_uso_api(p_dias integer DEFAULT 7)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  hoje date := (now() at time zone 'America/Manaus')::date;
  areas jsonb;
begin
  if not exists (select 1 from public.profiles p where p.id=(select auth.uid()) and p.active
    and p.school_id='da5d33a5-616a-4abc-8f88-78f5ecb85cd4' and p.role in ('integro_admin','diretor','coordenacao')) then
    raise exception using errcode='42501',message='Acesso restrito à gestão do Instituto.';
  end if;
  if p_dias is null or p_dias not in (1,7,30) then raise exception 'Período inválido'; end if;
  select coalesce(jsonb_agg(to_jsonb(a) order by a.chamadas desc,a.area),'[]'::jsonb) into areas from
    (select area,sum(chamadas) chamadas,sum(falhas) falhas,sum(tokens) tokens,
       sum(com_tokens) com_tokens,sum(recuperadas) recuperadas
     from (
       select area,chamadas,falhas,tokens,com_tokens,0::bigint recuperadas
         from api_medicao.diario where dia between hoje-(p_dias-1) and hoje
       union all
       select area,quantidade,0,0,0,quantidade from api_medicao.historico
         where tipo='confirmada' and dia between hoje-(p_dias-1) and hoje
     ) contagens group by area) a;
  return jsonb_build_object('desde',(select instante from api_medicao.inicio),'inicio',hoje-(p_dias-1),
    'pedidos_quadro_anteriores',(select coalesce(sum(quantidade),0) from api_medicao.historico
       where tipo='pedido_quadro' and dia between hoje-(p_dias-1) and hoje),
    'ultimo_dia',(select max(dia) from (select max(dia) dia from api_medicao.diario union all
      select max(dia) from api_medicao.historico where tipo='confirmada') dias),
    'conferencia',(select jsonb_build_object('credito',credito,'saldo',saldo,'validade',validade,
      'conferido',conferido) from api_medicao.conferencia_credito order by conferido desc,id desc limit 1),
    'pode_conferir',exists(select 1 from public.profiles where id=(select auth.uid()) and role in ('diretor','integro_admin')),
    'fim',hoje,'atualizado',now(),'areas',areas ,'traducao',private.interpret_report(hoje-(p_dias-1)));
end;
$function$;
revoke all on function public.gestao_uso_api(integer) from public, anon;
grant execute on function public.gestao_uso_api(integer) to authenticated;

-- Sem CASCADE. Uma dependência não mapeada deve interromper a migração.
do $tipos$
begin
  if to_regnamespace('gestao_sala_interna') is not null then
    drop function if exists gestao_sala_interna.emitir_despacho(gestao_sala_interna.movimentos),
      gestao_sala_interna.tramite_status_documental(gestao_sala_interna.protocolos),
      gestao_sala_interna.tramite_status(gestao_sala_interna.protocolos) restrict;
  end if;
end;
$tipos$;
drop table if exists
  gestao_sala_interna.android_aparelhos,
  gestao_sala_interna.android_eventos,
  gestao_sala_interna.arquivos_execucao,
  gestao_sala_interna.atendimento,
  gestao_sala_interna.cota,
  gestao_sala_interna.despachos,
  gestao_sala_interna.devolucoes,
  gestao_sala_interna.documento_partes,
  gestao_sala_interna.entregas,
  gestao_sala_interna.execucao_fila,
  gestao_sala_interna.execucao_registros,
  gestao_sala_interna.execucoes,
  gestao_sala_interna.movimentos,
  gestao_sala_interna.orgaos,
  gestao_sala_interna.pendencias_documentais,
  gestao_sala_interna.protocolos,
  gestao_sala_interna.reservas,
  gestao_sala_interna.tramite_consulta,
  gestao_sala_interna.tramite_leituras,
  gestao_sala_interna.tramite_passo,
  gestao_sala_interna.tramite_vinculos,
  public.gestao_reuniao_itens,
  public.gestao_referencias,
  public.gestao_reuniao_pdfs,
  public.gestao_reunioes restrict;
drop function if exists
  public.gestao_assumir_tarefa(uuid),
  public.gestao_cota_disponivel(),
  public.gestao_enviar_pdf(uuid,uuid,text,text,text,text,text),
  public.gestao_liquidar_credito(uuid,numeric),
  public.gestao_recuperar_execucao(uuid),
  public.gestao_reservar_credito(uuid,text,text),
  public.gestao_resolver_tarefa(uuid,uuid,text),
  gestao_sala_interna.android_evento(),
  gestao_sala_interna.comentario_novo(),
  gestao_sala_interna.comentarios_disparar(),
  gestao_sala_interna.continuar_protocolo(),
  gestao_sala_interna.continuar_tramite(),
  gestao_sala_interna.despachar_apos_movimento(),
  gestao_sala_interna.despachar_producao_area(text,boolean),
  gestao_sala_interna.despachar_tramite_area(text,boolean),
  gestao_sala_interna.devolver_autoria(uuid,integer,text,uuid,text,uuid,boolean),
  gestao_sala_interna.disparar(),
  gestao_sala_interna.encerrar_chamada_superada(uuid,uuid,numeric),
  gestao_sala_interna.execucao_assumir(text,uuid),
  gestao_sala_interna.execucao_aviso(),
  gestao_sala_interna.execucao_observar(),
  gestao_sala_interna.execucao_registrar(uuid,integer,uuid,uuid,text,text,text,text),
  gestao_sala_interna.execucao_triagem(uuid,integer),
  gestao_sala_interna.iniciar_revisao(uuid),
  gestao_sala_interna.memoria(text,text),
  gestao_sala_interna.pendencias_do_documento(uuid),
  gestao_sala_interna.perfil(),
  gestao_sala_interna.registrar_propostas(uuid,jsonb),
  gestao_sala_interna.revisao_apos_entrega(),
  gestao_sala_interna.rota(text),
  gestao_sala_interna.tramitar_entrega(),
  gestao_sala_interna.tramitar(uuid,integer),
  gestao_sala_interna.tramite_disparar(),
  gestao_sala_interna.validar_item(),
  gestao_sala_interna.validar_reuniao(),
  public.gestao_solicitar_parecer(uuid,text,text,uuid,date),
  public.painel_abrir_operacao_dados(uuid,text,text,text,text,uuid,uuid),
  public.painel_abrir(uuid,text,text,text,text,uuid,uuid),
  public.painel_acao(uuid,integer,text,text,text),
  public.painel_android_aparelhos(boolean),
  public.painel_android_avisos(text,bigint,boolean),
  public.painel_android_vincular(text),
  public.painel_arquivo_execucao(uuid,uuid),
  public.painel_arquivos_execucao(uuid),
  public.painel_assumir(uuid,text),
  public.painel_comentario_concluir(bigint,uuid,text,text,numeric,text),
  public.painel_comentario_etapa(bigint,uuid,text),
  public.painel_comentario_fim(bigint,uuid,text,text,numeric),
  public.painel_comentario_ler(bigint,text),
  public.painel_comentario_retomar(bigint),
  public.painel_contexto_agente(text,uuid,text),
  public.painel_despachos(uuid),
  public.painel_detalhe(uuid),
  public.painel_devolver_autoria(uuid,integer,text,uuid),
  public.painel_esclarecer_pendencia(uuid,uuid,text),
  public.painel_finalizar(uuid,uuid,text,jsonb,text,numeric,text),
  public.painel_informar_insumo(uuid,integer,uuid,text),
  public.painel_ler_partes(uuid,uuid),
  public.painel_memoria_area(text),
  public.painel_numerar_sala(uuid,uuid,integer),
  public.painel_pauta_secretaria(),
  public.painel_pdf(uuid,integer),
  public.painel_perguntar(uuid,uuid,text,numeric),
  public.painel_protocolar_e_responder(uuid,uuid,jsonb),
  public.painel_protocolos_na_reuniao(uuid),
  public.painel_registrar_execucao(uuid,integer,text,text),
  public.painel_registros_execucao(uuid),
  public.painel_responder_duvida(uuid,integer,text,text),
  public.painel_resumo(),
  public.painel_sala_escrevendo(uuid),
  public.painel_salvar_partes(uuid,uuid,jsonb,numeric,text,text),
  public.painel_tramite_assumir(uuid,text),
  public.painel_tramite_concluir_roteado(uuid,uuid,text,text,numeric,text,text),
  public.painel_tramite_concluir(uuid,uuid,text,text,numeric,text),
  public.painel_tramite_esclarecer(uuid,uuid,text,text,numeric,text),
  public.painel_tramite_responder(uuid,integer,text,text,text),
  public.painel_tramite_retomar(uuid,integer,text),
  public.painel_tramite_salvar_leitura(uuid,uuid,jsonb,numeric) restrict;
drop schema if exists gestao_sala_interna restrict;

-- A tabela de documentos tem finalidade geral. Remover somente os memorandos desta escola.
do $memo$
begin
  if to_regclass('public.institutional_documents') is not null then
    delete from public.institutional_documents where document_type='memorando' and school_id='da5d33a5-616a-4abc-8f88-78f5ecb85cd4';
    if not exists(select from pg_constraint where conrelid='public.institutional_documents'::regclass and conname='integro_sem_memorando_personalizado') then
      alter table public.institutional_documents add constraint integro_sem_memorando_personalizado
        check (document_type is distinct from 'memorando' or school_id is distinct from 'da5d33a5-616a-4abc-8f88-78f5ecb85cd4');
    end if;
  end if;
end;
$memo$;
delete from api_medicao.diario where area in ('pedagogico','financas','tecnologia','juridico','qualidade','secretaria_geral','memorandos','mapeamento');
delete from api_medicao.historico where area in ('pedagogico','financas','tecnologia','juridico','qualidade','secretaria_geral','memorandos','mapeamento');
