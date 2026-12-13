-- A setting belongs to one live membership and expires with the interpreter session.
alter table private.online_listeners
 add column fixed boolean not null default false,
 add column reply boolean not null default true;
create index online_listeners_epoch_idx on private.online_listeners(epoch);

CREATE OR REPLACE FUNCTION private.interpret_settings(lid uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 select jsonb_build_object('host',h.host,'epoch',h.epoch,'mode',h.mode,'lang',h.lang,
 'choices',coalesce((select jsonb_object_agg(l.member,l.lang) from private.online_listeners l where l.epoch=h.epoch and l.lang<>''),'{}'::jsonb),
 'fixed',coalesce((select jsonb_object_agg(l.member,true) from private.online_listeners l where l.epoch=h.epoch and l.fixed),'{}'::jsonb),
 'listenOnly',coalesce((select jsonb_object_agg(l.member,true) from private.online_listeners l where l.epoch=h.epoch and not l.reply),'{}'::jsonb))
 from private.online_interpreters h where h.lesson=lid
$function$;

CREATE OR REPLACE FUNCTION private.interpret_set(m private.online_call_members, d jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare h private.online_interpreters; lang text:=coalesce(d->>'language',''); op text:=d->>'operation'; target uuid;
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
 elsif op in ('assign','release_language') then
  if not m.is_teacher then raise exception 'Somente o professor pode definir o idioma de um aluno.'; end if;
  if h.host is null or h.epoch is distinct from (d->>'epoch')::uuid then raise exception 'Ative a tradução desta aula novamente.'; end if;
  target:=(d->>'target_id')::uuid;
  if not exists(select 1 from private.online_call_members a where a.id=target and a.lesson_id=m.lesson_id
     and not a.is_teacher and a.protocol>=5 and a.seen_at>now()-interval '45 seconds') then
    raise exception 'Aluno indisponível. Peça para atualizar a página e entrar novamente.';
  end if;
  if op='release_language' then
    delete from private.online_listeners where member=target and epoch=h.epoch and fixed;
  else
    if lang=h.lang then lang:=''; end if;
    insert into private.online_listeners as old(member,epoch,lang,fixed,reply)
      values(target,h.epoch,lang,true,false)
    on conflict(member) do update set epoch=excluded.epoch,lang=excluded.lang,fixed=true,
      reply=(old.epoch=excluded.epoch and old.reply and excluded.lang<>'');
  end if;
 elsif op='reply' then
  if m.is_teacher or h.host is null or h.epoch is distinct from (d->>'epoch')::uuid or jsonb_typeof(d->'enabled') is distinct from 'boolean'
    then raise exception 'Opção indisponível.'; end if;
  update private.online_listeners set reply=(d->>'enabled')::boolean
    where member=m.id and epoch=h.epoch and fixed and online_listeners.lang<>'' and online_listeners.lang=(d->>'language');
  if not found then raise exception 'O idioma mudou. Confira o idioma atual.'; end if;
 elsif op='listen' then
  if exists(select 1 from private.online_listeners where member=m.id and epoch=h.epoch and fixed) then
    raise exception 'O professor definiu o idioma para este aparelho.';
  end if;
  if m.is_teacher or h.host is null or h.epoch is distinct from (d->>'epoch')::uuid then raise exception 'Aguarde a liberação do professor.'; end if;
  delete from private.online_listeners where member=m.id;
  if lang<>'' and lang<>h.lang then
    insert into private.online_listeners(member,epoch,lang) values(m.id,h.epoch,lang);
  end if;
 else raise exception 'Escolha inválida.'; end if;
 return jsonb_build_object('translation',private.interpret_settings(m.lesson_id));
end $function$;

CREATE OR REPLACE FUNCTION public.online_translate_open(p_user uuid, p_lesson uuid, p_member uuid, p_client uuid, p_epoch uuid, p_lang text, p_kind text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
   select lang into target from private.online_listeners where member=m.id and epoch=p_epoch and lang<>'' and (p_kind<>'voice' or reply);
   if target is null then return null; end if;
 end if;
 if p_kind='voice' then
   if m.mic_blocked or (not m.is_teacher and p_lang is distinct from h.lang) or
     (m.is_teacher and not exists(select 1 from private.online_listeners where epoch=p_epoch and lang<>'' and lang=p_lang)) then return null; end if;
   if exists(select 1 from api_medicao.traducao where member=m.id and tipo='voice' and lang=p_lang and epoch=p_epoch
      and ((estado='pending' and inicio>now()-interval '35 seconds') or (estado='live' and ultimo>now()-interval '35 seconds'))) then
     raise exception 'busy'; end if;
 elsif p_kind not in ('text','board') or h.mode<>'full' or p_lang is distinct from target then return null;
 end if;
 if (select count(*) from api_medicao.traducao where member=m.id and inicio>now()-interval '1 minute' and tipo=p_kind)
    >=(case p_kind when 'board' then 6 when 'voice' then 18 else 32 end) then raise exception 'rate'; end if;
 insert into api_medicao.traducao(lesson,member,epoch,lang,tipo) values(p_lesson,m.id,p_epoch,p_lang,p_kind) returning ticket into k;
 return k;
end $function$;

CREATE OR REPLACE FUNCTION public.online_translate_tick(p_ticket uuid, p_client uuid, p_stop boolean)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 update api_medicao.traducao t set ultimo=clock_timestamp(), estado=case when p_stop then 'done' else 'live' end
 from private.online_call_members m where t.ticket=p_ticket and t.member=m.id and m.user_id=auth.uid() and m.client_id=p_client
   and t.estado='live' and t.ultimo>now()-interval '35 seconds' and
   (p_stop or (not m.mic_blocked and m.seen_at>now()-interval '45 seconds' and exists(
     select 1 from private.online_interpreters h join private.online_listeners l on l.epoch=h.epoch
     where t.epoch=h.epoch and l.lang<>'' and ((h.host=m.id and l.lang=t.lang) or (l.member=m.id and l.reply and h.lang=t.lang)))));
 return found;
end $function$;
