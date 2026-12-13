-- Settings are scoped to live seats. No audio, transcripts or document contents are stored.
create table private.online_interpreters (
  lesson uuid primary key references private.online_lessons(id) on delete cascade,
  host uuid not null references private.online_call_members(id) on delete cascade,
  epoch uuid not null unique default gen_random_uuid(),
  mode text not null check(mode in ('voice','full')),
  lang text not null
);
create table private.online_listeners (
  member uuid primary key references private.online_call_members(id) on delete cascade,
  epoch uuid not null references private.online_interpreters(epoch) on delete cascade,
  lang text not null
);
create table api_medicao.traducao (
  ticket uuid primary key default gen_random_uuid(),
  lesson uuid not null, member uuid not null, epoch uuid not null, lang text not null,
  tipo text not null check(tipo in ('voice','text','board')),
  inicio timestamptz not null default clock_timestamp(),
  estado text not null default 'pending' check(estado in ('pending','live','done','failed')),
  ligado timestamptz, ultimo timestamptz, entrada integer, cache integer, saida integer,
  valor_min numeric not null default 0.034,
  valor_texto numeric generated always as
    (((entrada-cache)*0.40 + cache*0.10 + saida*1.60)/1000000) stored
);
create index traducao_membro on api_medicao.traducao(member,inicio);
create index traducao_periodo on api_medicao.traducao(inicio);
alter table private.online_interpreters enable row level security;
alter table private.online_listeners enable row level security;
alter table api_medicao.traducao enable row level security;
revoke all on private.online_interpreters, private.online_listeners, api_medicao.traducao from public, anon, authenticated;

create function private.interpret_settings(lid uuid) returns jsonb
language sql stable set search_path='' as $$
 select jsonb_build_object('host',h.host,'epoch',h.epoch,'mode',h.mode,'lang',h.lang,
 'choices',coalesce((select jsonb_object_agg(l.member,l.lang) from private.online_listeners l where l.epoch=h.epoch),'{}'::jsonb))
 from private.online_interpreters h where h.lesson=lid
$$;
revoke all on function private.interpret_settings(uuid) from public, anon, authenticated;

-- Executed only inside online_call, after profile, classroom, device and time checks.
create function private.interpret_set(m private.online_call_members, d jsonb) returns jsonb
language plpgsql set search_path='' as $$
declare h private.online_interpreters; lang text:=coalesce(d->>'language',''); op text:=d->>'operation';
begin
 select * into h from private.online_interpreters where lesson=m.lesson_id;
 if m.protocol<4 then raise exception 'Atualize a página da aula.'; end if;
 if lang<>'' and lang not in ('pt','en','de','es','fr','it','ja','ko','zh','hi','ru','vi','id') then raise exception 'Idioma inválido.'; end if;
 if op in ('voice','full','off') then
  if not m.is_teacher then raise exception 'Somente o professor pode liberar a tradução.'; end if;
  if op<>'off' and h.host is not null and h.host<>m.id then raise exception 'Use o aparelho que liberou a tradução.'; end if;
  if h.epoch is distinct from (d->>'epoch')::uuid then raise exception 'A configuração mudou. Abra a tradução novamente.'; end if;
  if op<>'off' and lang='' then raise exception 'Selecione o idioma da aula.'; end if;
  delete from private.online_interpreters where lesson=m.lesson_id;
  if op<>'off' then
   insert into private.online_interpreters(lesson,host,mode,lang) values(m.lesson_id,m.id,op,lang);
  end if;
 elsif op='listen' then
  if m.is_teacher or h.host is null or h.epoch is distinct from (d->>'epoch')::uuid then raise exception 'Aguarde a liberação do professor.'; end if;
  delete from private.online_listeners where member=m.id;
  if lang<>'' and lang<>h.lang then
    insert into private.online_listeners(member,epoch,lang) values(m.id,h.epoch,lang);
  end if;
 else raise exception 'Escolha inválida.'; end if;
 return jsonb_build_object('translation',private.interpret_settings(m.lesson_id));
end $$;
revoke all on function private.interpret_set(private.online_call_members,jsonb) from public, anon, authenticated;

-- Extend the existing authenticated poll without replacing another deployment's unrelated changes.
do $extend$
declare src text:=pg_get_functiondef('private.online_call(text,jsonb)'::regprocedure);
begin
 if strpos(src,'if p_action=''moderate'' then')=0 or strpos(src,'''coordinator_id'',coordinator)')=0
   or strpos(src,'''micBlocked'',m.mic_blocked)')=0 then raise exception 'Revisar protocolo da sala'; end if;
 src:=replace(src,'if p_action=''moderate'' then',
   'if p_action=''interpret'' then return private.interpret_set(member,p_data); elsif p_action=''moderate'' then');
 src:=replace(src,'''coordinator_id'',coordinator)','''coordinator_id'',coordinator,''translation'',private.interpret_settings(lid))');
 src:=replace(src,'''micBlocked'',m.mic_blocked)','''micBlocked'',m.mic_blocked,''protocol'',m.protocol)');
 execute src;
end $extend$;

-- One reservation per source and requested target. Called only by the authenticated edge handler.
create function public.online_translate_open(p_user uuid,p_lesson uuid,p_member uuid,p_client uuid,p_epoch uuid,p_lang text,p_kind text)
returns uuid language plpgsql security definer set search_path='' as $$
declare m private.online_call_members; h private.online_interpreters; k uuid; target text;
begin
 perform 1 from private.online_lessons l join private.online_classes c on c.id=l.class_id
  where l.id=p_lesson and l.status='live' and l.ends_at+interval '30 minutes'>now() and c.active for update of l;
 if not found then return null; end if;
 select * into h from private.online_interpreters where lesson=p_lesson and epoch=p_epoch;
 if not found or not exists(select 1 from private.online_call_members a join public.profiles p on a.user_id=p.id
  where a.id=h.host and a.is_teacher and a.seen_at>now()-interval '45 seconds' and p.active) then return null; end if;
 select * into m from private.online_call_members where lesson_id=p_lesson and id=p_member and user_id=p_user
  and client_id=p_client and protocol>=4 and seen_at>now()-interval '45 seconds';
 if not found or not exists(select 1 from public.profiles where id=p_user and active) then return null; end if;
 if m.is_teacher then
   if h.host<>m.id then return null; end if;
   target:=h.lang;
 else
   select lang into target from private.online_listeners where member=m.id and epoch=p_epoch;
   if target is null then return null; end if;
 end if;
 if p_kind='voice' then
   if m.mic_blocked or (not m.is_teacher and p_lang is distinct from h.lang) or
     (m.is_teacher and not exists(select 1 from private.online_listeners where epoch=p_epoch and lang=p_lang)) then return null; end if;
   if exists(select 1 from api_medicao.traducao where member=m.id and tipo='voice' and lang=p_lang and epoch=p_epoch
      and ((estado='pending' and inicio>now()-interval '35 seconds') or (estado='live' and ultimo>now()-interval '35 seconds'))) then
     raise exception 'busy'; end if;
 elsif p_kind not in ('text','board') or h.mode<>'full' or p_lang is distinct from target then return null;
 end if;
 if (select count(*) from api_medicao.traducao where member=m.id and inicio>now()-interval '1 minute' and tipo=p_kind)
    >=(case p_kind when 'board' then 6 when 'voice' then 18 else 32 end) then raise exception 'rate'; end if;
 insert into api_medicao.traducao(lesson,member,epoch,lang,tipo) values(p_lesson,m.id,p_epoch,p_lang,p_kind) returning ticket into k;
 return k;
end $$;
create function public.online_translate_result(p_ticket uuid,p_ok boolean,p_input integer,p_cache integer,p_output integer)
returns boolean language plpgsql security definer set search_path='' as $$
declare t api_medicao.traducao;
begin
 update api_medicao.traducao set
   estado=case when not p_ok then 'failed' when tipo='voice' then 'live' else 'done' end,
   ligado=case when p_ok and tipo='voice' then now() end,ultimo=now(),
   entrada=p_input,cache=p_cache,saida=p_output where ticket=p_ticket and estado='pending' returning * into t;
 if not found then return false; end if;
 perform public.registrar_chamada_ia(case t.tipo when 'voice' then 'traducao_voz' when 'board' then 'traducao_quadro' else 'traducao_texto' end,
  p_ok,(p_input+p_output)::bigint,t.inicio);
 return exists(select 1 from private.online_interpreters where epoch=t.epoch);
end $$;
revoke all on function public.online_translate_open(uuid,uuid,uuid,uuid,uuid,text,text), public.online_translate_result(uuid,boolean,integer,integer,integer) from public,anon,authenticated;
grant execute on function public.online_translate_open(uuid,uuid,uuid,uuid,uuid,text,text), public.online_translate_result(uuid,boolean,integer,integer,integer) to service_role;

-- Server time only. An interrupted call stops accruing at the last heartbeat.
create function public.online_translate_tick(p_ticket uuid,p_client uuid,p_stop boolean)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 update api_medicao.traducao t set ultimo=clock_timestamp(), estado=case when p_stop then 'done' else 'live' end
 from private.online_call_members m where t.ticket=p_ticket and t.member=m.id and m.user_id=auth.uid() and m.client_id=p_client
   and t.estado='live' and t.ultimo>now()-interval '35 seconds' and
   (p_stop or (not m.mic_blocked and m.seen_at>now()-interval '45 seconds' and exists(
     select 1 from private.online_interpreters h join private.online_listeners l on l.epoch=h.epoch
     where t.epoch=h.epoch and ((h.host=m.id and l.lang=t.lang) or (l.member=m.id and h.lang=t.lang)))));
 return found;
end $$;
revoke all on function public.online_translate_tick(uuid,uuid,boolean) from public,anon;
grant execute on function public.online_translate_tick(uuid,uuid,boolean) to authenticated;

-- Report channel time, independent of the manually verified billing snapshot.
create function private.interpret_report(since_date date) returns jsonb
language sql stable set search_path='' as $$
 with entries as (
   select t.*,coalesce(extract(epoch from (ultimo-ligado)),0) as seconds
   from api_medicao.traducao t where inicio>=since_date::timestamp at time zone 'America/Manaus'
 ), totals as (
   select lesson, min(inicio) started,
    count(*) filter(where tipo='voice' and ligado is not null) canais,
    count(*) filter(where tipo<>'voice') textos,
    count(*) filter(where estado='failed') falhas,
    count(*) filter(where estado='pending' or (tipo<>'voice' and estado='done' and entrada is null)) pendentes,
    count(*) filter(where estado='live' and ultimo>now()-interval '25 seconds'
      and exists(select 1 from private.online_interpreters h where h.epoch=entries.epoch)
      and exists(select 1 from private.online_call_members m where m.id=entries.member)) ativos,
    sum(seconds) segundos, sum(seconds*valor_min/60) voz_usd, coalesce(sum(valor_texto),0) texto_usd,
    coalesce(sum(entrada+saida),0) tokens
   from entries group by lesson
 )
 select coalesce(jsonb_agg(to_jsonb(x)-'lesson'||jsonb_build_object('aula',coalesce(l.title,'Aula anterior'),'turma',c.title)
   order by x.started desc),'[]'::jsonb)
 from totals x left join private.online_lessons l on l.id=x.lesson left join private.online_classes c on c.id=l.class_id
$$;
revoke all on function private.interpret_report(date) from public,anon,authenticated;
do $extend$
declare src text:=pg_get_functiondef('public.gestao_uso_api(integer)'::regprocedure);
begin
 if strpos(src,'''areas'',areas,''ciclo'',ciclo)')=0 then raise exception 'Revisar gestão'; end if;
 execute replace(src,'''areas'',areas,''ciclo'',ciclo)','''areas'',areas,''ciclo'',ciclo,''traducao'',private.interpret_report(hoje-(p_dias-1)))');
end $extend$;
