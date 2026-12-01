begin;
do $$
declare pid uuid:=gen_random_uuid(); chave uuid:=gen_random_uuid(); doc text:='JVBERi0='; ticket text:=gen_random_uuid()::text; j jsonb; t uuid; motivo text:='Corrigir o critério de teste e preservar os vínculos.'; v int; erro text;
begin
 if current_setting('integro.base_de_teste',true) is distinct from 'descartavel' or gestao_sala_interna.perfil() is distinct from 'diretor' then raise exception 'Requer base descartável.';end if;
 insert into gestao_sala_interna.cota(organizacao,projeto,saldo_verificado_usd,vence_em,somente_promocional,ativo) values('fic','fic',10,now()+interval '1 day',true,true);
 perform public.painel_abrir(pid,'tecnologia','Teste de devolução durante a revisão','Abertura original.');
 update gestao_sala_interna.protocolos set estado='entregue' where id=pid;
 insert into gestao_sala_interna.entregas(protocolo,versao,texto,fontes,pdf) values(pid,1,'Versão histórica de teste.','[]',doc);
 -- Devolver com uma consulta já cobrada/em execução e aguardar seu callback tardio.
 update gestao_sala_interna.tramite_passo set ticket_hash=encode(sha256(convert_to(ticket,'UTF8')),'hex'),expira=now()+interval '4 minutes' where protocolo=pid and versao=1 and ordem=1;
 j=public.painel_tramite_assumir(pid,ticket);t=(j->>'token')::uuid;
 perform public.painel_tramite_concluir_roteado(pid,t,'duvida','Qual a conta técnica utilizada?',0.001,null,'financas');
 update gestao_sala_interna.tramite_passo set ticket_hash=encode(sha256(convert_to(ticket,'UTF8')),'hex'),expira=now()+interval '4 minutes' where protocolo=pid and versao=1 and ordem=1;
 j=public.painel_tramite_assumir(pid,ticket);t=(j->>'token')::uuid;
 if j->>'modo' is distinct from 'responder_duvida' then raise exception 'Consulta técnica não iniciada.';end if;
 update public.profiles set role='coordenacao' where id=auth.uid();
 begin perform public.painel_devolver_autoria(pid,1,motivo,chave);exception when others then erro=sqlerrm;end;
 if erro is distinct from 'A devolução cabe à Direção.' then raise exception 'Apenas a Direção pode devolver.';end if;
 update public.profiles set role='diretor' where id=auth.uid();
 v=public.painel_devolver_autoria(pid,1,motivo,chave);
 if v<>2 or public.painel_devolver_autoria(pid,1,motivo,chave)<>2 or public.painel_pdf(pid,1) is distinct from doc then raise exception 'Devolução não idempotente ou perda do PDF.';end if;
 if exists(select 1 from gestao_sala_interna.tramite_passo where protocolo=pid and versao=1 and estado<>'superado') then raise exception 'Conferências antigas ainda ativas.';end if;
 if not public.painel_tramite_esclarecer(pid,t,'respondida','Resposta atrasada para v1.',0.001,null) or public.painel_tramite_esclarecer(pid,t,'respondida','Duplicada.',0.001,null) then raise exception 'Falha na finalização exclusiva da reserva superada.';end if;
 if (select comprometido_usd from gestao_sala_interna.cota where ativo)<>0.002 or exists(select 1 from gestao_sala_interna.tramite_consulta where protocolo=pid and (resposta is not null or resultado<>'superada')) then raise exception 'Reserva duplicada ou parecer obsoleto criado.';end if;
 if not exists(select 1 from gestao_sala_interna.protocolos where id=pid and estado='producao' and area='tecnologia' and orientacao like '%'||motivo) then raise exception 'O motivo não chegou à área de origem.';end if;
 if not exists(select 1 from jsonb_array_elements(public.painel_contexto_agente('tecnologia',pid,'teste')->'historico_autoria') m where m->>'tipo'='revisao' and m->>'detalhe'=motivo) then raise exception 'Histórico do retorno ausente.';end if;
 update gestao_sala_interna.protocolos set estado='entregue' where id=pid;
 insert into gestao_sala_interna.entregas(protocolo,versao,texto,fontes,pdf) values(pid,2,'Nova versão.','[]',doc);
 if exists(select 1 from gestao_sala_interna.tramite_passo where protocolo=pid and versao=2 and estado<>'pendente') or (public.painel_detalhe(pid)#>>'{tramite,pode_decidir}') is distinct from 'false' then raise exception 'Nova versão avançou sem revisão.';end if;
end $$;
rollback;
