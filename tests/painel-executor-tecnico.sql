-- Executar após as migrações do Painel, em banco descartável com o perfil fictício da Direção.
begin;
do $$
declare pid uuid:=gen_random_uuid(); k uuid:=gen_random_uuid(); lease uuid; outra uuid;
begin
 if current_setting('integro.base_de_teste',true) is distinct from 'descartavel' then raise exception 'Exige base descartável.';end if;
 insert into gestao_sala_interna.protocolos(id,area,titulo,pedido,tema,autor,estado) values(pid,'tecnologia','Teste da fila','Aplicar mudança aprovada no portal','',auth.uid(),'aceito');
 insert into gestao_sala_interna.entregas(protocolo,versao,texto,fontes,pdf) values(pid,1,'Mudança pontual no portal','[]','JVBER');
 insert into gestao_sala_interna.movimentos(protocolo,versao,tipo,autor) values(pid,1,'aceito',auth.uid());
 select (gestao_sala_interna.execucao_assumir('Executor A',pid)->>'token')::uuid into strict lease;
 if lease is null or gestao_sala_interna.execucao_assumir('Executor B',pid) is not null then raise exception 'Falha na exclusividade';end if;
 perform gestao_sala_interna.execucao_registrar(pid,1,lease,k,'iniciar','Aplicar a mudança aprovada');
 perform gestao_sala_interna.execucao_registrar(pid,1,lease,k,'iniciar','Aplicar a mudança aprovada');
 begin
  perform gestao_sala_interna.execucao_registrar(pid,1,lease,gen_random_uuid(),'concluir','Concluído sem prova','Relato');
  raise exception using errcode='XX000',message='Release foi aceito sem checkpoint';
 exception when raise_exception then null;end;
 perform gestao_sala_interna.execucao_registrar(pid,1,lease,gen_random_uuid(),'progresso','Verificação sintética executada','Teste local da mudança');
 perform gestao_sala_interna.execucao_registrar(pid,1,lease,gen_random_uuid(),'aguardar','Parte automática concluída','','Informe o resultado da verificação presencial');
 if gestao_sala_interna.execucao_assumir('Executor C',pid) is not null then raise exception 'Acionou sem dado novo';end if;
 perform public.painel_informar_insumo(pid,1,gen_random_uuid(),'Verificação presencial registrada');
 select (gestao_sala_interna.execucao_assumir('Executor B',pid)->>'token')::uuid into outra;
 if outra is null or lease=outra then raise exception 'Não renovou o acesso';end if;
 perform gestao_sala_interna.execucao_registrar(pid,1,outra,gen_random_uuid(),'progresso','Resultado verificado','Resultado anexado na base de teste');
 perform gestao_sala_interna.execucao_registrar(pid,1,outra,gen_random_uuid(),'concluir','Release da mudança aplicada','Verificação aprovada');
 if not exists(select 1 from gestao_sala_interna.despachos where protocolo=pid and tipo='finalizado' and setor='tecnologia' and responsavel='Executor B') then raise exception 'Sem release técnico válido';end if;
 if (select count(*) from gestao_sala_interna.execucao_registros where protocolo=pid and acao='iniciar')<>1 then raise exception 'Duplicou o início';end if;
 if not exists(select 1 from gestao_sala_interna.protocolos p where id=pid and estado='finalizado' and gestao_sala_interna.tramite_status(p)#>>'{execucao,estado}'='concluido') then raise exception 'Estado público incorreto';end if;
 if jsonb_array_length(public.painel_registros_execucao(pid))<>6 then raise exception 'Histórico inconsistente';end if;
 if has_function_privilege('authenticated','gestao_sala_interna.execucao_assumir(text,uuid)','execute') or has_table_privilege('anon','gestao_sala_interna.execucao_fila','select') then raise exception 'Fila privada exposta';end if;
end $$;
rollback;
