-- Cada parecer corresponde a uma versão imutável. Somente o primeiro passo não conforme
-- da versão corrente pode ser assumido. As decisões já proferidas mantêm o histórico.
create table gestao_sala_interna.orgaos (
 area text primary key, nome text not null, assinatura text not null unique,
 superior text not null default 'direcao'
);
insert into gestao_sala_interna.orgaos(area,nome,assinatura) values
 ('financas','Finanças e Investimentos','INTFI7K2M'),('tecnologia','Tecnologia e Desenvolvimento','INTTD4R8X'),
 ('juridico','Apoio Jurídico e Governança','INTJU6N4Q'),('qualidade','Qualidade e Melhoria Contínua','INTQL8M2V'),
 ('secretaria_geral','Secretaria-Geral','INTSG5T9A'),('pedagogico','Pedagógico','INTPD3C7L');
alter table gestao_sala_interna.protocolos drop constraint protocolos_area_check,
 add constraint protocolos_orgao foreign key(area) references gestao_sala_interna.orgaos(area);
alter table public.gestao_reuniao_itens
 drop constraint gestao_reuniao_itens_autor_check,
 add constraint gestao_reuniao_itens_autor_check check(autor in ('gestao','financas','tecnologia','juridico','qualidade','secretaria_geral','pedagogico')),
 drop constraint gestao_reuniao_itens_autor_resultado_check,
 add constraint gestao_reuniao_itens_autor_resultado_check check(autor_resultado in ('gestao','financas','tecnologia','juridico','qualidade','secretaria_geral','pedagogico')),
 drop constraint gestao_reuniao_itens_responsavel_check,
 add constraint gestao_reuniao_itens_responsavel_check check(responsavel in ('gestao','financas','tecnologia','juridico','qualidade','secretaria_geral','pedagogico'));
create table gestao_sala_interna.tramite_passo (
 protocolo uuid not null, versao int not null, ordem int not null,
 revisor text not null references gestao_sala_interna.orgaos(area),
 estado text not null default 'pendente' check(estado in ('pendente','analisando','duvida','pausado','sem_cota','conforme','ajuste')),
 parecer text, pergunta text, resposta text, atualizado timestamptz not null default now(),
 ticket_hash text, token uuid, expira timestamptz, tentativas integer not null default 0,
 primary key(protocolo,versao,ordem), unique(protocolo,versao,revisor),
 foreign key(protocolo,versao) references gestao_sala_interna.entregas(protocolo,versao)
);
create index tramite_pendente on gestao_sala_interna.tramite_passo(revisor,atualizado) where estado in ('pendente','analisando');
create table gestao_sala_interna.tramite_vinculos (
 principal uuid references gestao_sala_interna.protocolos, complementar uuid references gestao_sala_interna.protocolos,
 descricao text not null, primary key(principal,complementar), check(principal<>complementar)
);
alter table gestao_sala_interna.orgaos enable row level security;
alter table gestao_sala_interna.tramite_passo enable row level security;
alter table gestao_sala_interna.tramite_vinculos enable row level security;
revoke all on gestao_sala_interna.orgaos,gestao_sala_interna.tramite_passo,gestao_sala_interna.tramite_vinculos from public,anon,authenticated;

create function gestao_sala_interna.rota(p_area text) returns text[] language sql immutable strict set search_path='' as $$
 select case p_area when 'pedagogico' then array[]::text[] when 'secretaria_geral' then array[]::text[]
 when 'qualidade' then array['secretaria_geral'] when 'juridico' then array['qualidade','secretaria_geral']
 else array['qualidade','juridico','secretaria_geral'] end
$$;
create function gestao_sala_interna.tramitar(p_id uuid,p_versao integer) returns void
language sql set search_path='' as $$
 insert into gestao_sala_interna.tramite_passo(protocolo,versao,ordem,revisor)
 select p.id,p_versao,r.ord,r.area from gestao_sala_interna.protocolos p
 cross join lateral unnest(gestao_sala_interna.rota(p.area)) with ordinality as r(area,ord)
 where p.id=p_id on conflict do nothing
$$;
create function gestao_sala_interna.tramitar_entrega() returns trigger language plpgsql set search_path='' as $$
begin
 perform gestao_sala_interna.tramitar(new.protocolo,new.versao);
 if not exists(select 1 from gestao_sala_interna.tramite_passo where protocolo=new.protocolo and versao=new.versao) then
  insert into gestao_sala_interna.movimentos(protocolo,versao,tipo,detalhe) values(new.protocolo,new.versao,'pronto_direcao','Documento encaminhado diretamente à Direção.');
 end if;
 return new;
end $$;
create trigger tramitar_entrega after insert on gestao_sala_interna.entregas for each row execute function gestao_sala_interna.tramitar_entrega();
select gestao_sala_interna.tramitar(p.id,p.versao) from gestao_sala_interna.protocolos p
 join gestao_sala_interna.entregas e on (e.protocolo,e.versao)=(p.id,p.versao) where p.estado='entregue';

create function gestao_sala_interna.tramite_status(p gestao_sala_interna.protocolos) returns jsonb
language sql stable set search_path='' as $$
 select jsonb_build_object(
 'etapa', case when p.estado not in ('entregue','conselho','aceito','recusado','em_aplicacao','finalizado') then 'producao'
 when p.estado in ('aceito','recusado','em_aplicacao','finalizado') then 'encerrado'
 when pend.revisor is not null then 'revisao' else 'direcao' end,
 'responsavel',case when p.estado not in ('entregue','conselho','aceito','recusado','em_aplicacao','finalizado') then p.area
 when p.estado in ('aceito','recusado','em_aplicacao','finalizado') then null else coalesce(pend.revisor,'direcao') end,
 'pode_decidir',p.estado in ('entregue','conselho') and pend.revisor is null,
 'estado',pend.estado,'atualizado',pend.atualizado)
 from (values(1)) base(n) left join lateral (
 select r.revisor,r.estado,r.atualizado from gestao_sala_interna.tramite_passo r where r.protocolo=p.id and r.versao=p.versao and r.estado<>'conforme' order by ordem limit 1) pend on true
$$;

-- O pg_cron envia apenas um chamado ativo por revisor e guarda somente o hash do ticket.
create function gestao_sala_interna.tramite_disparar() returns void language plpgsql security definer set search_path='' as $$
declare a text; r record; segredo text;
begin
 foreach a in array array['qualidade','juridico','secretaria_geral'] loop
  if not pg_try_advisory_xact_lock(hashtextextended('tramite-'||a,0)) then continue;end if;
  update gestao_sala_interna.tramite_passo set estado='pausado',parecer='A conferência foi interrompida. Retome para tentar novamente.',token=null,ticket_hash=null,expira=null,atualizado=now()
   where revisor=a and estado in ('analisando','pendente') and expira<=now() and (token is not null or tentativas>=2);
  if exists(select 1 from gestao_sala_interna.tramite_passo t join gestao_sala_interna.protocolos p on (p.id,p.versao)=(t.protocolo,t.versao) where p.estado='entregue' and t.revisor=a and t.expira>now()) then continue;end if;
  select t.protocolo,t.versao,t.ordem into r from gestao_sala_interna.tramite_passo t join gestao_sala_interna.protocolos p on (p.id,p.versao)=(t.protocolo,t.versao)
   where t.revisor=a and p.estado='entregue' and t.estado='pendente' and (t.expira is null or t.expira<=now())
   and not exists(select 1 from gestao_sala_interna.tramite_passo ant where (ant.protocolo,ant.versao)=(t.protocolo,t.versao) and ant.ordem<t.ordem and ant.estado<>'conforme')
   order by t.atualizado,p.numero limit 1 for update of t skip locked;
  if not found then continue;end if;
  segredo=encode(extensions.gen_random_bytes(32),'hex');
  update gestao_sala_interna.tramite_passo set ticket_hash=encode(sha256(convert_to(segredo,'UTF8')),'hex'),expira=now()+interval '4 minutes',tentativas=tentativas+1
   where (protocolo,versao,ordem)=(r.protocolo,r.versao,r.ordem);
  perform net.http_post(url:='https://kvdfnmwuxmpalsyuytwt.supabase.co/functions/v1/painel-producao',
   headers:=jsonb_build_object('Content-Type','application/json','x-tramite-ticket',segredo),body:=jsonb_build_object('id',r.protocolo),timeout_milliseconds:=145000);
 end loop;
end $$;
create function public.painel_tramite_assumir(p_id uuid,p_ticket text) returns jsonb language plpgsql security definer set search_path='' as $$
declare p gestao_sala_interna.protocolos%rowtype; r gestao_sala_interna.tramite_passo%rowtype; c gestao_sala_interna.cota%rowtype; t uuid:=gen_random_uuid();
begin
 select * into p from gestao_sala_interna.protocolos where id=p_id and estado='entregue' for update;
 if not found then return null;end if;
 select * into r from gestao_sala_interna.tramite_passo where protocolo=p_id and versao=p.versao and estado<>'conforme' order by ordem limit 1 for update;
 if not found or r.estado<>'pendente' or r.expira is null or r.expira<=now() or r.ticket_hash is distinct from encode(sha256(convert_to(coalesce(p_ticket,''),'UTF8')),'hex') then return null;end if;
 select * into c from gestao_sala_interna.cota where ativo and somente_promocional and vence_em>now()+interval '3 minutes' and saldo_verificado_usd-comprometido_usd>=0.18 limit 1 for update;
 if not found then
  update gestao_sala_interna.tramite_passo set estado='sem_cota',ticket_hash=null,expira=null,atualizado=now() where(protocolo,versao,ordem)=(p.id,p.versao,r.ordem);return '{"pausa":true}'::jsonb;
 end if;
 update gestao_sala_interna.cota set comprometido_usd=comprometido_usd+0.18 where ciclo=c.ciclo;
 insert into gestao_sala_interna.reservas(token,ciclo,valor) values(t,c.ciclo,0.18);
 update gestao_sala_interna.tramite_passo set estado='analisando',ticket_hash=null,token=t,atualizado=now() where (protocolo,versao,ordem)=(p.id,p.versao,r.ordem);
 return jsonb_build_object('id',p.id,'numero',p.numero,'versao',p.versao,'area',p.area,'revisor',r.revisor,'titulo',p.titulo,'pedido',p.pedido,
 'texto',e.texto,'fontes',e.fontes,'esclarecimento',case when r.resposta is not null then r.pergunta||chr(10)||r.resposta end,
 'pareceres',coalesce((select jsonb_agg(jsonb_build_object('revisor',a.revisor,'parecer',a.parecer) order by a.ordem) from gestao_sala_interna.tramite_passo a where (a.protocolo,a.versao)=(p.id,p.versao) and a.ordem<r.ordem),'[]'::jsonb),
 'vinculos',coalesce((select jsonb_agg(jsonb_build_object('numero',outro.numero,'area',outro.area,'titulo',outro.titulo,'relacao',v.descricao)) from gestao_sala_interna.tramite_vinculos v join gestao_sala_interna.protocolos outro on outro.id=case when v.principal=p.id then v.complementar else v.principal end where p.id in(v.principal,v.complementar)),'[]'::jsonb),
 'token',t,'org',c.organizacao,'projeto',c.projeto) from gestao_sala_interna.entregas e where(e.protocolo,e.versao)=(p.id,p.versao);
end $$;
create function public.painel_tramite_concluir(p_id uuid,p_token uuid,p_resultado text,p_parecer text,p_custo numeric,p_erro text) returns boolean language plpgsql security definer set search_path='' as $$
declare p gestao_sala_interna.protocolos%rowtype; r gestao_sala_interna.tramite_passo%rowtype; decisao text:=p_resultado; relato text:=btrim(p_parecer);
begin
 select * into p from gestao_sala_interna.protocolos where id=p_id for update;
 select * into r from gestao_sala_interna.tramite_passo where protocolo=p_id and token=p_token and estado='analisando' for update;
 if not found then return false;end if;
 if p_custo is not null then perform public.gestao_liquidar_credito(p_token,p_custo); end if;
 if p_erro is not null or p.estado<>'entregue' or p.versao<>r.versao then
  update gestao_sala_interna.tramite_passo set estado='pausado',parecer=left(coalesce(p_erro,'A versão mudou durante a conferência.'),500),atualizado=now(),token=null,expira=null where(protocolo,versao,ordem)=(p_id,r.versao,r.ordem);
  return true;
 end if;
 if decisao is null or decisao not in ('conforme','ajuste','duvida') or coalesce(length(relato),0) not between 1 and 6000 then raise exception 'Resultado da conferência inválido.';end if;
 -- Evitar um ciclo de revisões automáticas sem intervenção sobre a mesma proposta.
 if decisao='ajuste' and exists(select 1 from gestao_sala_interna.tramite_passo ant where ant.protocolo=p_id and ant.revisor=r.revisor and ant.versao=p.versao-1 and ant.estado='ajuste') and r.resposta is null then
  decisao='duvida';relato=left('O ajuste ainda exige orientação após a revisão. Como a área deve tratar o ponto a seguir? '||relato,6000);
 end if;
 update gestao_sala_interna.tramite_passo set estado=decisao,parecer=relato,pergunta=case when decisao='duvida' then relato else pergunta end,
 resposta=case when decisao='duvida' then null else resposta end,atualizado=now(),token=null,expira=null where (protocolo,versao,ordem)=(p.id,p.versao,r.ordem);
 insert into gestao_sala_interna.movimentos(protocolo,versao,tipo,detalhe) values(p.id,p.versao,'tramite_'||decisao,(select nome from gestao_sala_interna.orgaos where area=r.revisor)||' — '||relato);
 if decisao='ajuste' then
  update gestao_sala_interna.protocolos set estado='producao',versao=p.versao+1,fase='redigir',orientacao='Devolução de '||r.revisor||' sobre a versão '||p.versao||': '||relato,rascunho=null,erro=null,proxima=now(),tentativa=0,expira=null,token=null,ticket_hash=null,atualizado=now() where id=p.id;
 elsif decisao='conforme' and not exists(select 1 from gestao_sala_interna.tramite_passo where protocolo=p.id and versao=p.versao and estado<>'conforme') then
  insert into gestao_sala_interna.movimentos(protocolo,versao,tipo,detalhe) values(p.id,p.versao,'pronto_direcao','Conferências concluídas. A versão está disponível para decisão da Direção.');
 end if;
 return true;
end $$;

create function public.painel_tramite_responder(p_id uuid,p_versao int,p_texto text,p_revisor text,p_pergunta text) returns void language plpgsql security definer set search_path='' as $$
declare p gestao_sala_interna.protocolos%rowtype;
begin
 if coalesce(gestao_sala_interna.perfil(),'') not in ('diretor','integro_admin') then raise exception 'O esclarecimento cabe à Direção.';end if;
 if coalesce(length(btrim(p_texto)),0) not between 1 and 3000 then raise exception 'Escreva um esclarecimento de até 3.000 caracteres.';end if;
 select * into strict p from gestao_sala_interna.protocolos where id=p_id for update;
 if p.estado<>'entregue' or p.versao is distinct from p_versao then raise exception 'O protocolo mudou.';end if;
 update gestao_sala_interna.tramite_passo set estado='pendente',resposta=btrim(p_texto),atualizado=now(),tentativas=0 where protocolo=p_id and versao=p_versao and estado='duvida' and revisor=p_revisor and pergunta=p_pergunta;
 if not found then raise exception 'Esta dúvida já foi respondida ou mudou.';end if;
 insert into gestao_sala_interna.movimentos(protocolo,versao,tipo,detalhe,autor) values(p_id,p_versao,'tramite_resposta',p_revisor||' — '||btrim(p_texto),auth.uid());
end $$;
create function public.painel_tramite_retomar(p_id uuid,p_versao int,p_revisor text) returns void language plpgsql security definer set search_path='' as $$
declare p gestao_sala_interna.protocolos%rowtype;
begin
 if gestao_sala_interna.perfil() is null then raise exception 'Acesso restrito à gestão.';end if;
 select * into strict p from gestao_sala_interna.protocolos where id=p_id for update;
 if p.estado<>'entregue' or p.versao is distinct from p_versao then raise exception 'O protocolo mudou.';end if;
 update gestao_sala_interna.tramite_passo set estado='pendente',atualizado=now(),tentativas=0,parecer=null where protocolo=p_id and versao=p_versao and revisor=p_revisor and estado in ('pausado','sem_cota');
 if not found then raise exception 'Não há conferência pausada para retomar.';end if;
 insert into gestao_sala_interna.movimentos(protocolo,versao,tipo,detalhe,autor) values(p_id,p_versao,'tramite_retomado',p_revisor,auth.uid());
end $$;
revoke all on function gestao_sala_interna.rota(text),gestao_sala_interna.tramitar(uuid,int),gestao_sala_interna.tramitar_entrega(),gestao_sala_interna.tramite_status(gestao_sala_interna.protocolos),gestao_sala_interna.tramite_disparar(),public.painel_tramite_assumir(uuid,text),public.painel_tramite_concluir(uuid,uuid,text,text,numeric,text),public.painel_tramite_responder(uuid,int,text,text,text),public.painel_tramite_retomar(uuid,int,text) from public,anon,authenticated;
grant execute on function public.painel_tramite_assumir(uuid,text),public.painel_tramite_concluir(uuid,uuid,text,text,numeric,text) to service_role;
grant execute on function public.painel_tramite_responder(uuid,int,text,text,text),public.painel_tramite_retomar(uuid,int,text) to authenticated;
CREATE OR REPLACE FUNCTION gestao_sala_interna.validar_item()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare v_status text;
begin
  if tg_op='INSERT' then
    select status into v_status from public.gestao_reunioes where id=new.reuniao_id for share;
    if v_status is distinct from 'aberta' then raise exception 'A reunião precisa estar aberta.' using errcode='23514'; end if;
    if new.tipo='tarefa' and new.status is distinct from 'pendente' then raise exception 'A tarefa deve iniciar pendente.' using errcode='23514'; end if;
  else
    if old.tipo<>'tarefa' then raise exception 'Registro da ata preservado.' using errcode='23514'; end if;
    if new.resultado is distinct from old.resultado then
      new.resultado_em = case when new.resultado is not null then clock_timestamp() end;
    end if;
    if current_user='authenticated' then
      if old.responsavel in ('financas','tecnologia','qualidade','juridico','secretaria_geral','pedagogico') and (new.status is distinct from old.status or new.resultado is distinct from old.resultado) then
        raise exception 'A execução do coordenador está protegida.' using errcode='23514';
      end if;
      if new.resultado is distinct from old.resultado then new.autor_resultado=case when new.resultado is null then null else 'gestao' end; end if;
    end if;
  end if;
  return new;
end $function$;

CREATE OR REPLACE FUNCTION public.gestao_solicitar_parecer(p_reuniao uuid, p_agente text, p_pedido text, p_chave uuid, p_prazo date DEFAULT NULL::date)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare v_id uuid;
begin
  if p_agente not in ('financas','tecnologia','qualidade','juridico','secretaria_geral','pedagogico') or p_agente is null or p_chave is null then raise exception 'Pedido de coordenação inválido.' using errcode='22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_chave::text,0));
  select id into v_id from public.gestao_reuniao_itens where id=p_chave and reuniao_id=p_reuniao and tipo='tarefa' and texto=p_pedido and responsavel=p_agente and created_by=auth.uid();
  if found then return v_id; end if;
  insert into public.gestao_reuniao_itens(id,reuniao_id,tipo,texto,responsavel,status,prazo)
    values(p_chave,p_reuniao,'tarefa',p_pedido,p_agente,'pendente',p_prazo) returning id into v_id;
  return v_id;
end $function$;

CREATE OR REPLACE FUNCTION public.gestao_assumir_tarefa(p_tarefa uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare v_token uuid:=gen_random_uuid();
begin
  update public.gestao_reuniao_itens set status='em_andamento'
    where id=p_tarefa and tipo='tarefa' and responsavel in ('financas','tecnologia','qualidade','juridico','secretaria_geral','pedagogico') and status='pendente';
  if not found then return null; end if;
  insert into gestao_sala_interna.execucoes(tarefa_id,token) values(p_tarefa,v_token);
  return v_token;
end $function$;

CREATE OR REPLACE FUNCTION gestao_sala_interna.disparar()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare p record; segredo text; a text;
begin
 foreach a in array array['financas','tecnologia','qualidade','juridico','secretaria_geral','pedagogico'] loop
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
end $function$;

CREATE OR REPLACE FUNCTION gestao_sala_interna.comentarios_disparar()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare a text; mid bigint; segredo text;
begin
 foreach a in array array['financas','tecnologia','qualidade','juridico','secretaria_geral','pedagogico'] loop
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
end $function$;

CREATE OR REPLACE FUNCTION public.gestao_enviar_pdf(p_id uuid, p_reuniao uuid, p_nome text, p_arquivo text, p_trecho text, p_texto text, p_destino text)
 RETURNS TABLE(tarefa_id uuid, agente text)
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare destinatario text;
begin
  if p_destino is null or p_destino not in ('record','finance','tech','both','todos','financas','tecnologia','juridico','qualidade','secretaria_geral','pedagogico') then raise exception 'Destinatário inválido.'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_id::text,0));
  if not exists(select 1 from public.gestao_reuniao_pdfs d where d.id=p_id and d.reuniao_id=p_reuniao and d.created_by=auth.uid()) then
    insert into public.gestao_reuniao_pdfs(id,reuniao_id,nome,pdf_base64,trecho) values(p_id,p_reuniao,p_nome,p_arquivo,p_trecho);
    if p_destino='record' then
      insert into public.gestao_reuniao_itens(reuniao_id,tipo,texto,anexo_id) values(p_reuniao,'mensagem',p_texto,p_id);
    else
      for destinatario in select unnest(case p_destino when 'finance' then array['financas'] when 'tech' then array['tecnologia'] when 'both' then array['financas','tecnologia'] when 'todos' then array['financas','tecnologia','qualidade','juridico','secretaria_geral','pedagogico'] else array[p_destino] end) loop
        insert into public.gestao_reuniao_itens(reuniao_id,tipo,texto,responsavel,status,anexo_id) values(p_reuniao,'tarefa',p_texto,destinatario,'pendente',p_id);
      end loop;
    end if;
  end if;
  return query select i.id,i.responsavel from public.gestao_reuniao_itens i where i.reuniao_id=p_reuniao and i.anexo_id=p_id and i.tipo='tarefa' order by i.responsavel;
end $function$;

CREATE OR REPLACE FUNCTION gestao_sala_interna.emitir_despacho(m gestao_sala_interna.movimentos)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
 values(m.id,p.id,m.versao,m.tipo,titulo,corpo,setor,case when setor='direcao' then 'INTDR9P3C' else (select o.assinatura from gestao_sala_interna.orgaos o where o.area=setor) end,nome,m.criado)
 on conflict(movimento) do nothing;
end $function$;

CREATE OR REPLACE FUNCTION public.painel_acao(p_id uuid, p_versao integer, p_estado text, p_acao text, p_texto text DEFAULT ''::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare p gestao_sala_interna.protocolos%rowtype; papel text:=gestao_sala_interna.perfil();
begin
 if papel is null then raise exception 'Acesso restrito à gestão.'; end if;
 if p_acao in ('aceito','recusado','conselho','revisao') and papel not in ('diretor','integro_admin') then raise exception 'A decisão cabe à direção.'; end if;
 if p_acao not in ('comentario','aceito','recusado','conselho','revisao','retomar') or p_acao is null or length(coalesce(p_texto,''))>3000 then raise exception 'Ação inválida.'; end if;
 if p_acao in ('comentario','revisao') and btrim(coalesce(p_texto,''))='' then raise exception 'Escreva seu comentário ou pedido de ajuste.'; end if;
 select * into strict p from gestao_sala_interna.protocolos where id=p_id for update;
 if p.versao is distinct from p_versao or p.estado is distinct from p_estado then raise exception 'O protocolo mudou. Atualize para decidir sobre a versão atual.'; end if;
 if p_acao in ('aceito','recusado','conselho','revisao') and exists (
 select 1 from gestao_sala_interna.tramite_passo t where t.protocolo=p.id and t.versao=p.versao and t.estado<>'conforme') then
 raise exception 'Esta versão ainda depende de conferência antes da decisão da Direção.';end if;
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
end $function$;

CREATE OR REPLACE FUNCTION public.painel_resumo()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if gestao_sala_interna.perfil() is null then raise exception 'Acesso restrito.'; end if;
 return jsonb_build_object('agora',now(),'cota',(select jsonb_build_object('limite',saldo_verificado_usd,'usado',coalesce((select sum(valor) from gestao_sala_interna.reservas where ciclo=c.ciclo and liquidada),0),'reserva',coalesce((select sum(valor) from gestao_sala_interna.reservas where ciclo=c.ciclo and not liquidada),0),'vence',vence_em) from gestao_sala_interna.cota c where ativo order by vence_em desc limit 1),
 'protocolos',coalesce((select jsonb_agg(to_jsonb(t) order by t.numero desc) from (select id,numero,area,titulo,versao,estado,fase,criado,atualizado,erro,(select max(j.movimento)::text||':'||string_agg(j.estado,',' order by j.movimento) from gestao_sala_interna.atendimento j join gestao_sala_interna.movimentos m on m.id=j.movimento where m.protocolo=protocolos.id) comentarios_chave,gestao_sala_interna.tramite_status(protocolos) tramite,token is not null and expira>now() executando from gestao_sala_interna.protocolos) t),'[]'),
 'comentarios',coalesce((select jsonb_agg(jsonb_build_object('area',p.area,'numero',p.numero,'estado',j.estado,'id',p.id)) from gestao_sala_interna.atendimento j join gestao_sala_interna.movimentos m on m.id=j.movimento join gestao_sala_interna.protocolos p on p.id=m.protocolo where j.estado<>'respondido'),'[]'),
 'sala',coalesce((select jsonb_agg(jsonb_build_object('area',i.responsavel,'fase',e.etapa,'titulo',left(i.texto,110))) from gestao_sala_interna.execucoes e join public.gestao_reuniao_itens i on i.id=e.tarefa_id where e.inicio>now()-interval '3 minutes' and i.status='em_andamento'),'[]'),
 'atividade',coalesce((select jsonb_agg(to_jsonb(ev) order by ev.id desc) from (select m.id,p.id protocolo,p.numero,p.titulo,m.tipo,m.versao,m.criado from gestao_sala_interna.movimentos m join gestao_sala_interna.protocolos p on m.protocolo=p.id order by m.id desc limit 6) ev),'[]'),
 'producao',(select jsonb_agg(jsonb_build_object('area',a,'respostas',(select count(*) from public.gestao_reuniao_itens where responsavel=a and autor_resultado=a and resultado not like 'Protocolo % entregue no Painel.%' and resultado_em>=now()-interval '30 days')+(select count(*) from gestao_sala_interna.atendimento j join gestao_sala_interna.movimentos m on m.id=j.movimento join gestao_sala_interna.protocolos p on p.id=m.protocolo where p.area=a and j.fim>=now()-interval '30 days'), 'pareceres',(select count(*) from gestao_sala_interna.tramite_passo rev where rev.revisor=a and rev.estado in ('conforme','ajuste') and rev.atualizado>=now()-interval '30 days'),'propostas',(select count(*) from gestao_sala_interna.entregas e join gestao_sala_interna.protocolos p on p.id=e.protocolo where p.area=a and e.versao=1 and e.criado>=now()-interval '30 days'),'revisoes',(select count(*) from gestao_sala_interna.entregas e join gestao_sala_interna.protocolos p on p.id=e.protocolo where p.area=a and e.versao>1 and e.criado>=now()-interval '30 days'))) from unnest(array['financas','tecnologia','qualidade','juridico','secretaria_geral','pedagogico']) a));
end $function$;

CREATE OR REPLACE FUNCTION public.painel_detalhe(p_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if gestao_sala_interna.perfil() is null then raise exception 'Acesso restrito.'; end if;
 return (select jsonb_build_object('tramite',gestao_sala_interna.tramite_status(p),
 'pareceres',coalesce((select jsonb_agg(jsonb_build_object('versao',t.versao,'ordem',t.ordem,'revisor',t.revisor,'estado',t.estado,'parecer',t.parecer,'pergunta',t.pergunta,'resposta',t.resposta,'atualizado',t.atualizado) order by t.versao desc,t.ordem) from gestao_sala_interna.tramite_passo t where t.protocolo=p.id),'[]'),
 'vinculos',coalesce((select jsonb_agg(jsonb_build_object('id',outro.id,'numero',outro.numero,'area',outro.area,'titulo',outro.titulo,'relacao',v.descricao) order by outro.numero) from gestao_sala_interna.tramite_vinculos v join gestao_sala_interna.protocolos outro on outro.id=case when v.principal=p.id then v.complementar else v.principal end where p.id in (v.principal,v.complementar)),'[]'),
 'pedido',p.pedido,'tema',p.tema,'reuniao',p.reuniao,'plano',p.plano,'rascunho',p.rascunho,'pesquisa',p.pesquisa,'fontes',p.fontes,
 'entregas',coalesce((select jsonb_agg(jsonb_build_object('versao',e.versao,'criado',e.criado,'texto',e.texto,'modelo',e.modelo,'fontes',e.fontes) order by e.versao desc) from gestao_sala_interna.entregas e where e.protocolo=p.id),'[]'),
 'conversa',coalesce((select jsonb_agg(jsonb_build_object('id',m.id,'versao',m.versao,'comentario',m.detalhe,'recebido',m.criado,'autor',au.full_name,'estado',j.estado,'lido',j.lido,'analisando',j.analise,'escrevendo',j.escrita,'respondido',j.fim,'resposta',j.resposta,'revisao',j.versao_entrega,'ajuste',j.ajuste is not null,'erro',j.erro) order by m.id desc) from gestao_sala_interna.movimentos m join gestao_sala_interna.atendimento j on j.movimento=m.id left join public.profiles au on au.id=m.autor where m.protocolo=p.id),'[]'),
 'historico',coalesce((select jsonb_agg(jsonb_build_object('tipo',m.tipo,'versao',m.versao,'detalhe',m.detalhe,'criado',m.criado,'autor',a.full_name) order by m.id desc) from gestao_sala_interna.movimentos m left join public.profiles a on a.id=m.autor where m.protocolo=p.id),'[]'))
 from gestao_sala_interna.protocolos p where id=p_id);
end $function$;

create or replace function gestao_sala_interna.registrar_propostas(p_tarefa uuid,p_docs jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare i public.gestao_reuniao_itens%rowtype; d jsonb; p gestao_sala_interna.protocolos%rowtype;
 setor text; titulo_doc text; corpo text; grupo text; grupos jsonb:='{}'; principal uuid; recibos jsonb:='[]'; novo_id uuid;
begin
 select * into strict i from public.gestao_reuniao_itens where id=p_tarefa and tipo='tarefa' and responsavel in(select area from gestao_sala_interna.orgaos) for update;
 if i.protocolos_abertos<>'[]'::jsonb then return i.protocolos_abertos;end if;
 if jsonb_typeof(p_docs) is distinct from 'array' or jsonb_array_length(p_docs) not between 1 and 12 then raise exception 'Lote de propostas inválido.';end if;
 perform pg_advisory_xact_lock(hashtextextended(i.reuniao_id::text,0));
 for d in select value from jsonb_array_elements(p_docs) loop
  titulo_doc=btrim(d->>'titulo');corpo=btrim(d->>'texto');setor=coalesce(nullif(btrim(d->>'area'),''),i.responsavel);
  grupo=nullif(btrim(d->>'grupo'),'');
  if length(grupo)>80 or coalesce(length(titulo_doc),0) not between 1 and 160 or not exists(select 1 from gestao_sala_interna.orgaos where area=setor) then raise exception 'Área, título ou grupo inválido.';end if;
  if nullif(d->>'existente','') is not null then
   select * into strict p from gestao_sala_interna.protocolos x where x.reuniao=i.reuniao_id and x.area=setor and x.id=(d->>'existente')::uuid;
  else
   select * into p from gestao_sala_interna.protocolos x where x.reuniao=i.reuniao_id and x.area=setor and lower(x.titulo)=lower(titulo_doc) order by x.numero limit 1;
   if not found then
    if coalesce(length(corpo),0) not between 1 and 24000 then raise exception 'Proposta vazia ou muito longa.';end if;
    novo_id=gen_random_uuid();
    insert into gestao_sala_interna.protocolos(id,numero,area,titulo,pedido,tema,reuniao,autor,estado,fase) overriding system value
     values(novo_id,(d->>'numero')::bigint,setor,titulo_doc,left(corpo,7000),'',i.reuniao_id,i.created_by,
       case when setor=i.responsavel then 'entregue' else 'producao' end,case when setor=i.responsavel then 'finalizado' else 'planejar' end) returning * into p;
    insert into gestao_sala_interna.movimentos(protocolo,versao,tipo,detalhe) values(p.id,1,'aberto','Encaminhamento da área '||i.responsavel||' na sala de reunião para '||setor||'.');
    if setor=i.responsavel then
     if left(coalesce(d->>'pdf',''),6)<>'JVBERi' then raise exception 'Proposta sem PDF institucional.';end if;
     insert into gestao_sala_interna.entregas(protocolo,versao,texto,fontes,pdf,modelo) values(p.id,1,corpo,'[]',d->>'pdf','balanco-1');
     insert into gestao_sala_interna.movimentos(protocolo,versao,tipo,detalhe) values(p.id,1,'entregue','Versão em PDF protocolada para tramitação.');
    end if;
   end if;
  end if;
  if grupo is not null then
   principal=(grupos->>grupo)::uuid;
   if principal is null then grupos=grupos||jsonb_build_object(grupo,p.id);
   elsif principal<>p.id then
    insert into gestao_sala_interna.tramite_vinculos(principal,complementar,descricao) values(principal,p.id,'Entregas complementares do mesmo encaminhamento em reunião.') on conflict do nothing;
   end if;
  end if;
  if not recibos @> jsonb_build_array(jsonb_build_object('id',p.id)) then
   recibos=recibos||jsonb_build_array(jsonb_build_object('id',p.id,'numero',p.numero,'titulo',p.titulo,'area',p.area,'estado',p.estado));end if;
 end loop;
 update public.gestao_reuniao_itens set protocolos_abertos=recibos where id=p_tarefa;
 return recibos;
end $$;

select cron.schedule('gestao-painel-tramitacao','* * * * *','select gestao_sala_interna.tramite_disparar()');
notify pgrst,'reload schema';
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
 'anterior',(select e.texto from gestao_sala_interna.entregas e where protocolo=p_id order by versao desc limit 1),'token',t,'org',c.organizacao,'projeto',c.projeto);
end $function$;
