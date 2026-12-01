-- A pauta leva aos agentes somente dados de tramitação, sem anexos ou conteúdo pessoal dos atendimentos.
create or replace function public.painel_pauta_secretaria()
returns jsonb language sql stable security definer set search_path='' as $$
  with carteira as materialized (
    select p.id,p.numero,p.versao,p.titulo,p.area,p.estado,p.fase,p.atualizado,
           gestao_sala_interna.tramite_status(p) as tramite
    from gestao_sala_interna.protocolos p
    where p.estado not in ('recusado','finalizado')
  ), pendencias as (
    select c.numero,c.titulo,c.versao,c.area,c.estado,c.fase,c.atualizado,
      c.tramite->>'etapa' as etapa,
      case when c.estado='aguardando_esclarecimento' then 'direcao'
           when c.tramite->>'estado' in ('duvida','respondendo') then coalesce(c.tramite->>'destinatario',c.tramite->>'responsavel')
           else c.tramite->>'responsavel' end as responsavel_tramite,
      c.tramite->>'estado' as estado_tramite,
      c.tramite->>'revisor' as area_revisora,c.tramite->>'destinatario' as destinatario_da_consulta,
      (select array_agg(p.numero order by p.numero) from gestao_sala_interna.tramite_vinculos v
       join gestao_sala_interna.protocolos p
         on p.id=case when v.principal=c.id then v.complementar else v.principal end
       where c.id in (v.principal,v.complementar)) as vinculado_a
    from carteira c
    order by case when c.estado='aguardando_esclarecimento' or c.tramite->>'estado' in ('duvida','respondendo') then 0
                  when c.tramite->>'pode_decidir'='true' then 1 else 2 end,
             c.atualizado,c.numero
    limit 18
  ), resumo as (
    select area,estado,count(*) as quantidade from carteira group by area,estado
  )
  select jsonb_build_object(
    'consultado_em',now(), 'total_em_acompanhamento',(select count(*) from carteira),
    'por_area',(select coalesce(jsonb_agg(to_jsonb(resumo) order by area,estado),'[]'::jsonb) from resumo),
    'pendencias',(select coalesce(jsonb_agg(jsonb_strip_nulls(to_jsonb(pendencias))),'[]'::jsonb) from pendencias)
  );
$$;
revoke all on function public.painel_pauta_secretaria() from public, anon, authenticated;
grant execute on function public.painel_pauta_secretaria() to service_role;
notify pgrst, 'reload schema';
