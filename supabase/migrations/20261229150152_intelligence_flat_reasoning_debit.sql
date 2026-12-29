-- Apply only to new successful answers. Keep requests.cost and provider budgets at measured cost.
do $migration$
declare
 src text := pg_get_functiondef('inteligence.core(text,jsonb)'::regprocedure);
 updated text;
begin
 if position('''basicDebit''' in src)>0 then return; end if;
 if position('billed:=amount+case' in src)=0 or position('''ticket'',mid,''available''' in src)=0
   or position('amount+img_charge-v_paid' in src)=0 or position('else 0 end+v_paid,' in src)=0 then
   raise exception 'Unexpected Intelligence settlement definition';
 end if;
 updated := replace(src, $old$'ticket',mid,'available'$old$,
   $new$'ticket',mid,'basicDebit',greatest(1,round(allowance::numeric/1000)::bigint),'available'$new$);
 updated := replace(updated,'billed:=amount+case',$new$billed:=case
      when not rq.image and (p->>'layoutAnalysis') is distinct from 'true'
       and p->>'model'='gpt-6-astra'
       and not coalesce((p->'metering') @> '[{"model":"gpt-6.3-astra"}]'::jsonb,false)
      then greatest(1,round(allowance::numeric/1000)::bigint)
      else amount end+case$new$);
 -- A very short answer may cost less than the flat wallet debit.
 updated := replace(updated,'amount+img_charge-v_paid','amount+img_charge-least(v_paid,amount+img_charge)');
 updated := replace(updated,'else 0 end+v_paid,','else 0 end+least(v_paid,amount+img_charge),');
 execute updated;
end;
$migration$;
