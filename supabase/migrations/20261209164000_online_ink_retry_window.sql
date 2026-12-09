create or replace function private.online_ink_reserve(p_user uuid,p_lesson uuid,p_member uuid,p_client uuid,p_request uuid)
returns text language plpgsql security definer set search_path='' as $$
declare
 recent integer;
 hourly integer;
 total integer;
 retry_at timestamptz;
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
 if recent>=6 or hourly>=40 or total>=120 then
  select greatest(
   (select reserved_at+interval '1 minute' from private.online_ink_reservations where user_id=p_user order by reserved_at desc offset 5 limit 1),
   (select reserved_at+interval '1 hour' from private.online_ink_reservations where user_id=p_user order by reserved_at desc offset 39 limit 1),
   (select reserved_at+interval '24 hours' from private.online_ink_reservations order by reserved_at desc offset 119 limit 1)
  ) into retry_at;
  return (case when total>=120 then 'global_limit' else 'user_limit' end)||':'||
    greatest(1,ceil(extract(epoch from retry_at-now()))::integer)::text;
 end if;
 insert into private.online_ink_reservations(user_id,request_id) values(p_user,p_request);
 return 'reserved';
end $$;
