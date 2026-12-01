create table gestao_sala_interna.documento_partes (
 protocolo uuid not null references gestao_sala_interna.protocolos(id) on delete cascade,
 versao integer not null,
 fase text not null check (fase in ('redigir','revisar')),
 partes jsonb not null check (jsonb_typeof(partes)='array' and jsonb_array_length(partes) between 1 and 32),
 primary key(protocolo,versao,fase)
);

create function public.painel_ler_partes(p_id uuid,p_token uuid) returns jsonb
language sql security definer set search_path='' as $$
 select jsonb_build_object(
   'partes',(select d.partes from gestao_sala_interna.documento_partes d where (d.protocolo,d.versao,d.fase)=(p.id,p.versao,p.fase)),
   'redacao',case when p.fase='revisar' then (select d.partes from gestao_sala_interna.documento_partes d where (d.protocolo,d.versao,d.fase)=(p.id,p.versao,'redigir')) end,
   'interrompido',exists(select 1 from gestao_sala_interna.movimentos m where m.protocolo=p.id and m.versao=p.versao and m.tipo='pausado' and m.detalhe ~* '(excedeu o tempo|resposta da etapa ficou incompleta)' and m.criado>coalesce((select max(a.criado) from gestao_sala_interna.movimentos a where a.protocolo=p.id and a.versao=p.versao and a.tipo=case p.fase when 'revisar' then 'redigir' else 'pesquisar' end),'-infinity'::timestamptz)))
 from gestao_sala_interna.protocolos p where p.id=p_id and p.token=p_token and p.estado='producao' and p.fase in ('redigir','revisar');
$$;

create function public.painel_salvar_partes(p_id uuid,p_token uuid,p_partes jsonb,p_custo numeric,p_pdf text,p_detalhe text) returns boolean
language plpgsql security definer set search_path='' as $$
declare p gestao_sala_interna.protocolos%rowtype; completo boolean; texto text;
begin
 select * into p from gestao_sala_interna.protocolos where id=p_id and token=p_token and estado='producao' and fase in ('redigir','revisar') for update;
 if not found then return false; end if;
 if p_partes is null or jsonb_typeof(p_partes)<>'array' or jsonb_array_length(p_partes) not between 1 and 32 then raise exception 'Índice de seções inválido'; end if;
 select bool_and(length(btrim(coalesce(e->>'texto','')))>0),string_agg(e->>'texto',chr(10)||chr(10) order by ord) into completo,texto from jsonb_array_elements(p_partes) with ordinality v(e,ord);
 insert into gestao_sala_interna.documento_partes values (p.id,p.versao,p.fase,p_partes)
 on conflict (protocolo,versao,fase) do update set partes=excluded.partes;
 insert into gestao_sala_interna.movimentos(protocolo,versao,tipo,detalhe) values(p.id,p.versao,'secao_documento',left(p_detalhe,300));
 if completo then return public.painel_finalizar(p.id,p_token,texto,'[]',p_pdf,p_custo,null); end if;
 if p_custo is not null then perform public.gestao_liquidar_credito(p_token,p_custo); end if;
 update gestao_sala_interna.protocolos set token=null,ticket_hash=null,expira=null,tentativa=0,erro=null,proxima=now(),atualizado=now() where id=p.id;
 return true;
end $$;
revoke all on function public.painel_ler_partes(uuid,uuid),public.painel_salvar_partes(uuid,uuid,jsonb,numeric,text,text) from public,anon,authenticated;
grant execute on function public.painel_ler_partes(uuid,uuid),public.painel_salvar_partes(uuid,uuid,jsonb,numeric,text,text) to service_role;

CREATE OR REPLACE FUNCTION public.painel_assumir(p_id uuid, p_ticket text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare p gestao_sala_interna.protocolos%rowtype; c gestao_sala_interna.cota%rowtype; t uuid:=gen_random_uuid(); limite numeric:=0.35; refs jsonb; contexto jsonb;
begin
 select * into p from gestao_sala_interna.protocolos where id=p_id and estado='producao' and token is null and expira>now() and ticket_hash=encode(sha256(convert_to(p_ticket,'UTF8')),'hex') for update;
 if not found then return null; end if;
 select * into c from gestao_sala_interna.cota where ativo and somente_promocional and vence_em>now()+interval '3 minutes' and saldo_verificado_usd-comprometido_usd>=limite limit 1 for update;
 if not found then
   update gestao_sala_interna.protocolos set estado='aguardando_cota',ticket_hash=null,expira=null,atualizado=now() where id=p_id;
   return jsonb_build_object('pausa',true);
 end if;
 update gestao_sala_interna.cota set comprometido_usd=comprometido_usd+limite where ciclo=c.ciclo;
 insert into gestao_sala_interna.reservas(token,ciclo,valor) values(t,c.ciclo,limite);
 update gestao_sala_interna.protocolos set token=t,ticket_hash=null,atualizado=now() where id=p_id;
 if p.fase<>'pesquisar' then
   select coalesce(jsonb_agg(jsonb_build_object('area',area,'titulo',titulo,'data',data_corte,'resumo',left(resumo,1900),'paginas',(
    select coalesce(jsonb_agg(jsonb_build_object('pag',ord,'texto',left(txt,2000))),'[]') from
     (select txt,ord from jsonb_array_elements_text(to_jsonb(g.paginas)) with ordinality v(txt,ord)
      order by ts_rank(to_tsvector('portuguese',txt),plainto_tsquery('portuguese',p.titulo)) desc, ord limit 2) trechos))),'[]') into refs from public.gestao_referencias g;
   select coalesce(jsonb_agg(to_jsonb(h)),'[]') into contexto from (select left(i.texto,750) pedido,left(i.resultado,750) resposta from public.gestao_reuniao_itens i where i.reuniao_id=p.reuniao order by created_at desc limit 6) h;
 end if;
 return jsonb_build_object('id',p.id,'numero',p.numero,'area',p.area,'titulo',p.titulo,'tema',p.tema,'fase',p.fase,'versao',p.versao,'pedido',p.pedido,'plano',p.plano,'pesquisa',p.pesquisa,'fontes',p.fontes,'rascunho',p.rascunho,'orientacao',p.orientacao,'balancos',refs,'reuniao',contexto,
 'anexo',(select left(d.trecho,5500) from public.gestao_reuniao_itens i join public.gestao_reuniao_pdfs d on d.id=i.anexo_id where i.id=p.tarefa),
 'vinculos',coalesce((select jsonb_agg(jsonb_build_object('numero',outro.numero,'area',outro.area,'titulo',outro.titulo,'relacao',v.descricao)) from gestao_sala_interna.tramite_vinculos v join gestao_sala_interna.protocolos outro on outro.id=case when v.principal=p.id then v.complementar else v.principal end where p.id in(v.principal,v.complementar)),'[]'::jsonb),
 'anterior',(select e.texto from gestao_sala_interna.entregas e where protocolo=p_id order by versao desc limit 1),'token',t,'org',c.organizacao,'projeto',c.projeto,'documento',case when p.fase in ('redigir','revisar') then public.painel_ler_partes(p_id,t) end);
end $function$;
