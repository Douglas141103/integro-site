-- Intelligence: private billing, contact verification and prepaid quotas
alter table inteligence.accounts add column email text, add column birth_date date, add column verified_at timestamptz,
 add column student_id uuid references public.students(id) on delete set null,
 add column extra_messages int not null default 0 check(extra_messages>=0), add column extra_images int not null default 0 check(extra_images>=0);
create unique index ii_one_student on inteligence.accounts(student_id) where student_id is not null;
create unique index ii_verified_address on inteligence.accounts(lower(email),birth_date) where verified_at is not null;
alter table inteligence.settings add column student_messages int default 500,add column student_images int default 20,add column monthly_total bigint default 100000000;
update inteligence.settings set messages=100, images=3 where id=1;
alter table inteligence.requests add column prepaid boolean not null default false,add column plan_cost integer default 0,add column plan_in integer default 0,add column plan_out integer default 0;
alter table inteligence.budget add column prepaid_micro bigint not null default 0;
create table inteligence.verifications(owner_id uuid primary key references inteligence.accounts on delete cascade, purpose text not null, attempted timestamptz not null default now(), valid_to timestamptz not null default now()+interval '30 minutes');
create table inteligence.packages(code text primary key, messages integer not null, images integer not null, cents integer not null check(cents>=100), active boolean not null default true);
insert into inteligence.packages(code,messages,images,cents) values
 ('mini',100,4,349),('essential',250,10,849),('plus',500,20,1590),('max',1000,40,2990),
 ('t100',100,0,199),('t250',250,0,449),('t500',500,0,849),('t1000',1000,0,1590),
 ('i5',0,5,199),('i10',0,10,390),('i25',0,25,890),('i50',0,50,1690),('i100',0,100,3290);
create table inteligence.orders(
 id uuid primary key default gen_random_uuid(), owner_id uuid references inteligence.accounts on delete set null, request_id uuid not null, pack text not null references inteligence.packages(code), messages int not null, images int not null, amount int not null,
 status text not null default 'creating' check(status in ('creating','pending','paid','expired','failed')),
 created timestamptz default now() not null,expires timestamptz default now()+interval '30 minutes',checked timestamptz,paid_at timestamptz,
 qr_id text unique, payload text, encoded text, provider_id text unique, net_cents int, entry_id uuid, finance_error text, unique(owner_id,request_id));
create index ii_user_orders on inteligence.orders(owner_id,created desc);
create index ii_open_orders on inteligence.orders(checked) where status in ('creating','pending','expired');
create table inteligence.jobs(digest text primary key,expires timestamptz not null);
alter table inteligence.verifications enable row level security;
alter table inteligence.packages enable row level security;
alter table inteligence.orders enable row level security;
alter table inteligence.jobs enable row level security;
revoke all on all tables in schema inteligence from public, anon,authenticated;
grant select,insert,update,delete on all tables in schema inteligence to service_role;

create function inteligence.enrolled(u uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from inteligence.accounts a join public.students s on s.id=a.student_id and s.active and s.enrollment_status='matriculado'
 where a.id=u and a.verified_at is not null and s.school_id='da5d33a5-616a-4abc-8f88-78f5ecb85cd4'::uuid and s.birth_date=a.birth_date and
 (lower(trim(s.guardian_1_email))=a.email or exists(select 1 from public.student_guardians sg join public.profiles p on p.id=sg.guardian_profile_id where sg.student_id=s.id and p.active and lower(trim(p.contact_email))=a.email)))
$$;

create function inteligence.receipt(oid uuid) returns void language plpgsql security definer set search_path='' as $$
declare o inteligence.orders%rowtype; cycle public.finance_cash_cycles%rowtype; receipt uuid; sale date; school constant uuid:='da5d33a5-616a-4abc-8f88-78f5ecb85cd4';
begin
 select * into o from inteligence.orders where id=oid and status='paid' and entry_id is null for update;
 if not found then return;end if;
 sale:=(o.paid_at at time zone 'America/Manaus')::date;
 select * into cycle from public.finance_cash_cycles where school_id=school and sale between start_date and end_date order by start_date desc limit 1 for share;
 if not found then raise exception 'cycle missing';end if;
 perform private.assert_finance_cycle_writable(school,cycle.id,sale,false);
 insert into public.finance_entries(school_id,cash_cycle_id,entry_type,entry_date,student_name_snapshot,payer_name,payer_document,package_name_snapshot,gross_amount,discount_amount,amount_paid,payment_method,competence_month,description)
 values(school,cycle.id,'servico',sale,'Integro Intelligence','Comprador via Asaas','Não informado pelo Pix','Recarga de '||o.messages||' mensagens e '||o.images||' imagens',o.amount/100.0,0,o.amount/100.0,'Pix',cycle.cycle_key,'Recarga Integro Intelligence • Pedido '||o.id::text||' • Asaas '||o.provider_id||' • Receita bruta, taxas sujeitas a conciliação.')
 returning id into receipt;
 update inteligence.orders set entry_id=receipt,finance_error=null where id=oid;
exception when others then
 update inteligence.orders set finance_error=left(sqlstate||' '||sqlerrm,240) where id=oid;
end;$$;

create function public.intelligence_pay(cmd text,p jsonb) returns jsonb language plpgsql security invoker set search_path='' as $$
declare uid uuid; o inteligence.orders%rowtype; pkg inteligence.packages%rowtype; oid uuid:=(p->>'id')::uuid; result jsonb; req uuid:=(p->>'request')::uuid; stamp timestamptz:=clock_timestamp();
begin
 if cmd='background' then
  delete from inteligence.jobs where digest=encode(extensions.digest(p->>'once','sha256'),'hex') and expires>now();
  if not found then return '{"err":"session"}';end if;
  select jsonb_agg(id) into result from (select id from inteligence.orders where ((status='pending' and expires>now()-interval '5 minutes') or (status='expired' and expires>now()-interval '24 hours' and (checked is null or checked<now()-interval '45 minutes'))) and qr_id is not null and (checked is null or checked<now()-interval '25 seconds') order by checked nulls first limit 12) z;
  return jsonb_build_object('pending',coalesce(result,'[]'::jsonb));
 end if;
 if cmd in ('store','failed','settle','cron_check') then
  select * into o from inteligence.orders where id=oid for update;
 else
  select owner_id into uid from inteligence.sessions where token=p->>'token' and expires>now();
  if uid is null then return '{"err":"session"}';end if;
  if cmd='list' then
   select jsonb_agg(t order by t.created desc) into result from
    (select id,created,pack,messages,images,amount,case when status in ('pending','creating') and expires<now() then 'expired' else status end as status,paid_at,expires from inteligence.orders where owner_id=uid order by created desc limit 150)t;
   return jsonb_build_object('orders',coalesce(result,'[]'::jsonb),'catalog',(select jsonb_agg(to_jsonb(x) order by cents) from inteligence.packages x where active));
  elsif cmd='create' then
   select * into pkg from inteligence.packages where code=p->>'pack' and active;
   if pkg.code is null or req is null or pkg.cents is distinct from (p->>'amount')::int then return '{"err":"input"}';end if;
   perform pg_advisory_xact_lock(hashtextextended('ii-pay-'||uid::text,0));
   perform 1 from inteligence.accounts where id=uid for update;
   select * into o from inteligence.orders where owner_id=uid and request_id=req for update;
   if o.id is not null and o.pack<>pkg.code then return '{"err":"input"}';end if;
   if o.id is null then
    select * into o from inteligence.orders where owner_id=uid and pack=pkg.code and status in ('pending','creating') and expires>now() order by created desc limit 1 for update;
   end if;
   if o.id is null then
    if (select count(*) from inteligence.orders where owner_id=uid and created>now()-interval '1 hour')>=10 then return '{"err":"rate"}';end if;
    if exists(select 1 from inteligence.budget where month_key=to_char(now() at time zone 'America/Manaus','YYYY-MM') and usd_micro+prepaid_micro+500000>(select monthly_total from inteligence.settings where id=1)) then return '{"err":"budget"}';end if;
    insert into inteligence.orders(owner_id,pack,amount,messages,images,request_id) values(uid,pkg.code,pkg.cents,pkg.messages,pkg.images,req) returning * into o;
    return jsonb_build_object('create',true,'id',o.id,'amount',o.amount,'expires',o.expires);
   end if;
  else
   select * into o from inteligence.orders where id=oid and owner_id=uid for update;
  end if;
 end if;
 if o.id is null then return '{"err":"missing"}';end if;
 if cmd='store' and o.status='creating' then
  if (p->>'qr') !~ '^[A-Za-z0-9]{16,64}$' or p->>'payload' not like '000201%' or p->>'png' not like 'iVBOR%' then return '{"err":"input"}';end if;
  update inteligence.orders set status='pending',qr_id=p->>'qr',payload=p->>'payload',encoded=p->>'png',expires=(p->>'expires')::timestamptz where id=oid returning * into o;
 elsif cmd='failed' and o.status='creating' then
  update inteligence.orders set status='failed' where id=oid returning * into o;
 elsif cmd in ('check','cron_check') and o.status in ('pending','expired') and o.qr_id is not null and o.expires>stamp-interval '24 hours' then
  if o.checked is null or o.checked<stamp-interval '8 seconds' then
   update inteligence.orders set checked=stamp where id=o.id;
   return jsonb_build_object('id',o.id,'check',true,'qr',o.qr_id,'amount',o.amount,'expires',o.expires,'status',o.status);
  end if;
 elsif cmd='settle' then
  if o.status='paid' then return '{"status":"paid","duplicate":true}';end if;
  if o.owner_id is null or o.status not in ('pending','expired') or o.qr_id is distinct from p->>'qr' or o.amount is distinct from (p->>'amount')::int or not coalesce((p->>'payment')~'^pay_[A-Za-z0-9]{6,80}$',false) then return '{"err":"mismatch"}';end if;
  update inteligence.orders set status='paid',provider_id=p->>'payment',net_cents=(p->>'net')::int,paid_at=now(),payload=null,encoded=null where id=o.id;
  update inteligence.accounts set extra_messages=extra_messages+o.messages,extra_images=extra_images+o.images where id=o.owner_id;
  if not found then raise exception 'account missing';end if;
  perform inteligence.receipt(o.id);
  return '{"status":"paid"}';
 end if;
 return jsonb_build_object('id',o.id,'amount',o.amount,'status',case when o.status in ('pending','creating') and o.expires<now() then 'expired' else o.status end,'expires',o.expires,'payload',case when cmd in ('store','view','create') and o.expires>now() then o.payload end,'png',case when cmd in ('store','view','create') and o.expires>now() then o.encoded end);
end;$$;
revoke all on function public.intelligence_pay(text,jsonb) from public,anon,authenticated;
grant execute on function public.intelligence_pay(text,jsonb) to service_role;
-- Only wake the payment worker for an outstanding Pix. One-time capability, no fixed credentials.
create function inteligence.reconcile() returns void language plpgsql security definer set search_path='' as $$
declare once_key text; r record;
begin
 delete from inteligence.jobs where expires<=now();
 update inteligence.orders set status='expired',payload=null,encoded=null where status in ('pending','creating') and expires<now()-interval '3 minutes';
 for r in select id from inteligence.orders where status='paid' and entry_id is null and paid_at>now()-interval '35 days' order by paid_at limit 20 loop perform inteligence.receipt(r.id);end loop;
 if exists(select 1 from inteligence.orders where qr_id is not null and (status='pending' or (status='expired' and expires>now()-interval '24 hours' and (checked is null or checked<now()-interval '45 minutes')))) then
  once_key:=encode(extensions.gen_random_bytes(32),'hex');
  insert into inteligence.jobs values(encode(extensions.digest(once_key,'sha256'),'hex'),now()+interval '90 seconds');
  perform net.http_post(url:='https://kvdfnmwuxmpalsyuytwt.supabase.co/functions/v1/integro-inteligence',body:=jsonb_build_object('op','background','once',once_key),timeout_milliseconds:=48000);
 end if;
end;$$;
revoke all on all functions in schema inteligence from public,anon,authenticated;
grant execute on function inteligence.receipt(uuid),inteligence.enrolled(uuid) to service_role;
revoke all on function inteligence.reconcile() from service_role;
select cron.schedule('intelligence-pix-reconcile','*/2 * * * *','select inteligence.reconcile()');


create or replace function inteligence.core(cmd text, p jsonb)
returns jsonb language plpgsql security definer set search_path='' as $app$
declare
 mail text:=lower(trim(p->>'email'));dob date:=(p->>'birth')::date; linked uuid;purpose text:=p->>'purpose';
 is_student boolean:=false; v_prepaid boolean:=false; free_count int; current_cost bigint:=0;
 uid uuid; uname text; tok text:=p->>'token'; network text:=p->>'network';
 handle_in text:=lower(trim(p->>'handle')); pw text:=p->>'password'; display_in text:=left(trim(p->>'name'),55);
 a inteligence.accounts%rowtype; cfg inteligence.settings%rowtype; b inteligence.budget%rowtype;
 rq inteligence.requests%rowtype; tid uuid:=(p->>'thread')::uuid; mid uuid;
 who text; thismonth text:=to_char(now() at time zone 'America/Manaus','YYYY-MM');
 v_key text; cnt bigint; msg bigint; img bigint; outp jsonb:='{}'; logdata jsonb;
 isimg boolean:=coalesce((p->>'imageMode')::boolean,false); amount bigint:=coalesce((p->>'amount')::bigint,0);
begin
 select * into strict cfg from inteligence.settings where id=1;
 if cmd='mail' then
  v_key:='send:'||network||':'||floor(extract(epoch from now())/3600);
  insert into inteligence.counters as c values(v_key,1,now()+interval '2 days') on conflict(k) do update set value=c.value+1 returning value into cnt;
  if cnt>8 then return '{"err":"rate"}';end if;
  if purpose='verify' then
   select x.* into a from inteligence.sessions s join inteligence.accounts x on x.id=s.owner_id where s.token=tok and s.expires>now();
   if a.id is null then return '{"err":"session"}'; end if;
  elsif purpose='reset' then
   select x.* into a from inteligence.accounts x where x.handle=handle_in and x.email=mail and x.birth_date=dob;
  end if;
  if a.id is null or a.email is null then return '{}';end if;
  if exists(select from inteligence.verifications where owner_id=a.id and attempted>now()-interval '90 seconds') then return '{}';end if;
  v_key:='mail:'||encode(extensions.digest(a.email,'sha256'),'hex')||':'||floor(extract(epoch from now())/3600);
  insert into inteligence.counters as c values(v_key,1,now()+interval '2 days') on conflict(k) do update set value=c.value+1 returning value into cnt;
  if cnt>4 then return '{}';end if;
  insert into inteligence.verifications(owner_id,purpose) values(a.id,purpose)
   on conflict(owner_id) do update set attempted=now(),valid_to=now()+interval '30 minutes',purpose=excluded.purpose;
  return jsonb_build_object('destination',a.email);
 end if;
 if cmd in ('signup','login','recover','emailreset','emailverify','limit') then
  v_key:='rate:'||cmd||':'||network||':'||floor(extract(epoch from now())/case when cmd='signup' then 86400 when cmd='limit' then 60 else 900 end);
  insert into inteligence.counters as c values(v_key,1,now()+interval '2 days')
    on conflict (k) do update set value=c.value+1 returning value into cnt;
  if cnt>(case when cmd='signup' then 6 when cmd='limit' then 35 else 15 end) then return '{"err":"rate"}'; end if;
  if cmd='limit' then return '{}'; end if;
  if handle_in is null or handle_in !~ '^[a-z0-9][a-z0-9_.-]{2,31}$' or pw is null or char_length(pw)<8 or octet_length(pw)>72 then return '{"err":"fields"}'; end if;
  if cmd='signup' then
   if mail is null or mail not like '%_@_%._%' or length(mail)>254 or dob is null or dob>current_date or dob<date '1900-01-01' then return '{"err":"contact"}';end if;
   if exists(select 1 from inteligence.accounts where email=mail and birth_date=dob and verified_at is not null) then return '{"err":"taken"}';end if;
   if coalesce(length(display_in),0)<2 then return '{"err":"name"}'; end if;
   insert into inteligence.accounts(handle,display_name,password_hash,recovery_hash,email,birth_date)
   values(handle_in,display_in,extensions.crypt(pw,extensions.gen_salt('bf',10)),p->>'newRecovery',mail,dob)
   on conflict (handle) do nothing returning * into a;
   if a.id is null then return '{"err":"taken"}'; end if;
  else
   select * into a from inteligence.accounts where handle=handle_in for update;
   if cmd='login' then
    if extensions.crypt(pw,coalesce(a.password_hash,extensions.gen_salt('bf',10))) is distinct from a.password_hash or a.id is null then return '{"err":"login"}'; end if;
   elsif cmd in ('emailreset','emailverify') then
    if a.id is null or mail is null or a.email is distinct from mail or dob is null or dob is distinct from a.birth_date then return '{"err":"code"}';end if;
    if cmd='emailverify' and extensions.crypt(pw,a.password_hash) is distinct from a.password_hash then return '{"err":"login"}';end if;
    delete from inteligence.verifications where owner_id=a.id and valid_to>now() and attempted<=to_timestamp((p->>'issued')::bigint)+interval '5 seconds' and verifications.purpose=(case when cmd='emailreset' then 'reset' else 'verify' end);
    if not found then return '{"err":"code"}';end if;
    select s.id into linked from public.students s where s.active and s.enrollment_status='matriculado' and s.school_id='da5d33a5-616a-4abc-8f88-78f5ecb85cd4' and s.birth_date=dob and
     (lower(trim(s.guardian_1_email))=mail or exists(select 1 from public.student_guardians sg join public.profiles pp on pp.id=sg.guardian_profile_id where sg.student_id=s.id and pp.active and lower(trim(pp.contact_email))=mail))
     and not exists(select 1 from inteligence.accounts other where other.id<>a.id and other.student_id=s.id) order by s.id limit 1;
    begin
     update inteligence.accounts set verified_at=now(),student_id=linked where id=a.id;
    exception when unique_violation then return '{"err":"taken"}';end;
    if cmd='emailreset' then
     update inteligence.accounts set password_hash=extensions.crypt(pw,extensions.gen_salt('bf',10)),recovery_hash=p->>'newRecovery' where id=a.id;
     delete from inteligence.sessions where owner_id=a.id;
    end if;
   else
    if a.email is not null and (a.email is distinct from mail or a.birth_date is distinct from dob) then return '{"err":"code"}';end if;
    if a.id is null or a.recovery_hash is distinct from p->>'recovery' then return '{"err":"code"}'; end if;
    update inteligence.accounts set password_hash=extensions.crypt(pw,extensions.gen_salt('bf',10)),recovery_hash=p->>'newRecovery' where id=a.id;
    delete from inteligence.sessions where owner_id=a.id;
    delete from inteligence.verifications where owner_id=a.id;
   end if;
  end if;
  tok:=p->>'session';
  insert into inteligence.sessions values(tok,a.id,now()+interval '30 days');
 end if;
 if tok is not null then
  select s.owner_id,x.display_name,x.handle into uid,uname,handle_in from inteligence.sessions s join inteligence.accounts x on x.id=s.owner_id where s.token=tok and s.expires>now();
  if uid is null then return '{"err":"session"}'; end if;
 elsif cmd not in ('status','reserve','finish','fail','classify') then return '{"err":"session"}';
 end if;
 who:=coalesce(uid::text,'guest:'||(p->>'visitor'));
 if who is null then return '{"err":"session"}'; end if;
 if cmd='contact' then
  if not exists(select 1 from inteligence.accounts where id=uid and password_hash=extensions.crypt(pw,password_hash)) then return '{"err":"login"}';end if;
  if mail is null or mail not like '%_@_%._%' or length(mail)>254 or dob is null or dob>current_date or dob<date '1900-01-01' then return '{"err":"contact"}';end if;
  if exists(select from inteligence.accounts where id=uid and verified_at is not null) then return '{"err":"verified"}';end if;
  if exists(select from inteligence.accounts where email=mail and birth_date=dob and verified_at is not null and id<>uid) then return '{"err":"taken"}';end if;
  update inteligence.accounts set email=mail,birth_date=dob,student_id=null where id=uid and verified_at is null;
  delete from inteligence.verifications where owner_id=uid;
 end if;
 if cmd='logout' then delete from inteligence.sessions where token=tok;return '{}'; end if;
 if cmd='deleteAccount' then
  if not exists(select 1 from inteligence.accounts where id=uid and password_hash=extensions.crypt(pw,password_hash)) then return '{"err":"login"}'; end if;
  if exists(select 1 from inteligence.orders where owner_id=uid and status in ('pending','creating') and expires>now()) then return '{"err":"pending"}'; end if;
  delete from inteligence.accounts where id=uid;
  delete from inteligence.counters where k like 'use:'||who||':%';
  delete from inteligence.requests where actor=who;
  return '{}';
 end if;
 if tid is not null and not exists(select from inteligence.threads where owner_id=uid and id=tid) then return '{"err":"missing"}'; end if;
 if cmd='history' then
  select jsonb_agg(t order by t.pinned desc,t.updated desc) into logdata from (select id,title,pinned,updated from inteligence.threads where owner_id=uid order by pinned desc,updated desc limit 1000)t;
  return jsonb_build_object('threads',coalesce(logdata,'[]'));
 elsif cmd='gallery' then
  select jsonb_agg(t) into logdata from (select x.id,x.question,x.thread_id,x.created from inteligence.turns x join inteligence.threads y on y.id=x.thread_id where y.owner_id=uid and x.image is not null order by x.created desc limit 80)t;
  return jsonb_build_object('images',coalesce(logdata,'[]'));
 elsif cmd='picture' then
  select x.image into uname from inteligence.turns x join inteligence.threads y on y.id=x.thread_id where y.owner_id=uid and x.id=(p->>'id')::uuid;
  if uname is null then return '{"err":"missing"}'; end if;
  return jsonb_build_object('image',uname);
 elsif cmd='turns' then
  select jsonb_agg(t order by t.created) into logdata from (select id,question,answer,model,image is not null as picture,created from inteligence.turns where thread_id=tid and (p->>'before' is null or created<(p->>'before')::timestamptz) order by created desc limit 60)t;
  return jsonb_build_object('turns',coalesce(logdata,'[]'));
 elsif cmd='rename' then update inteligence.threads set title=left(trim(p->>'title'),86) where id=tid and owner_id=uid;return '{}';
 elsif cmd='pin' then update inteligence.threads set pinned=not pinned where id=tid and owner_id=uid;return '{}';
 elsif cmd='remove' then delete from inteligence.threads where id=tid and owner_id=uid;return '{}';
 end if;
 if uid is not null then
  is_student:=inteligence.enrolled(uid);
  if is_student then cfg.messages:=cfg.student_messages;cfg.images:=cfg.student_images;end if;
 end if;
 if cmd='reserve' then
  if uid is null and isimg then return '{"err":"member"}'; end if;
  perform pg_advisory_xact_lock(hashtextextended(who,0));
  if exists(select from inteligence.requests where actor=who and not done and created>now()-interval '180 seconds') then return '{"err":"busy"}'; end if;
  if uid is null then
   v_key:='visitor:'||network||':'||to_char(now(),'YYYY-MM-DD');
   insert into inteligence.counters as c values(v_key,1,now()+interval '2 days') on conflict (k) do update set value=c.value+1 returning value into cnt;
   if cnt>20 then return '{"err":"rate"}'; end if;
  end if;
  v_key:='use:'||who||':'||thismonth||':'||isimg::text;
  free_count:=case when isimg then cfg.images when uid is null then cfg.guest else cfg.messages end;
  v_prepaid:=coalesce((select value from inteligence.counters where k=v_key),0)>=free_count;
  if uid is not null then
   select * into a from inteligence.accounts where id=uid for update;
   select coalesce(sum(cost),0) into current_cost from inteligence.requests where actor=who and month_key=thismonth and not requests.prepaid;
  end if;
  if v_prepaid and (uid is null or (case when isimg then a.extra_images else a.extra_messages end)<1) then return '{"err":"quota"}';end if;
  if not v_prepaid and current_cost>=2000000 then return '{"err":"limitcost"}';end if;
  insert into inteligence.budget(month_key) values(thismonth) on conflict do nothing;
  select * into b from inteligence.budget where month_key=thismonth for update;
  if amount<=0 or b.usd_micro+b.prepaid_micro+amount>cfg.monthly_total or (not v_prepaid and (b.usd_micro+amount>cfg.cap or (isimg and b.img_micro+amount>cfg.image_cap))) then return '{"err":"budget"}'; end if;
  if v_prepaid then
   update inteligence.accounts set extra_images=extra_images-case when isimg then 1 else 0 end,extra_messages=extra_messages-case when isimg then 0 else 1 end where id=uid;
   update inteligence.budget set prepaid_micro=prepaid_micro+amount where month_key=thismonth;
  else
   update inteligence.budget set usd_micro=usd_micro+amount,img_micro=img_micro+case when isimg then amount else 0 end where month_key=thismonth;
   insert into inteligence.counters as c values(v_key,1,now()+interval '40 days') on conflict(k) do update set value=c.value+1;
  end if;
  insert into inteligence.requests(actor,month_key,image,cost,prepaid) values(who,thismonth,isimg,amount,v_prepaid) returning id into mid;
  select jsonb_agg(t order by t.created) into logdata from (select left(question,3000) question,left(answer,5000) answer,created from inteligence.turns where thread_id=tid order by created desc limit 7)t;
  return jsonb_build_object('ticket',mid,'economy',not v_prepaid and current_cost>1500000,'context',coalesce(logdata,'[]'));
 elsif cmd in ('finish','fail') then
  select * into rq from inteligence.requests where id=(p->>'ticket')::uuid and actor=who and not done for update;
  if rq.id is null or amount<0 then return '{"err":"missing"}';end if;
  if rq.prepaid then
   if cmd='fail' then
    update inteligence.accounts set extra_images=extra_images+case when rq.image then 1 else 0 end, extra_messages=extra_messages+case when rq.image then 0 else 1 end where id=uid;
   end if;
   update inteligence.budget set prepaid_micro=prepaid_micro-rq.cost+amount where month_key=rq.month_key;
  else
  update inteligence.budget set usd_micro=usd_micro-rq.cost+amount,img_micro=img_micro+case when rq.image then amount-rq.cost else 0 end where month_key=rq.month_key;
  end if;
  update inteligence.requests set plan_cost=coalesce((p->>'planCost')::int,0),plan_in=coalesce((p->>'planIn')::int,0),plan_out=coalesce((p->>'planOut')::int,0),done=true,cost=amount,model=p->>'model' where id=rq.id;
  if cmd='fail' then
   update inteligence.counters set value=greatest(0,value-1) where not rq.prepaid and k='use:'||who||':'||rq.month_key||':'||rq.image::text;
  elsif uid is not null then
   if tid is null then insert into inteligence.threads(owner_id,title) values(uid,left(p->>'question',65)) returning id into tid;end if;
   insert into inteligence.turns(thread_id,question,answer,model,image) values(tid,p->>'question',p->>'answer',p->>'model',p->>'picture') returning id into mid;
   update inteligence.threads set updated=now() where id=tid;
   outp:=jsonb_build_object('thread',tid,'turn',mid);
  end if;
 end if;
 if random()<0.015 then
  delete from inteligence.sessions where expires<now();
  delete from inteligence.counters where expires<now();
  delete from inteligence.requests where created<now()-interval '40 days';
 end if;
 select coalesce(max(value) filter(where k like '%:false'),0),coalesce(max(value) filter(where k like '%:true'),0) into msg,img from inteligence.counters where k like 'use:'||who||':'||thismonth||':%';
 if uid is not null then select * into a from inteligence.accounts where id=uid;end if;
 return outp||jsonb_build_object('user',case when uid is not null then jsonb_build_object('name',uname,'handle',handle_in,'student',is_student,'contact',a.email is not null,'verified',a.verified_at is not null) end,'usage',jsonb_build_object('month',thismonth,'used',msg,'extraMessages',coalesce(a.extra_messages,0),'extraImages',coalesce(a.extra_images,0),'limit',case when uid is null then cfg.guest else cfg.messages end,'images',img,'maxImages',case when uid is null then 0 else cfg.images end));
end;
$app$;
revoke all on function inteligence.core(text,jsonb) from public,anon,authenticated;
grant execute on function inteligence.core(text,jsonb) to service_role;
create or replace function public.inteligence_app(cmd text,p jsonb) returns jsonb language sql security invoker set search_path='' as $$ select inteligence.core(cmd,p) $$;
revoke all on function public.inteligence_app(text,jsonb) from public,anon,authenticated;
grant execute on function public.inteligence_app(text,jsonb) to service_role;
