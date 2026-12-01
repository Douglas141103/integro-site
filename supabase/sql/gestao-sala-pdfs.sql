begin;
create table public.gestao_reuniao_pdfs (
  id uuid primary key,
  reuniao_id uuid not null references public.gestao_reunioes(id),
  created_by uuid not null default auth.uid(),
  nome text not null check (length(nome) between 5 and 150 and lower(right(nome,4))='.pdf'),
  pdf_base64 text not null check (length(pdf_base64) between 8 and 2796204 and left(pdf_base64,6)='JVBERi' and octet_length(decode(pdf_base64,'base64')) <= 2097152),
  trecho text not null check (length(trecho)<=6000),
  unique(id,reuniao_id)
);
alter table public.gestao_reuniao_pdfs enable row level security;
revoke all on public.gestao_reuniao_pdfs from public,anon,authenticated;
grant select, insert(id,reuniao_id,nome,pdf_base64,trecho) on public.gestao_reuniao_pdfs to authenticated;
create policy sala_pdf_leitura on public.gestao_reuniao_pdfs for select to authenticated
  using (exists(select 1 from public.gestao_reunioes r where r.id=reuniao_id));
create policy sala_pdf_envio on public.gestao_reuniao_pdfs for insert to authenticated
  with check (exists(select 1 from public.gestao_reunioes r where r.id=reuniao_id and r.status='aberta'));
alter table public.gestao_reuniao_itens add column anexo_id uuid,
  add foreign key(anexo_id,reuniao_id) references public.gestao_reuniao_pdfs(id,reuniao_id);
grant insert(anexo_id) on public.gestao_reuniao_itens to authenticated;
create index gestao_itens_por_pdf on public.gestao_reuniao_itens(anexo_id) where anexo_id is not null;

create function public.gestao_enviar_pdf(p_id uuid,p_reuniao uuid,p_nome text,p_arquivo text,p_trecho text,p_texto text,p_destino text)
returns table(tarefa_id uuid, agente text) language plpgsql security invoker set search_path='' as $$
declare destinatario text;
begin
  if p_destino is null or p_destino not in ('record','finance','tech','both') then raise exception 'Destinatário inválido.'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_id::text,0));
  if not exists(select 1 from public.gestao_reuniao_pdfs d where d.id=p_id and d.reuniao_id=p_reuniao and d.created_by=auth.uid()) then
    insert into public.gestao_reuniao_pdfs(id,reuniao_id,nome,pdf_base64,trecho) values(p_id,p_reuniao,p_nome,p_arquivo,p_trecho);
    if p_destino='record' then
      insert into public.gestao_reuniao_itens(reuniao_id,tipo,texto,anexo_id) values(p_reuniao,'mensagem',p_texto,p_id);
    else
      for destinatario in select unnest(case p_destino when 'finance' then array['financas'] when 'tech' then array['tecnologia'] else array['financas','tecnologia'] end) loop
        insert into public.gestao_reuniao_itens(reuniao_id,tipo,texto,responsavel,status,anexo_id) values(p_reuniao,'tarefa',p_texto,destinatario,'pendente',p_id);
      end loop;
    end if;
  end if;
  return query select i.id,i.responsavel from public.gestao_reuniao_itens i where i.reuniao_id=p_reuniao and i.anexo_id=p_id and i.tipo='tarefa' order by i.responsavel;
end $$;
revoke all on function public.gestao_enviar_pdf(uuid,uuid,text,text,text,text,text) from public,anon;
grant execute on function public.gestao_enviar_pdf(uuid,uuid,text,text,text,text,text) to authenticated;
notify pgrst, 'reload schema';
commit;
