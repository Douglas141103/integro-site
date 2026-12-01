create table gestao_sala_interna.android_eventos (
 id bigint generated always as identity primary key,
 tipo text not null, area text not null, protocolo uuid, numero bigint, reuniao uuid
);
create table gestao_sala_interna.android_aparelhos (
 identificador text primary key check(identificador ~ '^[0-9a-f]{64}$'),
 usuario uuid not null references auth.users(id) on delete cascade,
 inicio bigint not null, criado timestamptz not null default now()
);
revoke all on gestao_sala_interna.android_aparelhos,gestao_sala_interna.android_eventos from public,anon,authenticated;
create function gestao_sala_interna.android_evento() returns trigger language plpgsql security definer set search_path='' as $$
begin
 -- Serialize cursor assignment to keep a later commit from hiding an earlier one.
 perform pg_advisory_xact_lock(398714002);
 if tg_table_name='movimentos' then
  insert into gestao_sala_interna.android_eventos(tipo,area,protocolo,numero)
    select new.tipo,p.area,p.id,p.numero from gestao_sala_interna.protocolos p where p.id=new.protocolo;
 else
  insert into gestao_sala_interna.android_eventos(tipo,area,reuniao)
    values('resposta_reuniao',new.responsavel,new.reuniao_id);
 end if;
 return new;
end $$;
create trigger android_movimento after insert on gestao_sala_interna.movimentos for each row
 when (new.tipo in ('aberto','entregue','resposta_comentario','aceito','recusado','conselho','revisao','em_aplicacao','finalizado'))
 execute function gestao_sala_interna.android_evento();
create trigger android_resposta after update of resultado on public.gestao_reuniao_itens for each row
 when (new.tipo='tarefa' and new.responsavel in ('financas','tecnologia') and new.resultado is not null and old.resultado is distinct from new.resultado)
 execute function gestao_sala_interna.android_evento();

create function public.painel_android_vincular(p_hash text) returns void language plpgsql security definer set search_path='' as $$
begin
 if gestao_sala_interna.perfil() is null then raise exception 'Acesso restrito à gestão.';end if;
 perform pg_advisory_xact_lock(398714002);
 insert into gestao_sala_interna.android_aparelhos(identificador,usuario,inicio)
 values(p_hash,auth.uid(),(select coalesce(max(id),0) from gestao_sala_interna.android_eventos)) on conflict do nothing;
 if not exists(select 1 from gestao_sala_interna.android_aparelhos where identificador=p_hash and usuario=auth.uid()) then raise exception 'Aparelho vinculado a outra conta.';end if;
end $$;
create function public.painel_android_aparelhos(p_revogar boolean default false) returns integer language plpgsql security definer set search_path='' as $$
begin
 if gestao_sala_interna.perfil() is null then raise exception 'Acesso restrito à gestão.';end if;
 if p_revogar then delete from gestao_sala_interna.android_aparelhos where usuario=auth.uid();end if;
 return (select count(*) from gestao_sala_interna.android_aparelhos where usuario=auth.uid());
end $$;
create function public.painel_android_avisos(p_chave text,p_apos bigint,p_desvincular boolean default false) returns jsonb
language plpgsql security definer set search_path='' as $$
declare aparelho gestao_sala_interna.android_aparelhos%rowtype;
begin
 if p_chave is null or p_chave !~ '^[0-9a-f]{64}$' then return jsonb_build_object('vinculado',false);end if;
 select d.* into aparelho from gestao_sala_interna.android_aparelhos d join public.profiles p on p.id=d.usuario
 where d.identificador=encode(sha256(convert_to(p_chave,'UTF8')),'hex') and p.active
 and p.school_id='da5d33a5-616a-4abc-8f88-78f5ecb85cd4' and p.role in ('integro_admin','diretor','coordenacao');
 if not found then return jsonb_build_object('vinculado',false);end if;
 if p_desvincular then delete from gestao_sala_interna.android_aparelhos where identificador=aparelho.identificador;return jsonb_build_object('vinculado',false);end if;
 return jsonb_build_object('vinculado',true,'eventos',(select coalesce(jsonb_agg(to_jsonb(e) order by e.id),'[]')
 from (select id,tipo,area,protocolo,numero,reuniao from gestao_sala_interna.android_eventos where id>greatest(aparelho.inicio,p_apos) order by id limit 30) e));
end $$;
revoke all on function gestao_sala_interna.android_evento(),public.painel_android_vincular(text),public.painel_android_aparelhos(boolean),public.painel_android_avisos(text,bigint,boolean) from public,anon,authenticated;
grant execute on function public.painel_android_vincular(text),public.painel_android_aparelhos(boolean) to authenticated;
grant execute on function public.painel_android_avisos(text,bigint,boolean) to anon,authenticated;
notify pgrst,'reload schema';
