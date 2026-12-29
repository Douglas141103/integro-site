do $qa$
declare
 u uuid; tok text:=replace(gen_random_uuid()::text,'-','')||replace(gen_random_uuid()::text,'-','');
 req jsonb; r jsonb; result jsonb; sample record; cost_before bigint; cost_after bigint; bal bigint;
begin
 begin
 insert into inteligence.accounts(handle,display_name,password_hash,recovery_hash) values('qa'||left(tok,12),'QA Intelligence',tok,tok) returning id into u;
 insert into inteligence.sessions values(tok,u,now()+interval '1 minute');
 req:=jsonb_build_object('token',tok);
 for sample in select * from (values
 ('gpt-6-astra',65000,1800,'finish'),('gpt-6-astra',100,1800,'finish'),
 ('gpt-6.3-astra',48000,48000,'finish'),('gpt-image-2.6-flare',44500,44500,'finish'),
 ('gpt-6-astra',2000,0,'fail')) a(model,cost,debit,op) loop
 select coalesce(sum(usd_micro+prepaid_micro),0) into cost_before from inteligence.budget;
 bal:=(inteligence.core('status',req)#>>'{usage,balance}')::bigint;
 r:=inteligence.core('reserve',req||jsonb_build_object('amount',500000,'imageMode',sample.model like 'gpt-image%'));
 if r->>'basicDebit' is distinct from '1800' then raise exception 'reserve %',r->>'err'; end if;
 result:=inteligence.core(sample.op,req||jsonb_build_object('ticket',r->>'ticket','model',sample.model,'amount',sample.cost,'question','QA','answer','QA','metering',jsonb_build_array(jsonb_build_object('model',sample.model))));
 if (bal-(result#>>'{usage,balance}')::bigint) is distinct from sample.debit::bigint then raise exception 'wallet % % %',sample.model,bal,result->'usage';end if;
 select sum(usd_micro+prepaid_micro) into cost_after from inteligence.budget;
 if cost_after-cost_before<>sample.cost then raise exception 'budget';end if;
 if (inteligence.core('finish',req||jsonb_build_object('ticket',r->>'ticket','amount',100))->>'err') is distinct from 'missing' then raise exception 'duplicated settlement';end if;
 end loop;
 raise exception 'rollback_qa' using errcode='ZQ101';
 exception when sqlstate 'ZQ101' then null; end;
end;
$qa$;
