-- Recognition is explicit. Store only reservation identifiers and time. Prune expired rows on use.
create table private.online_ink_reservations (
 user_id uuid not null,
 request_id uuid not null,
 reserved_at timestamptz not null default now(),
 primary key (user_id,request_id)
);
create index online_ink_reservations_time on private.online_ink_reservations(reserved_at);
alter table private.online_ink_reservations enable row level security;
revoke all on private.online_ink_reservations from public,anon,authenticated;

create function private.online_ink_reserve(p_user uuid,p_lesson uuid,p_member uuid,p_client uuid,p_request uuid)
returns text language plpgsql security definer set search_path='' as $$
declare
 recent integer;
 hourly integer;
 total integer;
begin
 if p_request is null or not exists (
  select 1 from private.online_call_members m
  join private.online_lessons l on l.id=m.lesson_id
  join private.online_classes c on c.id=l.class_id
  join public.profiles p on p.id=m.user_id
  where m.id=p_member and m.lesson_id=p_lesson and m.client_id=p_client and m.user_id=p_user
   and m.is_teacher and m.seen_at>=now()-interval '45 seconds'
   and c.active and l.status='live' and now() between l.starts_at-interval '30 minutes' and l.ends_at+interval '30 minutes'
   and p.active is not false and (p.role='integro_admin' or (p.role='professor' and c.teacher_id=p.id))
 ) then return 'denied'; end if;

 -- A single lock covers both personal and global limits, including simultaneous devices.
 perform pg_advisory_xact_lock(hashtextextended('instituto.online_ink_reservations',0));
 delete from private.online_ink_reservations where reserved_at<=now()-interval '24 hours';
 if exists(select 1 from private.online_ink_reservations where user_id=p_user and request_id=p_request)
 then return 'duplicate'; end if;
 select count(*) filter(where user_id=p_user and reserved_at>now()-interval '1 minute'),
  count(*) filter(where user_id=p_user and reserved_at>now()-interval '1 hour'),count(*)
 into recent,hourly,total from private.online_ink_reservations;
 if recent>=6 or hourly>=40 then return 'user_limit'; end if;
 if total>=120 then return 'global_limit'; end if;
 insert into private.online_ink_reservations(user_id,request_id) values(p_user,p_request);
 return 'reserved';
end $$;
revoke all on function private.online_ink_reserve(uuid,uuid,uuid,uuid,uuid) from public,anon,authenticated;
grant usage on schema private to service_role;
grant execute on function private.online_ink_reserve(uuid,uuid,uuid,uuid,uuid) to service_role;

-- Only the Edge Function may pass the user ID it has verified with Supabase Auth.
create function public.online_ink_reserve(p_user uuid,p_lesson uuid,p_member uuid,p_client uuid,p_request uuid)
returns text language sql security invoker set search_path='' as $$
 select private.online_ink_reserve(p_user,p_lesson,p_member,p_client,p_request);
$$;
revoke all on function public.online_ink_reserve(uuid,uuid,uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.online_ink_reserve(uuid,uuid,uuid,uuid,uuid) to service_role;
comment on function public.online_ink_reserve(uuid,uuid,uuid,uuid,uuid) is
 'Teacher in the active room only. Up to 6 requests/minute and 40/hour per teacher, 120 per rolling 24 hours across the project. Duplicate request IDs consume no further quota.';
