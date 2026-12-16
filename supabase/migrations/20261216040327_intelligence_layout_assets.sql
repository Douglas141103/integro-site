-- Separate page images from lists and thread payloads. Only the owning session can fetch one.
create table inteligence.layout_assets(
 id uuid primary key,
 owner_id uuid not null references inteligence.accounts(id) on delete cascade,
 pages jsonb not null check (jsonb_typeof(pages)='array' and jsonb_array_length(pages) between 1 and 16 and octet_length(pages::text)<=1840000)
);
create index layout_assets_owner on inteligence.layout_assets(owner_id);
alter table inteligence.layout_assets enable row level security;
revoke all on inteligence.layout_assets from public,anon,authenticated;

create or replace function public.intelligence_layout(cmd text,p jsonb) returns jsonb
 language plpgsql security definer set search_path='' as $$
declare uid uuid; asset uuid; result jsonb;
begin
 select owner_id into uid from inteligence.sessions where token=p->>'token' and expires>now();
 if uid is null then return '{"err":"session"}';end if;
 if cmd='load' then
  select jsonb_build_object('pages',pages) into result from inteligence.layout_assets where id=(p->>'ref')::uuid and owner_id=uid;
  return coalesce(result,'{"err":"missing"}');
 end if;
 if cmd<>'modelput' then return '{"err":"input"}'; end if;
 perform 1 from inteligence.accounts where id=uid for update;
 asset:=(p#>>'{data,visual,ref}')::uuid;
 if p?'pages' then
  if asset is null or jsonb_array_length(p->'pages') is distinct from jsonb_array_length(p#>'{data,visual,pages}') then return '{"err":"input"}';end if;
 elsif asset is not null and not exists(select from inteligence.layout_assets where id=asset and owner_id=uid) then return '{"err":"missing"}';
 end if;
 result:=inteligence.core('modelput',p-'pages');
 if result?'err' then return result;end if;
 if p?'pages' then
  insert into inteligence.layout_assets(id,owner_id,pages) values(asset,uid,p->'pages');
 end if;
 return result;
end;$$;
revoke all on function public.intelligence_layout(text,jsonb) from public,anon,authenticated;
grant execute on function public.intelligence_layout(text,jsonb) to service_role;

-- A snapshot is kept as long as a saved template or a generated document references it.
create function inteligence.release_layout() returns trigger language plpgsql security definer set search_path='' as $$
declare ref text;
begin
 if tg_table_name='models' then ref:=old.data#>>'{visual,ref}';
 else ref:=old.teaching#>>'{visual,ref}'; end if;
 if ref is not null then
  delete from inteligence.layout_assets a where a.id=ref::uuid
   and not exists(select from inteligence.models m where m.owner_id=a.owner_id and m.data#>>'{visual,ref}'=ref)
   and not exists(select from inteligence.turns t join inteligence.threads h on h.id=t.thread_id where h.owner_id=a.owner_id and t.teaching#>>'{visual,ref}'=ref);
 end if;
 return null;
end;$$;
revoke all on function inteligence.release_layout() from public,anon,authenticated;
create trigger layout_model_cleanup after delete or update of data on inteligence.models for each row execute function inteligence.release_layout();
create trigger layout_turn_cleanup after delete or update of teaching on inteligence.turns for each row execute function inteligence.release_layout();

-- Bill only successful analyses on the existing meter, without creating a chat thread.
do $$
declare src text:=pg_get_functiondef('inteligence.core(text,jsonb)'::regprocedure);
 old_clause text:=E'if uid is not null then\n    if tid is null then insert into inteligence.threads';
begin
 if strpos(src,old_clause)=0 then raise exception 'unexpected core function';end if;
 execute replace(src,old_clause,replace(old_clause,'uid is not null','uid is not null and (p->>''layoutAnalysis'') is distinct from ''true'''));
end;$$;
