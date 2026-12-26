-- Append the Pavão da Virada as species 26. Existing eggs, guardians, race tracks
-- and inventory IDs remain valid. Only the two inventory bounds are expanded.
do $virada$
declare src text; anchor text;
begin
 src:=pg_get_functiondef('public.box_egg(text,integer,jsonb,uuid,integer,uuid,text,text,integer)'::regprocedure);
 if position('''worlds'',27' in src)>0 then return; end if;
 anchor:='(pet->>''world'')::integer,-1) not between 0 and 25';
 if position('''worlds'',26' in src)=0 or (length(src)-length(replace(src,anchor,'')))<>2*length(anchor) then
   raise exception 'unexpected egg inventory format';
 end if;
 execute replace(replace(src,'''worlds'',26','''worlds'',27'),anchor,replace(anchor,'and 25','and 26'));
 src:=pg_get_functiondef('private.egg_progression_valid(jsonb,jsonb)'::regprocedure);
 anchor:=E'\nbegin\n';
 if position(anchor in src)=0 or position('''contentVersion'')::integer,0)<26' in src)=0 then raise exception 'unexpected progression format';end if;
 execute overlay(src placing E'begin\n if coalesce((new_save->>''contentVersion'')::integer,0)<27 and exists(select 1 from jsonb_array_elements(coalesce(old_save->''creatures'',''[]''::jsonb)||coalesce(old_save->''eggs'',''[]''::jsonb)) as items(item) where items.item->>''world''=''26'') then return false;end if;' from position(anchor in src)+1 for 5);
 src:=pg_get_functiondef('private.egg_fusion_rate(jsonb)'::regprocedure);
 anchor:='85000,100000,110000]';
 if position(anchor in src)=0 then raise exception 'unexpected fusion values';end if;
 execute replace(src,anchor,'85000,100000,110000,2027]');
 src:=pg_get_functiondef('private.egg_economic_wealth(jsonb)'::regprocedure);
 anchor:='elsif (p->>''world'')::integer=25 then v:=110000*r*m;';
 if position(anchor in src)=0 then raise exception 'unexpected creature values';end if;
 execute replace(src,anchor,anchor||' elsif (p->>''world'')::integer=26 then v:=2027*r*m;');
end $virada$;
notify pgrst,'reload schema';
