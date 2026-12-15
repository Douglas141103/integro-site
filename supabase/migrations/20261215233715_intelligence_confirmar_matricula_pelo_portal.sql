-- The Intelligence account and the family portal session each approve the link.
create table inteligence.family_links(
  owner_id uuid primary key references inteligence.accounts on delete cascade,
  token_hash bytea not null unique,
  session_hash text not null,
  expires timestamptz not null,
  contact_hash bytea not null
);
alter table inteligence.family_links enable row level security;
revoke all on inteligence.family_links from public,anon,authenticated;
grant select,insert,update,delete on inteligence.family_links to service_role;
create function public.intelligence_school(cmd text,p jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare a inteligence.accounts%rowtype; nonce text;
begin
 if cmd<>'start' then return '{"err":"input"}';end if;
 select x.* into a from inteligence.sessions s join inteligence.accounts x on x.id=s.owner_id
 where s.token=p->>'token' and s.expires>now();
 if a.id is null then return '{"err":"session"}';end if;
 if a.email is null or a.birth_date is null then return '{"err":"contact"}';end if;
 if inteligence.enrolled(a.id) then return '{"linked":true}';end if;
 nonce:=replace(gen_random_uuid()::text,'-','')||replace(gen_random_uuid()::text,'-','');
 delete from inteligence.family_links where expires<=now();
 insert into inteligence.family_links values(a.id,extensions.digest(nonce,'sha256'),p->>'token',now()+interval '10 minutes',extensions.digest(a.email||a.birth_date::text,'sha256'))
 on conflict (owner_id) do update set token_hash=excluded.token_hash,session_hash=excluded.session_hash,expires=excluded.expires,contact_hash=excluded.contact_hash;
 return jsonb_build_object('nonce',nonce);
end;$$;
revoke all on function public.intelligence_school(text,jsonb) from public,anon,authenticated;
grant execute on function public.intelligence_school(text,jsonb) to service_role;

create function public.intelligence_family_confirm(link_code text,account_name text)
returns boolean language plpgsql security definer set search_path='' as $$
declare acct inteligence.accounts%rowtype; child uuid; guardian uuid:=auth.uid();
begin
 if guardian is null or link_code is null or link_code !~ '^[0-9a-f]{64}$' or account_name is null then return false;end if;
 select a.* into acct from inteligence.family_links f join inteligence.accounts a on a.id=f.owner_id
 join inteligence.sessions t on t.token=f.session_hash and t.owner_id=f.owner_id and t.expires>now()
 where f.expires>now() and f.token_hash=extensions.digest(link_code,'sha256') and a.handle=account_name
 and f.contact_hash=extensions.digest(a.email||a.birth_date::text,'sha256') for update of f,a;
 if not found or inteligence.enrolled(acct.id) then return false;end if;
 select s.id into child from public.student_guardians sg join public.students s on s.id=sg.student_id
 join public.profiles g on g.id=sg.guardian_profile_id and g.active
 where g.id=guardian and s.active and s.enrollment_status='matriculado' and s.school_id='da5d33a5-616a-4abc-8f88-78f5ecb85cd4'
 and s.birth_date=acct.birth_date and (lower(trim(s.guardian_1_email))=acct.email or lower(trim(g.contact_email))=acct.email)
 and not exists(select 1 from inteligence.accounts z where z.id<>acct.id and z.student_id=s.id)
 order by s.id limit 1;
 if child is null then return false;end if;
 update inteligence.accounts set verified_at=now(),student_id=child where id=acct.id;
 delete from inteligence.family_links where owner_id=acct.id;
 delete from inteligence.verifications where owner_id=acct.id;
 return true;
exception when unique_violation then return false;
end;$$;
revoke all on function public.intelligence_family_confirm(text,text) from public,anon,authenticated;
grant execute on function public.intelligence_family_confirm(text,text) to authenticated;
