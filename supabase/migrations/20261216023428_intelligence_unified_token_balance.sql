-- US$ 1 per 1,000,000 Integro tokens. All amounts are integers.
alter table inteligence.settings
 add column monthly_tokens bigint not null default 1800000 check (monthly_tokens>0),
 add column trial_tokens bigint not null default 22500 check (trial_tokens>0),
 add column pix_base_cents integer not null default 0 check (pix_base_cents between 0 and 1000000);
alter table inteligence.accounts add column paid_tokens bigint not null default 0 check(paid_tokens>=0);
alter table inteligence.orders add column tokens bigint not null default 0 check(tokens>=0);
alter table inteligence.requests
 add column free_debit bigint not null default 0 check(free_debit>=0),
 add column paid_debit bigint not null default 0 check(paid_debit>=0),
 add column extra_at_start bigint not null default 0,
 add column pedagogical boolean not null default false,
 add column raw_in bigint not null default 0 check(raw_in>=0),
 add column raw_out bigint not null default 0 check(raw_out>=0),
 add column metering jsonb;
create index if not exists intelligence_actor_month on inteligence.requests(actor,month_key);

-- Stop instead of discarding an outstanding legacy entitlement or in-flight payment.
do $guard$
begin
 if exists(select from inteligence.accounts where extra_messages>0 or extra_images>0)
 or exists(select from inteligence.orders where status in ('creating','pending'))
 or exists(select from inteligence.requests where not done)
 then raise exception 'Reconcile existing credits, pending payments or requests before migration';end if;
end;$guard$;
update inteligence.packages set active=false;
insert into inteligence.packages(code,messages,images,cents,active) values('tokens',0,0,100,false);

-- Carry the current month's recorded expense once. No synthetic raw API counts.
with historical as (
 select id,actor,greatest(0,cost+art_cost) charge,
 sum(greatest(0,cost+art_cost)) over(partition by actor order by created,id) running
 from inteligence.requests where done and month_key=to_char(now() at time zone 'America/Manaus','YYYY-MM')
)
update inteligence.requests r set free_debit=greatest(0,h.charge-greatest(0,h.running-
 case when h.actor like 'guest:%' then s.trial_tokens else s.monthly_tokens end))
from historical h,inteligence.settings s where s.id=1 and r.id=h.id;

CREATE OR REPLACE FUNCTION inteligence.core(cmd text, p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 mail text:=lower(trim(p->>'email'));dob date:=(p->>'birth')::date; linked uuid;purpose text:=p->>'purpose';
 is_student boolean:=false; v_prepaid boolean:=false; allowance bigint; total_spent bigint; held bigint; billed bigint;
 uid uuid; uname text; tok text:=p->>'token'; network text:=p->>'network';
 handle_in text:=lower(trim(p->>'handle')); pw text:=p->>'password'; display_in text:=left(trim(p->>'name'),55);
 a inteligence.accounts%rowtype; cfg inteligence.settings%rowtype; b inteligence.budget%rowtype;
 rq inteligence.requests%rowtype; tid uuid:=(p->>'thread')::uuid; mid uuid;
 who text; thismonth text:=to_char(now() at time zone 'America/Manaus','YYYY-MM');
 v_key text; cnt bigint; raw_input bigint; raw_output bigint; outp jsonb:='{}'; logdata jsonb;
 isimg boolean:=coalesce((p->>'imageMode')::boolean,false); amount bigint:=coalesce((p->>'amount')::bigint,0);
 v_used bigint; v_free bigint; v_paid bigint; reserve_art bigint:=350000; img_charge bigint;
 template_id uuid; payload jsonb; scope_name text:=coalesce(p->>'scope','');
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
  if cmd='login' and position('@' in handle_in)>0 then
   -- A parent can register multiple students. Never select one arbitrarily.
   select case when count(*)=1 then min(x.handle) end into handle_in
     from inteligence.accounts x where lower(trim(x.email))=handle_in;
   if handle_in is null then
    perform extensions.crypt(coalesce(pw,''),extensions.gen_salt('bf',10));
    return '{"err":"login"}';
   end if;
  end if;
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
  perform pg_advisory_xact_lock(hashtextextended(who,0));
  if exists(select from inteligence.requests where actor=who and not done and created>now()-interval '6 minutes') then return '{"err":"busy"}';end if;
  if not exists(select 1 from inteligence.accounts where id=uid and password_hash=extensions.crypt(pw,password_hash)) then return '{"err":"login"}'; end if;
  if exists(select 1 from inteligence.orders where owner_id=uid and status in ('pending','creating') and expires>now()) then return '{"err":"pending"}'; end if;
  delete from inteligence.accounts where id=uid;
  delete from inteligence.counters where k like 'use:'||who||':%';
  delete from inteligence.requests where actor=who;
  return '{}';
 end if;
 if tid is not null and not exists(select from inteligence.threads where owner_id=uid and id=tid) then return '{"err":"missing"}'; end if;
 if cmd in ('models','modelput','modelremove','modelpick') then
  if uid is null then return '{"err":"session"}';end if;
  select * into a from inteligence.accounts where id=uid for update;
  template_id:=nullif(p->>'modelId','')::uuid;
  if template_id is not null and not exists(select from inteligence.models m where m.owner_id=uid and m.id=template_id) then return '{"err":"missing"}';end if;
  if cmd='modelput' then
   payload:=p->'data';
   if payload is null or jsonb_typeof(payload)<>'object' or octet_length(payload::text)>45000 or coalesce(length(trim(payload->>'name')),0) not between 1 and 80 then return '{"err":"input"}';end if;
   if template_id is null then
    if (select count(*) from inteligence.models m where m.owner_id=uid)>=35 then return '{"err":"modelLimit"}';end if;
    insert into inteligence.models(owner_id,data) values(uid,payload) returning id into template_id;
   else
    update inteligence.models set data=payload,updated=now() where owner_id=uid and id=template_id;
   end if;
   if scope_name in ('activity','plan') and (payload->>'kind') is distinct from scope_name then raise exception 'invalid model type';end if;
   update inteligence.accounts set
    activity_model=case when activity_model=template_id and (payload->>'kind') is distinct from 'activity' then null else activity_model end,
    plan_model=case when plan_model=template_id and (payload->>'kind') is distinct from 'plan' then null else plan_model end
    where id=uid and (activity_model=template_id or plan_model=template_id);
  elsif cmd='modelremove' then
   delete from inteligence.models where owner_id=uid and id=template_id;
  end if;
  if cmd='modelpick' or (cmd='modelput' and p->>'activate'='true') then
   if scope_name in ('activity','plan') then
    if template_id is not null and not exists(select from inteligence.models where id=template_id and owner_id=uid and data->>'kind'=scope_name) then return '{"err":"input"}';end if;
    if scope_name='activity' then update inteligence.accounts set activity_model=template_id where id=uid;
    else update inteligence.accounts set plan_model=template_id where id=uid; end if;
   else update inteligence.accounts set active_model=template_id where id=uid;
   end if;
  end if;
  select jsonb_agg(jsonb_build_object('id',m.id,'data',m.data) order by m.updated desc) into logdata from inteligence.models m where m.owner_id=uid;
  return jsonb_build_object('models',coalesce(logdata,'[]'::jsonb),'activeModel',(select active_model from inteligence.accounts where id=uid),'defaults',(select jsonb_build_object('activity',activity_model,'plan',plan_model) from inteligence.accounts where id=uid));
 end if;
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
  select jsonb_agg(t order by t.created) into logdata from (select id,question,answer,model,kind,worksheet,teaching,image is not null as picture,created from inteligence.turns where thread_id=tid and (p->>'before' is null or created<(p->>'before')::timestamptz) order by created desc limit 60)t;
  return jsonb_build_object('turns',coalesce(logdata,'[]'));
 elsif cmd='rename' then update inteligence.threads set title=left(trim(p->>'title'),86) where id=tid and owner_id=uid;return '{}';
 elsif cmd='pin' then update inteligence.threads set pinned=not pinned where id=tid and owner_id=uid;return '{}';
 elsif cmd='remove' then delete from inteligence.threads where id=tid and owner_id=uid;return '{}';
 end if;
 if uid is not null then is_student:=inteligence.enrolled(uid);end if;
 allowance:=case when uid is null then cfg.trial_tokens else cfg.monthly_tokens end;
 if cmd in ('reserve_art','reserve','finish','fail') then
  perform pg_advisory_xact_lock(hashtextextended(who,0));
  if uid is not null then
   select * into strict a from inteligence.accounts where id=uid for update;
  end if;
 end if;
 if cmd='reserve_art' then
  if uid is null then return '{"err":"session"}';end if;
  select * into rq from inteligence.requests where id=(p->>'ticket')::uuid and actor=who and not done and not image and pedagogical and not art_reserved for update;
  if rq.id is null then return '{"err":"missing"}';end if;
  if amount>=rq.free_units+rq.extra_at_start then return '{"err":"quota"}';end if;
  select * into strict b from inteligence.budget where month_key=rq.month_key for update;
  if b.usd_micro+b.prepaid_micro+reserve_art>cfg.monthly_total or (not rq.prepaid and b.usd_micro+reserve_art>cfg.cap) then return '{"err":"budget"}';end if;
  update inteligence.budget set
   prepaid_micro=prepaid_micro+case when rq.prepaid then reserve_art else 0 end,
   usd_micro=usd_micro+case when rq.prepaid then 0 else reserve_art end where month_key=rq.month_key;
  update inteligence.requests set art_reserved=true,art_paid=rq.prepaid where id=rq.id;
  return '{"ok":true}';
 end if;
 if cmd='reserve' then
  if (uid is null and (p->>'mode'='pedagogy' or isimg)) or (p->>'mode'='pedagogy' and isimg) then return '{"err":"member"}';end if;
  if exists(select from inteligence.requests where actor=who and not done and created>now()-interval '6 minutes') then return '{"err":"busy"}'; end if;
  -- A timed out provider call cannot settle after a replacement request starts.
  for rq in select * from inteligence.requests where actor=who and not done for update loop
   held:=rq.cost+case when rq.art_reserved then reserve_art else 0 end;
   update inteligence.budget set usd_micro=greatest(0,usd_micro-case when rq.prepaid then 0 else held end),
     prepaid_micro=greatest(0,prepaid_micro-case when rq.prepaid then held else 0 end) where month_key=rq.month_key;
   update inteligence.requests set done=true,cost=0,model='timeout' where id=rq.id;
  end loop;
  if uid is null then
   v_key:='visitor:'||network||':'||to_char(now(),'YYYY-MM-DD');
   insert into inteligence.counters as c values(v_key,1,now()+interval '2 days') on conflict (k) do update set value=c.value+1 returning value into cnt;
   if cnt>20 then return '{"err":"rate"}'; end if;
  end if;
  select coalesce(sum(free_debit),0) into v_used from inteligence.requests where actor=who and month_key=thismonth and done;
  v_free:=greatest(0,allowance-v_used);
  v_paid:=coalesce(a.paid_tokens,0);
  if v_free+v_paid=0 then return '{"err":"quota"}';end if;
  v_prepaid:=v_free=0;
  insert into inteligence.budget(month_key) values(thismonth) on conflict do nothing;
  select * into b from inteligence.budget where month_key=thismonth for update;
  if amount<=0 or b.usd_micro+b.prepaid_micro+amount>cfg.monthly_total or (not v_prepaid and b.usd_micro+amount>cfg.cap) then return '{"err":"budget"}'; end if;
  update inteligence.budget set
   prepaid_micro=prepaid_micro+case when v_prepaid then amount else 0 end,
   usd_micro=usd_micro+case when v_prepaid then 0 else amount end where month_key=thismonth;
  insert into inteligence.requests(actor,month_key,image,cost,prepaid,free_units,extra_at_start,pedagogical)
   values(who,thismonth,isimg,amount,v_prepaid,v_free,v_paid,coalesce(p->>'mode'='pedagogy',false)) returning id into mid;
  select jsonb_agg(t order by t.created) into logdata from (select left(question,3000) question,left(answer,5000) answer,created from inteligence.turns where thread_id=tid order by created desc limit 7)t;
  return jsonb_build_object('ticket',mid,'available',v_free+v_paid,'economy',v_free+v_paid<300000,'context',coalesce(logdata,'[]'));
 elsif cmd in ('finish','fail') then
  select * into rq from inteligence.requests where id=(p->>'ticket')::uuid and actor=who and not done for update;
  if rq.id is null or amount<0 then return '{"err":"missing"}';end if;
  img_charge:=case when rq.art_reserved then greatest(0,coalesce((p->>'artCost')::bigint,0)) else 0 end;
  held:=rq.cost+case when rq.art_reserved then reserve_art else 0 end;
  -- Debit the successful request once. Never collect a later top-up for an older request.
  v_free:=0;v_paid:=0;
  if cmd='finish' then
   billed:=amount+case when coalesce(length(p->>'picture'),0)>0 then img_charge else 0 end;
   v_free:=least(billed,rq.free_units);
   v_paid:=least(billed-v_free,rq.extra_at_start,coalesce(a.paid_tokens,0));
   if v_paid>0 then
    update inteligence.accounts set paid_tokens=paid_tokens-v_paid where id=uid;
   end if;
  end if;
  update inteligence.budget set
   usd_micro=usd_micro-case when rq.prepaid then 0 else held end+amount+img_charge-v_paid,
   prepaid_micro=prepaid_micro-case when rq.prepaid then held else 0 end+v_paid,
   img_micro=img_micro+img_charge+case when rq.image then amount else 0 end
   where month_key=rq.month_key;
  update inteligence.requests set plan_cost=coalesce((p->>'planCost')::int,0),plan_in=coalesce((p->>'planIn')::int,0),plan_out=coalesce((p->>'planOut')::int,0),
    done=true,cost=amount,model=p->>'model',art_cost=img_charge,free_debit=v_free,paid_debit=v_paid,
    raw_in=coalesce((p->>'rawIn')::bigint,0),raw_out=coalesce((p->>'rawOut')::bigint,0),metering=p->'metering'
   where id=rq.id;
  if cmd='finish' then
   outp:=jsonb_build_object('debited',v_free+v_paid);
   if uid is not null then
    if tid is null then insert into inteligence.threads(owner_id,title) values(uid,left(p->>'question',65)) returning id into tid;end if;
    insert into inteligence.turns(thread_id,question,answer,model,image,kind,worksheet,teaching) values(tid,p->>'question',p->>'answer',p->>'model',p->>'picture',nullif(p->>'kind',''),case when p->>'kind'='activity' then p->'worksheet' end,case when rq.pedagogical then p->'teaching' end) returning id into mid;
    update inteligence.threads set updated=now() where id=tid;
    outp:=outp||jsonb_build_object('thread',tid,'turn',mid);
   end if;
  end if;
 end if;
 if random()<0.015 then
  delete from inteligence.sessions where expires<now();
  delete from inteligence.counters where expires<now();
  delete from inteligence.requests where created<now()-interval '40 days';
 end if;
 if uid is not null then select * into a from inteligence.accounts where id=uid;end if;
 select coalesce(sum(free_debit),0),coalesce(sum(free_debit+paid_debit),0),
    coalesce(sum(raw_in),0),coalesce(sum(raw_out),0)
 into v_used,total_spent,raw_input,raw_output from inteligence.requests
 where actor=who and month_key=thismonth and done;
 v_free:=greatest(0,allowance-v_used);
 v_paid:=coalesce(a.paid_tokens,0);
 return outp||jsonb_build_object('user',case when uid is not null then jsonb_build_object('name',uname,'handle',handle_in,'student',is_student,'contact',a.email is not null,'verified',a.verified_at is not null) end,
 'usage',jsonb_build_object('month',thismonth,'limit',allowance,'used',v_used,'spentTokens',total_spent,'freeTokens',v_free,'paidTokens',v_paid,'balance',v_free+v_paid,
 'inputTokens',raw_input,'outputTokens',raw_output,'images',0,'maxImages',case when uid is null then 0 else 1 end,'extraMessages',v_paid,'extraImages',0));
end;
$function$;

CREATE OR REPLACE FUNCTION public.intelligence_pay(cmd text, p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare uid uuid; o inteligence.orders%rowtype; qty bigint; sale_price bigint; cfg inteligence.settings%rowtype; minimum bigint; oid uuid:=(p->>'id')::uuid; result jsonb; req uuid:=(p->>'request')::uuid; stamp timestamptz:=clock_timestamp();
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
  select * into strict cfg from inteligence.settings where id=1;
  minimum:=coalesce(ceil(100.0*cfg.monthly_tokens/nullif(cfg.pix_base_cents,0))::bigint,1);
  if cmd='list' then
   select jsonb_agg(t order by t.created desc) into result from
    (select id,created,pack,tokens,amount,case when status in ('pending','creating') and expires<now() then 'expired' else status end as status,paid_at,expires from inteligence.orders where owner_id=uid order by created desc limit 150)t;
   return jsonb_build_object('orders',coalesce(result,'[]'::jsonb),'catalog','[]'::jsonb,
    'usage',inteligence.core('status',jsonb_build_object('token',p->>'token'))->'usage',
    'tariff',jsonb_build_object('base',cfg.monthly_tokens,'cents',cfg.pix_base_cents,'min',minimum,'max',10*cfg.monthly_tokens));
  elsif cmd='create' then
   if p->>'pack' is distinct from 'tokens' or req is null or cfg.pix_base_cents=0
    or coalesce(p->>'tokens','') !~ '^[0-9]{1,10}$' or coalesce(p->>'amount','') !~ '^[0-9]{1,9}$' then return '{"err":"input"}';end if;
   qty:=(p->>'tokens')::bigint;
   if qty not between minimum and 10*cfg.monthly_tokens then return '{"err":"input"}';end if;
   sale_price:=(qty*cfg.pix_base_cents+cfg.monthly_tokens-1)/cfg.monthly_tokens;
   if sale_price is distinct from (p->>'amount')::int then return '{"err":"price"}';end if;
   perform pg_advisory_xact_lock(hashtextextended('ii-pay-'||uid::text,0));
   perform 1 from inteligence.accounts where id=uid for update;
   select * into o from inteligence.orders where owner_id=uid and request_id=req for update;
   if o.id is not null and (o.pack<>'tokens' or o.tokens<>qty or o.amount<>sale_price) then return '{"err":"input"}';end if;
   if o.id is null then
    select * into o from inteligence.orders where owner_id=uid and pack='tokens' and tokens=qty and amount=sale_price and status in ('pending','creating') and expires>now() order by created desc limit 1 for update;
   end if;
   if o.id is null then
    if (select count(*) from inteligence.orders where owner_id=uid and created>now()-interval '1 hour')>=10 then return '{"err":"rate"}';end if;
    if exists(select 1 from inteligence.budget where month_key=to_char(now() at time zone 'America/Manaus','YYYY-MM') and usd_micro+prepaid_micro+500000>(select monthly_total from inteligence.settings where id=1)) then return '{"err":"budget"}';end if;
    insert into inteligence.orders(owner_id,pack,amount,messages,images,tokens,request_id) values(uid,'tokens',sale_price,0,0,qty,req) returning * into o;
    return jsonb_build_object('create',true,'id',o.id,'amount',o.amount,'tokens',o.tokens,'expires',o.expires);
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
   return jsonb_build_object('id',o.id,'check',true,'qr',o.qr_id,'amount',o.amount,'tokens',o.tokens,'expires',o.expires,'status',o.status);
  end if;
 elsif cmd='settle' then
  if o.status='paid' then return '{"status":"paid","duplicate":true}';end if;
  if o.owner_id is null or o.status not in ('pending','expired') or o.qr_id is distinct from p->>'qr' or o.amount is distinct from (p->>'amount')::int or not coalesce((p->>'payment')~'^pay_[A-Za-z0-9]{6,80}$',false) then return '{"err":"mismatch"}';end if;
  -- Only for late confirmation of a legacy payment. Preserve the sum of the two old fractions.
  if o.tokens=0 then
   select ceil(monthly_tokens*(o.messages::numeric/messages+o.images::numeric/images))::bigint into o.tokens from inteligence.settings where id=1;
   if coalesce(o.tokens,0)<=0 then return '{"err":"mismatch"}';end if;
  end if;
  update inteligence.orders set tokens=o.tokens,status='paid',provider_id=p->>'payment',net_cents=(p->>'net')::int,paid_at=now(),payload=null,encoded=null where id=o.id;
  update inteligence.accounts set paid_tokens=paid_tokens+o.tokens where id=o.owner_id;
  if not found then raise exception 'account missing';end if;
  perform inteligence.receipt(o.id);
  return jsonb_build_object('status','paid','tokens',o.tokens);
 end if;
 return jsonb_build_object('id',o.id,'amount',o.amount,'tokens',o.tokens,'status',case when o.status in ('pending','creating') and o.expires<now() then 'expired' else o.status end,'expires',o.expires,'payload',case when cmd in ('store','view','create') and o.expires>now() then o.payload end,'png',case when cmd in ('store','view','create') and o.expires>now() then o.encoded end);
end;$function$;

CREATE OR REPLACE FUNCTION inteligence.receipt(oid uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare o inteligence.orders%rowtype; cycle public.finance_cash_cycles%rowtype; receipt uuid; sale date; school constant uuid:='da5d33a5-616a-4abc-8f88-78f5ecb85cd4';
begin
 select * into o from inteligence.orders where id=oid and status='paid' and entry_id is null for update;
 if not found then return;end if;
 sale:=(o.paid_at at time zone 'America/Manaus')::date;
 select * into cycle from public.finance_cash_cycles where school_id=school and sale between start_date and end_date order by start_date desc limit 1 for share;
 if not found then raise exception 'cycle missing';end if;
 perform private.assert_finance_cycle_writable(school,cycle.id,sale,false);
 insert into public.finance_entries(school_id,cash_cycle_id,entry_type,entry_date,student_name_snapshot,payer_name,payer_document,package_name_snapshot,gross_amount,discount_amount,amount_paid,payment_method,competence_month,description)
 values(school,cycle.id,'servico',sale,'Integro Intelligence','Comprador via Asaas','Não informado pelo Pix',case when o.tokens>0 then 'Recarga de '||o.tokens||' tokens Integro' else 'Recarga de '||o.messages||' mensagens e '||o.images||' imagens' end,o.amount/100.0,0,o.amount/100.0,'Pix',cycle.cycle_key,'Recarga Integro Intelligence • Pedido '||o.id::text||' • Asaas '||o.provider_id||' • Receita bruta, taxas sujeitas a conciliação.')
 returning id into receipt;
 update inteligence.orders set entry_id=receipt,finance_error=null where id=oid;
exception when others then
 update inteligence.orders set finance_error=left(sqlstate||' '||sqlerrm,240) where id=oid;
end;$function$;
