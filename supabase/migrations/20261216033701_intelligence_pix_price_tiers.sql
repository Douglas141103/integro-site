-- Integro Intelligence 1.5.1. Token amounts and all Pix prices in BRL cents.
alter table inteligence.settings
 add column pix_10_cents integer not null default 490,
 add column pix_25_cents integer not null default 990,
 add column pix_50_cents integer not null default 1690,
 add column pix_200_cents integer not null default 5490,
 add constraint ordered_token_prices check (
  pix_10_cents>=100 and pix_10_cents<pix_25_cents and pix_25_cents<pix_50_cents
  and pix_50_cents<pix_200_cents and pix_200_cents<=1000000 and
  (pix_base_cents=0 or (pix_50_cents<pix_base_cents and pix_base_cents<pix_200_cents))
 );
do $activate$
begin
 update inteligence.settings set pix_base_cents=2990 where id=1 and pix_base_cents=0 and monthly_tokens=1800000;
 if not found then raise exception 'Check current price and monthly allowance before release'; end if;
end;$activate$;

CREATE OR REPLACE FUNCTION public.intelligence_pay(cmd text, p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare uid uuid; o inteligence.orders%rowtype; qty bigint; sale_price bigint; cfg inteligence.settings%rowtype; minimum bigint;maximum bigint:=18000000;
 sizes constant bigint[]:=array[180000,450000,900000,1800000,3600000];
 prices bigint[]; bands jsonb; idx int; span bigint; oid uuid:=(p->>'id')::uuid; result jsonb; req uuid:=(p->>'request')::uuid; stamp timestamptz:=clock_timestamp();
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
  minimum:=sizes[1];
  prices:=array[cfg.pix_10_cents,cfg.pix_25_cents,cfg.pix_50_cents,cfg.pix_base_cents,cfg.pix_200_cents];
  if cmd='list' then
   select jsonb_agg(jsonb_build_object('tokens',sizes[i],'cents',prices[i]) order by i) into bands
    from generate_subscripts(sizes,1) as indexes(i);
   select jsonb_agg(t order by t.created desc) into result from
    (select id,created,pack,tokens,amount,case when status in ('pending','creating') and expires<now() then 'expired' else status end as status,paid_at,expires from inteligence.orders where owner_id=uid order by created desc limit 150)t;
   return jsonb_build_object('orders',coalesce(result,'[]'::jsonb),'catalog','[]'::jsonb,
    'usage',inteligence.core('status',jsonb_build_object('token',p->>'token'))->'usage',
    'tokenPricing',jsonb_build_object('version',2,'enabled',cfg.pix_base_cents>0,'base',cfg.monthly_tokens,
      'min',minimum,'max',maximum,'points',bands),
    -- 1.5.0 multiplies a single unit rate. Only expose the exact 100% option to it.
    'tariff',jsonb_build_object('base',sizes[4],'cents',cfg.pix_base_cents,'min',sizes[4],'max',sizes[4]));
  elsif cmd='create' then
   if p->>'pack' is distinct from 'tokens' or req is null or cfg.pix_base_cents=0
    or coalesce(p->>'tokens','') !~ '^[0-9]{1,10}$' or coalesce(p->>'amount','') !~ '^[0-9]{1,9}$' then return '{"err":"input"}';end if;
   qty:=(p->>'tokens')::bigint;
   if qty not between minimum and maximum then return '{"err":"input"}';end if;
   -- Interpolate in integer cents and round upward exactly once.
   idx:=2;
   while idx<array_length(sizes,1) and qty>sizes[idx] loop idx:=idx+1;end loop;
   if qty>sizes[idx] then
    sale_price:=(qty*prices[idx]+sizes[idx]-1)/sizes[idx];
   else
    span:=sizes[idx]-sizes[idx-1];
    sale_price:=prices[idx-1]+((qty-sizes[idx-1])*(prices[idx]-prices[idx-1])+span-1)/span;
   end if;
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
revoke execute on function public.intelligence_pay(text,jsonb) from public,anon,authenticated;
grant execute on function public.intelligence_pay(text,jsonb) to service_role;
