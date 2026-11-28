create schema festa_lucilene;
revoke all on schema festa_lucilene from public,anon,authenticated;
create table festa_lucilene.guests(id uuid primary key default gen_random_uuid(), name text not null check(length(trim(name)) between 1 and 48));
create unique index guests_name on festa_lucilene.guests(lower(trim(name)));
create table festa_lucilene.art(id text primary key, label text not null, beer boolean not null);
create table festa_lucilene.drinks(id uuid primary key default gen_random_uuid(), name text not null check(length(trim(name)) between 1 and 60), recipe text not null, art text not null references festa_lucilene.art, enabled boolean not null default true);
create unique index drink_name on festa_lucilene.drinks(lower(trim(name)));
create table festa_lucilene.stations(id uuid primary key default gen_random_uuid(), kind text not null check(kind in ('guest','bar')), code_hash bytea unique, expires timestamptz not null default now()+interval '1 day', secret_hash bytea unique);
create table festa_lucilene.orders(num bigint generated always as identity primary key, request uuid unique not null, station uuid not null references festa_lucilene.stations, guest_id uuid not null references festa_lucilene.guests, drink_id uuid not null references festa_lucilene.drinks, guest text not null, drink text not null, recipe text not null, art text not null, qty int not null check(qty between 1 and 8), stage int not null default 0 check(stage between 0 and 3), created timestamptz not null default now());
create index orders_queue on festa_lucilene.orders(stage,num);
revoke all on all tables in schema festa_lucilene from public,anon,authenticated;
alter table festa_lucilene.guests enable row level security;
alter table festa_lucilene.art enable row level security;
alter table festa_lucilene.drinks enable row level security;
alter table festa_lucilene.stations enable row level security;
alter table festa_lucilene.orders enable row level security;
insert into festa_lucilene.guests(name) values ('Marcos'),('Kenedy'),('Vanessa'),('Marli'),('Kaique'),('João'),('Robert');
insert into festa_lucilene.art values ('gin','Gin Tropical',false),('mule','Moscow Mule',false),('fusion','Maracujá Fusion',false),('verde','Garrafa verde',true),('ambar','Garrafa âmbar',true),('lata','Lata dourada',true),('tulipa','Chope no copo',true);
insert into festa_lucilene.drinks(name,recipe,art) values ('Gin Tropical','Gin, suco tropical gaseificado e gelo.','gin'),('Moscow Mule','Whisky Jack Daniel''s, Coca-Cola e gelo.','mule'),('Maracujá Fusion','Vodka, suco de maracujá gaseificado e gelo.','fusion');

create function festa_lucilene.api(action text, token text, arg jsonb) returns jsonb language plpgsql security definer set search_path=pg_catalog,festa_lucilene as $$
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
      'orders',(select coalesce(jsonb_agg(to_jsonb(t) order by num),'[]') from (select num,guest,drink,recipe,art,qty,stage,created from orders where kind='bar' and stage<3 order by num)t),
      'receipt',(select jsonb_build_object('num',num,'stage',stage,'drink',drink,'guest',guest,'qty',qty) from orders where station=s.id and request=nullif(arg->>'receipt','')::uuid));
  elsif action='order' and kind='guest' then
    select * into o from orders where request=(arg->>'request')::uuid;
    if not found then
      select * into strict g from guests where id=(arg->>'guest')::uuid;
      select * into d from drinks where id=(arg->>'drink')::uuid and enabled for share;
      if not found then raise exception 'Bebida indisponível. Escolha outra bebida.'; end if;
      insert into orders(request,station,guest_id,drink_id,guest,drink,recipe,art,qty)
        values((arg->>'request')::uuid,s.id,g.id,d.id,g.name,d.name,d.recipe,d.art,(arg->>'qty')::int)
        on conflict(request) do nothing;
      select * into strict o from orders where request=(arg->>'request')::uuid;
    end if;
    if o.station<>s.id or o.guest_id<>(arg->>'guest')::uuid or o.drink_id<>(arg->>'drink')::uuid or o.qty<>(arg->>'qty')::int then raise exception 'Pedido incompatível'; end if;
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
create function public.festa_lucilene_api(action text,token text default '',arg jsonb default '{}') returns jsonb language sql security invoker set search_path='' as $$select festa_lucilene.api(action,token,arg)$$;
revoke all on function festa_lucilene.api(text,text,jsonb),public.festa_lucilene_api(text,text,jsonb) from public;
grant usage on schema festa_lucilene to anon,authenticated;
grant execute on function festa_lucilene.api(text,text,jsonb),public.festa_lucilene_api(text,text,jsonb) to anon,authenticated;
notify pgrst,'reload schema';
