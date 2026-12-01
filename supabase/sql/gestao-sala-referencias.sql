begin;
create table public.gestao_referencias (
  id uuid primary key default gen_random_uuid(),
  reuniao_id uuid not null references public.gestao_reunioes(id),
  area text not null,
  titulo text not null,
  nome_pdf text not null,
  data_corte date not null,
  resumo text not null,
  paginas jsonb not null check (jsonb_typeof(paginas)='array' and jsonb_array_length(paginas)>0),
  pdf_base64 text not null,
  sha256 text unique not null check (length(sha256)=64),
  check (sha256=encode(sha256(decode(pdf_base64,'base64')),'hex'))
);
alter table public.gestao_referencias enable row level security;
revoke all on public.gestao_referencias from public,anon,authenticated;
grant select on public.gestao_referencias to authenticated;
create policy referencias_da_gestao on public.gestao_referencias for select to authenticated
  using (exists (select 1 from public.gestao_reunioes r where r.id=reuniao_id));
notify pgrst,'reload schema';
commit;
