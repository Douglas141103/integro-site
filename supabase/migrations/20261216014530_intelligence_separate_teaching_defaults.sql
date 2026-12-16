alter table inteligence.accounts
 add column activity_model uuid references inteligence.models(id) on delete set null,
 add column plan_model uuid references inteligence.models(id) on delete set null;
create index ii_activity_model_ref on inteligence.accounts(activity_model) where activity_model is not null;
create index ii_plan_model_ref on inteligence.accounts(plan_model) where plan_model is not null;
CREATE OR REPLACE FUNCTION inteligence.core(cmd text, p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
 units int:=case when p->>'mode'='pedagogy' then 3 else 1 end;
 v_used int; v_free int; v_paid int; reserve_art bigint:=350000; img_charge bigint;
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
 if uid is not null then
  is_student:=inteligence.enrolled(uid);
  if is_student then cfg.messages:=cfg.student_messages;cfg.images:=cfg.student_images;end if;
 end if;
 if cmd='reserve_art' then
  if uid is null then return '{"err":"session"}';end if;
  perform pg_advisory_xact_lock(hashtextextended(who,0));
  select * into rq from inteligence.requests where id=(p->>'ticket')::uuid and actor=who and not done and not image and free_units+paid_units=3 and not art_reserved for update;
  if rq.id is null then return '{"err":"missing"}';end if;
  select * into a from inteligence.accounts where id=uid for update;
  v_key:='use:'||who||':'||rq.month_key||':true';
  v_prepaid:=coalesce((select value from inteligence.counters where k=v_key),0)>=cfg.images;
  if v_prepaid and a.extra_images<1 then return '{"err":"quota"}';end if;
  select * into strict b from inteligence.budget where month_key=rq.month_key for update;
  if b.usd_micro+b.prepaid_micro+reserve_art>cfg.monthly_total or (not v_prepaid and (b.usd_micro+reserve_art>cfg.cap or b.img_micro+reserve_art>cfg.image_cap)) then return '{"err":"budget"}';end if;
  if v_prepaid then
   update inteligence.accounts set extra_images=extra_images-1 where id=uid;
   update inteligence.budget set prepaid_micro=prepaid_micro+reserve_art where month_key=rq.month_key;
  else
   insert into inteligence.counters as c values(v_key,1,now()+interval '40 days') on conflict(k) do update set value=c.value+1;
   update inteligence.budget set usd_micro=usd_micro+reserve_art,img_micro=img_micro+reserve_art where month_key=rq.month_key;
  end if;
  update inteligence.requests set art_reserved=true,art_paid=v_prepaid where id=rq.id;
  return '{"ok":true}';
 end if;
 if cmd='reserve' then
  if units=3 and (uid is null or isimg) then return '{"err":"member"}';end if;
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
  v_used:=coalesce((select value from inteligence.counters where k=v_key),0);
  v_free:=least(units,greatest(0,free_count-v_used));
  v_paid:=units-v_free;
  v_prepaid:=v_free=0;
  if uid is not null then
   select * into a from inteligence.accounts where id=uid for update;
   select coalesce(sum(cost+case when art_paid then 0 else art_cost end),0) into current_cost from inteligence.requests where actor=who and month_key=thismonth and not requests.prepaid;
  end if;
  if v_paid>0 and (uid is null or (case when isimg then a.extra_images else a.extra_messages end)<v_paid) then return '{"err":"quota"}';end if;
  if not v_prepaid and current_cost>=2000000 then return '{"err":"limitcost"}';end if;
  insert into inteligence.budget(month_key) values(thismonth) on conflict do nothing;
  select * into b from inteligence.budget where month_key=thismonth for update;
  if amount<=0 or b.usd_micro+b.prepaid_micro+amount>cfg.monthly_total or (not v_prepaid and (b.usd_micro+amount>cfg.cap or (isimg and b.img_micro+amount>cfg.image_cap))) then return '{"err":"budget"}'; end if;
  if v_paid>0 then
   update inteligence.accounts set extra_images=extra_images-case when isimg then v_paid else 0 end,extra_messages=extra_messages-case when isimg then 0 else v_paid end where id=uid;
  end if;
  if v_prepaid then
   update inteligence.budget set prepaid_micro=prepaid_micro+amount where month_key=thismonth;
  else
   update inteligence.budget set usd_micro=usd_micro+amount,img_micro=img_micro+case when isimg then amount else 0 end where month_key=thismonth;
   insert into inteligence.counters as c values(v_key,v_free,now()+interval '40 days') on conflict(k) do update set value=c.value+v_free;
  end if;
  insert into inteligence.requests(actor,month_key,image,cost,prepaid,free_units,paid_units) values(who,thismonth,isimg,amount,v_prepaid,v_free,v_paid) returning id into mid;
  select jsonb_agg(t order by t.created) into logdata from (select left(question,3000) question,left(answer,5000) answer,created from inteligence.turns where thread_id=tid order by created desc limit 7)t;
  return jsonb_build_object('ticket',mid,'economy',not v_prepaid and current_cost>1500000,'context',coalesce(logdata,'[]'));
 elsif cmd in ('finish','fail') then
  select * into rq from inteligence.requests where id=(p->>'ticket')::uuid and actor=who and not done for update;
  if rq.id is null or amount<0 then return '{"err":"missing"}';end if;
  if cmd='fail' and rq.paid_units>0 then
   update inteligence.accounts set extra_images=extra_images+case when rq.image then rq.paid_units else 0 end,extra_messages=extra_messages+case when rq.image then 0 else rq.paid_units end where id=uid;
  end if;
  if rq.art_reserved then
   img_charge:=greatest(0,coalesce((p->>'artCost')::bigint,0));
   if cmd='fail' or coalesce(length(p->>'picture'),0)=0 then
    if rq.art_paid then
     update inteligence.accounts set extra_images=extra_images+1 where id=uid;
    else
     update inteligence.counters set value=greatest(0,value-1) where k='use:'||who||':'||rq.month_key||':true';
    end if;
   end if;
   if rq.art_paid then
    update inteligence.budget set prepaid_micro=prepaid_micro-reserve_art+img_charge where month_key=rq.month_key;
   else
    update inteligence.budget set usd_micro=usd_micro-reserve_art+img_charge,img_micro=img_micro-reserve_art+img_charge where month_key=rq.month_key;
   end if;
   update inteligence.requests set art_cost=img_charge where id=rq.id;
  end if;
  if rq.prepaid then
   update inteligence.budget set prepaid_micro=prepaid_micro-rq.cost+amount where month_key=rq.month_key;
  else
  update inteligence.budget set usd_micro=usd_micro-rq.cost+amount,img_micro=img_micro+case when rq.image then amount-rq.cost else 0 end where month_key=rq.month_key;
  end if;
  update inteligence.requests set plan_cost=coalesce((p->>'planCost')::int,0),plan_in=coalesce((p->>'planIn')::int,0),plan_out=coalesce((p->>'planOut')::int,0),done=true,cost=amount,model=p->>'model' where id=rq.id;
  if cmd='fail' then
   update inteligence.counters set value=greatest(0,value-rq.free_units) where not rq.prepaid and k='use:'||who||':'||rq.month_key||':'||rq.image::text;
  elsif uid is not null then
   if tid is null then insert into inteligence.threads(owner_id,title) values(uid,left(p->>'question',65)) returning id into tid;end if;
   insert into inteligence.turns(thread_id,question,answer,model,image,kind,worksheet,teaching) values(tid,p->>'question',p->>'answer',p->>'model',p->>'picture',nullif(p->>'kind',''),case when p->>'kind'='activity' then p->'worksheet' end,case when rq.paid_units+rq.free_units=3 then p->'teaching' end) returning id into mid;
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
$function$;
