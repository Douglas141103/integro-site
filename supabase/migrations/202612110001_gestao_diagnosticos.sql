alter table public.diagnostico_ingresso7_fichas
  add column escola_id uuid references public.schools(id),
  add column modalidade text not null default 'casa' check (modalidade in ('casa','presencial')),
  add column titulo text not null default 'Diagnóstico de entrada no 7º ano',
  add column folhas integer not null default 10 check (folhas between 1 and 50),
  add column previsto text, add column responsavel text, add column nascimento date,
  add column habilidades jsonb, add column acesso_aplicacao text,
  add column criada_em timestamptz;
create index diagnostico_gestao_escola on public.diagnostico_ingresso7_fichas(escola_id);
-- Legacy family invitations remain valid. The school association is assigned after verification.
create function private.escola_gestao_diagnostico() returns uuid
language sql stable security definer set search_path='' as $$
 select school_id from public.profiles where id=(select auth.uid()) and active is true
 and role::text in ('integro_admin','diretor','coordenacao')
$$;
revoke all on function private.escola_gestao_diagnostico() from public,anon,authenticated;
create function public.diagnosticos_gestao_lista() returns table
(ficha uuid,aluno text,titulo text,modalidade text,folhas int,inicio timestamptz,fim timestamptz,entregue timestamptz,criada_em timestamptz)
language sql stable security definer set search_path='' as $$
 select d.pasta,coalesce(d.nome,d.previsto),d.titulo,d.modalidade,d.folhas,d.inicio,d.fim,d.entregue,d.criada_em
 from public.diagnostico_ingresso7_fichas d where d.escola_id=private.escola_gestao_diagnostico()
 order by coalesce(d.entregue,d.fim,d.inicio,d.criada_em) desc nulls last,d.pasta
$$;
create function public.diagnosticos_gestao_ficha(p_ficha uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('aluno',coalesce(d.nome,d.previsto),'previsto',d.previsto,'responsavel',d.responsavel,
 'nascimento',d.nascimento,'titulo',d.titulo,'modalidade',d.modalidade,'inicio',d.inicio,'fim',d.fim,
 'entregue',d.entregue,'folhas',d.folhas,'observacoes',d.observacoes,'habilidades',d.habilidades,
 'fotos',coalesce((select jsonb_agg(split_part(o.name,'/',2) order by o.name) from storage.objects o
 where o.bucket_id='ingresso7-fotos' and o.name like d.pasta::text||'/%' and split_part(o.name,'/',2) ~ '^[0-9]{2}[.]jpg$'),'[]'::jsonb))
 from public.diagnostico_ingresso7_fichas d where d.pasta=p_ficha and d.escola_id=private.escola_gestao_diagnostico()
$$;
create function private.diagnostico_foto_visivel(caminho text) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.diagnostico_ingresso7_fichas d
 where d.escola_id=private.escola_gestao_diagnostico() and split_part(caminho,'/',1)=d.pasta::text
 and caminho ~ '^[0-9a-f-]{36}/[0-9]{2}[.]jpg$')
$$;
revoke all on function private.diagnostico_foto_visivel(text) from public,anon;
grant execute on function private.diagnostico_foto_visivel(text) to authenticated;
create policy diagnosticos_gestao_ler_fotos on storage.objects for select to authenticated
 using(bucket_id='ingresso7-fotos' and private.diagnostico_foto_visivel(name));
create function public.diagnosticos_gestao_criar(p_ficha uuid,p_aluno text,p_titulo text,p_modalidade text,p_folhas integer,p_responsavel text,p_nascimento date,p_habilidades jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare escola uuid:=private.escola_gestao_diagnostico(); chave text:=encode(extensions.gen_random_bytes(32),'hex');
begin
 if escola is null then raise exception 'Acesso restrito à gestão.'; end if;
 if p_ficha is null or coalesce(length(trim(p_aluno)),0) not between 3 and 160 or coalesce(length(trim(p_titulo)),0) not between 3 and 140 or p_modalidade is null or p_modalidade not in ('casa','presencial') or p_folhas is null or p_folhas not between 1 and 50 or length(p_responsavel)>160 or p_nascimento>current_date then raise exception 'Confira os dados da aplicação.'; end if;
 if p_habilidades is not null then
   if jsonb_typeof(p_habilidades)<>'array' or length(p_habilidades::text)>16000 then raise exception 'Confira as habilidades.'; end if;
   if jsonb_array_length(p_habilidades)>p_folhas then raise exception 'Há mais linhas de habilidades que folhas.'; end if;
 end if;
 insert into public.diagnostico_ingresso7_fichas(pasta,chave_hash,acesso_aplicacao,escola_id,previsto,titulo,modalidade,folhas,responsavel,nascimento,habilidades,criada_em)
 values (p_ficha,encode(extensions.digest(chave,'sha256'),'hex'),chave,escola,trim(p_aluno),trim(p_titulo),p_modalidade,p_folhas,nullif(trim(p_responsavel),''),p_nascimento,p_habilidades,now())
 on conflict(pasta) do nothing;
 if not exists(select 1 from public.diagnostico_ingresso7_fichas where pasta=p_ficha and escola_id=escola) then raise exception 'Não foi possível criar a ficha.'; end if;
 return p_ficha;
end $$;
create function public.diagnosticos_gestao_convite(p_ficha uuid) returns text
language sql stable security definer set search_path='' as $$
 select acesso_aplicacao from public.diagnostico_ingresso7_fichas where pasta=p_ficha and entregue is null and escola_id=private.escola_gestao_diagnostico()
$$;
revoke all on function public.diagnosticos_gestao_lista(),public.diagnosticos_gestao_ficha(uuid),public.diagnosticos_gestao_criar(uuid,text,text,text,integer,text,date,jsonb),public.diagnosticos_gestao_convite(uuid) from public,anon;
grant execute on function public.diagnosticos_gestao_lista(),public.diagnosticos_gestao_ficha(uuid),public.diagnosticos_gestao_criar(uuid,text,text,text,integer,text,date,jsonb),public.diagnosticos_gestao_convite(uuid) to authenticated;
