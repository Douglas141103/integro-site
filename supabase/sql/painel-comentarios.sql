create table gestao_sala_interna.atendimento (
 movimento bigint primary key references gestao_sala_interna.movimentos(id),
 estado text not null default 'recebido' check(estado in ('recebido','lido','analisando','escrevendo','respondido','pausado','sem_cota')),
 lido timestamptz, analise timestamptz, escrita timestamptz, fim timestamptz,
 resposta text, erro text, ticket_hash text, expira timestamptz, token uuid, envios int not null default 0
);
revoke all on gestao_sala_interna.atendimento from public,anon,authenticated;
create index atendimento_fila on gestao_sala_interna.atendimento(movimento) where estado='recebido';
create function gestao_sala_interna.comentarios_disparar() returns void language plpgsql security definer set search_path='' as $$
declare a text; mid bigint; segredo text;
begin
 foreach a in array array['financas','tecnologia'] loop
  if not pg_try_advisory_xact_lock(hashtextextended('comentarios:'||a,0)) then continue; end if;
  update gestao_sala_interna.atendimento j set estado='pausado',erro='A execução foi interrompida. Você pode retomar este comentário.',ticket_hash=null,token=null,expira=null
   from gestao_sala_interna.movimentos m join gestao_sala_interna.protocolos p on p.id=m.protocolo
   where j.movimento=m.id and p.area=a and j.expira<=now() and (j.token is not null or j.envios>=2);
  if exists(select 1 from gestao_sala_interna.atendimento j join gestao_sala_interna.movimentos m on m.id=j.movimento join gestao_sala_interna.protocolos p on p.id=m.protocolo where p.area=a and j.expira>now()) then continue;end if;
  select j.movimento into mid from gestao_sala_interna.atendimento j join gestao_sala_interna.movimentos m on m.id=j.movimento join gestao_sala_interna.protocolos p on p.id=m.protocolo
    where j.estado='recebido' and (j.expira is null or j.expira<=now()) and p.area=a order by j.movimento limit 1 for update of j skip locked;
  if not found then continue;end if;
  segredo=encode(extensions.gen_random_bytes(32),'hex');
  update gestao_sala_interna.atendimento set ticket_hash=encode(sha256(convert_to(segredo,'UTF8')),'hex'),expira=now()+interval '3 minutes',envios=envios+1 where movimento=mid;
  perform net.http_post(url:='https://kvdfnmwuxmpalsyuytwt.supabase.co/functions/v1/painel-producao',headers:=jsonb_build_object('Content-Type','application/json','x-comentario-ticket',segredo),body:=jsonb_build_object('movimento',mid::text),timeout_milliseconds:=125000);
 end loop;
end $$;
create function gestao_sala_interna.comentario_novo() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into gestao_sala_interna.atendimento(movimento) values(new.id);
 begin perform gestao_sala_interna.comentarios_disparar(); exception when others then null; end;
 return new;
end $$;
create trigger comentario_encaminhar after insert on gestao_sala_interna.movimentos for each row when (new.tipo='comentario') execute function gestao_sala_interna.comentario_novo();

create function public.painel_comentario_ler(p_mov bigint,p_ticket text) returns jsonb language plpgsql security definer set search_path='' as $$
declare m gestao_sala_interna.movimentos%rowtype; p gestao_sala_interna.protocolos%rowtype; c gestao_sala_interna.cota%rowtype; t uuid:=gen_random_uuid(); refs jsonb; livro jsonb;
begin
 perform 1 from gestao_sala_interna.atendimento where movimento=p_mov and estado='recebido' and token is null and expira>now() and ticket_hash=encode(sha256(convert_to(p_ticket,'UTF8')),'hex') for update;
 if not found then return null; end if;
 select * into strict m from gestao_sala_interna.movimentos where id=p_mov;
 select * into strict p from gestao_sala_interna.protocolos where id=m.protocolo;
 select * into c from gestao_sala_interna.cota where ativo and somente_promocional and vence_em>now()+interval '2 minutes' and saldo_verificado_usd-comprometido_usd>=0.18 limit 1 for update;
 if not found then update gestao_sala_interna.atendimento set estado='sem_cota',expira=null,ticket_hash=null where movimento=p_mov;return '{"pausa":true}'::jsonb;end if;
 update gestao_sala_interna.cota set comprometido_usd=comprometido_usd+0.18 where ciclo=c.ciclo;
 insert into gestao_sala_interna.reservas(token,ciclo,valor) values(t,c.ciclo,0.18);
 update gestao_sala_interna.atendimento set estado='lido',lido=clock_timestamp(),token=t,ticket_hash=null,erro=null where movimento=p_mov;
 select jsonb_agg(jsonb_build_object('titulo',g.titulo,'paginas',(select jsonb_agg(jsonb_build_object('pagina',ord,'texto',left(txt,3000)) order by ord) from
 (select txt,ord from jsonb_array_elements_text(to_jsonb(g.paginas)) with ordinality z(txt,ord)
 order by ts_rank(to_tsvector('portuguese',txt),websearch_to_tsquery('portuguese',replace(left(m.detalhe,500),' ',' OR '))) desc,ord limit 5) paginas)))
 into refs from public.gestao_referencias g where g.area=p.area;
 if p.area='financas' then
  select jsonb_agg(to_jsonb(q) order by mes) into livro from (
   select mes,sum(entrada) entradas_livro,sum(saida) despesas_vigentes from (
    select date_trunc('month',entry_date)::date mes,sum(amount_paid) entrada,0::numeric saida from public.finance_entries where school_id='da5d33a5-616a-4abc-8f88-78f5ecb85cd4' and entry_date>=date_trunc('month',now() at time zone 'America/Manaus')-interval '11 months' group by 1
    union all select date_trunc('month',expense_date)::date,0,sum(amount) from public.finance_expenses where school_id='da5d33a5-616a-4abc-8f88-78f5ecb85cd4' and expense_date>=date_trunc('month',now() at time zone 'America/Manaus')-interval '11 months' group by 1
   ) x group by mes) q;
 end if;
 return jsonb_build_object('token',t,'org',c.organizacao,'projeto',c.projeto,'area',p.area,'dados',jsonb_build_object('comentario',m.detalhe,'protocolo',p.numero,'titulo',p.titulo,'versao_comentada',m.versao,'pedido',p.pedido,
 'proposta',(select left(texto,7500) from gestao_sala_interna.entregas where protocolo=p.id and versao=m.versao),
 'comentarios_anteriores',(select jsonb_agg(to_jsonb(h)) from (select left(m2.detalhe,750) pergunta,left(j.resposta,1200) resposta from gestao_sala_interna.movimentos m2 join gestao_sala_interna.atendimento j on j.movimento=m2.id where m2.protocolo=p.id and m2.id<m.id order by m2.id desc limit 3) h),
 'balanco',refs,'livro_mensal_agregado',livro,'data_consulta',now() at time zone 'America/Manaus'));
end $$;
create function public.painel_comentario_etapa(p_mov bigint,p_token uuid,p_etapa text) returns void language sql security definer set search_path='' as $$
 update gestao_sala_interna.atendimento set estado=p_etapa,analise=coalesce(analise,clock_timestamp()),escrita=case when p_etapa='escrevendo' then clock_timestamp() else escrita end
 where movimento=p_mov and token=p_token and ((p_etapa='analisando' and estado='lido') or (p_etapa='escrevendo' and estado in ('lido','analisando')));
$$;
create function public.painel_comentario_fim(p_mov bigint,p_token uuid,p_texto text,p_erro text,p_custo numeric) returns boolean language plpgsql security definer set search_path='' as $$
declare m gestao_sala_interna.movimentos%rowtype;
begin
 perform 1 from gestao_sala_interna.atendimento where movimento=p_mov and token=p_token for update;
 if not found then return false;end if;
 if p_custo is not null then perform public.gestao_liquidar_credito(p_token,p_custo);end if;
 if p_erro is null and nullif(btrim(p_texto),'') is null then raise exception 'Resposta vazia';end if;
 update gestao_sala_interna.atendimento set estado=case when p_erro is null then 'respondido' else 'pausado' end,resposta=case when p_erro is null then left(p_texto,24000) end,
 erro=left(p_erro,240),fim=case when p_erro is null then clock_timestamp() end,expira=null,token=null where movimento=p_mov;
 if p_erro is null then select * into strict m from gestao_sala_interna.movimentos where id=p_mov;
 insert into gestao_sala_interna.movimentos(protocolo,versao,tipo,detalhe) values(m.protocolo,m.versao,'resposta_comentario','Resposta ao comentário nº '||m.id);
 end if;
 return true;
end $$;
create function public.painel_comentario_retomar(p_mov bigint) returns void language plpgsql security definer set search_path='' as $$
begin
 if gestao_sala_interna.perfil() is null then raise exception 'Acesso restrito.';end if;
 update gestao_sala_interna.atendimento set estado='recebido',erro=null,envios=0,lido=null,analise=null,escrita=null where movimento=p_mov and estado in ('sem_cota','pausado');
 if found then begin perform gestao_sala_interna.comentarios_disparar(); exception when others then null; end;end if;
end $$;
revoke all on function gestao_sala_interna.comentario_novo(),gestao_sala_interna.comentarios_disparar(),public.painel_comentario_ler(bigint,text),public.painel_comentario_etapa(bigint,uuid,text),public.painel_comentario_fim(bigint,uuid,text,text,numeric),public.painel_comentario_retomar(bigint) from public,anon,authenticated;
grant execute on function public.painel_comentario_ler(bigint,text),public.painel_comentario_etapa(bigint,uuid,text),public.painel_comentario_fim(bigint,uuid,text,text,numeric) to service_role;
grant execute on function public.painel_comentario_retomar(bigint) to authenticated;
insert into gestao_sala_interna.atendimento(movimento) select id from gestao_sala_interna.movimentos where tipo='comentario' on conflict do nothing;
select cron.schedule('gestao-painel-comentarios','* * * * *','select gestao_sala_interna.comentarios_disparar()');
create or replace function public.painel_detalhe(p_id uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if gestao_sala_interna.perfil() is null then raise exception 'Acesso restrito.'; end if;
 return (select jsonb_build_object('pedido',p.pedido,'tema',p.tema,'reuniao',p.reuniao,'plano',p.plano,'rascunho',p.rascunho,'pesquisa',p.pesquisa,'fontes',p.fontes,
 'entregas',coalesce((select jsonb_agg(jsonb_build_object('versao',e.versao,'criado',e.criado,'texto',e.texto,'fontes',e.fontes) order by e.versao desc) from gestao_sala_interna.entregas e where e.protocolo=p.id),'[]'),
 'conversa',coalesce((select jsonb_agg(jsonb_build_object('id',m.id,'versao',m.versao,'comentario',m.detalhe,'recebido',m.criado,'autor',au.full_name,'estado',j.estado,'lido',j.lido,'analisando',j.analise,'escrevendo',j.escrita,'respondido',j.fim,'resposta',j.resposta,'erro',j.erro) order by m.id desc) from gestao_sala_interna.movimentos m join gestao_sala_interna.atendimento j on j.movimento=m.id left join public.profiles au on au.id=m.autor where m.protocolo=p.id),'[]'),
 'historico',coalesce((select jsonb_agg(jsonb_build_object('tipo',m.tipo,'versao',m.versao,'detalhe',m.detalhe,'criado',m.criado,'autor',a.full_name) order by m.id desc) from gestao_sala_interna.movimentos m left join public.profiles a on a.id=m.autor where m.protocolo=p.id),'[]'))
 from gestao_sala_interna.protocolos p where id=p_id);
end $$;
create or replace function public.painel_resumo() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if gestao_sala_interna.perfil() is null then raise exception 'Acesso restrito.'; end if;
 return jsonb_build_object('agora',now(),'cota',(select jsonb_build_object('limite',saldo_verificado_usd,'usado',coalesce((select sum(valor) from gestao_sala_interna.reservas where ciclo=c.ciclo and liquidada),0),'reserva',coalesce((select sum(valor) from gestao_sala_interna.reservas where ciclo=c.ciclo and not liquidada),0),'vence',vence_em) from gestao_sala_interna.cota c where ativo order by vence_em desc limit 1),
 'protocolos',coalesce((select jsonb_agg(to_jsonb(t) order by t.numero desc) from (select id,numero,area,titulo,versao,estado,fase,criado,atualizado,erro,(select max(j.movimento)::text||':'||string_agg(j.estado,',' order by j.movimento) from gestao_sala_interna.atendimento j join gestao_sala_interna.movimentos m on m.id=j.movimento where m.protocolo=protocolos.id) comentarios_chave,token is not null and expira>now() executando from gestao_sala_interna.protocolos) t),'[]'),
 'comentarios',coalesce((select jsonb_agg(jsonb_build_object('area',p.area,'numero',p.numero,'estado',j.estado,'id',p.id)) from gestao_sala_interna.atendimento j join gestao_sala_interna.movimentos m on m.id=j.movimento join gestao_sala_interna.protocolos p on p.id=m.protocolo where j.estado<>'respondido'),'[]'),
 'sala',coalesce((select jsonb_agg(jsonb_build_object('area',i.responsavel,'fase',e.etapa,'titulo',left(i.texto,110))) from gestao_sala_interna.execucoes e join public.gestao_reuniao_itens i on i.id=e.tarefa_id where e.inicio>now()-interval '3 minutes' and i.status='em_andamento'),'[]'),
 'atividade',coalesce((select jsonb_agg(to_jsonb(ev) order by ev.id desc) from (select m.id,p.id protocolo,p.numero,p.titulo,m.tipo,m.versao,m.criado from gestao_sala_interna.movimentos m join gestao_sala_interna.protocolos p on m.protocolo=p.id order by m.id desc limit 6) ev),'[]'),
 'producao',(select jsonb_agg(jsonb_build_object('area',a,'respostas',(select count(*) from public.gestao_reuniao_itens where responsavel=a and autor_resultado=a and resultado not like 'Protocolo % entregue no Painel.%' and resultado_em>=now()-interval '30 days')+(select count(*) from gestao_sala_interna.atendimento j join gestao_sala_interna.movimentos m on m.id=j.movimento join gestao_sala_interna.protocolos p on p.id=m.protocolo where p.area=a and j.fim>=now()-interval '30 days'),'propostas',(select count(*) from gestao_sala_interna.entregas e join gestao_sala_interna.protocolos p on p.id=e.protocolo where p.area=a and e.versao=1 and e.criado>=now()-interval '30 days'),'revisoes',(select count(*) from gestao_sala_interna.entregas e join gestao_sala_interna.protocolos p on p.id=e.protocolo where p.area=a and e.versao>1 and e.criado>=now()-interval '30 days'))) from unnest(array['financas','tecnologia']) a));
end $$;

notify pgrst,'reload schema';
