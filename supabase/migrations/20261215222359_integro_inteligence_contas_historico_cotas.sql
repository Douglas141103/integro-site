create schema if not exists inteligence;
revoke all on schema inteligence from public,anon,authenticated;
grant usage on schema inteligence to service_role;
create table inteligence.accounts(
 id uuid primary key default gen_random_uuid(), handle text unique not null, display_name text not null,
 password_hash text not null, recovery_hash text not null, created timestamptz not null default now());
create table inteligence.sessions(token text primary key, owner_id uuid references inteligence.accounts on delete cascade, expires timestamptz not null);
create table inteligence.threads(id uuid primary key default gen_random_uuid(),owner_id uuid not null references inteligence.accounts on delete cascade,title text not null,pinned boolean not null default false,updated timestamptz default now());
create index on inteligence.threads(owner_id,pinned desc,updated desc);
create table inteligence.turns(id uuid primary key default gen_random_uuid(), thread_id uuid not null references inteligence.threads on delete cascade, question text not null, answer text not null, model text not null, image text, created timestamptz default clock_timestamp());
create index on inteligence.turns(thread_id,created);
create table inteligence.counters(k text primary key, value bigint not null default 0, expires timestamptz not null);
create table inteligence.budget(month_key text primary key, usd_micro bigint not null default 0, img_micro bigint not null default 0);
create table inteligence.requests(id uuid primary key default gen_random_uuid(), actor text not null, month_key text not null, image boolean not null, cost bigint not null, done boolean default false, model text, created timestamptz not null default now());
create index on inteligence.requests(actor,created);
create table inteligence.settings(id int primary key check(id=1), guest int, messages int, images int, cap bigint, image_cap bigint);
insert into inteligence.settings values (1,5,300,1,85000000,15000000);
do $lock$
declare tab record;
begin
for tab in select tablename from pg_tables where schemaname='inteligence' loop
 execute format('alter table inteligence.%I enable row level security',tab.tablename);
end loop;
end $lock$;
revoke all on all tables in schema inteligence from public,anon,authenticated;
grant select,insert,update,delete on all tables in schema inteligence to service_role;

create function public.inteligence_app(cmd text, p jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $app$
declare
 uid uuid; uname text; tok text:=p->>'token'; network text:=p->>'network';
 handle_in text:=lower(trim(p->>'handle')); pw text:=p->>'password'; display_in text:=left(trim(p->>'name'),55);
 a inteligence.accounts%rowtype; cfg inteligence.settings%rowtype; b inteligence.budget%rowtype;
 rq inteligence.requests%rowtype; tid uuid:=(p->>'thread')::uuid; mid uuid;
 who text; thismonth text:=to_char(now() at time zone 'America/Manaus','YYYY-MM');
 v_key text; cnt bigint; msg bigint; img bigint; outp jsonb:='{}'; logdata jsonb;
 isimg boolean:=coalesce((p->>'imageMode')::boolean,false); amount bigint:=coalesce((p->>'amount')::bigint,0);
begin
 select * into strict cfg from inteligence.settings where id=1;
 if cmd in ('signup','login','recover','limit') then
  v_key:='rate:'||cmd||':'||network||':'||floor(extract(epoch from now())/case when cmd='signup' then 86400 when cmd='limit' then 60 else 900 end);
  insert into inteligence.counters as c values(v_key,1,now()+interval '2 days')
    on conflict (k) do update set value=c.value+1 returning value into cnt;
  if cnt>(case when cmd='signup' then 6 when cmd='limit' then 35 else 15 end) then return '{"err":"rate"}'; end if;
  if cmd='limit' then return '{}'; end if;
  if handle_in is null or handle_in !~ '^[a-z0-9][a-z0-9_.-]{2,31}$' or pw is null or char_length(pw)<8 or octet_length(pw)>72 then return '{"err":"fields"}'; end if;
  if cmd='signup' then
   if coalesce(length(display_in),0)<2 then return '{"err":"name"}'; end if;
   insert into inteligence.accounts(handle,display_name,password_hash,recovery_hash)
   values(handle_in,display_in,extensions.crypt(pw,extensions.gen_salt('bf',10)),p->>'newRecovery')
   on conflict (handle) do nothing returning * into a;
   if a.id is null then return '{"err":"taken"}'; end if;
  else
   select * into a from inteligence.accounts where handle=handle_in for update;
   if cmd='login' then
    if extensions.crypt(pw,coalesce(a.password_hash,extensions.gen_salt('bf',10))) is distinct from a.password_hash or a.id is null then return '{"err":"login"}'; end if;
   else
    if a.id is null or a.recovery_hash is distinct from p->>'recovery' then return '{"err":"code"}'; end if;
    update inteligence.accounts set password_hash=extensions.crypt(pw,extensions.gen_salt('bf',10)),recovery_hash=p->>'newRecovery' where id=a.id;
    delete from inteligence.sessions where owner_id=a.id;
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
 if cmd='logout' then delete from inteligence.sessions where token=tok;return '{}'; end if;
 if cmd='deleteAccount' then
  if not exists(select 1 from inteligence.accounts where id=uid and password_hash=extensions.crypt(pw,password_hash)) then return '{"err":"login"}'; end if;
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
  if coalesce((select value from inteligence.counters where k=v_key),0)>=(case when isimg then cfg.images when uid is null then cfg.guest else cfg.messages end) then return '{"err":"quota"}'; end if;
  insert into inteligence.budget(month_key) values(thismonth) on conflict do nothing;
  select * into b from inteligence.budget where month_key=thismonth for update;
  if amount<=0 or b.usd_micro+amount>cfg.cap or (isimg and b.img_micro+amount>cfg.image_cap) then return '{"err":"budget"}';end if;
  update inteligence.budget set usd_micro=usd_micro+amount,img_micro=img_micro+case when isimg then amount else 0 end where month_key=thismonth;
  insert into inteligence.requests(actor,month_key,image,cost) values(who,thismonth,isimg,amount) returning id into mid;
  insert into inteligence.counters as c values(v_key,1,now()+interval '40 days') on conflict(k) do update set value=c.value+1;
  select jsonb_agg(t order by t.created) into logdata from (select left(question,3000) question,left(answer,5000) answer,created from inteligence.turns where thread_id=tid order by created desc limit 7)t;
  return jsonb_build_object('ticket',mid,'context',coalesce(logdata,'[]'));
 elsif cmd in ('finish','fail') then
  select * into rq from inteligence.requests where id=(p->>'ticket')::uuid and actor=who and not done for update;
  if rq.id is null or amount<0 then return '{"err":"missing"}';end if;
  update inteligence.budget set usd_micro=usd_micro-rq.cost+amount,img_micro=img_micro+case when rq.image then amount-rq.cost else 0 end where month_key=rq.month_key;
  update inteligence.requests set done=true,cost=amount,model=p->>'model' where id=rq.id;
  if cmd='fail' then
   update inteligence.counters set value=greatest(0,value-1) where k='use:'||who||':'||rq.month_key||':'||rq.image::text;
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
 return outp||jsonb_build_object('user',case when uid is not null then jsonb_build_object('name',uname,'handle',handle_in) end,'usage',jsonb_build_object('month',thismonth,'used',msg,'limit',case when uid is null then cfg.guest else cfg.messages end,'images',img,'maxImages',case when uid is null then 0 else cfg.images end));
end;
$app$;
revoke all on function public.inteligence_app(text,jsonb) from public,anon,authenticated;
grant execute on function public.inteligence_app(text,jsonb) to service_role;
