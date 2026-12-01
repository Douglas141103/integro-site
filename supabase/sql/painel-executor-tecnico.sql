-- Fila privada. Aceite abre triagem; início e conclusão dependem de trabalho registrado.
create table gestao_sala_interna.execucao_fila (
 protocolo uuid not null, versao integer not null,
 estado text not null default 'triagem' check(estado in ('triagem','pronto','executando','aguardando_insumo','concluido','fora_escopo')),
 executor text, token uuid, expira timestamptz,
 dependencia text, atualizado timestamptz not null default now(),
 primary key(protocolo,versao),foreign key(protocolo,versao) references gestao_sala_interna.entregas(protocolo,versao),
 check ((token is null)=(expira is null))
);
create table gestao_sala_interna.execucao_registros (
 id bigint generated always as identity primary key, protocolo uuid not null, versao integer not null,
 chave uuid not null, acao text not null, executor text not null, relato text not null, evidencia text, dependencia text,
 criado timestamptz not null default now(), unique(protocolo,versao,chave),
 foreign key(protocolo,versao) references gestao_sala_interna.execucao_fila
);
create index execucao_fila_disponivel on gestao_sala_interna.execucao_fila(atualizado)
 where estado in ('triagem','pronto','executando');
alter table gestao_sala_interna.execucao_fila enable row level security;
alter table gestao_sala_interna.execucao_registros enable row level security;
revoke all on gestao_sala_interna.execucao_fila,gestao_sala_interna.execucao_registros from public,anon,authenticated;

create function gestao_sala_interna.execucao_triagem(p_id uuid,p_versao int)
returns void language sql set search_path='' as $$
 insert into gestao_sala_interna.execucao_fila(protocolo,versao)
 select p.id,p.versao from gestao_sala_interna.protocolos p join gestao_sala_interna.entregas e on (e.protocolo,e.versao)=(p.id,p.versao)
 where p.id=p_id and p.versao=p_versao and p.estado in ('aceito','em_aplicacao')
 and (p.area='tecnologia' or concat_ws(' ',p.titulo,p.pedido,e.texto) ~* '\m(portal|portais|software|api|apk|aplicativo|sistema digital|repositório|supabase|github)\M')
 on conflict do nothing;
$$;
create function gestao_sala_interna.execucao_observar() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.tipo in ('aceito','em_aplicacao') then
  perform gestao_sala_interna.execucao_triagem(new.protocolo,new.versao);
 elsif new.tipo in ('esclarecimento','pendencia_esclarecida','comentario') then
  update gestao_sala_interna.execucao_fila set estado='pronto',atualizado=now()
   where protocolo=new.protocolo and versao=new.versao and estado='aguardando_insumo'
   and exists(select 1 from gestao_sala_interna.protocolos p where p.id=new.protocolo and p.versao=new.versao and p.estado in ('aceito','em_aplicacao'));
 end if;
 return new;
end $$;
create trigger execucao_observar after insert on gestao_sala_interna.movimentos for each row
 when(new.tipo in ('aceito','em_aplicacao','esclarecimento','pendencia_esclarecida','comentario')) execute function gestao_sala_interna.execucao_observar();
select gestao_sala_interna.execucao_triagem(p.id,p.versao) from gestao_sala_interna.protocolos p where p.estado in ('aceito','em_aplicacao');

create function gestao_sala_interna.execucao_assumir(p_executor text,p_protocolo uuid default null)
returns jsonb language plpgsql set search_path='' as $$
declare p gestao_sala_interna.protocolos%rowtype; f gestao_sala_interna.execucao_fila%rowtype; nome text:=btrim(p_executor);
begin
 if coalesce(length(nome),0) not between 3 and 140 then raise exception 'Identifique o executor.';end if;
 select d.* into p from gestao_sala_interna.protocolos d join gestao_sala_interna.execucao_fila q on(q.protocolo,q.versao)=(d.id,d.versao)
 where (p_protocolo is null or d.id=p_protocolo) and d.estado in ('aceito','em_aplicacao')
 and q.estado in ('triagem','pronto','executando') and (q.token is null or q.expira<=clock_timestamp())
 order by q.atualizado,d.numero limit 1 for update of d skip locked;
 if not found then return null;end if;
 update gestao_sala_interna.execucao_fila set executor=nome,token=gen_random_uuid(),expira=clock_timestamp()+interval '45 minutes',atualizado=now()
 where (protocolo,versao)=(p.id,p.versao) and estado in ('triagem','pronto','executando') and (token is null or expira<=clock_timestamp()) returning * into f;
 if not found then return null;end if;
 return jsonb_build_object('protocolo',p.id,'numero',p.numero,'versao',p.versao,'token',f.token,'expira',f.expira,'titulo',p.titulo,'area',p.area,
  'pedido',p.pedido,'estado',p.estado,'fila',f.estado,'dependencia',f.dependencia,
  'proposta',(select e.texto from gestao_sala_interna.entregas e where(e.protocolo,e.versao)=(p.id,p.versao)),
  'decisoes',(select jsonb_agg(jsonb_build_object('tipo',m.tipo,'relato',m.detalhe,'data',m.criado) order by m.id) from gestao_sala_interna.movimentos m
     where (m.protocolo,m.versao)=(p.id,p.versao) and m.tipo in ('aceito','em_aplicacao','esclarecimento','pendencia_esclarecida','comentario')),
  'execucao',(select coalesce(jsonb_agg(to_jsonb(h) order by h.id),'[]') from (select r.id,r.acao,r.executor,r.relato,r.evidencia,r.dependencia,r.criado
     from gestao_sala_interna.execucao_registros r where(r.protocolo,r.versao)=(p.id,p.versao) order by id desc limit 20) h));
end $$;

create function gestao_sala_interna.execucao_registrar(p_protocolo uuid,p_versao int,p_token uuid,p_chave uuid,p_acao text,p_relato text,p_evidencia text default '',p_dependencia text default '')
returns boolean language plpgsql set search_path='' as $$
declare p gestao_sala_interna.protocolos%rowtype; f gestao_sala_interna.execucao_fila%rowtype;
 r gestao_sala_interna.execucao_registros%rowtype; relato text:=btrim(p_relato); prova text:=nullif(btrim(p_evidencia),''); falta text:=nullif(btrim(p_dependencia),'');
 estado_novo text; tipo text; movimento bigint; liberar boolean; inicio gestao_sala_interna.despachos%rowtype;
begin
 if p_chave is null or p_token is null or p_acao is null or p_acao not in ('iniciar','progresso','aguardar','liberar','fora_escopo','concluir')
 or coalesce(length(relato),0) not between 5 and 3000 or length(prova)>4500 or length(falta)>2000 then raise exception 'Andamento técnico inválido.';end if;
 select * into strict p from gestao_sala_interna.protocolos where id=p_protocolo for update;
 select * into strict f from gestao_sala_interna.execucao_fila where(protocolo,versao)=(p_protocolo,p_versao) for update;
 select * into r from gestao_sala_interna.execucao_registros where(protocolo,versao,chave)=(p_protocolo,p_versao,p_chave);
 if found then
  if (r.acao,r.relato,r.evidencia,r.dependencia) is distinct from (p_acao,relato,prova,falta) then raise exception 'Chave já usada com conteúdo diferente.';end if;
  return true;
 end if;
 if p.versao<>p_versao or p.estado not in ('aceito','em_aplicacao') or f.token is distinct from p_token or f.expira<=clock_timestamp() then raise exception 'A versão, autorização ou reserva da execução mudou.';end if;
 if p_acao in ('progresso','concluir') and prova is null then raise exception 'Registre a evidência verificável.';end if;
 if p_acao='aguardar' and falta is null then raise exception 'Identifique o insumo que falta.';end if;
 if p_acao in ('concluir','fora_escopo') and falta is not null then raise exception 'Há uma pendência a resolver.';end if;
 if p_acao='concluir' and (f.estado<>'executando' or p.estado<>'em_aplicacao'
  or not exists(select 1 from gestao_sala_interna.execucao_registros a where (a.protocolo,a.versao)=(p.id,p.versao) and a.acao='progresso' and a.evidencia is not null)) then raise exception 'Registre o início, a aplicação e sua verificação antes do release.';end if;
 if p_acao='fora_escopo' and f.estado='executando' then raise exception 'Execução em curso. Registre a dependência ou conclua com evidência.';end if;
 if p_acao='progresso' and p.estado<>'em_aplicacao' then raise exception 'Registre o início da aplicação.';end if;
 insert into gestao_sala_interna.execucao_registros(protocolo,versao,chave,acao,executor,relato,evidencia,dependencia) values(p.id,p.versao,p_chave,p_acao,f.executor,relato,prova,falta);
 estado_novo=case p_acao when 'iniciar' then 'executando' when 'progresso' then 'executando' when 'aguardar' then 'aguardando_insumo'
  when 'liberar' then 'pronto' when 'fora_escopo' then 'fora_escopo' when 'concluir' then 'concluido' end;
 liberar=p_acao in ('aguardar','liberar','fora_escopo','concluir');
 update gestao_sala_interna.execucao_fila set estado=estado_novo,dependencia=falta,atualizado=now(),token=case when not liberar then f.token end,
  expira=case when not liberar then clock_timestamp()+interval '45 minutes' end where (protocolo,versao)=(p.id,p.versao);
 tipo='execucao_'||p_acao;
 if p_acao='iniciar' and p.estado='aceito' then
   update gestao_sala_interna.protocolos set estado='em_aplicacao',atualizado=now() where id=p.id;
   tipo='inicio_tecnico';
 elsif p_acao='concluir' then
   update gestao_sala_interna.protocolos set estado='finalizado',atualizado=now() where id=p.id;
   tipo='release_tecnico';
 else update gestao_sala_interna.protocolos set atualizado=now() where id=p.id;end if;
 insert into gestao_sala_interna.movimentos(protocolo,versao,tipo,detalhe)
 values(p.id,p.versao,tipo,concat_ws(E'\n\n',relato,prova,falta)) returning id into movimento;
 if tipo in ('inicio_tecnico','release_tecnico') then
  if tipo='release_tecnico' then
   select * into strict inicio from gestao_sala_interna.despachos d where(d.protocolo,d.versao)=(p.id,p.versao) and d.tipo='em_aplicacao' order by d.movimento desc limit 1;
  end if;
  insert into gestao_sala_interna.despachos(movimento,protocolo,versao,tipo,titulo,texto,setor,assinatura,responsavel,ocorrido)
  select movimento,p.id,p.versao,case tipo when 'inicio_tecnico' then 'em_aplicacao' else 'finalizado' end,
   case tipo when 'inicio_tecnico' then 'Início da aplicação técnica' else 'Release de execução técnica' end,
   concat_ws(E'\n\n',case when inicio.ocorrido is not null then 'Início registrado em '||to_char(inicio.ocorrido at time zone 'America/Manaus','DD/MM/YYYY HH24:MI')||' (Manaus).' end,relato,prova),
   o.area,o.assinatura,f.executor,now() from gestao_sala_interna.orgaos o where o.area='tecnologia';
  if not found then raise exception 'Coordenação técnica sem assinatura cadastrada.'; end if;
 end if;
 return true;
end $$;

-- Exibição em leitores existentes: o objeto de tramitação continua compatível.
alter function gestao_sala_interna.tramite_status(gestao_sala_interna.protocolos) rename to tramite_status_documental;
create function gestao_sala_interna.tramite_status(p gestao_sala_interna.protocolos) returns jsonb language sql stable set search_path='' as $$
 select gestao_sala_interna.tramite_status_documental(p)||jsonb_build_object('execucao',(
   select jsonb_build_object('estado',f.estado,'executor',f.executor,'dependencia',f.dependencia,'atualizado',f.atualizado,
     'em_atendimento',f.token is not null and f.expira>now())
   from gestao_sala_interna.execucao_fila f where(f.protocolo,f.versao)=(p.id,p.versao) and p.estado in ('em_aplicacao','aceito','finalizado')))
$$;

create function public.painel_registros_execucao(p_id uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if gestao_sala_interna.perfil() is null then raise exception 'Acesso restrito à gestão.';end if;
 return (select coalesce(jsonb_agg(jsonb_build_object('versao',r.versao,'acao',r.acao,'executor',r.executor,'relato',r.relato,'evidencia',r.evidencia,'dependencia',r.dependencia,'criado',r.criado) order by r.id desc),'[]')
 from gestao_sala_interna.execucao_registros r where r.protocolo=p_id);
end $$;
create function public.painel_informar_insumo(p_id uuid,p_versao integer,p_chave uuid,p_texto text)
returns void language plpgsql security definer set search_path='' as $$
declare p gestao_sala_interna.protocolos%rowtype; f gestao_sala_interna.execucao_fila%rowtype; r gestao_sala_interna.execucao_registros%rowtype; txt text:=btrim(p_texto);
begin
 if coalesce(gestao_sala_interna.perfil(),'') not in ('diretor','integro_admin') then raise exception 'A resposta cabe à Direção.';end if;
 if p_chave is null or coalesce(length(txt),0) not between 3 and 3000 then raise exception 'Informe a resposta ou referência ao documento.';end if;
 select * into strict p from gestao_sala_interna.protocolos where id=p_id for update;
 select * into strict f from gestao_sala_interna.execucao_fila where(protocolo,versao)=(p_id,p_versao) for update;
 select * into r from gestao_sala_interna.execucao_registros where(protocolo,versao,chave)=(p_id,p_versao,p_chave);
 if found then
  if r.acao='insumo' and r.relato=txt then return;end if;
  raise exception 'Chave já usada com conteúdo diferente.';
 end if;
 if p.versao<>p_versao or p.estado not in ('aceito','em_aplicacao') or f.estado<>'aguardando_insumo' then raise exception 'A pendência mudou. Atualize o protocolo.';end if;
 insert into gestao_sala_interna.execucao_registros(protocolo,versao,chave,acao,executor,relato,dependencia) values(p_id,p_versao,p_chave,'insumo','Direção',txt,f.dependencia);
 update gestao_sala_interna.execucao_fila set estado='pronto',atualizado=now() where(protocolo,versao)=(p_id,p_versao);
 update gestao_sala_interna.protocolos set atualizado=now() where id=p_id;
 insert into gestao_sala_interna.movimentos(protocolo,versao,tipo,detalhe,autor) values(p_id,p_versao,'insumo_execucao',txt,auth.uid());
end $$;
create function gestao_sala_interna.execucao_aviso() returns trigger language plpgsql security definer set search_path='' as $$
begin
 perform pg_advisory_xact_lock(398714002);
 insert into gestao_sala_interna.android_eventos(tipo,area,protocolo,numero) select
  case new.tipo when 'inicio_tecnico' then 'em_aplicacao' when 'release_tecnico' then 'finalizado' else 'duvida' end,p.area,p.id,p.numero
 from gestao_sala_interna.protocolos p where p.id=new.protocolo;
 return new;
end $$;
create trigger android_execucao_tecnica after insert on gestao_sala_interna.movimentos for each row
 when(new.tipo in ('inicio_tecnico','release_tecnico','execucao_aguardar')) execute function gestao_sala_interna.execucao_aviso();

revoke all on function gestao_sala_interna.execucao_assumir(text,uuid),gestao_sala_interna.execucao_registrar(uuid,int,uuid,uuid,text,text,text,text),gestao_sala_interna.execucao_triagem(uuid,int),
 gestao_sala_interna.execucao_observar(),gestao_sala_interna.execucao_aviso(),gestao_sala_interna.tramite_status(gestao_sala_interna.protocolos),
 public.painel_registros_execucao(uuid),public.painel_informar_insumo(uuid,int,uuid,text) from public,anon,authenticated;
grant execute on function public.painel_registros_execucao(uuid),public.painel_informar_insumo(uuid,int,uuid,text) to authenticated;
notify pgrst,'reload schema';
