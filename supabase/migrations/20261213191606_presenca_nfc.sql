-- Terminal da unidade. Somente a função privada acessa as impressões dos cartões.
create schema if not exists private;
grant usage on schema private to authenticated;
create table private.student_nfc_cards (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  fingerprint text not null check (fingerprint ~ '^[0-9a-f]{64}$'),
  assigned_by uuid not null references public.profiles(id),
  assigned_at timestamptz not null default now(),
  revoked_at timestamptz,
  revoked_by uuid references public.profiles(id),
  check ((revoked_at is null) = (revoked_by is null))
);
alter table private.student_nfc_cards enable row level security;
revoke all on private.student_nfc_cards from public, anon, authenticated;
create unique index nfc_student_active on private.student_nfc_cards(student_id) where revoked_at is null;
create unique index nfc_card_active on private.student_nfc_cards(fingerprint) where revoked_at is null;
create index nfc_unit on private.student_nfc_cards(school_id, student_id);
create index nfc_student_history on private.student_nfc_cards(student_id);
create index nfc_assigned_by on private.student_nfc_cards(assigned_by);
create index nfc_revoked_by on private.student_nfc_cards(revoked_by);

alter table public.student_attendance_events drop constraint student_attendance_events_source,
  add constraint student_attendance_events_source check (source in ('manual','facial','nfc'));

create or replace function private.school_nfc(
  p_action text, p_student uuid, p_fingerprint text, p_expected uuid, p_device text
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  unit_id uuid;
  staff_role text;
  card private.student_nfc_cards%rowtype;
  pupil public.students%rowtype;
  today date := (now() at time zone 'America/Manaus')::date;
  recorded timestamptz;
  result text;
begin
  select p.school_id, p.role::text into unit_id, staff_role
    from public.profiles p where p.id = actor and p.active is true;
  if actor is null or unit_id is null or staff_role is null
     or staff_role not in ('integro_admin','diretor','coordenacao','professor')
     or (staff_role = 'professor' and p_action is distinct from 'scan') then
    raise exception 'Sem permissão para esta operação.';
  end if;
  if p_action is null or p_action not in ('list','assign','revoke','scan') then
    raise exception 'Operação inválida.';
  end if;
  if p_action = 'list' then
    return coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'student_id', c.student_id,
      'assigned_at', c.assigned_at)) from private.student_nfc_cards c
      where c.school_id = unit_id and c.revoked_at is null), '[]'::jsonb);
  end if;
  if p_action in ('assign','scan') and (p_fingerprint is null or p_fingerprint !~ '^[0-9a-f]{64}$') then
    raise exception 'Leitura de cartão inválida.';
  end if;
  if p_action = 'scan' then
    -- Nunca aceite o aluno indicado pelo navegador para uma leitura.
    select * into card from private.student_nfc_cards c
      where c.school_id = unit_id and c.fingerprint = p_fingerprint and c.revoked_at is null
      for share;
    if not found then raise exception 'Cartão desconhecido ou desativado nesta unidade.'; end if;
    select * into pupil from public.students s where s.id = card.student_id and s.school_id = unit_id;
  else
    select * into pupil from public.students s where s.id = p_student and s.school_id = unit_id for no key update;
  end if;
  if pupil.id is null or (p_action <> 'revoke' and
     (pupil.active is false or coalesce(lower(pupil.enrollment_status),'matriculado') <> 'matriculado')) then
    raise exception 'Aluno sem matrícula ativa nesta unidade.';
  end if;
  if p_action in ('assign','revoke') then
    select * into card from private.student_nfc_cards c
      where c.student_id = pupil.id and c.school_id = unit_id and c.revoked_at is null for update;
    if card.id is distinct from p_expected then
      raise exception 'O vínculo mudou. Atualize a lista antes de continuar.';
    end if;
    if p_action = 'revoke' and card.id is null then raise exception 'O aluno não tem cartão ativo.'; end if;
    if p_action = 'assign' and card.fingerprint = p_fingerprint then
      raise exception 'Este cartão já pertence ao aluno selecionado.';
    end if;
    if card.id is not null then
      update private.student_nfc_cards set revoked_at = now(), revoked_by = actor where id = card.id;
    end if;
    if p_action = 'revoke' then return jsonb_build_object('status','revoked'); end if;
    insert into private.student_nfc_cards(school_id,student_id,fingerprint,assigned_by)
      values(unit_id,pupil.id,p_fingerprint,actor);
    return jsonb_build_object('status','assigned');
  end if;

  insert into public.student_attendance(student_id,attendance_date,status,notes,teacher_id,updated_at)
    values (pupil.id,today,'presente','Entrada registrada por cartão NFC.',actor,now())
    on conflict (student_id,attendance_date) do nothing returning updated_at into recorded;
  if found then
    insert into public.student_attendance_events(school_id,student_id,recorded_by,attendance_date,
      source,device_id,metadata) values (unit_id,pupil.id,actor,today,'nfc',
      nullif(left(btrim(p_device),96),''),jsonb_build_object('timezone','America/Manaus','card_id',card.id));
    result := 'registered';
  else
    select a.updated_at into recorded from public.student_attendance a
      where a.student_id = pupil.id and a.attendance_date = today and a.status = 'presente';
    if not found then raise exception 'Já existe falta ou justificativa hoje. Confira a frequência com a coordenação.'; end if;
    result := 'already_registered';
  end if;
  return jsonb_build_object('status',result,'student_id',pupil.id,'attendance_date',today,'registered_at',recorded);
exception when unique_violation then
  raise exception 'Cartão ou aluno já vinculado. Nenhuma alteração foi salva.';
end;
$$;

create or replace function public.school_nfc(
  p_action text, p_student uuid default null, p_fingerprint text default null,
  p_expected uuid default null, p_device text default null
) returns jsonb language sql security invoker set search_path = '' as $$
  select private.school_nfc(p_action, p_student, p_fingerprint, p_expected, p_device);
$$;
revoke all on function private.school_nfc(text,uuid,text,uuid,text) from public, anon;
revoke all on function public.school_nfc(text,uuid,text,uuid,text) from public, anon;
grant execute on function private.school_nfc(text,uuid,text,uuid,text) to authenticated;
grant execute on function public.school_nfc(text,uuid,text,uuid,text) to authenticated;

-- Preserva as validações do terminal original e protege o registro simultâneo.
create or replace function public.register_facial_attendance(
  p_student_id uuid,
  p_similarity numeric default null,
  p_liveness numeric default null,
  p_real_score numeric default null,
  p_source text default 'facial',
  p_device_id text default null,
  p_model_version text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_profile public.profiles%rowtype;
  v_student public.students%rowtype;
  v_today date := (now() at time zone 'America/Manaus')::date;
  v_existing public.student_attendance%rowtype;
  v_note text;
begin
  if auth.uid() is null then
    raise exception 'Sessão não autenticada.';
  end if;

  select * into v_profile
  from public.profiles
  where id = auth.uid();

  if v_profile.id is null
     or v_profile.role not in ('integro_admin', 'diretor', 'coordenacao', 'professor') then
    raise exception 'Usuário sem permissão para registrar presença.';
  end if;

  select * into v_student
  from public.students
  where id = p_student_id
    and active is distinct from false
    and (v_profile.role = 'integro_admin' or school_id = v_profile.school_id);

  if v_student.id is null then
    raise exception 'Aluno não encontrado na unidade deste usuário.';
  end if;

  if p_source is null or p_source not in ('facial', 'manual') then
    raise exception 'Método de presença inválido.';
  end if;

  if p_source = 'facial' then
    if not exists (
      select 1
      from public.student_face_templates f
      where f.student_id = p_student_id
        and f.school_id = v_student.school_id
    ) then
      raise exception 'O aluno não possui cadastro facial autorizado.';
    end if;

    if coalesce(p_similarity, 0) < 0.60 then
      raise exception 'Similaridade facial abaixo do limite mínimo.';
    end if;

    if coalesce(p_liveness, 0) < 0.38 or coalesce(p_real_score, 0) < 0.38 then
      raise exception 'A prova de vida não atingiu o limite mínimo.';
    end if;
  end if;

  select * into v_existing
  from public.student_attendance
  where student_id = p_student_id
    and attendance_date = v_today
  limit 1;

  if v_existing.student_id is not null and v_existing.status = 'presente' then
    return jsonb_build_object(
      'status', 'already_registered',
      'student_id', p_student_id,
      'attendance_date', v_today,
      'registered_at', v_existing.updated_at
    );
  end if;

  v_note := case
    when p_source = 'facial' then 'Entrada registrada automaticamente pelo terminal facial.'
    else 'Entrada registrada manualmente no terminal facial.'
  end;

  insert into public.student_attendance (
    student_id,
    attendance_date,
    status,
    notes,
    teacher_id,
    updated_at
  ) values (
    p_student_id,
    v_today,
    'presente',
    v_note,
    auth.uid(),
    now()
  )
  on conflict (student_id, attendance_date)
  do update set
    status = 'presente',
    notes = case
      when public.student_attendance.notes is null or btrim(public.student_attendance.notes) = '' then excluded.notes
      else public.student_attendance.notes || E'\n' || excluded.notes
    end,
    teacher_id = excluded.teacher_id,
    updated_at = excluded.updated_at
  where public.student_attendance.status is distinct from 'presente';

  -- Uma leitura de cartão ou outro terminal pode ter vencido a corrida.
  if not found then
    select * into v_existing from public.student_attendance
      where student_id = p_student_id and attendance_date = v_today;
    return jsonb_build_object('status','already_registered','student_id',p_student_id,
      'attendance_date',v_today,'registered_at',v_existing.updated_at);
  end if;

  insert into public.student_attendance_events (
    school_id,
    student_id,
    recorded_by,
    attendance_date,
    source,
    similarity,
    liveness_score,
    real_score,
    device_id,
    model_version,
    metadata
  ) values (
    v_student.school_id,
    p_student_id,
    auth.uid(),
    v_today,
    p_source,
    p_similarity,
    p_liveness,
    p_real_score,
    nullif(btrim(p_device_id), ''),
    nullif(btrim(p_model_version), ''),
    jsonb_build_object('timezone', 'America/Manaus')
  );

  return jsonb_build_object(
    'status', 'registered',
    'student_id', p_student_id,
    'attendance_date', v_today,
    'registered_at', now()
  );
end;
$$;

revoke all on function public.register_facial_attendance(uuid, numeric, numeric, numeric, text, text, text) from public;
revoke all on function public.register_facial_attendance(uuid, numeric, numeric, numeric, text, text, text) from anon;
grant execute on function public.register_facial_attendance(uuid, numeric, numeric, numeric, text, text, text) to authenticated;

notify pgrst, 'reload schema';
