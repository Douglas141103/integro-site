create schema if not exists api_medicao;
revoke all on schema api_medicao from public, anon, authenticated;
create table api_medicao.inicio (
  singleton boolean primary key default true check (singleton),
  instante timestamptz not null default now()
);
insert into api_medicao.inicio default values;
create table api_medicao.diario (
  dia date not null,
  area text not null,
  chamadas bigint not null default 0,
  falhas bigint not null default 0,
  tokens bigint not null default 0,
  com_tokens bigint not null default 0,
  primary key (dia, area)
);
revoke all on all tables in schema api_medicao from public, anon, authenticated;

create function public.registrar_chamada_ia(p_area text, p_sucesso boolean, p_tokens bigint, p_inicio timestamptz)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_area is null or p_area !~ '^[a-z_]{1,50}$' or p_sucesso is null or p_inicio is null or p_tokens < 0 then
    raise exception 'Medição inválida';
  end if;
  insert into api_medicao.diario as d (dia,area,chamadas,falhas,tokens,com_tokens)
    values ((p_inicio at time zone 'America/Manaus')::date,p_area,1,(not p_sucesso)::int,coalesce(p_tokens,0),(p_tokens is not null)::int)
  on conflict (dia,area) do update set chamadas=d.chamadas+1,falhas=d.falhas+excluded.falhas,
    tokens=d.tokens+excluded.tokens,com_tokens=d.com_tokens+excluded.com_tokens;
end;
$$;
revoke all on function public.registrar_chamada_ia(text,boolean,bigint,timestamptz) from public,anon,authenticated;
grant execute on function public.registrar_chamada_ia(text,boolean,bigint,timestamptz) to service_role;

create function public.gestao_uso_api(p_dias integer default 7)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  hoje date := (now() at time zone 'America/Manaus')::date;
  areas jsonb;
  ciclo jsonb;
begin
  if not exists (select 1 from public.profiles p where p.id=(select auth.uid()) and p.active
    and p.school_id='da5d33a5-616a-4abc-8f88-78f5ecb85cd4' and p.role in ('integro_admin','diretor','coordenacao')) then
    raise exception using errcode='42501',message='Acesso restrito à gestão do Instituto.';
  end if;
  if p_dias is null or p_dias not in (1,7,30) then raise exception 'Período inválido'; end if;
  select coalesce(jsonb_agg(to_jsonb(a) order by a.chamadas desc,a.area),'[]'::jsonb) into areas from
    (select area,sum(chamadas) as chamadas,sum(falhas) as falhas,sum(tokens) as tokens,sum(com_tokens) as com_tokens
     from api_medicao.diario where dia between hoje-(p_dias-1) and hoje group by area) a;
  select jsonb_build_object('limite',c.saldo_verificado_usd,'vence',c.vence_em,
    'liquidado',coalesce(sum(r.valor) filter (where r.liquidada),0),
    'reservado',coalesce(sum(r.valor) filter (where not r.liquidada),0)) into ciclo
    from (select quota.ciclo,quota.saldo_verificado_usd,quota.vence_em from gestao_sala_interna.cota quota
      where ativo order by vence_em desc nulls last limit 1) c
    left join gestao_sala_interna.reservas r on r.ciclo=c.ciclo group by c.saldo_verificado_usd,c.vence_em;
  return jsonb_build_object('desde',(select instante from api_medicao.inicio),'inicio',hoje-(p_dias-1),
    'fim',hoje,'atualizado',now(),'areas',areas,'ciclo',ciclo);
end;
$$;
revoke all on function public.gestao_uso_api(integer) from public,anon;
grant execute on function public.gestao_uso_api(integer) to authenticated;