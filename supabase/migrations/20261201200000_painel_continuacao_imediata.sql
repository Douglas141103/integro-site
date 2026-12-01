-- The event path and the minute-based recovery path share the same lease and area lock.
create function gestao_sala_interna.despachar_producao_area(p_area text,p_recuperar boolean)
returns void language plpgsql security definer set search_path='' as $$
declare alvo uuid; segredo text;
begin
 if not pg_try_advisory_xact_lock(hashtextextended('painel-'||p_area,0)) then return; end if;
 if p_recuperar then
  update gestao_sala_interna.protocolos set estado='pausado',erro='Execução interrompida. Confira a etapa antes de retomar.',token=null,ticket_hash=null,expira=null,atualizado=now()
   where area=p_area and estado='producao' and expira<=now() and (token is not null or tentativa>=2);
 end if;
 if exists(select 1 from gestao_sala_interna.protocolos where area=p_area and estado='producao' and expira>now()) then return; end if;
 select id into alvo from gestao_sala_interna.protocolos where area=p_area and estado='producao' and proxima<=now()
  and (expira is null or (p_recuperar and expira<=now() and token is null and tentativa<2))
  order by proxima,numero limit 1 for update skip locked;
 if not found then return; end if;
 segredo=encode(extensions.gen_random_bytes(32),'hex');
 update gestao_sala_interna.protocolos set ticket_hash=encode(sha256(convert_to(segredo,'UTF8')),'hex'),expira=now()+interval '4 minutes',tentativa=tentativa+1 where id=alvo;
 perform net.http_post(url:='https://kvdfnmwuxmpalsyuytwt.supabase.co/functions/v1/painel-producao',
  headers:=jsonb_build_object('Content-Type','application/json','x-painel-ticket',segredo),body:=jsonb_build_object('id',alvo),timeout_milliseconds:=145000);
end $$;

create function gestao_sala_interna.despachar_tramite_area(p_area text,p_recuperar boolean)
returns void language plpgsql security definer set search_path='' as $$
declare alvo record; segredo text;
begin
 if not pg_try_advisory_xact_lock(hashtextextended('tramite-'||p_area,0)) then return; end if;
 if p_recuperar then
  update gestao_sala_interna.tramite_passo set estado='pausado',parecer='A conferência foi interrompida. Retome para tentar novamente.',token=null,ticket_hash=null,expira=null,atualizado=now()
   where (case when estado in ('duvida','respondendo') then destinatario else revisor end)=p_area
   and estado in ('analisando','pendente','duvida','respondendo') and expira<=now() and (token is not null or tentativas>=2);
 end if;
 if exists(select 1 from gestao_sala_interna.tramite_passo t join gestao_sala_interna.protocolos p on (p.id,p.versao)=(t.protocolo,t.versao)
  where p.estado='entregue' and (case when t.estado in ('duvida','respondendo') then t.destinatario else t.revisor end)=p_area and t.expira>now()) then return; end if;
 select t.protocolo,t.versao,t.ordem into alvo from gestao_sala_interna.tramite_passo t join gestao_sala_interna.protocolos p on (p.id,p.versao)=(t.protocolo,t.versao)
 where p.estado='entregue' and t.estado in ('pendente','duvida')
 and (case when t.estado='duvida' then t.destinatario else t.revisor end)=p_area
 and (t.expira is null or (p_recuperar and t.expira<=now() and t.token is null and t.tentativas<2))
 and not exists(select 1 from gestao_sala_interna.tramite_passo ant where (ant.protocolo,ant.versao)=(t.protocolo,t.versao) and ant.ordem<t.ordem and ant.estado<>'conforme')
 order by t.atualizado,p.numero limit 1 for update of t skip locked;
 if not found then return; end if;
 segredo=encode(extensions.gen_random_bytes(32),'hex');
 update gestao_sala_interna.tramite_passo set ticket_hash=encode(sha256(convert_to(segredo,'UTF8')),'hex'),expira=now()+interval '4 minutes',tentativas=tentativas+1
 where (protocolo,versao,ordem)=(alvo.protocolo,alvo.versao,alvo.ordem);
 perform net.http_post(url:='https://kvdfnmwuxmpalsyuytwt.supabase.co/functions/v1/painel-producao',
  headers:=jsonb_build_object('Content-Type','application/json','x-tramite-ticket',segredo),body:=jsonb_build_object('id',alvo.protocolo),timeout_milliseconds:=145000);
end $$;

create or replace function gestao_sala_interna.disparar() returns void language plpgsql security definer set search_path='' as $$
declare a text;
begin
 for a in select area from gestao_sala_interna.orgaos order by area loop
  perform gestao_sala_interna.despachar_producao_area(a,true);
 end loop;
end $$;
create or replace function gestao_sala_interna.tramite_disparar() returns void language plpgsql security definer set search_path='' as $$
declare a text;
begin
 for a in select area from gestao_sala_interna.orgaos order by area loop
  perform gestao_sala_interna.despachar_tramite_area(a,true);
 end loop;
end $$;

-- A dispatch error rolls back only the enqueue attempt. The checkpoint remains available to cron.
create function gestao_sala_interna.continuar_protocolo() returns trigger language plpgsql security definer set search_path='' as $$
declare setor text;
begin
 if new.estado='producao' then
  perform gestao_sala_interna.despachar_producao_area(new.area,false);
 elsif new.estado='entregue' then
  select case when estado='duvida' then destinatario else revisor end into setor
   from gestao_sala_interna.tramite_passo where protocolo=new.id and versao=new.versao and estado<>'conforme' order by ordem limit 1;
  if setor is not null and setor<>'direcao' then perform gestao_sala_interna.despachar_tramite_area(setor,false); end if;
 end if;
 return null;
exception when others then
 raise warning 'Falha ao acionar continuação do protocolo %, SQLSTATE %',new.numero,SQLSTATE;
 return null;
end $$;

create function gestao_sala_interna.continuar_tramite() returns trigger language plpgsql security definer set search_path='' as $$
declare setor text;
begin
 if new.estado='conforme' then
  select case when estado='duvida' then destinatario else revisor end into setor from gestao_sala_interna.tramite_passo
   where protocolo=new.protocolo and versao=new.versao and ordem>new.ordem and estado<>'conforme' order by ordem limit 1;
 else
  setor=case when new.estado='duvida' then new.destinatario else new.revisor end;
 end if;
 if setor is not null and setor<>'direcao' then perform gestao_sala_interna.despachar_tramite_area(setor,false); end if;
 return null;
exception when others then
 raise warning 'Falha ao acionar continuação da conferência %, SQLSTATE %',new.protocolo,SQLSTATE;
 return null;
end $$;

create trigger zz_continuar_protocolo after insert or update of estado,token,proxima on gestao_sala_interna.protocolos
 for each row when (new.expira is null and new.token is null and new.estado in ('producao','entregue'))
 execute function gestao_sala_interna.continuar_protocolo();
create trigger zz_continuar_tramite after insert or update of estado,token on gestao_sala_interna.tramite_passo
 for each row when (new.expira is null and new.token is null and new.estado in ('pendente','duvida','conforme'))
 execute function gestao_sala_interna.continuar_tramite();

revoke all on function gestao_sala_interna.despachar_producao_area(text,boolean),gestao_sala_interna.despachar_tramite_area(text,boolean),
 gestao_sala_interna.continuar_protocolo(),gestao_sala_interna.continuar_tramite() from public,anon,authenticated,service_role;
