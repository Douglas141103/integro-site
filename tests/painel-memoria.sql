-- Executar em uma cópia descartável, com um perfil diretor fictício selecionado.
begin;
do $$
declare
  financeiro uuid := gen_random_uuid();
  tecnologia uuid := gen_random_uuid();
  job_token uuid := gen_random_uuid();
  pergunta text := 'Qual mês serve de referência para o cálculo?';
  resposta text := 'Use fevereiro de 2026.';
  correcao text := 'Usar a tabela retificada de fevereiro.';
  contexto jsonb;
begin
  if current_setting('integro.base_de_teste',true) is distinct from 'descartavel'
    or gestao_sala_interna.perfil() is distinct from 'diretor' then
    raise exception 'É necessária uma base descartável com perfil diretor de teste.';
  end if;
  perform public.painel_abrir(financeiro,'financas','Fechamento','Conferir fevereiro.');
  perform public.painel_abrir(tecnologia,'tecnologia','Controle de acesso','Verificar autenticação.');
  insert into gestao_sala_interna.movimentos(protocolo,versao,tipo,detalhe,autor)
    values (financeiro,1,'tramite_ajuste',correcao,null),
           (tecnologia,1,'tramite_ajuste','Rever acessos ao ambiente de homologação.',null),
           (financeiro,1,'comentario','Comentário casual sem ajuste.',auth.uid());
  contexto := public.painel_contexto_agente('financas',financeiro,'fevereiro');
  if (contexto->'memoria'->0->>'correcao') is distinct from correcao
    or (contexto->'memoria')::text like '%homologação%'
    or (contexto->'memoria')::text like '%casual%' then
    raise exception 'A memória deve selecionar correções reais e exclusivas da coordenação.';
  end if;

  update gestao_sala_interna.protocolos set token=job_token, fase='redigir' where id=financeiro;
  if public.painel_perguntar(financeiro,gen_random_uuid(),pergunta,0) then
    raise exception 'A tentativa sem token da execução deveria ser rejeitada.';
  end if;
  if not public.painel_perguntar(financeiro,job_token,pergunta,0) then
    raise exception 'A dúvida do agente não foi gravada.';
  end if;
  if public.painel_perguntar(financeiro,job_token,pergunta,0) then
    raise exception 'A mesma execução abriu duas dúvidas.';
  end if;
  begin
    perform public.painel_responder_duvida(financeiro,1,resposta,'Pergunta desatualizada');
    raise exception 'Uma resposta desatualizada conseguiu liberar o trabalho.' using errcode='23514';
  exception when sqlstate 'P0001' then null;
  end;
  begin
    perform public.painel_responder_duvida(financeiro,2,resposta,pergunta);
    raise exception 'Uma resposta para outra versão conseguiu liberar o trabalho.' using errcode='23514';
  exception when sqlstate 'P0001' then null;
  end;
  perform public.painel_responder_duvida(financeiro,1,resposta,pergunta);
  if not exists(select 1 from gestao_sala_interna.protocolos
      where id=financeiro and estado='producao' and fase='redigir' and versao=1)
    or (public.painel_contexto_agente('financas',financeiro,'') #>> '{esclarecimentos,0,resposta}') is distinct from resposta then
    raise exception 'A resposta deve ficar disponível ao agente na mesma fase e versão.';
  end if;
  if (public.painel_contexto_agente('tecnologia',tecnologia,'')->'esclarecimentos') <> '[]'::jsonb then
    raise exception 'Uma resposta vazou para outro protocolo.';
  end if;
  if has_function_privilege('anon','public.painel_memoria_area(text)','execute')
    or has_function_privilege('authenticated','public.painel_perguntar(uuid,uuid,text,numeric)','execute')
    or has_function_privilege('authenticated','public.painel_contexto_agente(text,uuid,text)','execute') then
    raise exception 'As permissões de memória e escrita do agente estão abertas.';
  end if;
end $$;
rollback;
