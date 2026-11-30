begin;
-- Operado apenas no servidor. Um ciclo só pode ser habilitado após conferir
-- saldo concedido, organização/projeto, validade e ausência de cobertura paga.
create table gestao_sala_interna.cota (
  ciclo uuid primary key default gen_random_uuid(),
  organizacao text not null,
  projeto text not null,
  saldo_verificado_usd numeric(12,6) not null check (saldo_verificado_usd > 0),
  comprometido_usd numeric(12,6) not null default 0 check (comprometido_usd >= 0),
  vence_em timestamptz not null,
  somente_promocional boolean not null default false,
  ativo boolean not null default false
);
create unique index sala_um_ciclo_ativo on gestao_sala_interna.cota(ativo) where ativo;
create table gestao_sala_interna.reservas (
  token uuid primary key,
  ciclo uuid not null references gestao_sala_interna.cota(ciclo),
  valor numeric(12,6) not null,
  liquidada boolean not null default false
);
revoke all on gestao_sala_interna.cota, gestao_sala_interna.reservas from public,anon,authenticated;
grant select,update(comprometido_usd) on gestao_sala_interna.cota to service_role;
grant select,insert,update(valor,liquidada) on gestao_sala_interna.reservas to service_role;
create function public.gestao_reservar_credito(p_token uuid,p_organizacao text,p_projeto text)
returns boolean language plpgsql security invoker set search_path='' as $$
declare v_ciclo uuid; v_maximo constant numeric := 0.10;
begin
  if not exists(select 1 from gestao_sala_interna.execucoes where token=p_token) then return false; end if;
  update gestao_sala_interna.cota set comprometido_usd=comprometido_usd+v_maximo
   where ativo and somente_promocional and vence_em>clock_timestamp()+interval '2 minutes'
     and organizacao=p_organizacao and projeto=p_projeto
     and saldo_verificado_usd-comprometido_usd>=v_maximo returning ciclo into v_ciclo;
  if not found then return false; end if;
  insert into gestao_sala_interna.reservas(token,ciclo,valor) values(p_token,v_ciclo,v_maximo);
  return true;
end $$;
create function public.gestao_liquidar_credito(p_token uuid,p_valor numeric)
returns void language plpgsql security invoker set search_path='' as $$
declare r gestao_sala_interna.reservas%rowtype;
begin
  select * into r from gestao_sala_interna.reservas where token=p_token for update;
  if not found or r.liquidada then return; end if;
  if p_valor is null or p_valor<0 or p_valor>r.valor then return; end if;
  update gestao_sala_interna.cota set comprometido_usd=comprometido_usd-r.valor+p_valor where ciclo=r.ciclo;
  update gestao_sala_interna.reservas set liquidada=true,valor=p_valor where token=p_token;
end $$;
revoke all on function public.gestao_reservar_credito(uuid,text,text),public.gestao_liquidar_credito(uuid,numeric) from public,anon,authenticated;
grant execute on function public.gestao_reservar_credito(uuid,text,text),public.gestao_liquidar_credito(uuid,numeric) to service_role;
create function public.gestao_cota_disponivel()
returns table(organizacao text,projeto text) language sql stable security invoker set search_path='' as $$
  select c.organizacao,c.projeto from gestao_sala_interna.cota c
   where c.ativo and c.somente_promocional and c.vence_em>now()+interval '2 minutes'
     and c.saldo_verificado_usd-c.comprometido_usd>=0.10 limit 1
$$;
revoke all on function public.gestao_cota_disponivel() from public,anon,authenticated;
grant execute on function public.gestao_cota_disponivel() to service_role;
notify pgrst,'reload schema';
commit;
