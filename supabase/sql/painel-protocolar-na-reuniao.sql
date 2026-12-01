alter table public.gestao_reuniao_itens add column protocolos_abertos jsonb not null default '[]';
create function public.painel_protocolos_na_reuniao(p_reuniao uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if gestao_sala_interna.perfil() is null then raise exception 'Acesso restrito.';end if;
 return (select coalesce(jsonb_agg(jsonb_build_object('id',id,'numero',numero,'titulo',titulo,'area',area,'estado',estado) order by numero desc),'[]') from gestao_sala_interna.protocolos where reuniao=p_reuniao);
end $$;

create function public.painel_numerar_sala(p_tarefa uuid,p_token uuid,p_total int) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if p_total is null or p_total not between 1 and 12 or not exists(select 1 from gestao_sala_interna.execucoes where tarefa_id=p_tarefa and token=p_token) then raise exception 'Execução indisponível.';end if;
 return (select jsonb_agg(nextval(pg_get_serial_sequence('gestao_sala_interna.protocolos','numero'))) from generate_series(1,p_total));
end $$;

create function gestao_sala_interna.registrar_propostas(p_tarefa uuid,p_docs jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare i public.gestao_reuniao_itens%rowtype; d jsonb; p gestao_sala_interna.protocolos%rowtype; v_titulo text; corpo text; recibos jsonb:='[]';
begin
 select * into strict i from public.gestao_reuniao_itens where id=p_tarefa and tipo='tarefa' and responsavel in ('financas','tecnologia') for update;
 if i.protocolos_abertos<>'[]'::jsonb then return i.protocolos_abertos;end if;
 if jsonb_typeof(p_docs) is distinct from 'array' or jsonb_array_length(p_docs) not between 1 and 12 then raise exception 'Lote de propostas inválido.';end if;
 perform pg_advisory_xact_lock(hashtextextended(i.reuniao_id::text||i.responsavel,0));
 for d in select value from jsonb_array_elements(p_docs) loop
   v_titulo=btrim(d->>'titulo');corpo=btrim(d->>'texto');
   if v_titulo is null or length(v_titulo) not between 1 and 160 then raise exception 'Título inválido.';end if;
   if nullif(d->>'existente','') is not null then
    select * into strict p from gestao_sala_interna.protocolos x where x.reuniao=i.reuniao_id and x.area=i.responsavel and x.id=(d->>'existente')::uuid;
   else
    select * into p from gestao_sala_interna.protocolos x where x.reuniao=i.reuniao_id and x.area=i.responsavel and lower(x.titulo)=lower(v_titulo) order by x.numero limit 1;
    if not found then
     if corpo is null or length(corpo) not between 1 and 24000 or left(coalesce(d->>'pdf',''),6)<>'JVBERi' then raise exception 'Proposta ou PDF inválido.';end if;
     insert into gestao_sala_interna.protocolos(id,numero,area,titulo,pedido,tema,reuniao,autor,estado,fase)
      overriding system value values(gen_random_uuid(),(d->>'numero')::bigint,i.responsavel,v_titulo,left(corpo,7000),'',i.reuniao_id,i.created_by,'entregue','finalizado') returning * into p;
     insert into gestao_sala_interna.entregas(protocolo,versao,texto,fontes,pdf,modelo) values(p.id,1,corpo,'[]',d->>'pdf','balanco-1');
     insert into gestao_sala_interna.movimentos(protocolo,versao,tipo,detalhe) values(p.id,1,'aberto','Encaminhado pela coordenação na sala de reunião.'),(p.id,1,'entregue','Proposta em PDF disponível para decisão individual.');
    end if;
   end if;
   if not recibos @> jsonb_build_array(jsonb_build_object('id',p.id)) then
     recibos=recibos||jsonb_build_array(jsonb_build_object('id',p.id,'numero',p.numero,'titulo',p.titulo));end if;
 end loop;
 update public.gestao_reuniao_itens set protocolos_abertos=recibos where id=p_tarefa;
 return recibos;
end $$;

create function public.painel_protocolar_e_responder(p_tarefa uuid,p_token uuid,p_docs jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare ids jsonb; msg text;
begin
 perform 1 from gestao_sala_interna.execucoes where tarefa_id=p_tarefa and token=p_token for update;
 if not found then raise exception 'Execução indisponível.';end if;
 ids=gestao_sala_interna.registrar_propostas(p_tarefa,p_docs);
 select 'Confira na área de Protocolos:'||chr(10)||string_agg('• Nº '||(d->>'numero')||' — '||(d->>'titulo'),chr(10) order by ord) into msg from jsonb_array_elements(ids) with ordinality as docs(d,ord);
 if not public.gestao_resolver_tarefa(p_tarefa,p_token,msg) then raise exception 'A tarefa mudou.';end if;
 return ids;
end $$;
revoke all on function public.painel_protocolos_na_reuniao(uuid),public.painel_numerar_sala(uuid,uuid,int),gestao_sala_interna.registrar_propostas(uuid,jsonb),public.painel_protocolar_e_responder(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.painel_protocolos_na_reuniao(uuid) to authenticated;
grant execute on function public.painel_numerar_sala(uuid,uuid,int),public.painel_protocolar_e_responder(uuid,uuid,jsonb) to service_role;
notify pgrst,'reload schema';
