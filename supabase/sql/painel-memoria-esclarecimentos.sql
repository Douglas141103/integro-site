-- Aprendizados vinculados à área, ao documento original e à versão corrigida.
-- O histórico já é persistente. Consultá-lo na origem evita duplicar informações sensíveis.
create or replace function gestao_sala_interna.memoria(p_area text,p_consulta text)
returns jsonb language sql stable set search_path='' as $$
 with registros as (
   select p.id protocolo,p.numero,m.versao,m.criado,
     left(case when m.tipo='comentario' then m.detalhe||' — Ajuste encaminhado: '||a.ajuste else m.detalhe end,850) correcao
   from gestao_sala_interna.movimentos m join gestao_sala_interna.protocolos p on p.id=m.protocolo
   left join gestao_sala_interna.atendimento a on a.movimento=m.id
   left join public.profiles u on u.id=m.autor
   where p.area=p_area and length(btrim(m.detalhe))>0
     and (m.tipo='tramite_ajuste' or (u.role in ('diretor','integro_admin') and
       (m.tipo='revisao' or (m.tipo='comentario' and a.estado='respondido' and nullif(btrim(a.ajuste),'') is not null))))
 ), ranked as (
   select r.*,ts_rank(to_tsvector('portuguese',correcao),websearch_to_tsquery('portuguese',regexp_replace(left(coalesce(p_consulta,''),350),'[[:space:]]+',' OR ','g'))) relevancia from registros r
 ) select coalesce(jsonb_agg(to_jsonb(t)-'relevancia' order by relevancia desc,criado desc),'[]') from
 (select * from ranked order by relevancia desc,criado desc limit 8) t;
$$;

create or replace function public.painel_memoria_area(p_area text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if gestao_sala_interna.perfil() is null then raise exception 'Acesso restrito à gestão.'; end if;
 return gestao_sala_interna.memoria(p_area,'');
end $$;

create or replace function public.painel_contexto_agente(p_area text,p_protocolo uuid,p_consulta text)
returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('memoria',gestao_sala_interna.memoria(p_area,p_consulta),
 'esclarecimentos',coalesce((select jsonb_agg(to_jsonb(t) order by t.versao,t.ordem) from (
   select d.id ordem,d.versao,left(d.detalhe,1200) pergunta,left(r.detalhe,2400) resposta from
   gestao_sala_interna.movimentos d join lateral (
    select a.detalhe from gestao_sala_interna.movimentos a where a.protocolo=d.protocolo and a.versao=d.versao and a.id>d.id and a.tipo='esclarecimento'
    order by a.id limit 1) r on true
   where d.protocolo=p_protocolo and d.tipo='duvida' order by d.id desc limit 6) t),'[]'));
$$;

create or replace function public.painel_perguntar(p_id uuid,p_token uuid,p_pergunta text,p_custo numeric)
returns boolean language plpgsql security definer set search_path='' as $$
declare p gestao_sala_interna.protocolos%rowtype; pergunta text:=btrim(p_pergunta);
begin
 select * into p from gestao_sala_interna.protocolos where id=p_id and token=p_token and estado='producao' for update;
 if not found then return false; end if;
 if coalesce(length(pergunta),0) not between 5 and 1200 then raise exception 'Pergunta inválida.'; end if;
 if p_custo is not null then perform public.gestao_liquidar_credito(p_token,p_custo); end if;
 update gestao_sala_interna.protocolos set estado='aguardando_esclarecimento',erro=null,token=null,ticket_hash=null,expira=null,tentativa=0,atualizado=now() where id=p.id;
 insert into gestao_sala_interna.movimentos(protocolo,versao,tipo,detalhe) values(p.id,p.versao,'duvida',pergunta);
 return true;
end $$;

create or replace function public.painel_responder_duvida(p_id uuid,p_versao int,p_resposta text,p_pergunta text)
returns void language plpgsql security definer set search_path='' as $$
declare p gestao_sala_interna.protocolos%rowtype; resposta text:=btrim(p_resposta); atual text;
begin
 if coalesce(gestao_sala_interna.perfil(),'') not in ('diretor','integro_admin') then raise exception 'A resposta cabe à Direção.'; end if;
 if coalesce(length(resposta),0) not between 1 and 2400 then raise exception 'Escreva uma resposta de até 2.400 caracteres.'; end if;
 select * into strict p from gestao_sala_interna.protocolos where id=p_id for update;
 select detalhe into atual from gestao_sala_interna.movimentos where protocolo=p.id and versao=p.versao and tipo='duvida' order by id desc limit 1;
 if p.versao is distinct from p_versao or p.estado<>'aguardando_esclarecimento' or atual is null or atual is distinct from p_pergunta then
   raise exception 'A dúvida ou a versão já mudou. Atualize o protocolo.'; end if;
 insert into gestao_sala_interna.movimentos(protocolo,versao,tipo,detalhe,autor) values(p.id,p.versao,'esclarecimento',resposta,auth.uid());
 update gestao_sala_interna.protocolos set estado='producao',proxima=now(),atualizado=now() where id=p.id;
end $$;
revoke all on function gestao_sala_interna.memoria(text,text),public.painel_memoria_area(text),public.painel_contexto_agente(text,uuid,text),public.painel_perguntar(uuid,uuid,text,numeric),public.painel_responder_duvida(uuid,int,text,text) from public,anon,authenticated;
grant execute on function public.painel_memoria_area(text),public.painel_responder_duvida(uuid,int,text,text) to authenticated;
grant execute on function public.painel_contexto_agente(text,uuid,text),public.painel_perguntar(uuid,uuid,text,numeric) to service_role;
notify pgrst,'reload schema';
