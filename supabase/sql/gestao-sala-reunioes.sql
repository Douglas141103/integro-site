begin;
create schema gestao_sala_interna;
revoke all on schema gestao_sala_interna from public, anon, authenticated;

create table public.gestao_reunioes (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id)
    check (school_id = 'da5d33a5-616a-4abc-8f88-78f5ecb85cd4'::uuid),
  titulo text not null check (length(btrim(titulo)) between 1 and 200),
  pauta text not null default '' check (length(pauta)<=12000),
  status text not null default 'aberta' check (status in ('aberta','encerrada')),
  created_at timestamptz not null default now(),
  created_by uuid not null default auth.uid(),
  encerrada_em timestamptz
);
create index gestao_reunioes_historico on public.gestao_reunioes(school_id,created_at desc);

create table public.gestao_reuniao_itens (
  id uuid primary key default gen_random_uuid(),
  reuniao_id uuid not null references public.gestao_reunioes(id),
  tipo text not null check (tipo in ('mensagem','decisao','tarefa')),
  texto text not null check (length(btrim(texto)) between 1 and 12000),
  autor text not null default 'gestao' check(autor in ('gestao','financas','tecnologia')),
  responsavel text check(responsavel in ('gestao','financas','tecnologia')),
  prazo date,
  status text check(status in ('pendente','em_andamento','concluida')),
  resultado text check(resultado is null or length(btrim(resultado)) between 1 and 24000),
  resultado_em timestamptz,
  autor_resultado text check(autor_resultado in ('gestao','financas','tecnologia')),
  created_at timestamptz not null default now(),
  created_by uuid not null default auth.uid(),
  check ((tipo='tarefa' and responsavel is not null and status is not null) or
         (tipo<>'tarefa' and responsavel is null and status is null and prazo is null and resultado is null)),
  check ((resultado is null)=(autor_resultado is null))
);
create index gestao_itens_reuniao on public.gestao_reuniao_itens(reuniao_id,created_at,id);
create index gestao_itens_pendentes on public.gestao_reuniao_itens(responsavel,created_at) where tipo='tarefa' and status='pendente';

create table gestao_sala_interna.execucoes (
  tarefa_id uuid primary key references public.gestao_reuniao_itens(id),
  token uuid not null,
  inicio timestamptz not null default clock_timestamp()
);
revoke all on table gestao_sala_interna.execucoes from public,anon,authenticated;
grant usage on schema gestao_sala_interna to service_role;
grant select,insert,delete on gestao_sala_interna.execucoes to service_role;

alter table public.gestao_reunioes enable row level security;
alter table public.gestao_reuniao_itens enable row level security;
revoke all on public.gestao_reunioes,public.gestao_reuniao_itens from public,anon,authenticated;
grant select,insert(school_id,titulo,pauta),update(status,pauta,titulo) on public.gestao_reunioes to authenticated;
grant select,insert(id,reuniao_id,tipo,texto,responsavel,prazo,status),update(status,prazo,resultado) on public.gestao_reuniao_itens to authenticated;
grant select,insert,update on public.gestao_reunioes,public.gestao_reuniao_itens to service_role;

create policy sala_gestores on public.gestao_reunioes for all to authenticated
using (school_id = 'da5d33a5-616a-4abc-8f88-78f5ecb85cd4'::uuid and school_id in (select p.school_id from public.profiles p where p.id=(select auth.uid()) and p.active and p.role in ('integro_admin','diretor','coordenacao')))
with check (school_id = 'da5d33a5-616a-4abc-8f88-78f5ecb85cd4'::uuid and school_id in (select p.school_id from public.profiles p where p.id=(select auth.uid()) and p.active and p.role in ('integro_admin','diretor','coordenacao')));

create policy sala_itens_gestores on public.gestao_reuniao_itens for all to authenticated
using (exists(select 1 from public.gestao_reunioes r where r.id=reuniao_id))
with check (exists(select 1 from public.gestao_reunioes r where r.id=reuniao_id));

create function gestao_sala_interna.validar_reuniao() returns trigger language plpgsql set search_path='' as $$
begin
  if old.status='encerrada' then raise exception 'Esta reunião já foi encerrada.' using errcode='23514'; end if;
  if new.status='encerrada' then new.encerrada_em=clock_timestamp(); end if;
  return new;
end $$;
create trigger gestao_validar_reuniao before update on public.gestao_reunioes for each row execute function gestao_sala_interna.validar_reuniao();

create function gestao_sala_interna.validar_item() returns trigger language plpgsql set search_path='' as $$
declare v_status text;
begin
  if tg_op='INSERT' then
    select status into v_status from public.gestao_reunioes where id=new.reuniao_id for share;
    if v_status is distinct from 'aberta' then raise exception 'A reunião precisa estar aberta.' using errcode='23514'; end if;
    if new.tipo='tarefa' and new.status is distinct from 'pendente' then raise exception 'A tarefa deve iniciar pendente.' using errcode='23514'; end if;
  else
    if old.tipo<>'tarefa' then raise exception 'Registro da ata preservado.' using errcode='23514'; end if;
    if new.resultado is distinct from old.resultado then
      new.resultado_em = case when new.resultado is not null then clock_timestamp() end;
    end if;
    if current_user='authenticated' then
      if old.responsavel in ('financas','tecnologia') and (new.status is distinct from old.status or new.resultado is distinct from old.resultado) then
        raise exception 'A execução do coordenador está protegida.' using errcode='23514';
      end if;
      if new.resultado is distinct from old.resultado then new.autor_resultado=case when new.resultado is null then null else 'gestao' end; end if;
    end if;
  end if;
  return new;
end $$;
create trigger gestao_validar_item before insert or update on public.gestao_reuniao_itens for each row execute function gestao_sala_interna.validar_item();

create function public.gestao_solicitar_parecer(p_reuniao uuid,p_agente text,p_pedido text,p_chave uuid,p_prazo date default null)
returns uuid language plpgsql security invoker set search_path='' as $$
declare v_id uuid;
begin
  if p_agente not in ('financas','tecnologia') or p_agente is null or p_chave is null then raise exception 'Pedido de coordenação inválido.' using errcode='22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_chave::text,0));
  select id into v_id from public.gestao_reuniao_itens where id=p_chave and reuniao_id=p_reuniao and tipo='tarefa' and texto=p_pedido and responsavel=p_agente and created_by=auth.uid();
  if found then return v_id; end if;
  insert into public.gestao_reuniao_itens(id,reuniao_id,tipo,texto,responsavel,status,prazo)
    values(p_chave,p_reuniao,'tarefa',p_pedido,p_agente,'pendente',p_prazo) returning id into v_id;
  return v_id;
end $$;
revoke all on function public.gestao_solicitar_parecer(uuid,text,text,uuid,date) from public,anon;
grant execute on function public.gestao_solicitar_parecer(uuid,text,text,uuid,date) to authenticated;

create function public.gestao_assumir_tarefa(p_tarefa uuid) returns uuid
language plpgsql security invoker set search_path='' as $$
declare v_token uuid:=gen_random_uuid();
begin
  update public.gestao_reuniao_itens set status='em_andamento'
    where id=p_tarefa and tipo='tarefa' and responsavel in ('financas','tecnologia') and status='pendente';
  if not found then return null; end if;
  insert into gestao_sala_interna.execucoes(tarefa_id,token) values(p_tarefa,v_token);
  return v_token;
end $$;

create function public.gestao_resolver_tarefa(p_tarefa uuid,p_token uuid,p_resultado text default null) returns boolean
language plpgsql security invoker set search_path='' as $$
begin
  if p_resultado is not null and length(btrim(p_resultado)) not between 1 and 24000 then raise exception 'Resultado inválido.'; end if;
  delete from gestao_sala_interna.execucoes where tarefa_id=p_tarefa and token=p_token;
  if not found then return false; end if;
  update public.gestao_reuniao_itens set status=case when p_resultado is null then 'pendente' else 'concluida' end,
    resultado=p_resultado,autor_resultado=case when p_resultado is null then null else responsavel end where id=p_tarefa;
  return true;
end $$;
revoke all on function public.gestao_assumir_tarefa(uuid),public.gestao_resolver_tarefa(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.gestao_assumir_tarefa(uuid),public.gestao_resolver_tarefa(uuid,uuid,text) to service_role;
create function public.gestao_recuperar_execucao(p_tarefa uuid) returns boolean
language plpgsql security invoker set search_path='' as $$
begin
  delete from gestao_sala_interna.execucoes where tarefa_id=p_tarefa and inicio<clock_timestamp()-interval '15 minutes';
  if not found then return false; end if;
  update public.gestao_reuniao_itens set status='pendente' where id=p_tarefa and status='em_andamento';
  return true;
end $$;
revoke all on function public.gestao_recuperar_execucao(uuid) from public,anon,authenticated;
grant execute on function public.gestao_recuperar_execucao(uuid) to service_role;
notify pgrst,'reload schema';
commit;
