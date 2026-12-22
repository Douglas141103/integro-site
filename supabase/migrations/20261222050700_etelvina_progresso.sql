begin;
alter table epb26.ballot
 alter column class drop not null,
 add column started timestamptz,
 add column completed boolean not null default true,
 add column sealed boolean not null default false,
 add column with_support boolean not null default false,
 add column draft_key bytea unique,
 add column revision int not null default 0;
create index epb26_ballot_name on epb26.ballot(name_key);
create index epb26_ballot_phone on epb26.ballot(phone_key);
create index epb26_ballot_browser on epb26.ballot(browser_key);
create or replace function epb26.form(p jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 e epb26.edition; h jsonb:=coalesce(nullif(current_setting('request.headers',true),''),'{}')::jsonb;
 ip text:=coalesce(h->>'cf-connecting-ip',split_part(h->>'x-forwarded-for',',',1),h->>'x-real-ip');
 nam text:=btrim(regexp_replace(epb26.clean(p->>'name'),'[^a-z]+',' ','g'));
 tel text:=regexp_replace(p->>'phone','[^0-9]','','g'); dev text:=p->>'device'; a jsonb:=p->'answers';
 g text:=p->>'grade'; sh text:=p->>'shift'; rel text:=p->>'relation'; inc text:=p->>'support';
 invalid jsonb:='{"status":"invalid"}'; dup jsonb:='{"status":"duplicate"}';
 nk bytea;pk bytea;dk bytea;rk bytea;ik bytea;tk bytea; special boolean:=false; total int:=0; z record; n int;
 op text:=p->>'action'; rowdata epb26.ballot; sk bytea; expected text[]:='{}';
 cnt int; rev int; finish boolean:=op='finish';
begin
 if p is null or jsonb_typeof(p)<>'object' or octet_length(p::text)>16000 then return invalid; end if;
 begin ip:=host(trim(ip)::inet); exception when others then ip:=null;end;
 if p->>'action'='status' then
 select * into e from epb26.edition;
 return jsonb_build_object('status',case when e.active then 'open' else 'closed' end,'network',ip is not null);end if;

 if (op in ('start','send','save','resume','finish') and dev~'^[a-f0-9-]{36}$'
 and p->>'request'~'^[a-f0-9-]{36}$') is not true then return invalid;end if;
 select * into e from epb26.edition for update;
 dk:=epb26.sign('browser:'||dev,e.pepper);
 sk:=epb26.sign('draft:'||dev||(p->>'request'),e.pepper);
 if op in ('start','save','resume','finish') then
  select * into rowdata from epb26.ballot where draft_key=sk and browser_key=dk;
  if found then
   if rowdata.completed then return '{"status":"done"}';end if;
   if not e.active or rowdata.sealed then return '{"status":"closed"}';end if;
   if op in ('start','resume') then
    return jsonb_build_object('status','ready','grade',rowdata.grade::text,'support',rowdata.with_support,
    'answers',rowdata.answers,'revision',rowdata.revision);
   end if;
   if (jsonb_typeof(a)='object' and p->>'revision'~'^[1-9][0-9]{0,7}$'
       and char_length(coalesce(p->>'note',''))<=2000) is not true then return invalid;end if;
   rev:=(p->>'revision')::int;g:=rowdata.grade::text;inc:=case when rowdata.with_support then 'Sim' else 'Não' end;
   if rev<=rowdata.revision then
     if not finish and a=rowdata.answers then return '{"status":"saved"}';end if;
     return '{"status":"stale"}';
   end if;
  elsif op<>'start' then return '{"status":"missing"}';
  end if;
 end if;
 if op in ('send','start') then
  if (((op='send' and p->>'notice'='epb26-v1') or (op='start' and p->>'notice'='epb26-v2'))
 and g in ('6','7','8','9')
 and sh in ('Matutino','Vespertino','Integral') and ((g='8')=(sh='Integral'))
 and rel in ('Mãe','Pai','Avó ou avô','Outro responsável') and inc in ('Sim','Não','Prefiro não informar')
 and length(nam) between 4 and 120 and nam~'^[a-z]{2,} .*[a-z]{2,}$'
 and tel~'^[1-9][0-9][2-9][0-9]{7,8}$' and (op='start' or jsonb_typeof(a)='object')
 and char_length(coalesce(p->>'note',''))<=2000) is not true then return invalid;end if;
  if op='start' then a:='{}';end if;
 end if;
 for z in select * from (values ('g',5),('p',7),('i',case when inc='Sim' then 3 else 0 end),('m',4),('l',5),('s',4),('t',case when g='8' then 16 else 0 end),('c',3)) as domains(prefix,qty) loop
  total:=total+z.qty;
  for n in 1..z.qty loop
   expected:=array_append(expected,z.prefix||n);
   if not (a ? (z.prefix||n)) then continue;end if;
   if not coalesce(jsonb_typeof(a->(z.prefix||n))='number' and a->>(z.prefix||n)~(case when z.prefix='c' and n>1 then '^[1-5]$' else '^[1-4]$' end),false) then return invalid;end if;
  end loop;
 end loop;

 select count(*) into cnt from jsonb_object_keys(a);
 if cnt>total or (op in ('send','finish') and cnt<>total)
 or not (a ?& expected[1:cnt]) then return invalid;end if;
 if op in ('save','finish') then
  if not (a ?& array(select jsonb_object_keys(rowdata.answers))) then return '{"status":"stale"}';end if;
  update epb26.ballot set answers=a,revision=rev,sent=now(),completed=finish,
    note=case when finish then nullif(trim(p->>'note'),'') end
    where id=rowdata.id;
  return jsonb_build_object('status',case when finish then 'done' else 'saved' end);
 end if;
 nk:=epb26.sign('name:'||nam,e.pepper); pk:=epb26.sign('phone:'||tel,e.pepper); dk:=epb26.sign('browser:'||dev,e.pepper);
 rk:=epb26.sign('retry:'||(p->>'request')||dev||nam||tel,e.pepper); ik:=epb26.sign('ip:'||ip,e.pepper);
 if op='send' and exists(select from epb26.ballot where retry_key=rk) then return '{"status":"ok"}';end if;
 if not e.active then return '{"status":"closed"}';end if;
 if exists(select from epb26.ballot where name_key=nk or phone_key=pk or browser_key=dk) then
  tk:=epb26.sign('ticket:'||upper(trim(p->>'ticket')),e.pepper);
  update epb26.ticket set used=now() where key=tk and used is null and expiry>now();
  if not found then return dup;end if;special:=true;
 end if;
 insert into epb26.ballot(grade,shift,relation,answers,note,name_key,phone_key,browser_key,network_key,retry_key,exception,notice,started,completed,with_support,draft_key)
 values(g::int,sh,rel,a,case when op='send' then nullif(trim(p->>'note'),'') end,nk,pk,dk,ik,rk,special,p->>'notice',
 now(),op='send',inc='Sim',case when op='start' then sk end);
 if op='start' then return jsonb_build_object('status','ready','grade',g,'support',inc='Sim','answers',a,'revision',0);end if;
 return '{"status":"ok"}';
end $$;
create or replace function epb26.manager(p jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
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
  if op='close' then
   update epb26.ballot set sealed=true where not completed and not sealed;
  end if;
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
 with filtered as materialized (select * from epb26.ballot where (coalesce(p->>'grade','')='' or grade::text=p->>'grade')
 and (coalesce(p->>'shift','')='' or shift=p->>'shift')),
 ballots as materialized (select * from filtered where completed or (sealed and answers<>'{}')),
 progress as (select count(*) started,count(*) filter(where completed) finished,
 count(*) filter(where not completed and answers='{}') empty_count,
 count(*) filter(where not completed and answers<>'{}' and not sealed) pending,
 count(*) filter(where not completed and answers<>'{}' and sealed) kept from filtered),
 stops as (select case when answers ? 'c1' then 'c' when answers ? 't1' then 't' when answers ? 's1' then 's'
  when answers ? 'l1' then 'l' when answers ? 'm1' then 'm' when answers ? 'p1' then 'p' else 'g' end as area,count(*) n
  from filtered where not completed and answers<>'{}' group by 1),
 totals as (select count(*) n,count(note) comments,count(*) filter(where exception) exceptions from ballots),
 stats as (select key, array[count(*) filter(where value='1'),count(*) filter(where value='2'),count(*) filter(where value='3'),count(*) filter(where value='4'),count(*) filter(where value='5')] v
 from ballots cross join lateral jsonb_each_text(answers) group by key having left(key,1)<>'i' or count(*)>=5),
 series as (select (sent at time zone 'America/Manaus')::date as day,count(*) n from ballots group by 1),
 grades as (select grade,count(*) n from ballots group by 1),
 shared as (select count(*) n from epb26.ballot where network_key is not null group by network_key having count(*)>1)
 select jsonb_build_object('active',(select active from epb26.edition),'role',r,'total',totals.n,'comments',comments,'exceptions',exceptions,
 'progress',(select to_jsonb(progress) from progress),'stops',coalesce((select jsonb_object_agg(area,n) from stops),'{}'),
 'all',(select count(*) from epb26.ballot where completed or (sealed and answers<>'{}')),'networks',(select count(*) from shared),
 'days',coalesce((select jsonb_agg(series order by day) from series),'[]'),'grades',coalesce((select jsonb_object_agg(grade,n) from grades),'{}'),
 'stats',coalesce((select jsonb_object_agg(key,v) from stats),'{}')) into result from totals;
 return result;
end $$;

select cron.schedule('epb26-progresso-limpeza','15 5 * * *',$job$
update epb26.ballot set draft_key=null,with_support=false where sent<now()-interval '180 days' and draft_key is not null;
$job$);
notify pgrst,'reload schema';
commit;
