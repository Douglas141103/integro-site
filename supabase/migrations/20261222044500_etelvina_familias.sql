begin;
create schema epb26;
revoke all on schema epb26 from public;
grant usage on schema epb26 to anon,authenticated;
create table epb26.edition (
 id boolean primary key default true check(id), active boolean not null default false,
 pepper bytea not null default extensions.gen_random_bytes(32)
);
insert into epb26.edition default values;
create table epb26.ballot (
 id uuid primary key default gen_random_uuid(), sent timestamptz not null default now(),
 grade int not null, class text not null, shift text not null, relation text not null, answers jsonb not null,
 note text, name_key bytea, phone_key bytea, browser_key bytea, network_key bytea, retry_key bytea unique,
 exception boolean not null, notice text not null
);
create table epb26.ticket (key bytea primary key, issuer uuid not null, expiry timestamptz not null, used timestamptz);
alter table epb26.edition enable row level security;
alter table epb26.ballot enable row level security;
alter table epb26.ticket enable row level security;
revoke all on all tables in schema epb26 from public,anon,authenticated;
create function epb26.clean(s text) returns text language sql immutable strict set search_path='' as $$
select translate(lower(btrim(s)),'áàâãäéèêëíìîïóòôõöúùûüçñ','aaaaaeeeeiiiiooooouuuucn') $$;
create function epb26.sign(s text,k bytea) returns bytea language sql immutable strict set search_path='' as $$
select extensions.hmac(convert_to(s,'utf8'),k,'sha256') $$;
create function epb26.form(p jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 e epb26.edition; h jsonb:=coalesce(nullif(current_setting('request.headers',true),''),'{}')::jsonb;
 ip text:=coalesce(h->>'cf-connecting-ip',split_part(h->>'x-forwarded-for',',',1),h->>'x-real-ip');
 nam text:=btrim(regexp_replace(epb26.clean(p->>'name'),'[^a-z]+',' ','g'));
 tel text:=regexp_replace(p->>'phone','[^0-9]','','g'); dev text:=p->>'device'; a jsonb:=p->'answers';
 g text:=p->>'grade'; b text:=p->>'class'; sh text:=p->>'shift'; rel text:=p->>'relation'; inc text:=p->>'support';
 invalid jsonb:='{"status":"invalid"}'; dup jsonb:='{"status":"duplicate"}';
 nk bytea;pk bytea;dk bytea;rk bytea;ik bytea;tk bytea; special boolean:=false; total int:=0; z record; n int;
begin
 if p is null or jsonb_typeof(p)<>'object' or octet_length(p::text)>16000 then return invalid; end if;
 begin ip:=host(trim(ip)::inet); exception when others then ip:=null;end;
 if p->>'action'='status' then
 select * into e from epb26.edition;
 return jsonb_build_object('status',case when e.active then 'open' else 'closed' end,'network',ip is not null);end if;
 if (p->>'action'='send' and p->>'notice'='epb26-v1' and g in ('6','7','8','9') and b~'^[A-Z]$'
 and sh in ('Matutino','Vespertino','Integral') and ((g='8')=(sh='Integral'))
 and rel in ('Mãe','Pai','Avó ou avô','Outro responsável') and inc in ('Sim','Não','Prefiro não informar')
 and length(nam) between 4 and 120 and nam~'^[a-z]{2,} .*[a-z]{2,}$'
 and tel~'^[1-9][0-9][2-9][0-9]{7,8}$' and dev~'^[a-f0-9-]{36}$' and p->>'request'~'^[a-f0-9-]{36}$'
 and jsonb_typeof(a)='object' and char_length(coalesce(p->>'note',''))<=2000) is not true then return invalid;end if;
 for z in select * from (values ('g',5),('p',7),('i',case when inc='Sim' then 3 else 0 end),('m',4),('l',5),('s',4),('t',case when g='8' then 16 else 0 end),('c',3)) as domains(prefix,qty) loop
  total:=total+z.qty;
  for n in 1..z.qty loop
   if not coalesce(jsonb_typeof(a->(z.prefix||n))='number' and a->>(z.prefix||n)~(case when z.prefix='c' and n>1 then '^[1-5]$' else '^[1-4]$' end),false) then return invalid;end if;
  end loop;
 end loop;
 if (select count(*) from jsonb_object_keys(a))<>total then return invalid;end if;
 -- Serialize the duplicate check and insert, including exceptional shared browsers.
 select * into e from epb26.edition for update;
 nk:=epb26.sign('name:'||nam,e.pepper); pk:=epb26.sign('phone:'||tel,e.pepper); dk:=epb26.sign('browser:'||dev,e.pepper);
 rk:=epb26.sign('retry:'||(p->>'request')||dev||nam||tel,e.pepper); ik:=epb26.sign('ip:'||ip,e.pepper);
 if exists(select from epb26.ballot where retry_key=rk) then return '{"status":"ok"}';end if;
 if not e.active then return '{"status":"closed"}';end if;
 if exists(select from epb26.ballot where name_key=nk or phone_key=pk or browser_key=dk) then
  tk:=epb26.sign('ticket:'||upper(trim(p->>'ticket')),e.pepper);
  update epb26.ticket set used=now() where key=tk and used is null and expiry>now();
  if not found then return dup;end if;special:=true;
 end if;
 insert into epb26.ballot(grade,class,shift,relation,answers,note,name_key,phone_key,browser_key,network_key,retry_key,exception,notice)
 values(g::int,b,sh,rel,a,nullif(trim(p->>'note'),''),nk,pk,dk,ik,rk,special,'epb26-v1');
 return '{"status":"ok"}';
end $$;
create function public.epb26_familias(p jsonb) returns jsonb language sql security invoker set search_path='' as $$select epb26.form(p)$$;
revoke all on all functions in schema epb26 from public,anon,authenticated;
grant execute on function epb26.form(jsonb) to anon,authenticated;
revoke all on function public.epb26_familias(jsonb) from public;
grant execute on function public.epb26_familias(jsonb) to anon,authenticated;
create function epb26.manager(p jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 r text:=private.assert_school_satisfaction_manager('e3f6a705-4886-4eb6-beb6-57d40ceb6e9a');
 op text:=p->>'action'; code text; result jsonb;
begin
 if op in ('open','close','ticket') then
  if r not in ('diretor','integro_admin') then raise insufficient_privilege;end if;
  if op='ticket' then
   code:=upper(encode(extensions.gen_random_bytes(6),'hex'));
   insert into epb26.ticket select epb26.sign('ticket:'||code,pepper),auth.uid(),now()+interval '30 min',null from epb26.edition;
   return jsonb_build_object('ticket',code);
  end if;
  update epb26.edition set active=(op='open');
 end if;
 if op='themes' then
  with notes as (select id,epb26.clean(note) txt,note from epb26.ballot where note is not null),
  rules(label,rx) as (values
   ('Merenda e refeições','merend|comida|alimenta|refeic|almoc|lanche|refeitori'),
   ('Atendimento da secretaria','secretaria|document|declarac|matricul'),
   ('Gestão e comunicação','gestao|diretor|direcao|comunica|avisos?|reuniao|whatsapp|recado'),
   ('Limpeza e banheiros','limp|higien|sujeira|suj[oa]|banheiro|sanitario|sabao'),
   ('Climatização e espaços','climati|calor|condicionado|ventila|carteira|infraestr|estrutura|reforma|quadra|bebedouro'),
   ('Professores e aprendizagem','professor|aprend|dever|conteudo|ensino|didatica|reforco|falta de aula'),
   ('Tempo integral e oficinas','integral|oficina|descanso|basquete|musica|jogos matematicos|cultura digital|feira de ciencia'),
   ('Celulares','celular|telefone|aparelho|armario'),
   ('Segurança e convivência','seguranc|violenc|briga|bullying|disciplina|portaria|respeito'),
   ('Inclusão','inclus|autis|deficien|mediador|acessibili|adaptac|especial|especializad')),
  hits as (select n.id,coalesce(t.label,'Outros temas') label,txt from notes n left join rules t on n.txt~t.rx),
  groups as (select label,count(*) n,
   count(*) filter(where txt~'sugir|sugest|poderia|deveria|precisa|gostaria|melhorar|colocar|seria bom|deve |mais ') sug,
   count(*) filter(where txt~'ruim|pessim|demor|falt|precari|reclam|insatisf|problema|nao (tem|gost|funciona|ha|esta|e bom)|suj[oa]|calor|barulho') crit,
   count(*) filter(where txt~'paraben|obrigad|excelen|muito bom|muito boa|otim|agradec|maravilh|elogio|satisfeit' and txt!~'insatisfeit|nao (estou|e|foi)') praise
   from hits group by 1)
  select jsonb_build_object('total',(select count(*) from notes),'topics',coalesce((select jsonb_agg(groups order by n desc,label) from groups),'[]'),
   'notes',coalesce((select jsonb_agg(jsonb_build_object('text',note,'tags',(select jsonb_agg(label) from hits h where h.id=notes.id)) order by id) from notes),'[]')) into result;
  return result;
 end if;
 with ballots as materialized (select * from epb26.ballot where (coalesce(p->>'grade','')='' or grade::text=p->>'grade')
 and (coalesce(p->>'shift','')='' or shift=p->>'shift') and (coalesce(p->>'class','')='' or class=p->>'class')),
 totals as (select count(*) n,count(note) comments,count(*) filter(where exception) exceptions from ballots),
 stats as (select key, array[count(*) filter(where value='1'),count(*) filter(where value='2'),count(*) filter(where value='3'),count(*) filter(where value='4'),count(*) filter(where value='5')] v
 from ballots cross join lateral jsonb_each_text(answers) group by key having left(key,1)<>'i' or count(*)>=5),
 series as (select (sent at time zone 'America/Manaus')::date as day,count(*) n from ballots group by 1),
 grades as (select grade,count(*) n from ballots group by 1),
 shared as (select count(*) n from epb26.ballot where network_key is not null group by network_key having count(*)>1)
 select jsonb_build_object('active',(select active from epb26.edition),'role',r,'total',totals.n,'comments',comments,'exceptions',exceptions,
 'all',(select count(*) from epb26.ballot),'networks',(select count(*) from shared),
 'days',coalesce((select jsonb_agg(series order by day) from series),'[]'),'grades',coalesce((select jsonb_object_agg(grade,n) from grades),'{}'),
 'stats',coalesce((select jsonb_object_agg(key,v) from stats),'{}')) into result from totals;
 return result;
end $$;
create function public.epb26_gestao(p jsonb) returns jsonb language sql security invoker set search_path='' as $$select epb26.manager(p)$$;
revoke all on function epb26.manager(jsonb),public.epb26_gestao(jsonb) from public,anon;
grant execute on function epb26.manager(jsonb),public.epb26_gestao(jsonb) to authenticated;
select cron.schedule('epb26-limpeza','14 5 * * *',$job$
update epb26.ballot set network_key=null where sent<now()-interval '30 days' and network_key is not null;
update epb26.ballot set name_key=null,phone_key=null,browser_key=null,retry_key=null,note=null where sent<now()-interval '180 days' and name_key is not null;
delete from epb26.ticket where expiry<now()-interval '1 day';
$job$);
notify pgrst,'reload schema';
commit;
