create table gestao_sala_interna.tramite_leituras (
 protocolo uuid not null, versao integer not null, ordem integer not null,
 leitura jsonb not null, atualizado timestamptz not null default now(),
 primary key(protocolo,versao,ordem),
 foreign key(protocolo,versao,ordem) references gestao_sala_interna.tramite_passo(protocolo,versao,ordem) on delete cascade
);
revoke all on gestao_sala_interna.tramite_leituras from public,anon,authenticated;

create function public.painel_tramite_salvar_leitura(p_id uuid,p_token uuid,p_leitura jsonb,p_custo numeric) returns boolean
language plpgsql security definer set search_path='' as $$
declare p gestao_sala_interna.protocolos%rowtype; r gestao_sala_interna.tramite_passo%rowtype; total integer; prontas integer;
begin
 select * into p from gestao_sala_interna.protocolos where id=p_id for update;
 select * into r from gestao_sala_interna.tramite_passo where protocolo=p_id and token=p_token and estado in ('analisando','respondendo') for update;
 if not found or (p.estado,p.versao) is distinct from ('entregue'::text,r.versao) then
  return gestao_sala_interna.encerrar_chamada_superada(p_id,p_token,p_custo);
 end if;
 if (p_leitura->>'versao')::integer is distinct from r.versao or jsonb_typeof(p_leitura->'blocos') is distinct from 'array' or nullif(p_leitura->>'chave','') is null then raise exception 'Leitura incompatível com a conferência'; end if;
 select count(*),count(*) filter(where length(btrim(b->>'nota'))>0) into total,prontas from jsonb_array_elements(p_leitura->'blocos') b;
 if total=0 then raise exception 'Leitura sem partes'; end if;
 insert into gestao_sala_interna.tramite_leituras(protocolo,versao,ordem,leitura) values(p.id,p.versao,r.ordem,p_leitura)
 on conflict(protocolo,versao,ordem) do update set leitura=excluded.leitura,atualizado=now();
 if p_custo is not null then perform public.gestao_liquidar_credito(p_token,p_custo); end if;
 update gestao_sala_interna.tramite_passo set estado=case when r.estado='respondendo' then 'duvida' else 'pendente' end,
 token=null,ticket_hash=null,expira=null,tentativas=0,atualizado=now() where (protocolo,versao,ordem)=(p.id,p.versao,r.ordem);
 insert into gestao_sala_interna.movimentos(protocolo,versao,tipo,detalhe) values(p.id,p.versao,'tramite_leitura',(case when r.estado='respondendo' then r.destinatario else r.revisor end)||' · '||prontas||' de '||total||' partes conferidas');
 return true;
end $$;
revoke all on function public.painel_tramite_salvar_leitura(uuid,uuid,jsonb,numeric) from public,anon,authenticated;
grant execute on function public.painel_tramite_salvar_leitura(uuid,uuid,jsonb,numeric) to service_role;

CREATE OR REPLACE FUNCTION public.painel_tramite_assumir(p_id uuid, p_ticket text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare p gestao_sala_interna.protocolos%rowtype; r gestao_sala_interna.tramite_passo%rowtype; c gestao_sala_interna.cota%rowtype; t uuid:=gen_random_uuid();
begin
 select * into p from gestao_sala_interna.protocolos where id=p_id and estado='entregue' for update;
 if not found then return null;end if;
 select * into r from gestao_sala_interna.tramite_passo where protocolo=p_id and versao=p.versao and estado<>'conforme' order by ordem limit 1 for update;
 if not found or r.estado not in ('pendente','duvida') or (r.estado='duvida' and (r.destinatario is null or r.destinatario='direcao')) or r.expira is null or r.expira<=now() or r.ticket_hash is distinct from encode(sha256(convert_to(coalesce(p_ticket,''),'UTF8')),'hex') then return null;end if;
 select * into c from gestao_sala_interna.cota where ativo and somente_promocional and vence_em>now()+interval '3 minutes' and saldo_verificado_usd-comprometido_usd>=0.18 limit 1 for update;
 if not found then
  update gestao_sala_interna.tramite_passo set estado='sem_cota',ticket_hash=null,expira=null,atualizado=now() where(protocolo,versao,ordem)=(p.id,p.versao,r.ordem);return '{"pausa":true}'::jsonb;
 end if;
 update gestao_sala_interna.cota set comprometido_usd=comprometido_usd+0.18 where ciclo=c.ciclo;
 insert into gestao_sala_interna.reservas(token,ciclo,valor) values(t,c.ciclo,0.18);
 update gestao_sala_interna.tramite_passo set estado=case when r.estado='duvida' then 'respondendo' else 'analisando' end,ticket_hash=null,token=t,atualizado=now() where (protocolo,versao,ordem)=(p.id,p.versao,r.ordem);
 return jsonb_build_object('rito_institucional',(p.operacao_dados or p.area='secretaria_geral'),'id',p.id,'numero',p.numero,'versao',p.versao,'area',p.area,'revisor',r.revisor,'modo',case when r.estado='duvida' then 'responder_duvida' else 'revisar' end,'respondente',case when r.estado='duvida' then r.destinatario end,'pergunta',r.pergunta,
 'consultas',coalesce((select jsonb_agg(jsonb_build_object('destinatario',cns.destinatario,'pergunta',cns.pergunta,'resposta',cns.resposta,'resultado',cns.resultado) order by cns.criado) from gestao_sala_interna.tramite_consulta cns where (cns.protocolo,cns.versao,cns.ordem)=(p.id,p.versao,r.ordem) and cns.resultado is not null),'[]'),
 'balancos',case when r.estado='duvida' then coalesce((select jsonb_agg(jsonb_build_object('titulo',g.titulo,'area',g.area,'data',g.data_corte,'resumo',left(g.resumo,1500),'paginas',(select jsonb_agg(jsonb_build_object('pagina',n,'texto',left(txt,3200)) order by n) from (
 select txt,n from jsonb_array_elements_text(to_jsonb(g.paginas)) with ordinality seg(txt,n)
 order by ts_rank(to_tsvector('portuguese',txt),websearch_to_tsquery('portuguese',regexp_replace(left(r.pergunta,450),'[[:space:]]+',' OR ','g'))) desc,n limit 5) trechos))) from public.gestao_referencias g where g.area=r.destinatario),'[]') end,
 'contexto_area',case when r.estado='duvida' and r.destinatario='financas' then jsonb_build_object('livro_mensal_agregado',(select coalesce(jsonb_agg(to_jsonb(s) order by mes),'[]') from (
 select mes,sum(entrada) entradas_livro,sum(saida) despesas_vigentes from (
 select date_trunc('month',entry_date)::date mes,sum(amount_paid) entrada,0::numeric saida from public.finance_entries where school_id='da5d33a5-616a-4abc-8f88-78f5ecb85cd4' and entry_date>=date_trunc('month',now() at time zone 'America/Manaus')-interval '11 months' group by 1
 union all select date_trunc('month',expense_date)::date,0,sum(amount) from public.finance_expenses where school_id='da5d33a5-616a-4abc-8f88-78f5ecb85cd4' and expense_date>=date_trunc('month',now() at time zone 'America/Manaus')-interval '11 months' group by 1) x group by mes) s),'data_consulta',now() at time zone 'America/Manaus') end,'titulo',p.titulo,'pedido',p.pedido,
 'leitura',(select l.leitura from gestao_sala_interna.tramite_leituras l where (l.protocolo,l.versao,l.ordem)=(p.id,p.versao,r.ordem) order by l.atualizado desc limit 1),'texto',e.texto,'fontes',e.fontes,'esclarecimento',case when r.resposta is not null then r.pergunta||chr(10)||r.resposta end,
 'pareceres',coalesce((select jsonb_agg(jsonb_build_object('revisor',a.revisor,'resultado',a.resultado_institucional,'parecer',a.parecer) order by a.ordem) from gestao_sala_interna.tramite_passo a where (a.protocolo,a.versao)=(p.id,p.versao) and a.ordem<r.ordem),'[]'::jsonb),
 'vinculos',coalesce((select jsonb_agg(jsonb_build_object('numero',outro.numero,'area',outro.area,'titulo',outro.titulo,'relacao',v.descricao)) from gestao_sala_interna.tramite_vinculos v join gestao_sala_interna.protocolos outro on outro.id=case when v.principal=p.id then v.complementar else v.principal end where p.id in(v.principal,v.complementar)),'[]'::jsonb),
 'token',t,'org',c.organizacao,'projeto',c.projeto) from gestao_sala_interna.entregas e where(e.protocolo,e.versao)=(p.id,p.versao);
end $function$;
