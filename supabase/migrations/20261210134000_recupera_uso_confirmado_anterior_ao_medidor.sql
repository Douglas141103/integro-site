-- Capture verifiable activity that predates live telemetry. Never infer provider tokens
-- or count locally processed whiteboard requests as OpenAI calls.
create table if not exists api_medicao.historico (
  tipo text not null check (tipo in ('confirmada','pedido_quadro')),
  dia date not null, area text not null, quantidade bigint not null check (quantidade>0),
  primary key (tipo,dia,area)
);
revoke all on api_medicao.historico from public,anon,authenticated;
with registros as (
  select 'confirmada' tipo,'caderno' area,started instante from private.online_pages
    where status='ready' and result is not null
  union all
  select 'confirmada',responsavel,resultado_em from public.gestao_reuniao_itens
    where tipo='tarefa' and status='concluida' and autor_resultado=responsavel
      and nullif(trim(resultado),'') is not null
      and resultado not like 'Protocolo % entregue no Painel.%'
  union all
  select 'pedido_quadro','quadro',reserved_at from private.online_ink_reservations
)
insert into api_medicao.historico(tipo,dia,area,quantidade)
select tipo,(instante at time zone 'America/Manaus')::date,area,count(*)
from registros where instante < (select inicio.instante from api_medicao.inicio)
group by 1,2,3 on conflict (tipo,dia,area) do nothing;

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
    'fim',hoje,'atualizado',now(),'areas',areas,'ciclo',ciclo);
end;
$$;
revoke all on function public.gestao_uso_api(integer) from public,anon;
grant execute on function public.gestao_uso_api(integer) to authenticated;