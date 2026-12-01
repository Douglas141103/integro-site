-- Novas operações do caixa. Não há backfill, reclassificação nem estorno de lançamentos anteriores.
create table private.finance_operacoes (
 school_id uuid not null, chave uuid not null, tipo text not null, assinatura text not null,
 itens jsonb not null, justificativa text, autor uuid not null, criado timestamptz not null default now(),
 primary key(school_id,chave)
);
create table private.finance_eventos_operacao (
 id uuid primary key default gen_random_uuid(),school_id uuid not null,tipo text not null check(tipo in('entrada','despesa')),
 registro uuid not null,acao text not null check(acao in('registro','arquivar','estornar','duplicidade')),
 chave uuid not null,motivo text,evidencia text,vinculado uuid,compensacao_id uuid,autor uuid not null,
 criado timestamptz not null default now(),unique(school_id,tipo,registro,acao)
);
create unique index finance_uma_retificacao on private.finance_eventos_operacao(school_id,tipo,registro) where acao in ('estornar','duplicidade');
create unique index finance_chave_retificacao on private.finance_eventos_operacao(school_id,chave) where acao<>'registro';
create unique index finance_destino_estorno on private.finance_eventos_operacao(compensacao_id) where compensacao_id is not null;
alter table private.finance_operacoes enable row level security;
alter table private.finance_eventos_operacao enable row level security;
revoke all on private.finance_operacoes, private.finance_eventos_operacao from public,anon,authenticated;
alter table public.finance_entries add column finance_estorno_de uuid references public.finance_entries(id);
alter table public.finance_expenses add column finance_estorno_de uuid references public.finance_expenses(id);
create unique index finance_entrada_estornada on public.finance_entries(finance_estorno_de) where finance_estorno_de is not null;
create unique index finance_despesa_estornada on public.finance_expenses(finance_estorno_de) where finance_estorno_de is not null;
-- Cada contralançamento é assinado pelo evento da sua própria transação; os índices
-- também impedem duas compensações. Para os registros normais a regra de sinal é a anterior.
alter table public.finance_entries drop constraint finance_entries_amount_paid_check,
 add constraint finance_entries_amount_paid_check check((finance_estorno_de is null and amount_paid>=0) or (finance_estorno_de is not null and amount_paid<0));
alter table public.finance_expenses drop constraint finance_expenses_amount_check,
 add constraint finance_expenses_amount_check check((finance_estorno_de is null and amount>=0) or (finance_estorno_de is not null and amount<0));

create function private.finance_permitir_operacao(p_escola uuid,p_diretor boolean) returns void language plpgsql stable set search_path='' as $$
begin
 if auth.uid() is null or not exists(select 1 from public.profiles where id=auth.uid() and active and (role='integro_admin' or school_id=p_escola and (role='diretor' or not p_diretor and role='coordenacao'))) then
  raise exception 'Operação financeira não autorizada.' using errcode='42501';
 end if;
end $$;

create function private.finance_preservar_original() returns trigger language plpgsql security definer set search_path='' as $$
declare t text:=case tg_table_name when 'finance_entries' then 'entrada' else 'despesa' end;
begin
 if tg_op in('UPDATE','DELETE') and (old.finance_estorno_de is not null or exists(select 1 from private.finance_eventos_operacao f where (f.school_id,f.tipo,f.registro)=(old.school_id,t,old.id))) then
  raise exception 'Registro preservado. Utilize o histórico de correções.' using errcode='23514';
 end if;
 if tg_op='INSERT' and t='entrada' then
 if new.finance_estorno_de is null and exists(select 1 from private.finance_eventos_operacao f where (f.school_id,f.tipo,f.registro)=(new.school_id,t,new.id) and f.acao='registro')
  and not (current_setting('app.finance_destination_row',true) is not distinct from new.id::text and exists(select 1 from private.finance_paid_destinations d where d.id=new.id and d.school_id=new.school_id and (d.snapshot->>'amount_paid')::numeric=new.amount_paid and (d.snapshot->>'student_id')::uuid is not distinct from new.student_id)) then
  raise exception 'Um recebimento reservado só pode ser escriturado pela sua destinação.' using errcode='23514';
 end if;
 end if;
 if tg_op<>'DELETE' and new.finance_estorno_de is not null and (tg_op<>'INSERT' or not exists(
  select 1 from private.finance_eventos_operacao f where f.school_id=new.school_id and f.tipo=t and f.registro=new.finance_estorno_de and f.compensacao_id=new.id and f.acao in ('estornar','duplicidade')
 )) then raise exception 'Contralançamento sem correção autorizada.' using errcode='23514';end if;
 if tg_op='DELETE' then return old;end if;return new;
end $$;
create trigger finance_preservar_original before insert or update or delete on public.finance_entries for each row execute function private.finance_preservar_original();
create trigger finance_preservar_original before insert or update or delete on public.finance_expenses for each row execute function private.finance_preservar_original();
create function private.finance_preservar_movimento() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op<>'INSERT' and old.related_expense_id is not null and exists(select 1 from private.finance_eventos_operacao f where f.school_id=old.school_id and f.tipo='despesa' and old.related_expense_id in (f.registro,f.compensacao_id)) then
  raise exception 'Movimento vinculado a registro financeiro preservado.' using errcode='23514';
 end if;
 if tg_op<>'DELETE' and new.related_expense_id is not null and exists(select 1 from private.finance_eventos_operacao f where f.school_id=new.school_id and f.tipo='despesa' and new.related_expense_id in(f.registro,f.compensacao_id))
  and not exists(select 1 from public.finance_expenses d where d.school_id=new.school_id and d.id=new.related_expense_id and d.related_cash_movement_id=new.id) then
  raise exception 'Vínculo de movimento incompatível com a despesa preservada.' using errcode='23514';
 end if;
 if tg_op='DELETE' then return old;end if;return new;
end $$;
create trigger finance_preservar_movimento before insert or update or delete on public.finance_cash_cycle_movements for each row execute function private.finance_preservar_movimento();

create function private.finance_similares(p_escola uuid,p_tipo text,p_item jsonb,p_excluir uuid default null) returns jsonb language sql stable set search_path='' as $$
 select coalesce(jsonb_agg(to_jsonb(r) order by r.data,r.id),'[]') from (
  select f.id,'entrada' tipo,f.entry_date data,f.amount_paid valor,f.receipt_number recibo,left(f.description,160) descricao
  from public.finance_entries f where p_tipo='entrada' and f.school_id=p_escola and f.finance_estorno_de is null and f.id is distinct from p_excluir
   and f.entry_date=(p_item->>'entry_date')::date and f.amount_paid=(p_item->>'amount_paid')::numeric and f.entry_type=p_item->>'entry_type'
   and coalesce(f.payment_method,'')=coalesce(p_item->>'payment_method','') and coalesce(f.competence_month,'')=coalesce(p_item->>'competence_month','')
   and (case when nullif(p_item->>'student_id','') is not null then f.student_id=(p_item->>'student_id')::uuid else lower(btrim(f.payer_name))=lower(btrim(p_item->>'payer_name')) and f.payer_document=p_item->>'payer_document' end)
  union all select d.id,'entrada',(d.snapshot->>'entry_date')::date,(d.snapshot->>'amount_paid')::numeric,(d.snapshot->>'receipt_number')::bigint,left(d.snapshot->>'description',160)
  from private.finance_paid_destinations d where p_tipo='entrada' and d.school_id=p_escola and d.id is distinct from p_excluir and d.entry_id is null
   and not exists(select 1 from public.finance_entries e where e.school_id=d.school_id and e.id=d.id)
   and d.snapshot->>'entry_date'=p_item->>'entry_date' and (d.snapshot->>'amount_paid')::numeric=(p_item->>'amount_paid')::numeric
   and d.snapshot->>'entry_type'=p_item->>'entry_type' and d.student_id=(p_item->>'student_id')::uuid
   and coalesce(d.snapshot->>'payment_method','')=coalesce(p_item->>'payment_method','') and coalesce(d.snapshot->>'competence_month','')=coalesce(p_item->>'competence_month','')
  union all select f.id,'despesa',f.expense_date,f.amount,null::bigint,left(f.description,160) from public.finance_expenses f
   where p_tipo='despesa' and f.school_id=p_escola and f.finance_estorno_de is null and f.id is distinct from p_excluir and f.expense_date=(p_item->>'expense_date')::date and f.amount=(p_item->>'amount')::numeric
   and lower(btrim(f.paid_to))=lower(btrim(p_item->>'paid_to'))
  order by data desc,id limit 12
 ) r
$$;

create function private.finance_saldo_origem(p_escola uuid,p_ciclo uuid,p_bucket text) returns numeric language sql stable set search_path='' as $$
 with ciclo as (select start_date,end_date from public.finance_cash_cycles where school_id=p_escola and id=p_ciclo),
 movs as (
  select distinct on(coalesce(m.related_expense_id,m.id)) m.* from public.finance_cash_cycle_movements m,ciclo c
  where m.school_id=p_escola and m.cycle_id=p_ciclo and m.movement_date between c.start_date and c.end_date
  and (m.description='[AJUSTE ADMINISTRATIVO] Ajuste autorizado' or
   (coalesce(m.source_bucket,'')<>'ajuste_administrativo' and coalesce(m.destination_bucket,'')<>'ajuste_administrativo'
    and m.movement_type not in('ajuste_credito','ajuste_debito') and lower(m.description||' '||coalesce(m.notes,'')) !~ 'ajuste (administrativo|interno)'))
  order by coalesce(m.related_expense_id,m.id),m.created_at desc,m.id
 )
 select (case p_bucket when 'operacoes' then 0.30 when 'fundo_caixa' then 0.10 else 0.20 end)*
 coalesce((select sum(e.amount_paid) from public.finance_entries e,ciclo c where e.school_id=p_escola and e.entry_date between c.start_date and c.end_date),0)
 +coalesce((select sum(case when destination_bucket=p_bucket then amount else 0 end-case when source_bucket=p_bucket then amount else 0 end) from movs),0)
 -coalesce((select sum(e.amount) from public.finance_expenses e,ciclo c where e.school_id=p_escola and e.expense_date between c.start_date and c.end_date
 and coalesce(e.allocation_bucket,'operacoes')=p_bucket and lower(e.description||' '||coalesce(e.notes,'')) !~ 'ajuste (administrativo|interno)'
 and not exists(select 1 from movs m where m.related_expense_id=e.id or m.id=e.related_cash_movement_id)),0)
$$;
create table private.finance_referencias_externas (
 school_id uuid not null,tipo text not null,referencia text not null,chave uuid not null,
 primary key(school_id,tipo,referencia),foreign key(school_id,chave) references private.finance_operacoes(school_id,chave)
);
alter table private.finance_referencias_externas enable row level security;
revoke all on private.finance_referencias_externas from public, anon, authenticated;

create function public.finance_registrar_operacao(p_escola uuid,p_tipo text,p_chave uuid,p_itens jsonb,p_justificativa text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare op private.finance_operacoes%rowtype; a jsonb; item jsonb; normal jsonb:='[]'; regs jsonb:='[]'; candidatos jsonb:='[]';
 r public.finance_entries%rowtype;s public.finance_expenses%rowtype;
 h text; ref text; n int:=0; rid uuid; mid uuid; anterior jsonb; saldo numeric; legado boolean:=false;
 justificativa text:=nullif(btrim(p_justificativa),''); 
begin
 perform private.finance_permitir_operacao(p_escola,false);
 if p_chave is null or p_tipo is null or p_tipo not in('entrada','despesa') or jsonb_typeof(p_itens) is distinct from 'array' or jsonb_array_length(p_itens) not between 1 and 100 or (p_tipo='despesa' and jsonb_array_length(p_itens)<>1) or length(justificativa)>1500 or octet_length(p_itens::text)>240000 then raise exception 'Solicitação de lançamento inválida.';end if;
 -- Serialize recebimentos/despesas do estabelecimento, incluindo os pedidos com chaves distintas que se parecem.
 perform pg_advisory_xact_lock(hashtextextended('finance-caixa:'||p_escola::text,0));
 for a in select value from jsonb_array_elements(p_itens) loop
  n=n+1;
  if jsonb_typeof(a)<>'object' or (a?'school_id' and (a->>'school_id')::uuid is distinct from p_escola)
    or (a?'created_by' and (a->>'created_by')::uuid is distinct from auth.uid()) then raise exception 'Escola ou autoria divergente.';end if;
  if n=1 then ref=nullif(btrim(a->>'referencia_externa'),'');elsif nullif(btrim(a->>'referencia_externa'),'') is distinct from ref then raise exception 'A referência de liquidação deve ser igual em todos os itens.';end if;
  if ref is not null and (length(ref) not between 8 and 140 or ref!~'^[A-Za-z0-9:./_-]+$') then raise exception 'Identificador de liquidação inválido.';end if;
  if exists(select 1 from unnest(case when p_tipo='entrada' then array['gross_amount','discount_amount','amount_paid'] else array['amount'] end) k where jsonb_typeof(a->k) is distinct from 'number' or round((a->>k)::numeric,2) is distinct from (a->>k)::numeric) then raise exception 'Informe os valores monetários em reais e centavos.';end if;
  item=jsonb_strip_nulls(a-array['school_id','created_by','referencia_externa','pos_sale_id']);
  if p_tipo='entrada' then
   if exists(select from jsonb_object_keys(item) k where k not in('pos_item_index','cash_cycle_id','entry_type','entry_date','student_id','student_name_snapshot','payer_name','payer_document','package_id','package_name_snapshot','discount_id','discount_name_snapshot','gross_amount','discount_amount','amount_paid','payment_method','competence_month','description','tuition_cycle_start')) then raise exception 'Campo não permitido no recebimento manual.';end if;
   if (a?'pos_sale_id' or a?'pos_item_index') and ((a->>'pos_sale_id')::uuid is distinct from p_chave or (a->>'pos_item_index')::int is distinct from n) then raise exception 'Venda ou número do item não corresponde à solicitação.';end if;
   if jsonb_array_length(p_itens)>1 and nullif(a->>'pos_sale_id','') is null then raise exception 'Um lote exige identificação de venda em todos os itens.';end if;
   if a?'pos_sale_id' and starts_with(item->>'description','VENDA-'||upper(left(p_chave::text,8))||' • ') then item=jsonb_set(item,'{description}',to_jsonb(substr(item->>'description',18)));end if;
  else
   if exists(select from jsonb_object_keys(item) k where k not in('cash_cycle_id','expense_date','amount','description','paid_to','paid_by_name','category','notes','allocation_bucket','movement_notes')) or a?'pos_sale_id' then raise exception 'Campo não permitido no pagamento manual.';end if;
  end if;
  normal=normal||jsonb_build_array(item);
 end loop;
 h=encode(sha256(convert_to(jsonb_build_object('tipo',p_tipo,'itens',normal,'referencia',ref)::text,'UTF8')),'hex');
 select * into op from private.finance_operacoes where school_id=p_escola and chave=p_chave;
 if not found and ref is not null then
  select o.* into op from private.finance_referencias_externas v join private.finance_operacoes o on(o.school_id,o.chave)=(v.school_id,v.chave) where (v.school_id,v.tipo,v.referencia)=(p_escola,p_tipo,ref);
 end if;
 if op.chave is not null then
  if op.tipo<>p_tipo or op.assinatura<>h then raise exception 'Conflito: a chave ou a referência já identifica uma operação com dados diferentes.' using errcode='23505';end if;
  if op.chave<>p_chave then insert into private.finance_operacoes(school_id,chave,tipo,assinatura,itens,justificativa,autor) values(p_escola,p_chave,p_tipo,h,op.itens,'Reenvio da referência confirmada.',auth.uid());end if;
  return jsonb_build_object('status','registrada','itens',op.itens,'repetida',true);
 end if;
 -- Compatibilidade com uma confirmação do PDV anterior à publicação desta RPC.
 if p_tipo='entrada' and (p_itens->0)?'pos_sale_id' then
  for a in select value from jsonb_array_elements(p_itens) loop
   select coalesce(to_jsonb(e),d.snapshot) || coalesce(jsonb_strip_nulls(jsonb_build_object('destination_id',d.id,'entry_id',d.entry_id,'advance_id',d.advance_id)),'{}'::jsonb)
   into anterior from (select 1) seed left join public.finance_entries e on e.school_id=p_escola and e.pos_sale_id=p_chave and e.pos_item_index=(a->>'pos_item_index')::int
    left join private.finance_paid_destinations d on d.school_id=p_escola and d.provider='manual' and d.sale_id=p_chave and d.item_index=(a->>'pos_item_index')::int;
   if anterior is null then continue;end if;
   if exists(select 1 from jsonb_each(jsonb_strip_nulls(a-array['created_by','referencia_externa'])) k where (anterior->k.key) is distinct from k.value) then raise exception 'O lançamento anterior do caixa usa esta chave com outros dados.' using errcode='23505';end if;
   regs=regs||jsonb_build_array(anterior);
  end loop;
  if jsonb_array_length(regs)>0 then
   if jsonb_array_length(regs)<>jsonb_array_length(p_itens) or (select count(distinct x) from (select pos_item_index x from public.finance_entries where school_id=p_escola and pos_sale_id=p_chave union select item_index from private.finance_paid_destinations where school_id=p_escola and provider='manual' and sale_id=p_chave) a)<>jsonb_array_length(p_itens) then raise exception 'Venda anterior incompleta ou divergente. Confira os itens.';end if;
   legado=true;
  end if;
 end if;
 if not legado then
  for a in select value from jsonb_array_elements(p_itens) loop candidatos=candidatos||private.finance_similares(p_escola,p_tipo,a);end loop;
  if jsonb_array_length(candidatos)>0 and coalesce(length(justificativa),0)<5 then
   return jsonb_build_object('status','conferir','candidatos',candidatos,'itens','[]'::jsonb,'repetida',false);
  end if;
  for a in select value from jsonb_array_elements(p_itens) loop
   rid=gen_random_uuid();
   if p_tipo='entrada' then
    r=jsonb_populate_record(null::public.finance_entries,a);
    if nullif(btrim(r.payer_name),'') is null or nullif(btrim(r.payer_document),'') is null or r.entry_date is null
     or r.entry_type is null or r.entry_type in('estorno','duplicidade') or r.amount_paid is null or r.gross_amount is null or r.discount_amount is null
     or r.amount_paid<0 or r.discount_amount<0 or round(r.amount_paid,2)<>r.amount_paid or r.gross_amount-r.discount_amount<>r.amount_paid then raise exception 'Detalhes do recebimento inválidos.';end if;
    if r.student_id is not null and not exists(select 1 from public.students where school_id=p_escola and id=r.student_id)
     or r.package_id is not null and not exists(select 1 from public.finance_packages where school_id=p_escola and id=r.package_id)
     or r.discount_id is not null and not exists(select 1 from public.finance_discounts where school_id=p_escola and id=r.discount_id) then raise exception 'Referência de outra instituição.';end if;
    insert into public.finance_entries(id,school_id,created_by,cash_cycle_id,entry_type,entry_date,student_id,student_name_snapshot,payer_name,payer_document,package_id,package_name_snapshot,discount_id,discount_name_snapshot,gross_amount,discount_amount,amount_paid,payment_method,competence_month,description,tuition_cycle_start,pos_sale_id,pos_item_index)
    values(rid,p_escola,auth.uid(),r.cash_cycle_id,r.entry_type,r.entry_date,r.student_id,r.student_name_snapshot,r.payer_name,r.payer_document,r.package_id,r.package_name_snapshot,r.discount_id,r.discount_name_snapshot,r.gross_amount,r.discount_amount,r.amount_paid,r.payment_method,r.competence_month,r.description,r.tuition_cycle_start,r.pos_sale_id,r.pos_item_index) returning to_jsonb(finance_entries) into item;
    if not found then
     select d.snapshot||jsonb_build_object('destination_id',d.id,'entry_id',d.entry_id,'advance_id',d.advance_id) into strict item from private.finance_paid_destinations d where d.id=rid and d.school_id=p_escola;
    end if;
   else
    s=jsonb_populate_record(null::public.finance_expenses,a);
    if s.expense_date is null or s.amount is null or s.amount<=0 or round(s.amount,2)<>s.amount or nullif(btrim(s.description),'') is null or nullif(btrim(s.paid_to),'') is null or nullif(btrim(s.paid_by_name),'') is null then raise exception 'Detalhes do pagamento inválidos.';end if;
    if s.allocation_bucket is not null then
     if s.cash_cycle_id is null or s.allocation_bucket not in ('operacoes','fundo_caixa','acionista_1','acionista_2','acionista_3') then raise exception 'Origem incompatível com uma despesa comum.';end if;
     saldo=private.finance_saldo_origem(p_escola,s.cash_cycle_id,s.allocation_bucket)-s.amount;
     if saldo<0 and (s.allocation_bucket not like 'acionista_%' or saldo < -1000.009 or coalesce(a->>'movement_notes','') not ilike '%saldo negativo autorizado%') then raise exception 'Saldo disponível insuficiente na origem selecionada.';end if;
    end if;
    insert into public.finance_expenses(id,school_id,created_by,cash_cycle_id,allocation_bucket,description,amount,paid_to,paid_by_name,category,expense_date,notes)
    values(rid,p_escola,auth.uid(),s.cash_cycle_id,s.allocation_bucket,s.description,s.amount,s.paid_to,s.paid_by_name,s.category,s.expense_date,s.notes) returning to_jsonb(finance_expenses) into item;
    if s.allocation_bucket is not null then
     insert into public.finance_cash_cycle_movements(school_id,cycle_id,movement_type,source_bucket,amount,movement_date,description,notes,related_expense_id,created_by)
     values(p_escola,s.cash_cycle_id,case when s.allocation_bucket='operacoes' then 'conta_paga' else 'saida' end,s.allocation_bucket,s.amount,s.expense_date,'Saída registrada: '||s.description,coalesce(a->>'movement_notes',s.notes),rid,auth.uid()) returning id into mid;
     update public.finance_expenses set related_cash_movement_id=mid where id=rid returning to_jsonb(finance_expenses) into item;
    end if;
   end if;
   insert into private.finance_eventos_operacao(school_id,tipo,registro,acao,chave,motivo,autor) values(p_escola,p_tipo,rid,'registro',p_chave,justificativa,auth.uid());
   regs=regs||jsonb_build_array(item);
  end loop;
 end if;
 insert into private.finance_operacoes(school_id,chave,tipo,assinatura,itens,justificativa,autor) values(p_escola,p_chave,p_tipo,h,regs,justificativa,auth.uid());
 if ref is not null then insert into private.finance_referencias_externas values(p_escola,p_tipo,ref,p_chave);end if;
 return jsonb_build_object('status','registrada','itens',regs,'repetida',legado);
end $$;
create function public.finance_historico_operacao(p_escola uuid,p_tipo text,p_registro uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare f jsonb; gerenciada boolean; arquivado boolean; retificado boolean; protegido boolean:=false; vigente boolean; dia date;
begin
 perform private.finance_permitir_operacao(p_escola,false);
 if p_tipo='entrada' then
  select to_jsonb(e) into f from public.finance_entries e where school_id=p_escola and id=p_registro;
  dia=(f->>'entry_date')::date;
  protegido=coalesce((f->>'amount_paid')::numeric,0)<=0 or coalesce(f->>'intgem_order_id',f->>'infinitepay_order_id',f->>'asaas_order_id',f->>'finance_estorno_de') is not null
   or exists(select 1 from private.finance_paid_destinations where id=p_registro or entry_id=p_registro)
   or exists(select 1 from private.finance_reservation_credits where p_registro in(source_entry_id,used_entry_id))
   or exists(select 1 from private.finance_tuition_advances where entry_id=p_registro);
 elsif p_tipo='despesa' then
  select to_jsonb(e) into f from public.finance_expenses e where school_id=p_escola and id=p_registro;
  dia=(f->>'expense_date')::date;
  protegido=coalesce((f->>'amount')::numeric,0)<=0 or coalesce(f->>'finance_estorno_de',f->>'asaas_order_id') is not null or coalesce(f->>'allocation_bucket','')='ajuste_administrativo';
 else raise exception 'Tipo de lançamento inválido.';end if;
 if f is null then raise exception 'Lançamento indisponível no livro desta instituição.';end if;
 select coalesce(bool_or(acao='registro'),false),coalesce(bool_or(acao='arquivar'),false),coalesce(bool_or(acao in('duplicidade','estornar')),false) into gerenciada,arquivado,retificado from private.finance_eventos_operacao where (school_id,tipo,registro)=(p_escola,p_tipo,p_registro);
 select exists(select 1 from public.finance_cash_cycles c where c.school_id=p_escola and c.status='aberto' and dia between c.start_date and c.end_date and (now() at time zone 'America/Manaus')::date between c.start_date and c.end_date and ((f->>'cash_cycle_id') is null or c.id=(f->>'cash_cycle_id')::uuid)) into vigente;
 return jsonb_build_object('gerenciada',gerenciada,'arquivado',arquivado,'retificado',retificado,'pode_estornar',gerenciada and not retificado and not protegido and vigente,
 'estorno_de',f->'finance_estorno_de','similares',private.finance_similares(p_escola,p_tipo,f,p_registro),
 'eventos',coalesce((select jsonb_agg(jsonb_build_object('acao',v.acao,'motivo',v.motivo,'evidencia',v.evidencia,'criado',v.criado,'compensacao_id',v.compensacao_id,'vinculado',v.vinculado,'autor',a.full_name) order by v.criado) from private.finance_eventos_operacao v left join public.profiles a on a.id=v.autor where v.school_id=p_escola and v.tipo=p_tipo and (v.registro=p_registro or v.compensacao_id=p_registro)),'[]'));
end $$;
create function public.finance_retificar_operacao(p_escola uuid,p_tipo text,p_registro uuid,p_chave uuid,p_acao text,p_motivo text,p_evidencia text,p_vinculado uuid default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare ev private.finance_eventos_operacao%rowtype; hist jsonb; e public.finance_entries%rowtype; s public.finance_expenses%rowtype;
 rid uuid; ciclo uuid; mid uuid; dt date:=(now() at time zone 'America/Manaus')::date; dia date; valor numeric;
 motivo text:=btrim(p_motivo); evidencia text:=btrim(p_evidencia); rotulo text;
begin
 perform private.finance_permitir_operacao(p_escola,true);
 if p_chave is null or p_acao is null or p_acao not in('arquivar','estornar','duplicidade') or p_tipo is null or p_tipo not in('entrada','despesa') or coalesce(length(motivo),0) not between 5 and 1500 or coalesce(length(evidencia),0) not between 3 and 1200 then raise exception 'Informe motivo, evidência e ação de correção.';end if;
 if p_acao='duplicidade' and p_vinculado is null or p_vinculado=p_registro or p_acao='estornar' and p_vinculado is not null then raise exception 'Vínculo incompatível com a ação.';end if;
 perform pg_advisory_xact_lock(hashtextextended('finance-caixa:'||p_escola::text,0));
 select * into ev from private.finance_eventos_operacao where school_id=p_escola and chave=p_chave and acao<>'registro';
 if found then
  if (ev.tipo,ev.registro,ev.acao,ev.motivo,ev.evidencia,ev.vinculado) is distinct from(p_tipo,p_registro,p_acao,motivo,evidencia,p_vinculado) then raise exception 'Conflito nos dados da correção.' using errcode='23505';end if;
  return jsonb_build_object('id',ev.id,'acao',ev.acao,'compensacao_id',ev.compensacao_id,'repetida',true);
 end if;
 if p_tipo='entrada' then select * into strict e from public.finance_entries where school_id=p_escola and id=p_registro for update;dia=e.entry_date;ciclo=e.cash_cycle_id;valor=e.amount_paid;
 else select * into strict s from public.finance_expenses where school_id=p_escola and id=p_registro for update;dia=s.expense_date;ciclo=s.cash_cycle_id;valor=s.amount;end if;
 hist=public.finance_historico_operacao(p_escola,p_tipo,p_registro);
 if coalesce(e.finance_estorno_de,s.finance_estorno_de) is not null then raise exception 'O contralançamento já documenta uma correção e é preservado.';end if;
 if p_vinculado is not null then
  if not (p_tipo='entrada' and exists(select 1 from public.finance_entries x where x.school_id=p_escola and x.id=p_vinculado and x.finance_estorno_de is null and (p_acao<>'duplicidade' or x.amount_paid=valor))
   or p_tipo='despesa' and exists(select 1 from public.finance_expenses x where x.school_id=p_escola and x.id=p_vinculado and x.finance_estorno_de is null and (p_acao<>'duplicidade' or x.amount=valor))) then raise exception 'Lançamento vinculado incompatível.';end if;
  if p_acao='duplicidade' and exists(select 1 from private.finance_eventos_operacao x where x.school_id=p_escola and x.tipo=p_tipo and x.acao in('duplicidade','estornar') and x.registro=p_vinculado) then raise exception 'O lançamento indicado como válido foi compensado.';end if;
 end if;
 if exists(select 1 from private.finance_eventos_operacao x where x.school_id=p_escola and x.tipo=p_tipo and x.registro=p_registro and x.acao=p_acao) then raise exception 'Esta ação já foi registrada. Consulte o histórico.';end if;
 if p_acao<>'arquivar' then
  if not (hist->>'pode_estornar')::boolean then raise exception 'Este lançamento exige conciliação pela Direção no fluxo de origem. Nenhuma compensação foi gerada.';end if;
  select id into strict ciclo from public.finance_cash_cycles c where c.school_id=p_escola and c.status='aberto' and dt between c.start_date and c.end_date and dia between c.start_date and c.end_date and (ciclo is null or c.id=ciclo) for share;
  rid=gen_random_uuid();
 end if;
 insert into private.finance_eventos_operacao(school_id,tipo,registro,acao,chave,motivo,evidencia,vinculado,compensacao_id,autor)
 values(p_escola,p_tipo,p_registro,p_acao,p_chave,motivo,evidencia,p_vinculado,rid,auth.uid()) returning * into ev;
 if rid is not null then
  rotulo=case when p_acao='duplicidade' then 'Correção de duplicidade' else 'Estorno' end;
  if p_tipo='entrada' then
   insert into public.finance_entries(id,school_id,student_id,student_name_snapshot,payer_name,payer_document,gross_amount,discount_amount,amount_paid,payment_method,competence_month,description,created_by,entry_type,entry_date,cash_cycle_id,finance_estorno_de)
   values(rid,p_escola,e.student_id,e.student_name_snapshot,e.payer_name,e.payer_document,-e.gross_amount,-e.discount_amount,-e.amount_paid,e.payment_method,e.competence_month,rotulo||' do recibo nº '||e.receipt_number||'.',auth.uid(),'estorno',dt,ciclo,e.id);
  else
   if s.allocation_bucket is not null then
    insert into public.finance_cash_cycle_movements(school_id,cycle_id,movement_type,destination_bucket,amount,movement_date,description,created_by)
    values(p_escola,ciclo,'transferencia',s.allocation_bucket,s.amount,dt,rotulo||' de saída (registro '||s.id||').',auth.uid()) returning id into mid;
   end if;
   insert into public.finance_expenses(id,school_id,description,amount,paid_to,paid_by_name,category,expense_date,created_by,allocation_bucket,cash_cycle_id,related_cash_movement_id,finance_estorno_de)
   values(rid,p_escola,rotulo||' de saída (registro '||s.id||').',-s.amount,s.paid_to,s.paid_by_name,s.category,dt,auth.uid(),s.allocation_bucket,ciclo,mid,s.id);
   if mid is not null then update public.finance_cash_cycle_movements set related_expense_id=rid where id=mid;end if;
  end if;
 end if;
 return jsonb_build_object('id',ev.id,'acao',ev.acao,'compensacao_id',rid,'repetida',false);
end $$;

alter table public.finance_entries drop constraint finance_entries_gross_amount_check,drop constraint finance_entries_discount_amount_check,
 add constraint finance_entries_gross_amount_check check((finance_estorno_de is null and gross_amount>=0) or(finance_estorno_de is not null and gross_amount<=0)),
 add constraint finance_entries_discount_amount_check check((finance_estorno_de is null and discount_amount>=0) or(finance_estorno_de is not null and discount_amount<=0));

create function public.finance_registros_arquivados(p_escola uuid,p_tipo text) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 perform private.finance_permitir_operacao(p_escola,true);
 if p_tipo is null or p_tipo not in('entrada','despesa') then raise exception 'Tipo de registro inválido.';end if;
 return coalesce((select jsonb_agg(to_jsonb(r) order by r.data desc,r.id) from (
 select e.id,e.entry_date data,e.amount_paid valor,left(e.description,200) descricao,e.receipt_number recibo,'livro' origem,null::text classificacao,'finance_entries'::text tabela_origem
 from public.finance_entries e join private.finance_eventos_operacao a on (a.school_id,a.registro)=(e.school_id,e.id) where p_tipo='entrada' and e.school_id=p_escola and a.tipo='entrada' and a.acao='arquivar'
 union all select s.id,s.expense_date,s.amount,left(s.description,200),null::bigint,'livro',null::text,'finance_expenses'
 from public.finance_expenses s join private.finance_eventos_operacao a on(a.school_id,a.registro)=(s.school_id,s.id) where p_tipo='despesa' and s.school_id=p_escola and a.tipo='despesa' and a.acao='arquivar'
 union all select a.source_id,coalesce(a.payload->>'movement_date',a.payload->>'expense_date')::date,(a.payload->>'amount')::numeric,left(a.payload->>'description',200),null::bigint,'movimento_legado',a.classification,a.source_table
 from private.finance_admin_adjustment_archive a where p_tipo='despesa' and a.school_id=p_escola and a.source_table in ('finance_cash_cycle_movements','finance_expenses')
 order by data desc,id) r),'[]');
end $$;
revoke all on function private.finance_permitir_operacao(uuid,boolean),private.finance_saldo_origem(uuid,uuid,text),private.finance_preservar_original(),private.finance_preservar_movimento(),private.finance_similares(uuid,text,jsonb,uuid),public.finance_registrar_operacao(uuid,text,uuid,jsonb,text),public.finance_historico_operacao(uuid,text,uuid),public.finance_retificar_operacao(uuid,text,uuid,uuid,text,text,text,uuid),public.finance_registros_arquivados(uuid,text) from public,anon,authenticated;
grant execute on function public.finance_registrar_operacao(uuid,text,uuid,jsonb,text),public.finance_historico_operacao(uuid,text,uuid),public.finance_retificar_operacao(uuid,text,uuid,uuid,text,text,text,uuid),public.finance_registros_arquivados(uuid,text) to authenticated;
notify pgrst,'reload schema';
