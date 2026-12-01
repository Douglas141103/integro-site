-- Documentos institucionais emitidos a partir de eventos confirmados do protocolo.
create table gestao_sala_interna.despachos (
 movimento bigint primary key references gestao_sala_interna.movimentos(id),
 protocolo uuid not null references gestao_sala_interna.protocolos(id),
 versao integer not null, tipo text not null, titulo text not null, texto text not null,
 setor text not null, assinatura text not null, responsavel text,
 codigo uuid not null default gen_random_uuid() unique,
 ocorrido timestamptz not null, emitido timestamptz not null default now()
);
create index despachos_por_protocolo on gestao_sala_interna.despachos(protocolo,movimento);
revoke all on gestao_sala_interna.despachos from public,anon,authenticated;

create function gestao_sala_interna.emitir_despacho(m gestao_sala_interna.movimentos) returns void
language plpgsql security definer set search_path='' as $$
declare p gestao_sala_interna.protocolos%rowtype; setor text; titulo text; corpo text; nome text; inicio gestao_sala_interna.despachos%rowtype;
begin
 if m.tipo not in ('entregue','aceito','recusado','revisao','conselho','em_aplicacao','finalizado') then return;end if;
 select * into strict p from gestao_sala_interna.protocolos where id=m.protocolo;
 titulo=case m.tipo when 'entregue' then 'Despacho de encaminhamento da proposta'
  when 'aceito' then 'Despacho de aceite' when 'recusado' then 'Despacho de recusa'
  when 'revisao' then 'Despacho de revisão' when 'conselho' then 'Encaminhamento ao conselho'
  when 'em_aplicacao' then 'Despacho de início da aplicação' else 'Release de execução' end;
 if m.tipo='entregue' then
  setor=p.area;
  select texto into strict corpo from gestao_sala_interna.entregas where protocolo=p.id and versao=m.versao;
 else
  setor='direcao';
  select full_name into nome from public.profiles where id=m.autor;
  corpo=case m.tipo when 'aceito' then 'A Direção aceitou a proposta.'
   when 'recusado' then 'A Direção recusou a proposta.'
   when 'conselho' then 'A Direção encaminhou a proposta ao conselho para análise.'
   when 'revisao' then 'A Direção solicitou a revisão da proposta.'
   when 'em_aplicacao' then '## Início da aplicação' else '## Resultado da execução' end
   ||case when nullif(m.detalhe,'') is null then '' else chr(10)||chr(10)||m.detalhe end;
  if m.tipo='finalizado' then
   select * into strict inicio from gestao_sala_interna.despachos where protocolo=p.id and tipo='em_aplicacao' and versao=m.versao order by movimento desc limit 1;
   corpo='## Período de execução'||chr(10)||'De '||to_char(inicio.ocorrido at time zone 'America/Manaus','DD/MM/YYYY HH24:MI')||' a '||to_char(m.criado at time zone 'America/Manaus','DD/MM/YYYY HH24:MI')||' (Manaus).'||chr(10)||chr(10)||inicio.texto||chr(10)||chr(10)||corpo;
  end if;
 end if;
 insert into gestao_sala_interna.despachos(movimento,protocolo,versao,tipo,titulo,texto,setor,assinatura,responsavel,ocorrido)
 values(m.id,p.id,m.versao,m.tipo,titulo,corpo,setor,case setor when 'financas' then 'INTFI7K2M' when 'tecnologia' then 'INTTD4R8X' else 'INTDR9P3C' end,nome,m.criado)
 on conflict(movimento) do nothing;
end $$;

create function gestao_sala_interna.despachar_apos_movimento() returns trigger language plpgsql security definer set search_path='' as $$
begin perform gestao_sala_interna.emitir_despacho(new);return new;end $$;
create trigger despachar_apos_movimento after insert on gestao_sala_interna.movimentos
for each row execute function gestao_sala_interna.despachar_apos_movimento();
select gestao_sala_interna.emitir_despacho(m) from gestao_sala_interna.movimentos m
where m.tipo in ('entregue','aceito','recusado','revisao','conselho') order by m.id;

create function public.painel_despachos(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if gestao_sala_interna.perfil() is null then raise exception 'Acesso restrito à gestão.';end if;
 return (select coalesce(jsonb_agg(to_jsonb(d)-'protocolo' order by d.movimento desc),'[]') from gestao_sala_interna.despachos d where d.protocolo=p_id);
end $$;

create function public.painel_registrar_execucao(p_id uuid,p_versao integer,p_etapa text,p_relato text) returns void
language plpgsql security definer set search_path='' as $$
declare p gestao_sala_interna.protocolos%rowtype; anterior text; relato text:=btrim(p_relato);
begin
 if coalesce(gestao_sala_interna.perfil(),'') not in ('diretor','integro_admin') then raise exception 'Somente a Direção pode atestar a execução.';end if;
 anterior=case p_etapa when 'em_aplicacao' then 'aceito' when 'finalizado' then 'em_aplicacao' end;
 if anterior is null or coalesce(length(relato),0) not between 1 and 3000 then raise exception 'Informe a etapa e descreva o trabalho.';end if;
 select * into strict p from gestao_sala_interna.protocolos where id=p_id for update;
 if p_versao is null or p.versao<>p_versao then raise exception 'A versão do protocolo mudou. Confira o documento.';end if;
 if exists(select 1 from gestao_sala_interna.movimentos where protocolo=p_id and versao=p_versao and tipo=p_etapa and detalhe=relato and autor=auth.uid()) then return;end if;
 if p.estado<>anterior then raise exception 'O protocolo não está na etapa necessária. Atualize o Painel.';end if;
 update gestao_sala_interna.protocolos set estado=p_etapa,atualizado=now() where id=p_id;
 insert into gestao_sala_interna.movimentos(protocolo,versao,tipo,detalhe,autor) values(p.id,p.versao,p_etapa,relato,auth.uid());
end $$;
revoke all on function gestao_sala_interna.emitir_despacho(gestao_sala_interna.movimentos),gestao_sala_interna.despachar_apos_movimento(),public.painel_despachos(uuid),public.painel_registrar_execucao(uuid,integer,text,text) from public,anon,authenticated;
grant execute on function public.painel_despachos(uuid),public.painel_registrar_execucao(uuid,integer,text,text) to authenticated;
notify pgrst,'reload schema';
