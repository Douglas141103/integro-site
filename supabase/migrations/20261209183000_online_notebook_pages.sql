create table private.online_pages (
 id uuid primary key references private.online_submissions(id) on delete cascade,
 lesson_id uuid not null, student_id uuid not null, digest text not null,
 status text not null default 'processing' check(status in ('processing','ready','failed')),
 lease uuid not null default gen_random_uuid(), started timestamptz not null default now(),
 attempts int not null default 1, result jsonb, unique(lesson_id,student_id,digest)
);
alter table private.online_pages enable row level security;
revoke all on private.online_pages from public,anon,authenticated;

-- Each pre-existing original photo also occupies one slot. New PDFs are rasterized per page.
create function private.online_legacy_pages(l uuid,s uuid) returns int language sql stable security definer set search_path='' as $$
 select count(*)::int from private.online_submissions sub join storage.objects o on o.bucket_id='online-classwork'
 and o.name like sub.id::text||'/original/%'
 where sub.lesson_id=l and sub.student_id=s and not exists(select 1 from private.online_pages p where p.id=sub.id)
$$;
revoke all on function private.online_legacy_pages(uuid,uuid) from public,anon,authenticated;

create function public.online_notebook_list(p_lesson uuid,p_student uuid default null) returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('student',e.student_id,'name',st.full_name,'used',
 private.online_legacy_pages(p_lesson,e.student_id)+jsonb_array_length(data.pages),'pages',data.pages) order by st.full_name),'[]')
 from private.online_lessons l join private.online_enrollments e on e.class_id=l.class_id join public.students st on st.id=e.student_id
 cross join lateral (select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'status',p.status,'result',p.result,
 'retry',p.attempts<4 and (p.status='failed' or p.status='processing' and p.started<now()-interval '3 minutes'),
 'title',su.title,'feedback',case when su.status='returned' then su.feedback end) order by su.created_at desc),'[]'::jsonb) pages
 from private.online_pages p join private.online_submissions su on su.id=p.id where p.lesson_id=l.id and p.student_id=e.student_id) data
 where l.id=p_lesson and (p_student is null or e.student_id=p_student) and
 (private.online_teacher(l.class_id) or private.online_guardian(e.student_id))
$$;
revoke all on function public.online_notebook_list(uuid,uuid) from public,anon;
grant execute on function public.online_notebook_list(uuid,uuid) to authenticated;

create function public.online_notebook_claim(p_user uuid,p_lesson uuid,p_student uuid,p_digest text,p_title text,p_message text,p_retry uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare p private.online_pages; n int; sid uuid; allowed boolean;
begin
 if p_retry is not null then
  select * into p from private.online_pages where id=p_retry;
  if not found then raise exception 'Página indisponível.'; end if;
  p_lesson:=p.lesson_id; p_student:=p.student_id; p_digest:=p.digest;
 end if;
 select exists(select 1 from private.online_lessons l join private.online_enrollments e on e.class_id=l.class_id
 join public.students st on st.id=e.student_id join public.profiles pr on pr.id=p_user
 join private.online_classes c on c.id=l.class_id where l.id=p_lesson and e.student_id=p_student and pr.active is not false and
 ((st.active and exists(select 1 from public.student_guardians g where g.student_id=e.student_id and g.guardian_profile_id=p_user))
 or (p_retry is not null and (pr.role='integro_admin' or pr.role='professor' and c.teacher_id=p_user)))) into allowed;
 if not allowed then raise exception 'Acesso à página não permitido.'; end if;
 if p_digest is null or p_digest !~ '^[0-9a-f]{64}$' then raise exception 'Foto inválida.'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_lesson::text||p_student::text,0));
 -- Release abandoned reservations only when storage never received the original.
 delete from private.online_submissions su using private.online_pages old where old.id=su.id and old.lesson_id=p_lesson and old.student_id=p_student
 and old.started<now()-interval '5 minutes' and old.status<>'ready' and old.id is distinct from p_retry and not exists(select 1 from storage.objects o where o.bucket_id='online-classwork' and o.name=old.id::text||'/original/'||old.id::text||'-pagina.jpg');
 select * into p from private.online_pages where lesson_id=p_lesson and student_id=p_student and digest=p_digest for update;
 if found then
  if p.status='ready' or p.status='processing' and p.started>=now()-interval '3 minutes' or p.attempts>=4 then
   return jsonb_build_object('id',p.id,'run',false,'status',p.status); end if;
  update private.online_pages set attempts=attempts+1,status='processing',started=now(),lease=gen_random_uuid() where id=p.id returning * into p;
 else
  if p_retry is not null then raise exception 'Reenvie a foto da página.'; end if;
  select count(*)+private.online_legacy_pages(p_lesson,p_student) into n from private.online_pages where lesson_id=p_lesson and student_id=p_student;
  if n>=30 then raise exception 'Limite de 30 páginas por aluno nesta aula atingido.'; end if;
  insert into private.online_submissions(lesson_id,student_id,uploaded_by,title,message) values(p_lesson,p_student,p_user,
   coalesce(nullif(left(trim(p_title),150),''),'Página do caderno'),left(coalesce(p_message,''),5000)) returning id into sid;
  insert into private.online_pages(id,lesson_id,student_id,digest) values(sid,p_lesson,p_student,p_digest) returning * into p;
 end if;
 return jsonb_build_object('id',p.id,'lease',p.lease,'run',true,'guide',(select g.guide from private.online_notebook_guides g where g.lesson_id=p_lesson));
end $$;
create function public.online_notebook_finish(p_id uuid,p_lease uuid,p_result jsonb,p_missing boolean default false)
returns void language plpgsql security definer set search_path='' as $$
begin
 if p_missing and not exists(select 1 from storage.objects o where o.bucket_id='online-classwork' and o.name=p_id::text||'/original/'||p_id::text||'-pagina.jpg') then
  delete from private.online_submissions su using private.online_pages p where su.id=p.id and p.id=p_id and p.lease=p_lease and p.status='processing';
 else
  update private.online_pages set status=case when p_result is null then 'failed' else 'ready' end,result=p_result
  where id=p_id and lease=p_lease and status='processing';
 end if;
end $$;
revoke all on function public.online_notebook_claim(uuid,uuid,uuid,text,text,text,uuid),public.online_notebook_finish(uuid,uuid,jsonb,boolean) from public,anon,authenticated;
grant execute on function public.online_notebook_claim(uuid,uuid,uuid,text,text,text,uuid),public.online_notebook_finish(uuid,uuid,jsonb,boolean) to service_role;
-- All new originals must pass through the server quota, including older clients.
create policy online_original_via_quota on storage.objects as restrictive for insert to authenticated
with check(bucket_id<>'online-classwork' or split_part(name,'/',2)<>'original');
create policy online_keep_page_original on storage.objects as restrictive for delete to authenticated
using(bucket_id<>'online-classwork' or split_part(name,'/',2)<>'original' or split_part(name,'/',3)<>split_part(name,'/',1)||'-pagina.jpg');
create table private.online_notebook_guides(lesson_id uuid primary key references private.online_lessons(id) on delete cascade,guide text not null);
alter table private.online_notebook_guides enable row level security;
revoke all on private.online_notebook_guides from public,anon,authenticated;
create function public.online_notebook_guide(p_lesson uuid,p_guide text default null) returns text language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from private.online_lessons l where l.id=p_lesson and private.online_teacher(l.class_id)) then raise exception 'Somente o professor pode consultar os critérios.'; end if;
 if p_guide is not null then
  if length(p_guide)>8000 then raise exception 'Use até 8.000 caracteres.'; end if;
  insert into private.online_notebook_guides values(p_lesson,p_guide) on conflict(lesson_id) do update set guide=excluded.guide;
 end if;
 return coalesce((select guide from private.online_notebook_guides where lesson_id=p_lesson),'');
end $$;
revoke all on function public.online_notebook_guide(uuid,text) from public,anon;
grant execute on function public.online_notebook_guide(uuid,text) to authenticated;
