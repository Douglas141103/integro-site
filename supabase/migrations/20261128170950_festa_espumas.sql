alter table festa_lucilene.orders add column foam text not null default 'none' check(foam in ('none','lime','ginger'));
create or replace function festa_lucilene.api(action text, token text, arg jsonb) returns jsonb language plpgsql security definer set search_path=pg_catalog,festa_lucilene as $$
declare
  s stations; d drinks; g guests; o orders; manager boolean:=false; code text; kind text; result jsonb;
begin
  if action='pair' then
    if length(token)<>12 then raise exception 'Código inválido ou vencido'; end if;
    -- Client generates and persists its own secure token BEFORE pairing. A lost response can be retried.
    if coalesce(length(arg->>'secret'),0)<>64 then raise exception 'Ativação inválida'; end if;
    update stations set secret_hash=sha256(convert_to(arg->>'secret','UTF8'))
      where code_hash=sha256(convert_to(upper(token),'UTF8')) and expires>now()
        and (secret_hash is null or secret_hash=sha256(convert_to(arg->>'secret','UTF8'))) returning * into s;
    if s.id is null then raise exception 'Código inválido ou já utilizado'; end if;
    return jsonb_build_object('kind',s.kind);
  end if;
  if coalesce(token,'')='' then
    select exists(select 1 from public.profiles where id=auth.uid() and active is true and role='integro_admin') into manager;
    if not manager then raise exception 'Entre com a conta de administração do Portal'; end if;
    kind:='bar';
  else
    select * into s from stations where secret_hash=sha256(convert_to(token,'UTF8'));
    if not found then raise exception 'Tablet sem autorização'; end if;
    kind:=s.kind;
  end if;
  if action='issue' and manager then
    code:=upper(left(replace(gen_random_uuid()::text,'-',''),12));
    insert into stations(kind,code_hash) values(arg->>'kind',sha256(convert_to(code,'UTF8')));
    return jsonb_build_object('code',code);
  elsif action='state' then
    return jsonb_build_object('kind',kind,'manager',manager,
      'guests',(select coalesce(jsonb_agg(to_jsonb(t) order by name),'[]') from guests t),
      'drinks',(select coalesce(jsonb_agg(to_jsonb(t) order by case art when 'gin' then 1 when 'mule' then 2 when 'fusion' then 3 else 4 end,name),'[]') from drinks t where enabled or kind='bar'),
      'art',(select coalesce(jsonb_agg(to_jsonb(t) order by label),'[]') from art t where beer and kind='bar'),
      'orders',(select coalesce(jsonb_agg(to_jsonb(t) order by num),'[]') from (select num,guest,drink,recipe,art,qty,foam,stage,created from orders where kind='bar' and stage<3 order by num)t),
      'receipt',(select jsonb_build_object('num',num,'stage',stage,'drink',drink,'guest',guest,'qty',qty,'foam',foam) from orders where station=s.id and request=nullif(arg->>'receipt','')::uuid));
  elsif action='order' and kind='guest' then
    select * into o from orders where request=(arg->>'request')::uuid;
    if not found then
      select * into strict g from guests where id=(arg->>'guest')::uuid;
      select * into d from drinks where id=(arg->>'drink')::uuid and enabled for share;
      if not found then raise exception 'Bebida indisponível. Escolha outra bebida.'; end if;
      if coalesce(arg->>'foam','none') not in ('none','lime','ginger') or
         (coalesce(arg->>'foam','none')<>'none' and exists(select 1 from art where id=d.art and beer)) then raise exception 'Espuma inválida para esta bebida'; end if;
      insert into orders(request,station,guest_id,drink_id,guest,drink,recipe,art,qty,foam)
        values((arg->>'request')::uuid,s.id,g.id,d.id,g.name,d.name,d.recipe,d.art,(arg->>'qty')::int,coalesce(arg->>'foam','none'))
        on conflict(request) do nothing;
      select * into strict o from orders where request=(arg->>'request')::uuid;
    end if;
    if o.foam<>coalesce(arg->>'foam','none') or o.station<>s.id or o.guest_id<>(arg->>'guest')::uuid or o.drink_id<>(arg->>'drink')::uuid or o.qty<>(arg->>'qty')::int then raise exception 'Pedido incompatível'; end if;
    return jsonb_build_object('num',o.num);
  elsif kind='bar' then
    case action
    when 'guest' then insert into guests(name) values(trim(arg->>'name'));
    when 'beer' then
      if not exists(select 1 from art where id=arg->>'art' and beer) then raise exception 'Escolha uma imagem de cerveja'; end if;
      insert into drinks(name,recipe,art) values(trim(arg->>'name'),'Cerveja',arg->>'art');
    when 'availability' then
      update drinks set enabled=(arg->>'enabled')::boolean where id=(arg->>'id')::uuid;
    when 'advance' then
      update orders set stage=stage+1 where num=(arg->>'num')::bigint and stage=(arg->>'stage')::int and stage<3;
      if not found then raise exception 'Este pedido já foi atualizado'; end if;
    else raise exception 'Ação indisponível'; end case;
    return '{}'::jsonb;
  end if;
  raise exception 'Acesso não permitido';
exception when unique_violation then raise exception 'Esse nome já está cadastrado';
end $$;
