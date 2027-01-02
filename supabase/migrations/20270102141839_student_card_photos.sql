-- Separate from students: neither a general roster query nor an NFC scan returns photos.
create table public.student_card_photos (
  student_id uuid primary key references public.students(id) on delete cascade,
  revision uuid not null default gen_random_uuid(),
  jpeg_base64 text not null check (
    octet_length(jpeg_base64) between 100 and 1048576
    and left(jpeg_base64, 4) = '/9j/'
    and right(encode(decode(jpeg_base64, 'base64'), 'hex'), 4) = 'ffd9'
  )
);

alter table public.student_card_photos enable row level security;
revoke all on public.student_card_photos from public, anon, authenticated;
grant select, insert (student_id, jpeg_base64), update (revision, jpeg_base64), delete
  on public.student_card_photos to authenticated;

-- WITH CHECK for this ALL policy inherits USING for inserts and updates.
create policy card_photos_school_management on public.student_card_photos
  for all to authenticated using (
    exists (
      select 1 from public.students s
      join public.profiles p on p.school_id = s.school_id
      where s.id = student_card_photos.student_id
        and p.id = (select auth.uid()) and p.active is true
        and p.role in ('integro_admin', 'diretor', 'coordenacao')
    )
  );
