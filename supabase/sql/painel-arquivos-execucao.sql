-- PDFs de execução são distintos da versão assinada da proposta.
create table gestao_sala_interna.arquivos_execucao (
  id uuid primary key default gen_random_uuid(),
  protocolo uuid not null,
  versao integer not null,
  nome text not null check (length(trim(nome)) between 1 and 160),
  conteudo bytea not null check (
    octet_length(conteudo) between 5 and 2097152
    and substring(conteudo from 1 for 5) = decode('255044462d','hex')
  ),
  criado timestamptz not null default now(),
  foreign key (protocolo, versao) references gestao_sala_interna.entregas (protocolo, versao),
  unique (protocolo, versao, nome)
);
alter table gestao_sala_interna.arquivos_execucao enable row level security;
revoke all on gestao_sala_interna.arquivos_execucao from public, anon, authenticated;

create function public.painel_arquivos_execucao(p_id uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if gestao_sala_interna.perfil() is null then
    raise exception 'Acesso restrito.' using errcode='42501';
  end if;
  return (
    select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'nome', a.nome,
      'versao', a.versao, 'criado', a.criado, 'tamanho', octet_length(a.conteudo))
      order by a.versao desc, a.criado, a.nome), '[]'::jsonb)
    from gestao_sala_interna.arquivos_execucao a where a.protocolo=p_id
  );
end $$;

create function public.painel_arquivo_execucao(p_id uuid, p_arquivo uuid)
returns text language plpgsql stable security definer set search_path='' as $$
begin
  if gestao_sala_interna.perfil() is null then
    raise exception 'Acesso restrito.' using errcode='42501';
  end if;
  return (
    select replace(encode(a.conteudo,'base64'), chr(10), '')
    from gestao_sala_interna.arquivos_execucao a
    where a.protocolo=p_id and a.id=p_arquivo
  );
end $$;
revoke all on function public.painel_arquivos_execucao(uuid), public.painel_arquivo_execucao(uuid,uuid) from public, anon, authenticated;
grant execute on function public.painel_arquivos_execucao(uuid), public.painel_arquivo_execucao(uuid,uuid) to authenticated;
