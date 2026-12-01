-- Objetos privados. A interface recebe somente dados autorizados pelas funções abaixo.
create table gestao_sala_interna.protocolos (
 id uuid primary key, numero bigint generated always as identity unique,
 area text not null check(area in ('financas','tecnologia')), titulo text not null check(length(titulo) between 1 and 160),
 pedido text not null check(length(pedido) between 1 and 7000), tema text not null check(length(tema)<=300),
 reuniao uuid references public.gestao_reunioes(id), tarefa uuid unique references public.gestao_reuniao_itens(id),
 autor uuid not null, estado text not null default 'producao', fase text not null default 'planejar',
 versao int not null default 1, criado timestamptz not null default now(), atualizado timestamptz not null default now(),
 plano text, pesquisa text, fontes jsonb not null default '[]', rascunho text, orientacao text,
 ticket_hash text, expira timestamptz, token uuid, tentativa int not null default 0, erro text,
 proxima timestamptz not null default now()
);
create index painel_fila on gestao_sala_interna.protocolos(area,proxima,numero) where estado='producao';
create table gestao_sala_interna.entregas (
 protocolo uuid references gestao_sala_interna.protocolos(id), versao int, texto text not null, fontes jsonb not null,
 pdf text not null, criado timestamptz not null default now(), primary key(protocolo,versao)
);
create table gestao_sala_interna.movimentos (
 id bigint generated always as identity primary key, protocolo uuid not null references gestao_sala_interna.protocolos(id),
 versao int not null, tipo text not null, detalhe text not null default '', autor uuid, criado timestamptz not null default now()
);
create index painel_historico on gestao_sala_interna.movimentos(protocolo,id);
alter table gestao_sala_interna.execucoes add column etapa text not null default 'planejar';
revoke all on gestao_sala_interna.protocolos,gestao_sala_interna.entregas,gestao_sala_interna.movimentos from public,anon,authenticated;

create function gestao_sala_interna.perfil() returns text language sql stable set search_path='' as $$
 select role::text from public.profiles where id=auth.uid() and active and school_id='da5d33a5-616a-4abc-8f88-78f5ecb85cd4' and role in ('integro_admin','diretor','coordenacao');
$$;

create function public.painel_abrir(p_id uuid,p_area text,p_titulo text,p_pedido text,p_tema text default '',p_reuniao uuid default null,p_tarefa uuid default null) returns uuid
language plpgsql security definer set search_path='' as $$
declare existente uuid;
begin
 if gestao_sala_interna.perfil() is null then raise exception 'Acesso restrito à gestão.'; end if;
 if p_tarefa is not null then
   if not exists(select 1 from public.gestao_reuniao_itens where id=p_tarefa and tipo='tarefa' and reuniao_id=p_reuniao and responsavel=p_area) then raise exception 'Tarefa incompatível com a sala.'; end if;
   perform pg_advisory_xact_lock(hashtextextended(p_tarefa::text,0));
   select id into existente from gestao_sala_interna.protocolos where tarefa=p_tarefa;
   if found then return existente; end if;
 end if;
 insert into gestao_sala_interna.protocolos(id,area,titulo,pedido,tema,reuniao,tarefa,autor)
 values(p_id,p_area,btrim(p_titulo),btrim(p_pedido),btrim(coalesce(p_tema,'')),p_reuniao,p_tarefa,auth.uid()) on conflict(id) do nothing;
 if found then insert into gestao_sala_interna.movimentos(protocolo,versao,tipo,autor) values(p_id,1,'aberto',auth.uid());
 elsif not exists(select 1 from gestao_sala_interna.protocolos where id=p_id and autor=auth.uid() and pedido=btrim(p_pedido) and area=p_area) then raise exception 'Identificador em uso.'; end if;
 return p_id;
end $$;

create function public.painel_acao(p_id uuid,p_versao int,p_estado text,p_acao text,p_texto text default '') returns void
language plpgsql security definer set search_path='' as $$
declare p gestao_sala_interna.protocolos%rowtype; papel text:=gestao_sala_interna.perfil();
begin
 if papel is null then raise exception 'Acesso restrito à gestão.'; end if;
 if p_acao in ('aceito','recusado','conselho','revisao') and papel not in ('diretor','integro_admin') then raise exception 'A decisão cabe à direção.'; end if;
 if p_acao not in ('comentario','aceito','recusado','conselho','revisao','retomar') or p_acao is null or length(coalesce(p_texto,''))>3000 then raise exception 'Ação inválida.'; end if;
 if p_acao in ('comentario','revisao') and btrim(coalesce(p_texto,''))='' then raise exception 'Escreva seu comentário ou pedido de ajuste.'; end if;
 select * into strict p from gestao_sala_interna.protocolos where id=p_id for update;
 if p.versao<>p_versao or p.estado<>p_estado then raise exception 'O protocolo mudou. Atualize para decidir sobre a versão atual.'; end if;
 if p_acao='retomar' then
   if p.estado not in ('pausado','aguardando_cota') then raise exception 'Este trabalho não está pausado.'; end if;
   update gestao_sala_interna.protocolos set estado='producao',erro=null,tentativa=0,proxima=now(),atualizado=now() where id=p_id;
 elsif p_acao<>'comentario' then
   if p.estado not in ('entregue','conselho') or p_acao=p.estado then raise exception 'Decisão indisponível nesta etapa.'; end if;
   if p_acao='revisao' then
     update gestao_sala_interna.protocolos set versao=versao+1,estado='producao',fase='planejar',orientacao=p_texto,plano=null,rascunho=null,pesquisa=null,fontes='[]',proxima=now(),tentativa=0,atualizado=now() where id=p_id;
   else update gestao_sala_interna.protocolos set estado=p_acao,atualizado=now() where id=p_id; end if;
 end if;
 insert into gestao_sala_interna.movimentos(protocolo,versao,tipo,detalhe,autor) values(p_id,p.versao,p_acao,btrim(coalesce(p_texto,'')),auth.uid());
end $$;

create function public.painel_detalhe(p_id uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if gestao_sala_interna.perfil() is null then raise exception 'Acesso restrito.'; end if;
 return (select jsonb_build_object('pedido',p.pedido,'tema',p.tema,'reuniao',p.reuniao,'plano',p.plano,'rascunho',p.rascunho,'pesquisa',p.pesquisa,'fontes',p.fontes,
 'entregas',coalesce((select jsonb_agg(jsonb_build_object('versao',e.versao,'criado',e.criado,'texto',e.texto,'fontes',e.fontes) order by e.versao desc) from gestao_sala_interna.entregas e where e.protocolo=p.id),'[]'),
 'historico',coalesce((select jsonb_agg(jsonb_build_object('tipo',m.tipo,'versao',m.versao,'detalhe',m.detalhe,'criado',m.criado,'autor',a.full_name) order by m.id desc) from gestao_sala_interna.movimentos m left join public.profiles a on a.id=m.autor where m.protocolo=p.id),'[]'))
 from gestao_sala_interna.protocolos p where id=p_id);
end $$;
create function public.painel_pdf(p_id uuid,p_versao int) returns text language plpgsql stable security definer set search_path='' as $$
begin
 if gestao_sala_interna.perfil() is null then raise exception 'Acesso restrito.'; end if;
 return (select pdf from gestao_sala_interna.entregas where protocolo=p_id and versao=p_versao);
end $$;
create function public.painel_resumo() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if gestao_sala_interna.perfil() is null then raise exception 'Acesso restrito.'; end if;
 return jsonb_build_object('agora',now(),'cota',(select jsonb_build_object('limite',saldo_verificado_usd,'usado',coalesce((select sum(valor) from gestao_sala_interna.reservas where ciclo=c.ciclo and liquidada),0),'reserva',coalesce((select sum(valor) from gestao_sala_interna.reservas where ciclo=c.ciclo and not liquidada),0),'vence',vence_em) from gestao_sala_interna.cota c where ativo order by vence_em desc limit 1),
 'protocolos',coalesce((select jsonb_agg(to_jsonb(t) order by t.numero desc) from (select id,numero,area,titulo,versao,estado,fase,criado,atualizado,erro,token is not null and expira>now() executando from gestao_sala_interna.protocolos) t),'[]'),
 'sala',coalesce((select jsonb_agg(jsonb_build_object('area',i.responsavel,'fase',e.etapa,'titulo',left(i.texto,110))) from gestao_sala_interna.execucoes e join public.gestao_reuniao_itens i on i.id=e.tarefa_id where e.inicio>now()-interval '3 minutes' and i.status='em_andamento'),'[]'),
 'atividade',coalesce((select jsonb_agg(to_jsonb(ev) order by ev.id desc) from (select m.id,p.id protocolo,p.numero,p.titulo,m.tipo,m.versao,m.criado from gestao_sala_interna.movimentos m join gestao_sala_interna.protocolos p on m.protocolo=p.id order by m.id desc limit 6) ev),'[]'),
 'producao',(select jsonb_agg(jsonb_build_object('area',a,'respostas',(select count(*) from public.gestao_reuniao_itens where responsavel=a and autor_resultado=a and resultado not like 'Protocolo % entregue no Painel.%' and resultado_em>=now()-interval '30 days'),'propostas',(select count(*) from gestao_sala_interna.entregas e join gestao_sala_interna.protocolos p on p.id=e.protocolo where p.area=a and e.versao=1 and e.criado>=now()-interval '30 days'),'revisoes',(select count(*) from gestao_sala_interna.entregas e join gestao_sala_interna.protocolos p on p.id=e.protocolo where p.area=a and e.versao>1 and e.criado>=now()-interval '30 days'))) from unnest(array['financas','tecnologia']) a));
end $$;
create function public.painel_sala_escrevendo(p_token uuid) returns void language sql security definer set search_path='' as $$
 update gestao_sala_interna.execucoes set etapa='redigir' where token=p_token;
$$;

create function gestao_sala_interna.disparar() returns void language plpgsql security definer set search_path='' as $$
declare p record; segredo text; a text;
begin
 foreach a in array array['financas','tecnologia'] loop
   if not pg_try_advisory_xact_lock(hashtextextended('painel-'||a,0)) then continue; end if;
   update gestao_sala_interna.protocolos set estado='pausado',erro='Execução interrompida. Confira a etapa antes de retomar.',token=null,ticket_hash=null,expira=null,atualizado=now()
     where area=a and estado='producao' and expira<=now() and (token is not null or tentativa>=2);
   if exists(select 1 from gestao_sala_interna.protocolos where area=a and estado='producao' and expira>now()) then continue; end if;
   select id into p from gestao_sala_interna.protocolos where area=a and estado='producao' and proxima<=now() and (expira is null or expira<=now()) order by proxima,numero limit 1 for update skip locked;
   if not found then continue; end if;
   segredo=encode(extensions.gen_random_bytes(32),'hex');
   update gestao_sala_interna.protocolos set ticket_hash=encode(sha256(convert_to(segredo,'UTF8')),'hex'),expira=now()+interval '4 minutes',tentativa=tentativa+1 where id=p.id;
   perform net.http_post(url:='https://kvdfnmwuxmpalsyuytwt.supabase.co/functions/v1/painel-producao',headers:=jsonb_build_object('Content-Type','application/json','x-painel-ticket',segredo),body:=jsonb_build_object('id',p.id),timeout_milliseconds:=145000);
 end loop;
end $$;

create function public.painel_assumir(p_id uuid,p_ticket text) returns jsonb language plpgsql security definer set search_path='' as $$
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
 'anterior',(select left(e.texto,6000) from gestao_sala_interna.entregas e where protocolo=p_id order by versao desc limit 1),'token',t,'org',c.organizacao,'projeto',c.projeto);
end $$;

create function public.painel_finalizar(p_id uuid,p_token uuid,p_texto text,p_fontes jsonb,p_pdf text,p_custo numeric,p_erro text) returns boolean language plpgsql security definer set search_path='' as $$
declare p gestao_sala_interna.protocolos%rowtype;
begin
 select * into p from gestao_sala_interna.protocolos where id=p_id and token=p_token and estado='producao' for update;
 if not found then return false; end if;
 if p_custo is not null then perform public.gestao_liquidar_credito(p_token,p_custo); end if;
 if p_erro is not null then
   update gestao_sala_interna.protocolos set estado='pausado',erro=left(p_erro,300),token=null,expira=null,atualizado=now() where id=p_id;
   insert into gestao_sala_interna.movimentos(protocolo,versao,tipo,detalhe) values(p_id,p.versao,'pausado',left(p_erro,300));
   return true;
 end if;
 if coalesce(length(p_texto),0)=0 then raise exception 'Etapa vazia'; end if;
 if p.fase='revisar' then
   if left(coalesce(p_pdf,''),6)<>'JVBERi' then raise exception 'PDF inválido'; end if;
   insert into gestao_sala_interna.entregas(protocolo,versao,texto,fontes,pdf) values(p.id,p.versao,p_texto,p.fontes,p_pdf);
 end if;
 update gestao_sala_interna.protocolos set
   plano=case when fase='planejar' then p_texto else plano end,
   pesquisa=case when fase='pesquisar' then p_texto else pesquisa end,
   fontes=case when fase='pesquisar' then p_fontes else fontes end,
   rascunho=case when fase='redigir' then p_texto else rascunho end,
   fase=case fase when 'planejar' then 'pesquisar' when 'pesquisar' then 'redigir' when 'redigir' then 'revisar' else 'finalizado' end,
   estado=case when fase='revisar' then 'entregue' else 'producao' end,erro=null,token=null,expira=null,tentativa=0,proxima=now(),atualizado=now() where id=p_id;
 insert into gestao_sala_interna.movimentos(protocolo,versao,tipo) values(p_id,p.versao,case when p.fase='revisar' then 'entregue' else p.fase end);
 if p.fase='revisar' and p.tarefa is not null then
   update public.gestao_reuniao_itens set status='concluida',resultado='Protocolo '||p.numero||' entregue no Painel. Versão '||p.versao||'.'||chr(10)||left(p_texto,22000),autor_resultado=p.area
     where id=p.tarefa and status='pendente';
 end if;
 return true;
end $$;

revoke all on function gestao_sala_interna.perfil(),gestao_sala_interna.disparar() from public,anon,authenticated;
revoke all on function public.painel_resumo(),public.painel_detalhe(uuid),public.painel_pdf(uuid,int),public.painel_abrir(uuid,text,text,text,text,uuid,uuid),public.painel_acao(uuid,int,text,text,text) from public,anon,authenticated;
grant execute on function public.painel_resumo(),public.painel_detalhe(uuid),public.painel_pdf(uuid,int),public.painel_abrir(uuid,text,text,text,text,uuid,uuid),public.painel_acao(uuid,int,text,text,text) to authenticated;
revoke all on function public.painel_assumir(uuid,text),public.painel_finalizar(uuid,uuid,text,jsonb,text,numeric,text),public.painel_sala_escrevendo(uuid) from public,anon,authenticated;
grant execute on function public.painel_assumir(uuid,text),public.painel_finalizar(uuid,uuid,text,jsonb,text,numeric,text),public.painel_sala_escrevendo(uuid) to service_role;
select cron.schedule('gestao-painel-fila','* * * * *','select gestao_sala_interna.disparar()');
notify pgrst,'reload schema';
