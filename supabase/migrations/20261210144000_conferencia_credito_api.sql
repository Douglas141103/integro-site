create table api_medicao.conferencia_credito (
  id bigint generated always as identity primary key,
  credito numeric(14,6) not null check (credito > 0),
  saldo numeric(14,6) not null check (saldo between 0 and credito),
  validade date not null,
  conferido timestamptz not null default clock_timestamp(),
  autor uuid not null
);
revoke all on api_medicao.conferencia_credito from public,anon,authenticated;

create function public.gestao_conferir_cota_api(p_credito numeric,p_saldo numeric,p_validade date)
returns void language plpgsql security definer set search_path='' as $$
begin
  if not exists(select 1 from public.profiles where id=(select auth.uid()) and active
    and school_id='da5d33a5-616a-4abc-8f88-78f5ecb85cd4' and role in ('diretor','integro_admin')) then
    raise exception using errcode='42501',message='Apenas a direção pode registrar a conferência.';
  end if;
  if p_credito is null or p_saldo is null or p_validade is null or
     p_credito not between 0.000001 and 99999999 or p_saldo not between 0 and p_credito or
     p_validade < (now() at time zone 'America/Manaus')::date or not isfinite(p_validade) then
    raise exception 'Confira o crédito, o saldo e a validade do ciclo.';
  end if;
  insert into api_medicao.conferencia_credito(credito,saldo,validade,autor)
    values(p_credito,p_saldo,p_validade,auth.uid());
end;
$$;
revoke all on function public.gestao_conferir_cota_api(numeric,numeric,date) from public,anon;
grant execute on function public.gestao_conferir_cota_api(numeric,numeric,date) to authenticated;

create or replace function public.gestao_uso_api(p_dias integer default 7)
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
    (select area,sum(chamadas) chamadas,sum(falhas) falhas,sum(tokens) tokens,
       sum(com_tokens) com_tokens,sum(recuperadas) recuperadas
     from (
       select area,chamadas,falhas,tokens,com_tokens,0::bigint recuperadas
         from api_medicao.diario where dia between hoje-(p_dias-1) and hoje
       union all
       select area,quantidade,0,0,0,quantidade from api_medicao.historico
         where tipo='confirmada' and dia between hoje-(p_dias-1) and hoje
     ) contagens group by area) a;
  select jsonb_build_object('limite',c.saldo_verificado_usd,'vence',c.vence_em,
    'liquidado',coalesce(sum(r.valor) filter (where r.liquidada),0),
    'reservado',coalesce(sum(r.valor) filter (where not r.liquidada),0)) into ciclo
    from (select quota.ciclo,quota.saldo_verificado_usd,quota.vence_em from gestao_sala_interna.cota quota
      where ativo order by vence_em desc nulls last limit 1) c
    left join gestao_sala_interna.reservas r on r.ciclo=c.ciclo group by c.saldo_verificado_usd,c.vence_em;
  return jsonb_build_object('desde',(select instante from api_medicao.inicio),'inicio',hoje-(p_dias-1),
    'pedidos_quadro_anteriores',(select coalesce(sum(quantidade),0) from api_medicao.historico
       where tipo='pedido_quadro' and dia between hoje-(p_dias-1) and hoje),
    'ultimo_dia',(select max(dia) from (select max(dia) dia from api_medicao.diario union all
      select max(dia) from api_medicao.historico where tipo='confirmada') dias),
    'conferencia',(select jsonb_build_object('credito',credito,'saldo',saldo,'validade',validade,
      'conferido',conferido) from api_medicao.conferencia_credito order by conferido desc,id desc limit 1),
    'pode_conferir',exists(select 1 from public.profiles where id=(select auth.uid()) and role in ('diretor','integro_admin')),
    'fim',hoje,'atualizado',now(),'areas',areas,'ciclo',ciclo);
end;
$$;
revoke all on function public.gestao_uso_api(integer) from public,anon;
grant execute on function public.gestao_uso_api(integer) to authenticated;