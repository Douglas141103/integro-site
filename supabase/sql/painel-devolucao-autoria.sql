-- A correção é uma nova versão; a interrupção de uma conferência não equivale
-- a parecer, decisão, resposta técnica ou autorização para executar a proposta.
alter table gestao_sala_interna.tramite_passo drop constraint tramite_passo_estado_check,
 add constraint tramite_passo_estado_check check(estado in('pendente','analisando','duvida','respondendo','pausado','sem_cota','conforme','ajuste','superado'));
alter table gestao_sala_interna.tramite_consulta drop constraint tramite_consulta_resultado_check,
 add constraint tramite_consulta_resultado_check check(resultado in('respondida','escalar','superada'));

create table gestao_sala_interna.devolucoes (
 chave uuid primary key, protocolo uuid not null, versao int not null, nova_versao int not null check(nova_versao=versao+1),
 motivo text not null, origem text not null check(origem in('portal','encaminhamento_administrativo')),
 autor uuid references public.profiles(id), continuar_com_pendencias boolean not null default false, criado timestamptz not null default now(),
 unique(protocolo,versao), foreign key(protocolo,versao) references gestao_sala_interna.entregas(protocolo,versao)
);
create table gestao_sala_interna.pendencias_documentais (
 id uuid primary key default gen_random_uuid(),protocolo uuid not null,versao int not null,area text not null references gestao_sala_interna.orgaos(area),
 pergunta text not null check(length(pergunta) between 1 and 7000),resposta text,autor_resposta uuid references public.profiles(id),
 criado timestamptz not null default now(),respondido timestamptz,foreign key(protocolo,versao) references gestao_sala_interna.entregas(protocolo,versao)
);
create index pendencias_documentais_protocolo on gestao_sala_interna.pendencias_documentais(protocolo,criado);
alter table gestao_sala_interna.devolucoes enable row level security;
alter table gestao_sala_interna.pendencias_documentais enable row level security;
revoke all on gestao_sala_interna.devolucoes,gestao_sala_interna.pendencias_documentais from public,anon,authenticated;

create function gestao_sala_interna.devolver_autoria(p_id uuid,p_versao integer,p_motivo text,p_chave uuid,p_origem text,p_autor uuid,p_continuar boolean)
returns integer language plpgsql set search_path='' as $$
declare p gestao_sala_interna.protocolos%rowtype; d gestao_sala_interna.devolucoes%rowtype; motivo text:=btrim(p_motivo); rotulo text;
begin
 if p_chave is null or coalesce(length(motivo),0) not between 1 and 3000 or p_versao is null then raise exception 'Informe versão, chave de envio e motivo de até 3.000 caracteres.';end if;
 select * into strict p from gestao_sala_interna.protocolos where id=p_id for update;
 select * into d from gestao_sala_interna.devolucoes where chave=p_chave;
 if found then
  if (d.protocolo,d.versao,d.motivo,d.origem,d.autor) is distinct from (p_id,p_versao,motivo,p_origem,p_autor) then raise exception 'Chave de devolução já utilizada em outro encaminhamento.';end if;
  return d.nova_versao;
 end if;
 if p.versao<>p_versao or p.estado not in('entregue','conselho') or not exists(select 1 from gestao_sala_interna.entregas where protocolo=p_id and versao=p_versao) then raise exception 'A versão mudou ou está fora da etapa de devolução. Atualize o protocolo.';end if;
 insert into gestao_sala_interna.devolucoes(chave,protocolo,versao,nova_versao,motivo,origem,autor,continuar_com_pendencias)
 values(p_chave,p_id,p.versao,p.versao+1,motivo,p_origem,p_autor,p_continuar);
 -- Entradas pendentes tornam-se históricas. Tokens já consumidos permanecem
 -- reconhecíveis até o retorno do provedor, exclusivamente para liquidar o custo.
 update gestao_sala_interna.tramite_passo set estado='superado',ticket_hash=null,expira=null,atualizado=now()
 where protocolo=p_id and versao=p.versao and estado not in ('conforme','ajuste','superado');
 update gestao_sala_interna.tramite_consulta set resultado='superada'
 where protocolo=p_id and versao=p.versao and resultado is null;
 rotulo=case when p_origem='portal' then 'Devolução da Direção' else 'Encaminhamento administrativo solicitado no chat' end;
 insert into gestao_sala_interna.movimentos(protocolo,versao,tipo,detalhe,autor) values
 (p_id,p.versao,case when p_origem='portal' then 'revisao' else 'revisao_encaminhada' end,motivo,p_autor),
 (p_id,p.versao+1,'retorno_autoria',rotulo||' à área '||p.area||' para corrigir a versão '||p.versao||'. '||motivo,p_autor);
 update gestao_sala_interna.protocolos set versao=p.versao+1,estado='producao',fase='redigir',orientacao=rotulo||' sobre a versão '||p.versao||': '||motivo,
 rascunho=null,token=null,ticket_hash=null,expira=null,tentativa=0,erro=null,proxima=now(),atualizado=now() where id=p_id;
 return p.versao+1;
end $$;

create function public.painel_devolver_autoria(p_id uuid,p_versao integer,p_motivo text,p_chave uuid) returns integer
language plpgsql security definer set search_path='' as $$
begin
 if coalesce(gestao_sala_interna.perfil(),'') not in ('diretor','integro_admin') then raise exception 'A devolução cabe à Direção.';end if;
 return gestao_sala_interna.devolver_autoria(p_id,p_versao,p_motivo,p_chave,'portal',auth.uid(),false);
end $$;

create function gestao_sala_interna.pendencias_do_documento(p_id uuid) returns jsonb language sql stable set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',d.id,'versao',d.versao,'area',d.area,'pergunta',d.pergunta,'resposta',d.resposta,'criado',d.criado,'respondido',d.respondido) order by d.criado),'[]')
 from gestao_sala_interna.pendencias_documentais d where d.protocolo=p_id
$$;

create function public.painel_esclarecer_pendencia(p_id uuid,p_pendencia uuid,p_texto text) returns void language plpgsql security definer set search_path='' as $$
declare d gestao_sala_interna.pendencias_documentais%rowtype; texto text:=btrim(p_texto);
begin
 if coalesce(gestao_sala_interna.perfil(),'') not in ('diretor','integro_admin') then raise exception 'O esclarecimento cabe à Direção.';end if;
 if coalesce(length(texto),0) not between 1 and 3000 then raise exception 'Informe o esclarecimento de até 3.000 caracteres.';end if;
 select * into strict d from gestao_sala_interna.pendencias_documentais where id=p_pendencia and protocolo=p_id for update;
 if d.resposta is not null then
  if d.resposta=texto and d.autor_resposta=auth.uid() then return;end if;
  raise exception 'Pendência já esclarecida.';
 end if;
 update gestao_sala_interna.pendencias_documentais set resposta=texto,respondido=now(),autor_resposta=auth.uid() where id=d.id;
 insert into gestao_sala_interna.movimentos(protocolo,versao,tipo,detalhe,autor) values(p_id,d.versao,'pendencia_esclarecida',texto,auth.uid());
end $$;

create function gestao_sala_interna.encerrar_chamada_superada(p_id uuid,p_token uuid,p_custo numeric) returns boolean language plpgsql set search_path='' as $$
begin
 update gestao_sala_interna.tramite_passo set token=null where protocolo=p_id and token=p_token and estado='superado';
 if not found then return false;end if;
 if p_custo is not null then perform public.gestao_liquidar_credito(p_token,p_custo);end if;
 return true;
end $$;

revoke all on function gestao_sala_interna.devolver_autoria(uuid,integer,text,uuid,text,uuid,boolean),gestao_sala_interna.pendencias_do_documento(uuid),
 gestao_sala_interna.encerrar_chamada_superada(uuid,uuid,numeric),public.painel_devolver_autoria(uuid,integer,text,uuid),public.painel_esclarecer_pendencia(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.painel_devolver_autoria(uuid,integer,text,uuid),public.painel_esclarecer_pendencia(uuid,uuid,text) to authenticated;
CREATE OR REPLACE FUNCTION gestao_sala_interna.tramite_status(p gestao_sala_interna.protocolos)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 select jsonb_build_object(
 'etapa', case when p.estado not in ('entregue','conselho','aceito','recusado','em_aplicacao','finalizado') then 'producao'
 when p.estado in ('aceito','recusado','em_aplicacao','finalizado') then 'encerrado'
 when pend.revisor is not null then 'revisao' else 'direcao' end,
 'responsavel',case when p.estado not in ('entregue','conselho','aceito','recusado','em_aplicacao','finalizado') then p.area
 when p.estado in ('aceito','recusado','em_aplicacao','finalizado') then null when pend.estado='duvida' then coalesce(nullif(pend.destinatario,'direcao'),pend.revisor) when pend.estado in ('respondendo','pausado','sem_cota') and pend.destinatario is not null and pend.resposta is null then pend.destinatario else coalesce(pend.revisor,'direcao') end,
 'pode_devolver',p.estado in ('entregue','conselho') and exists(select 1 from gestao_sala_interna.entregas e where (e.protocolo,e.versao)=(p.id,p.versao)),
 'pode_decidir',p.estado in ('entregue','conselho') and pend.revisor is null,
 'destinatario',case when pend.estado='duvida' then coalesce(pend.destinatario,'direcao') else pend.destinatario end,'revisor',pend.revisor,'estado',pend.estado,'atualizado',pend.atualizado)
 from (values(1)) base(n) left join lateral (
 select r.revisor,r.estado,r.atualizado,r.destinatario,r.resposta from gestao_sala_interna.tramite_passo r where r.protocolo=p.id and r.versao=p.versao and r.estado<>'conforme' order by ordem limit 1) pend on true
$function$;

CREATE OR REPLACE FUNCTION public.painel_detalhe(p_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if gestao_sala_interna.perfil() is null then raise exception 'Acesso restrito.'; end if;
 return (select jsonb_build_object('tramite',gestao_sala_interna.tramite_status(p),'dependencias_documentais',gestao_sala_interna.pendencias_do_documento(p.id),
 'pareceres',coalesce((select jsonb_agg(jsonb_build_object('versao',t.versao,'ordem',t.ordem,'revisor',t.revisor,'estado',t.estado,'parecer',t.parecer,'pergunta',t.pergunta,'resposta',t.resposta,'resposta_por',t.resposta_por,'destinatario',case when t.estado='duvida' then coalesce(t.destinatario,'direcao') else t.destinatario end,'consultas',coalesce((select jsonb_agg(jsonb_build_object('destinatario',q.destinatario,'pergunta',q.pergunta,'resposta',q.resposta,'resultado',q.resultado,'respondido',q.respondido) order by q.criado) from gestao_sala_interna.tramite_consulta q where (q.protocolo,q.versao,q.ordem)=(t.protocolo,t.versao,t.ordem)),'[]'),'atualizado',t.atualizado) order by t.versao desc,t.ordem) from gestao_sala_interna.tramite_passo t where t.protocolo=p.id),'[]'),
 'vinculos',coalesce((select jsonb_agg(jsonb_build_object('id',outro.id,'numero',outro.numero,'area',outro.area,'titulo',outro.titulo,'relacao',v.descricao) order by outro.numero) from gestao_sala_interna.tramite_vinculos v join gestao_sala_interna.protocolos outro on outro.id=case when v.principal=p.id then v.complementar else v.principal end where p.id in (v.principal,v.complementar)),'[]'),
 'pedido',p.pedido,'tema',p.tema,'reuniao',p.reuniao,'plano',p.plano,'rascunho',p.rascunho,'pesquisa',p.pesquisa,'fontes',p.fontes,
 'entregas',coalesce((select jsonb_agg(jsonb_build_object('versao',e.versao,'criado',e.criado,'texto',e.texto,'modelo',e.modelo,'fontes',e.fontes) order by e.versao desc) from gestao_sala_interna.entregas e where e.protocolo=p.id),'[]'),
 'conversa',coalesce((select jsonb_agg(jsonb_build_object('id',m.id,'versao',m.versao,'comentario',m.detalhe,'recebido',m.criado,'autor',au.full_name,'estado',j.estado,'lido',j.lido,'analisando',j.analise,'escrevendo',j.escrita,'respondido',j.fim,'resposta',j.resposta,'revisao',j.versao_entrega,'ajuste',j.ajuste is not null,'erro',j.erro) order by m.id desc) from gestao_sala_interna.movimentos m join gestao_sala_interna.atendimento j on j.movimento=m.id left join public.profiles au on au.id=m.autor where m.protocolo=p.id),'[]'),
 'historico',coalesce((select jsonb_agg(jsonb_build_object('tipo',m.tipo,'versao',m.versao,'detalhe',m.detalhe,'criado',m.criado,'autor',a.full_name) order by m.id desc) from gestao_sala_interna.movimentos m left join public.profiles a on a.id=m.autor where m.protocolo=p.id),'[]'))
 from gestao_sala_interna.protocolos p where id=p_id);
end $function$;

CREATE OR REPLACE FUNCTION public.painel_tramite_concluir_roteado(p_id uuid, p_token uuid, p_resultado text, p_parecer text, p_custo numeric, p_erro text, p_destino text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare p gestao_sala_interna.protocolos%rowtype; r gestao_sala_interna.tramite_passo%rowtype; decisao text:=p_resultado; relato text:=btrim(p_parecer);destino text:=nullif(btrim(p_destino),''); repetido boolean;
begin
 select * into p from gestao_sala_interna.protocolos where id=p_id for update;
 select * into r from gestao_sala_interna.tramite_passo where protocolo=p_id and token=p_token and estado='analisando' for update;
 if not found then return gestao_sala_interna.encerrar_chamada_superada(p_id,p_token,p_custo);end if;
 if p_custo is not null then perform public.gestao_liquidar_credito(p_token,p_custo); end if;
 if p_erro is not null or p.estado<>'entregue' or p.versao<>r.versao then
  update gestao_sala_interna.tramite_passo set estado='pausado',parecer=left(coalesce(p_erro,'A versão mudou durante a conferência.'),500),atualizado=now(),token=null,expira=null where(protocolo,versao,ordem)=(p_id,r.versao,r.ordem);
  return true;
 end if;
 if decisao is null or decisao not in ('conforme','ajuste','duvida') or coalesce(length(relato),0) not between 1 and 6000 then raise exception 'Resultado da conferência inválido.';end if;
 select exists(select 1 from gestao_sala_interna.tramite_passo ant where ant.protocolo=p_id and ant.revisor=r.revisor and ant.versao=p.versao-1 and ant.estado='ajuste') into repetido;
 if decisao='ajuste' and repetido and r.resposta is null then
  decisao='duvida';destino=p.area;
  -- Uma versão ajustada após consulta técnica já teve a chance de corrigir o ponto.
  if exists(select 1 from gestao_sala_interna.tramite_consulta ant where ant.protocolo=p_id and ant.versao=p.versao-1 and ant.destinatario=p.area and ant.resultado is not null) then
   destino='direcao';relato=left('Após consulta ao setor e emissão de nova versão, persiste uma pendência. Que encaminhamento a Direção prefere? '||relato,6000);
  else relato=left('A área autora pode esclarecer ou documentar o ponto apontado na conferência? '||relato,6000); end if;
 end if;
 if decisao='duvida' then
  destino=coalesce(nullif(destino,''),'direcao');
  if destino='autor' then destino=p.area;end if;
  if destino=r.revisor then destino=p.area;end if;
  if destino<>'direcao' and not exists(select 1 from gestao_sala_interna.orgaos where area=destino) then raise exception 'Destinatário de consulta inválido.';end if;
  if destino<>'direcao' then
   insert into gestao_sala_interna.tramite_consulta(protocolo,versao,ordem,destinatario,pergunta) values(p.id,p.versao,r.ordem,destino,relato) on conflict do nothing;
   if not found then destino='direcao';relato=left('A área competente já foi consultada nesta versão. Que orientação a Direção deseja dar sobre o ponto que permanece aberto? '||relato,6000);end if;
  end if;
 else destino=null;end if;
 update gestao_sala_interna.tramite_passo set estado=decisao,parecer=relato,destinatario=case when decisao='duvida' then destino else destinatario end,resposta_por=case when decisao='duvida' then null else resposta_por end,tentativas=0,pergunta=case when decisao='duvida' then relato else pergunta end,
 resposta=case when decisao='duvida' then null else resposta end,atualizado=now(),token=null,expira=null where (protocolo,versao,ordem)=(p.id,p.versao,r.ordem);
 insert into gestao_sala_interna.movimentos(protocolo,versao,tipo,detalhe) values(p.id,p.versao,case when decisao='duvida' and destino<>'direcao' then 'consulta_setor' else 'tramite_'||decisao end,(select nome from gestao_sala_interna.orgaos where area=r.revisor)||case when decisao='duvida' then ' → '||destino else '' end||' — '||relato);
 if decisao='ajuste' then
  update gestao_sala_interna.protocolos set estado='producao',versao=p.versao+1,fase='redigir',orientacao='Devolução de '||r.revisor||' sobre a versão '||p.versao||': '||relato,rascunho=null,erro=null,proxima=now(),tentativa=0,expira=null,token=null,ticket_hash=null,atualizado=now() where id=p.id;
 elsif decisao='conforme' and not exists(select 1 from gestao_sala_interna.tramite_passo where protocolo=p.id and versao=p.versao and estado<>'conforme') then
  insert into gestao_sala_interna.movimentos(protocolo,versao,tipo,detalhe) values(p.id,p.versao,'pronto_direcao','Conferências concluídas. A versão está disponível para decisão da Direção.');
 end if;
 return true;
end $function$;

CREATE OR REPLACE FUNCTION public.painel_tramite_esclarecer(p_id uuid, p_token uuid, p_resultado text, p_texto text, p_custo numeric, p_erro text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare p gestao_sala_interna.protocolos%rowtype; r gestao_sala_interna.tramite_passo%rowtype; texto text:=btrim(p_texto);
begin
 select * into p from gestao_sala_interna.protocolos where id=p_id for update;
 select * into r from gestao_sala_interna.tramite_passo where protocolo=p_id and token=p_token and estado='respondendo' for update;
 if not found then return gestao_sala_interna.encerrar_chamada_superada(p_id,p_token,p_custo);end if;
 if p_custo is not null then perform public.gestao_liquidar_credito(p_token,p_custo);end if;
 if p_erro is not null or p.estado<>'entregue' or p.versao<>r.versao then
  update gestao_sala_interna.tramite_passo set estado='pausado',parecer=left(coalesce(p_erro,'A versão mudou durante a consulta.'),500),atualizado=now(),token=null,expira=null where (protocolo,versao,ordem)=(p.id,r.versao,r.ordem);return true;
 end if;
 if p_resultado is null or p_resultado not in ('respondida','escalar') or coalesce(length(texto),0) not between 1 and 6000 then raise exception 'Resposta técnica inválida.';end if;
 update gestao_sala_interna.tramite_consulta set resultado=p_resultado,resposta=texto,respondido=now() where (protocolo,versao,ordem,destinatario)=(p.id,p.versao,r.ordem,r.destinatario) and resultado is null;
 if not found then raise exception 'Consulta já concluída.';end if;
 update gestao_sala_interna.tramite_passo set estado=case when p_resultado='respondida' then 'pendente' else 'duvida' end,
  resposta=case when p_resultado='respondida' then texto end,resposta_por=case when p_resultado='respondida' then r.destinatario end,
  pergunta=case when p_resultado='escalar' then left('A área '||(select nome from gestao_sala_interna.orgaos where area=r.destinatario)||' verificou a solicitação e precisa da Direção. '||texto,6500) else r.pergunta end,
  destinatario=case when p_resultado='escalar' then 'direcao' else r.destinatario end,
  tentativas=0,token=null,ticket_hash=null,expira=null,atualizado=now() where(protocolo,versao,ordem)=(p.id,p.versao,r.ordem);
 insert into gestao_sala_interna.movimentos(protocolo,versao,tipo,detalhe) values(p.id,p.versao,case when p_resultado='escalar' then 'tramite_duvida' else 'consulta_respondida' end,
  (select nome from gestao_sala_interna.orgaos where area=r.destinatario)||case when p_resultado='escalar' then ' → Direção' else ' → '||r.revisor end||' — '||texto);
 return true;
end $function$;

CREATE OR REPLACE FUNCTION gestao_sala_interna.iniciar_revisao(p_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare p gestao_sala_interna.protocolos%rowtype; ids bigint[]; v_orientacao text;
begin
 select * into strict p from gestao_sala_interna.protocolos where id=p_id for update;
 if p.estado not in ('entregue','aceito','recusado','conselho') then return; end if;
 select array_agg(m.id order by m.id),string_agg('Comentário da direção: '||m.detalhe||chr(10)||'Ajuste identificado: '||j.ajuste||chr(10)||'Análise já registrada: '||coalesce(j.resposta,''),chr(10)||chr(10) order by m.id)
 into ids,v_orientacao from gestao_sala_interna.atendimento j join gestao_sala_interna.movimentos m on m.id=j.movimento
 where m.protocolo=p.id and j.ajuste is not null and j.versao_entrega is null and j.estado='respondido'
 and not exists(select 1 from gestao_sala_interna.devolucoes d where d.protocolo=p.id and d.versao=m.versao and d.nova_versao<=p.versao);
 if ids is null then return;end if;
 update gestao_sala_interna.atendimento set versao_entrega=p.versao+1 where movimento=any(ids);
 update gestao_sala_interna.protocolos set versao=p.versao+1,estado='producao',fase='redigir',orientacao=v_orientacao,
   rascunho=null,erro=null,proxima=now(),tentativa=0,atualizado=now() where id=p.id;
 insert into gestao_sala_interna.movimentos(protocolo,versao,tipo,detalhe) values(p.id,p.versao+1,'revisao_coordenacao','Nova proposta em produção a partir de comentário da direção.');
end $function$;

CREATE OR REPLACE FUNCTION public.painel_acao(p_id uuid, p_versao integer, p_estado text, p_acao text, p_texto text DEFAULT ''::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare p gestao_sala_interna.protocolos%rowtype; papel text:=gestao_sala_interna.perfil();
begin
 if papel is null then raise exception 'Acesso restrito à gestão.'; end if;
 if p_acao in ('aceito','recusado','conselho','revisao') and papel not in ('diretor','integro_admin') then raise exception 'A decisão cabe à direção.'; end if;
 if p_acao not in ('comentario','aceito','recusado','conselho','revisao','retomar') or p_acao is null or length(coalesce(p_texto,''))>3000 then raise exception 'Ação inválida.'; end if;
 if p_acao in ('comentario','revisao') and btrim(coalesce(p_texto,''))='' then raise exception 'Escreva seu comentário ou pedido de ajuste.'; end if;
 if p_acao='revisao' then
   if p_estado is null or p_estado not in ('entregue','conselho') then raise exception 'Etapa incompatível com a devolução.';end if;
   select * into strict p from gestao_sala_interna.protocolos where id=p_id for update;
   if p.versao=p_versao and p.estado<>p_estado then raise exception 'O estado do documento mudou.';end if;
   perform public.painel_devolver_autoria(p_id,p_versao,p_texto,md5(concat_ws('/',p_id::text,p_versao::text,auth.uid()::text,btrim(p_texto),'revisao'))::uuid);
   return;
 end if;
 select * into strict p from gestao_sala_interna.protocolos where id=p_id for update;
 if p.versao is distinct from p_versao or p.estado is distinct from p_estado then raise exception 'O protocolo mudou. Atualize para decidir sobre a versão atual.'; end if;
 if p_acao in ('aceito','recusado','conselho','revisao') and exists (
 select 1 from gestao_sala_interna.tramite_passo t where t.protocolo=p.id and t.versao=p.versao and t.estado<>'conforme') then
 raise exception 'Esta versão ainda depende de conferência antes da decisão da Direção.';end if;
 if p_acao='retomar' then
   if p.estado not in ('pausado','aguardando_cota') then raise exception 'Este trabalho não está pausado.'; end if;
   update gestao_sala_interna.protocolos set estado='producao',erro=null,tentativa=0,proxima=now(),atualizado=now() where id=p_id;
 elsif p_acao<>'comentario' then
   if p.estado not in ('entregue','conselho') or p_acao=p.estado then raise exception 'Decisão indisponível nesta etapa.'; end if;
   if p_acao='revisao' then
     update gestao_sala_interna.protocolos set versao=versao+1,estado='producao',fase='planejar',orientacao=p_texto,plano=null,rascunho=null,pesquisa=null,fontes='[]',proxima=now(),tentativa=0,atualizado=now() where id=p_id;
   else update gestao_sala_interna.protocolos set estado=p_acao,atualizado=now() where id=p_id; end if;
 end if;
 insert into gestao_sala_interna.movimentos(protocolo,versao,tipo,detalhe,autor) values(p_id,p.versao,p_acao,btrim(coalesce(p_texto,'')),auth.uid());
end $function$;

CREATE OR REPLACE FUNCTION public.painel_contexto_agente(p_area text, p_protocolo uuid, p_consulta text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select jsonb_build_object('memoria',gestao_sala_interna.memoria(p_area,p_consulta),
 'continuar_com_pendencias',coalesce((select d.continuar_com_pendencias from gestao_sala_interna.devolucoes d join gestao_sala_interna.protocolos p on (p.id,p.versao)=(d.protocolo,d.nova_versao) where d.protocolo=p_protocolo),false),
 'dependencias_documentais',gestao_sala_interna.pendencias_do_documento(p_protocolo),
 'consultas_anteriores',coalesce((select jsonb_agg(to_jsonb(q) order by q.versao,q.criado) from (
  select q.versao,t.revisor,q.destinatario,q.pergunta,q.resposta,q.resultado,q.criado from gestao_sala_interna.tramite_consulta q
  join gestao_sala_interna.tramite_passo t using(protocolo,versao,ordem) join gestao_sala_interna.protocolos p on p.id=q.protocolo
  where q.protocolo=p_protocolo and q.versao>=greatest(1,p.versao-1) order by q.criado desc limit 8) q),'[]'),
 'historico_autoria',coalesce((select jsonb_agg(to_jsonb(h)-'id' order by h.id) from (
  select m.id,m.versao,m.tipo,left(m.detalhe,3000) detalhe,coalesce(a.full_name,case when m.tipo='revisao_encaminhada' then 'Encaminhamento administrativo pelo chat' else null end) autor,m.criado,left(j.resposta,2400) resposta
  from gestao_sala_interna.movimentos m left join gestao_sala_interna.atendimento j on j.movimento=m.id left join public.profiles a on a.id=m.autor
  where m.protocolo=p_protocolo and m.tipo in('revisao','revisao_encaminhada','retorno_autoria','revisao_coordenacao','comentario','duvida','esclarecimento','tramite_ajuste','tramite_duvida','tramite_resposta','consulta_setor','consulta_respondida','tramite_conforme','pendencia_documental','pendencia_esclarecida','desmembramento_pedagogico')
  order by m.id desc limit 16) h),'[]'),
 'esclarecimentos',coalesce((select jsonb_agg(to_jsonb(t) order by t.versao,t.ordem) from (
   select d.id ordem,d.versao,left(d.detalhe,1200) pergunta,left(r.detalhe,2400) resposta from
   gestao_sala_interna.movimentos d join lateral (
    select a.detalhe from gestao_sala_interna.movimentos a where a.protocolo=d.protocolo and a.versao=d.versao and a.id>d.id and a.tipo='esclarecimento'
    order by a.id limit 1) r on true
   where d.protocolo=p_protocolo and d.tipo='duvida' order by d.id desc limit 6) t),'[]'));
$function$;

notify pgrst,'reload schema';
