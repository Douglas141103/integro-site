-- Executar apenas em base descartável, com os mesmos papéis, tabelas e RPCs do portal.
begin;
do $$
declare id_teste uuid:=gen_random_uuid(); ticket text; job jsonb; pergunta text:='Como o saldo foi calculado?'; etapa jsonb;
begin
 if current_setting('integro.base_de_teste',true) is distinct from 'descartavel' or gestao_sala_interna.perfil() is distinct from 'diretor' then raise exception 'Requer ambiente descartável.';end if;
 insert into gestao_sala_interna.cota(organizacao,projeto,saldo_verificado_usd,vence_em,somente_promocional,ativo) values('fic','fic',10,now()+interval '1 day',true,true);
 perform public.painel_abrir(id_teste,'financas','Teste de dúvida técnica','Revisão.');
 update gestao_sala_interna.protocolos set estado='entregue' where id=id_teste;
 insert into gestao_sala_interna.entregas(protocolo,versao,texto,fontes,pdf) values(id_teste,1,'Projeção fictícia.','[]','JVBERi0=');
 for i in 1..3 loop
  ticket=gen_random_uuid()::text;
  update gestao_sala_interna.tramite_passo set ticket_hash=encode(sha256(convert_to(ticket,'UTF8')),'hex'),expira=now()+interval '4 minutes' where protocolo=id_teste and versao=1 and ordem=1;
  job=public.painel_tramite_assumir(id_teste,ticket);
  if coalesce(job->>'token','')='' or public.painel_tramite_assumir(id_teste,ticket) is not null then raise exception 'Ticket incorreto ou duplicado %.',i;end if;
  if i=2 then
   if job->>'modo'<>'responder_duvida' or job->>'respondente'<>'financas' or job->>'pergunta'<>pergunta or job->'contexto_area'->>'livro_mensal_agregado' is null then raise exception 'Consulta recebida sem contexto.';end if;
   if not public.painel_tramite_esclarecer(id_teste,(job->>'token')::uuid,'respondida','O demonstrativo apresenta as entradas e despesas.',0.001,null)
     or public.painel_tramite_esclarecer(id_teste,(job->>'token')::uuid,'respondida','Duplicada.',0.001,null) then raise exception 'Resposta técnica não foi idempotente.';end if;
  else
   if i=3 and job#>>'{consultas,0,destinatario}' is distinct from 'financas' then raise exception 'O revisor não recebeu a resposta anterior.';end if;
   perform public.painel_tramite_concluir_roteado(id_teste,(job->>'token')::uuid,'duvida',pergunta,0.001,null,'autor');
   etapa=public.painel_detalhe(id_teste)->'tramite';
   if i=1 then
    if etapa->>'destinatario'<>'financas' or etapa->>'responsavel'<>'financas' or etapa->>'pode_decidir'<>'false' then raise exception 'Rota técnica incorreta %',etapa;end if;
    begin
     perform public.painel_tramite_responder(id_teste,1,'Respondi cedo.','qualidade',pergunta);
     raise exception 'A resposta humana ultrapassou a consulta técnica.';
    exception when raise_exception then if SQLERRM='A resposta humana ultrapassou a consulta técnica.' then raise;end if;end;
   elsif etapa->>'destinatario' is distinct from 'direcao' then raise exception 'A consulta ficou em ciclo.';end if;
  end if;
 end loop;
 if (select comprometido_usd from gestao_sala_interna.cota where ativo)<>0.003 then raise exception 'Liquidação incorreta.';end if;
end $$;
rollback;
