begin;
-- Run inside a transaction rolled back at the end: pg_net sends nothing for these fixtures.
do $teste$
declare i uuid:=gen_random_uuid(); tok uuid:=gen_random_uuid(); passo record; antes bigint; depois bigint;
begin
 insert into gestao_sala_interna.protocolos(id,numero,area,titulo,pedido,tema,autor,fase,estado,token,expira) overriding system value
 select i,-99983,'tecnologia','Teste transacional','Verificar continuação','Teste',autor,'redigir','producao',tok,now()+interval '4 minutes' from gestao_sala_interna.protocolos limit 1;
 if not public.painel_salvar_partes(i,tok,'[{"titulo":"A","texto":"Seção A"},{"titulo":"B"}]',null,null,'teste') then raise exception 'Checkpoint recusado';end if;
 select count(*) into antes from net.http_request_queue where body=convert_to(jsonb_build_object('id',i)::text,'UTF8');
 if antes<>1 then raise exception 'Esperado um envio imediato após a redação, encontrado %',antes;end if;
 perform gestao_sala_interna.despachar_producao_area('tecnologia',true);
 perform gestao_sala_interna.despachar_producao_area('tecnologia',false);
 select count(*) into depois from net.http_request_queue where body=convert_to(jsonb_build_object('id',i)::text,'UTF8');
 if depois<>antes then raise exception 'Disparo duplicado';end if;
 if public.painel_salvar_partes(i,tok,'[{"titulo":"A"}]',null,null,'repetido') then raise exception 'Token repetido aceito';end if;

 update gestao_sala_interna.protocolos set token=tok,ticket_hash=null,fase='revisar' where id=i;
 if not public.painel_finalizar(i,tok,'Teste de conferência','[]','JVBERi10',null,null) then raise exception 'Entrega recusada';end if;
 select * into strict passo from gestao_sala_interna.tramite_passo where protocolo=i and ordem=1;
 if passo.expira is null then raise exception 'Entrega não iniciou a conferência';end if;
 if exists(select 1 from gestao_sala_interna.tramite_passo where protocolo=i and ordem>1 and expira is not null) then raise exception 'Ordem das revisões violada';end if;
 update gestao_sala_interna.tramite_passo set token=tok,ticket_hash=null,estado='analisando' where protocolo=i and ordem=1;
 if not public.painel_tramite_salvar_leitura(i,tok,'{"chave":"teste","versao":1,"blocos":[{"trecho":"A","nota":"Lido"},{"trecho":"B"}]}',null) then raise exception 'Leitura recusada';end if;
 perform gestao_sala_interna.despachar_tramite_area(passo.revisor,true);
 select count(*) into depois from net.http_request_queue where body=convert_to(jsonb_build_object('id',i)::text,'UTF8');
 if depois<>antes+2 then raise exception 'Esperadas entrega e próxima leitura, encontrado %',depois-antes;end if;
 update gestao_sala_interna.tramite_passo set token=tok,ticket_hash=null,estado='analisando' where protocolo=i and ordem=1;
 if not public.painel_tramite_concluir_roteado(i,tok,'duvida','A direção pode esclarecer o pedido?',null,null,'direcao') then raise exception 'Dúvida recusada';end if;
 select count(*) into antes from net.http_request_queue where body=convert_to(jsonb_build_object('id',i)::text,'UTF8');
 if antes<>depois then raise exception 'Espera humana acionou trabalho';end if;
end $teste$;
rollback;
