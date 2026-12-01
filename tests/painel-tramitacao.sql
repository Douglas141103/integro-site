-- Teste de integração para uma base descartável com um perfil diretor fictício.
begin;
-- Emula a entrega do ticket pelo agendador, mantendo a autorização e a reserva reais no banco local.
create function pg_temp.assumir(p_id uuid,p_ordem int) returns jsonb language plpgsql as $$
declare ticket text:=replace(gen_random_uuid()::text,'-','')||replace(gen_random_uuid()::text,'-','');
  tarefa jsonb;
begin
  update gestao_sala_interna.tramite_passo t set ticket_hash=encode(sha256(convert_to(ticket,'UTF8')),'hex'),expira=now()+interval '3 minutes'
    from gestao_sala_interna.protocolos p where t.protocolo=p_id and p.id=t.protocolo and p.versao=t.versao and t.ordem=p_ordem;
  if public.painel_tramite_assumir(p_id,'ticket-antigo') is not null then
    raise exception 'O revisor recebeu o documento sem o ticket correto.';
  end if;
  tarefa := public.painel_tramite_assumir(p_id,ticket);
  if public.painel_tramite_assumir(p_id,ticket) is not null then
    raise exception 'O mesmo ticket permitiu gerar um segundo parecer.';
  end if;
  return tarefa;
end $$;
do $$
declare
  caso record;
  protocolo_id uuid;
  revisores text[];
  estado text;
  versao_atual int;
  revisao record;
  tarefa jsonb;
  entrega text := '# Proposta fictícia para teste de revisão.';
begin
  if current_setting('integro.base_de_teste',true) is distinct from 'descartavel'
    or gestao_sala_interna.perfil() is distinct from 'diretor' then
    raise exception 'É necessária uma base descartável com perfil diretor de teste.';
  end if;
  insert into gestao_sala_interna.cota(organizacao,projeto,saldo_verificado_usd,vence_em,somente_promocional,ativo)
  values('org-ficticia','proj-ficticio',10,now()+interval '1 day',true,true);
  for caso in select * from (values
    ('financas',array['qualidade','juridico','secretaria_geral']),
    ('tecnologia',array['qualidade','juridico','secretaria_geral']),
    ('juridico',array['qualidade','secretaria_geral']),
    ('qualidade',array['secretaria_geral']),
    ('pedagogico',array[]::text[]),
    ('secretaria_geral',array[]::text[])
  ) rotas(area,esperado) loop
    protocolo_id := gen_random_uuid();
    perform public.painel_abrir(protocolo_id,caso.area,'Consulta fictícia','Revisar a proposta.');
    update gestao_sala_interna.protocolos set estado='entregue',fase='finalizado' where id=protocolo_id;
    insert into gestao_sala_interna.entregas(protocolo,versao,texto,fontes,pdf)
      values(protocolo_id,1,entrega,'[]','JVBERi0=');
    select coalesce(array_agg(revisor order by ordem),array[]::text[]) into revisores
      from gestao_sala_interna.tramite_passo where protocolo=protocolo_id and versao=1;
    if revisores<>caso.esperado then
      raise exception 'Rota de % esperada %, obtida %',caso.area,caso.esperado,revisores;
    end if;
    for revisao in select * from gestao_sala_interna.tramite_passo where protocolo=protocolo_id order by ordem loop
      begin
        perform public.painel_acao(protocolo_id,1,'entregue','aceito','');
        raise exception 'Aceite prematuro de % antes de %',caso.area,revisao.revisor using errcode='23514';
      exception when sqlstate 'P0001' then null;
      end;
      tarefa := pg_temp.assumir(protocolo_id,revisao.ordem);
      if tarefa->>'revisor' is distinct from revisao.revisor or tarefa->>'texto' is distinct from entrega
        or tarefa->>'area' is distinct from caso.area then
        raise exception 'Revisor recebeu área, documento ou versão incorretos.';
      end if;
      if not public.painel_tramite_concluir(protocolo_id,(tarefa->>'token')::uuid,'conforme','Conferido com os critérios desta versão.',0.001,null) then
        raise exception 'Falha ao registrar o parecer de %.',revisao.revisor;
      end if;
    end loop;
    perform public.painel_acao(protocolo_id,1,'entregue','aceito','');
    select p.estado,p.versao into estado,versao_atual from gestao_sala_interna.protocolos p where id=protocolo_id;
    if estado<>'aceito' or versao_atual<>1 then raise exception 'Aceite final incoerente.';end if;
  end loop;
end $$;

-- A devolução por competência deve manter a versão original e seus pareceres consultáveis.
do $$
declare
  principal uuid:=gen_random_uuid();
  complementar uuid:=gen_random_uuid();
  tarefa jsonb;
  correcao text:='Restringir o financeiro ao orçamento. A metodologia cabe ao Pedagógico.';
  pergunta text:='O limite aprovado inclui o segundo semestre?';
  resposta text:='Sim, o orçamento abrange os dois semestres.';
  pdf_original text:='JVBERi0x';
begin
  perform public.painel_abrir(principal,'financas','Orçamento e metodologia','Analisar as duas frentes.');
  perform public.painel_abrir(complementar,'pedagogico','Metodologia','Preparar proposta pedagógica para a Direção.');
  insert into gestao_sala_interna.tramite_vinculos values(principal,complementar,'Análise pedagógica complementar.');
  update gestao_sala_interna.protocolos set estado='entregue',fase='finalizado' where id=principal;
  insert into gestao_sala_interna.entregas(protocolo,versao,texto,fontes,pdf)
    values(principal,1,'O financeiro decide o orçamento e a metodologia.','[]',pdf_original);
  tarefa:=pg_temp.assumir(principal,1);
  if (tarefa#>>'{vinculos,0,area}') is distinct from 'pedagogico' then
    raise exception 'O revisor não recebeu a referência ao protocolo complementar.';
  end if;
  perform public.painel_tramite_concluir(principal,(tarefa->>'token')::uuid,'ajuste',correcao,0.001,null);
  if not exists(select 1 from gestao_sala_interna.protocolos where id=principal and versao=2 and estado='producao' and orientacao like '%'||correcao||'%')
    or public.painel_pdf(principal,1) is distinct from pdf_original then
    raise exception 'A devolução precisa abrir nova versão e preservar o PDF anterior.';
  end if;
  if (public.painel_detalhe(complementar)#>>'{vinculos,0,id}') is distinct from principal::text
    or (public.painel_contexto_agente('financas',principal,'metodologia')#>>'{memoria,0,correcao}') not like '%'||correcao||'%' then
    raise exception 'O vínculo bidirecional e a lição por área devem sobreviver à devolução.';
  end if;
  update gestao_sala_interna.protocolos set estado='entregue',fase='finalizado' where id=principal;
  insert into gestao_sala_interna.entregas(protocolo,versao,texto,fontes,pdf)
    values(principal,2,'O financeiro deve definir o limite de despesa.','[]','JVBERi0y');
  tarefa:=pg_temp.assumir(principal,1);
  if tarefa->>'revisor' is distinct from 'qualidade' or (tarefa->>'versao')::int<>2 then
    raise exception 'A versão corrigida deve reiniciar na Qualidade.';
  end if;
  perform public.painel_tramite_concluir(principal,(tarefa->>'token')::uuid,'duvida',pergunta,0.001,null);
  begin
    perform public.painel_tramite_responder(principal,2,resposta,'juridico',pergunta);
    raise exception 'A pergunta de outro revisor foi respondida.' using errcode='23514';
  exception when sqlstate 'P0001' then null;
  end;
  perform public.painel_tramite_responder(principal,2,resposta,'qualidade',pergunta);
  tarefa:=pg_temp.assumir(principal,1);
  if coalesce(tarefa->>'esclarecimento','') not like '%'||resposta||'%' or tarefa->>'revisor' is distinct from 'qualidade' then
    raise exception 'A Qualidade não recebeu a resposta à sua pergunta.';
  end if;
  perform public.painel_tramite_concluir(principal,(tarefa->>'token')::uuid,'conforme','Orçamento validado após o esclarecimento da Direção.',0.001,null);
  if (public.painel_detalhe(principal)#>>'{tramite,responsavel}') is distinct from 'juridico' then
    raise exception 'O Jurídico deveria ser o próximo revisor.';
  end if;
  update gestao_sala_interna.cota set ativo=false;
  tarefa:=pg_temp.assumir(principal,2);
  if tarefa is distinct from '{"pausa":true}'::jsonb then raise exception 'A revisão sem cota deve ficar em espera.';end if;
end $$;
-- Encaminhar dois aspectos de uma tarefa de reunião exige autoria independente.
do $$
declare
  sala_id uuid:=gen_random_uuid();
  tarefa_id uuid:=gen_random_uuid();
  lote jsonb;
  primeiro jsonb;
  repetido jsonb;
  financeiro uuid;
  pedagogico uuid;
begin
  insert into public.gestao_reunioes(id,school_id,titulo)
    values(sala_id,'da5d33a5-616a-4abc-8f88-78f5ecb85cd4','Homologação');
  perform public.gestao_solicitar_parecer(sala_id,'financas','Separar metodologia e orçamento.',tarefa_id);
  lote:=jsonb_build_array(
    jsonb_build_object('numero',98001,'titulo','Orçamento','texto','Reserva para os materiais.','area','financas','grupo','materiais','pdf','JVBERi0x'),
    jsonb_build_object('numero',98002,'titulo','Metodologia','texto','Definir como o material será usado.','area','pedagogico','grupo','materiais')
  );
  primeiro:=gestao_sala_interna.registrar_propostas(tarefa_id,lote);
  repetido:=gestao_sala_interna.registrar_propostas(tarefa_id,lote);
  if repetido is distinct from primeiro or jsonb_array_length(primeiro)<>2 then
    raise exception 'Reenvio do lote de propostas criou outros protocolos.';
  end if;
  financeiro:=(primeiro#>>'{0,id}')::uuid;
  pedagogico:=(primeiro#>>'{1,id}')::uuid;
  if not exists(select 1 from gestao_sala_interna.entregas where protocolo=financeiro and versao=1)
    or exists(select 1 from gestao_sala_interna.entregas where protocolo=pedagogico)
    or not exists(select 1 from gestao_sala_interna.protocolos where id=pedagogico and area='pedagogico' and estado='producao')
    or (public.painel_detalhe(financeiro)#>>'{vinculos,0,id}') is distinct from pedagogico::text then
    raise exception 'O fluxo interáreas deve separar o PDF próprio da nova tarefa pedagógica vinculada.';
  end if;
end $$;
rollback;
