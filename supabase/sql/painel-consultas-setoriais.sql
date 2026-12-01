-- A dúvida pertence à etapa revisora. O destinatário de uma consulta técnica é
-- registrado separadamente, sem alterar a autoria ou a autoridade da decisão.
alter table gestao_sala_interna.tramite_passo
 add column destinatario text, add column resposta_por text,
 drop constraint tramite_passo_estado_check,
 add constraint tramite_passo_estado_check check(estado in('pendente','analisando','duvida','respondendo','pausado','sem_cota','conforme','ajuste'));
create table gestao_sala_interna.tramite_consulta (
 protocolo uuid not null,versao int not null,ordem int not null,
 destinatario text references gestao_sala_interna.orgaos(area) not null,pergunta text not null,
 resultado text check(resultado in('respondida','escalar')),resposta text,
 criado timestamptz not null default now(),respondido timestamptz,
 primary key(protocolo,versao,ordem,destinatario),
 foreign key(protocolo,versao,ordem) references gestao_sala_interna.tramite_passo(protocolo,versao,ordem)
);
alter table gestao_sala_interna.tramite_consulta enable row level security;
revoke all on gestao_sala_interna.tramite_consulta from public,anon,authenticated;

-- Apenas devoluções consecutivas que o próprio mecanismo antigo transformou
-- em perguntas genéricas precisam de reclassificação. Dúvidas da Direção ficam com ela.
with marcadas as (
 update gestao_sala_interna.tramite_passo t set destinatario=p.area,atualizado=now()
 from gestao_sala_interna.protocolos p where (p.id,p.versao)=(t.protocolo,t.versao) and p.estado='entregue' and t.estado='duvida' and t.destinatario is null
 and t.resposta is null and starts_with(t.pergunta,'O ajuste ainda exige orientação após a revisão. Como a área deve tratar o ponto a seguir? ')
 and exists(select 1 from gestao_sala_interna.tramite_passo ant where ant.protocolo=t.protocolo and ant.versao=t.versao-1 and ant.revisor=t.revisor and ant.estado='ajuste')
 returning t.protocolo,t.versao,t.ordem,t.destinatario,t.pergunta
), criadas as (
 insert into gestao_sala_interna.tramite_consulta(protocolo,versao,ordem,destinatario,pergunta) select * from marcadas
 on conflict do nothing returning protocolo,versao,destinatario)
insert into gestao_sala_interna.movimentos(protocolo,versao,tipo,detalhe)
 select protocolo,versao,'consulta_setor','Pendência técnica encaminhada para '||destinatario||'. A pergunta e o documento original permanecem no histórico.' from criadas;

create or replace function gestao_sala_interna.tramite_status(p gestao_sala_interna.protocolos) returns jsonb
language sql stable set search_path='' as $$
 select jsonb_build_object(
 'etapa', case when p.estado not in ('entregue','conselho','aceito','recusado','em_aplicacao','finalizado') then 'producao'
 when p.estado in ('aceito','recusado','em_aplicacao','finalizado') then 'encerrado'
 when pend.revisor is not null then 'revisao' else 'direcao' end,
 'responsavel',case when p.estado not in ('entregue','conselho','aceito','recusado','em_aplicacao','finalizado') then p.area
 when p.estado in ('aceito','recusado','em_aplicacao','finalizado') then null when pend.estado='duvida' then coalesce(nullif(pend.destinatario,'direcao'),pend.revisor) when pend.estado in ('respondendo','pausado','sem_cota') and pend.destinatario is not null and pend.resposta is null then pend.destinatario else coalesce(pend.revisor,'direcao') end,
 'pode_decidir',p.estado in ('entregue','conselho') and pend.revisor is null,
 'destinatario',case when pend.estado='duvida' then coalesce(pend.destinatario,'direcao') else pend.destinatario end,'revisor',pend.revisor,'estado',pend.estado,'atualizado',pend.atualizado)
 from (values(1)) base(n) left join lateral (
 select r.revisor,r.estado,r.atualizado,r.destinatario,r.resposta from gestao_sala_interna.tramite_passo r where r.protocolo=p.id and r.versao=p.versao and r.estado<>'conforme' order by ordem limit 1) pend on true
$$;

create or replace function gestao_sala_interna.tramite_disparar() returns void language plpgsql security definer set search_path='' as $$
declare a text; r record; segredo text;
begin
 for a in select area from gestao_sala_interna.orgaos order by area loop
  if not pg_try_advisory_xact_lock(hashtextextended('tramite-'||a,0)) then continue;end if;
  update gestao_sala_interna.tramite_passo set estado='pausado',parecer='A conferência foi interrompida. Retome para tentar novamente.',token=null,ticket_hash=null,expira=null,atualizado=now()
   where (case when estado in ('duvida','respondendo') then destinatario else revisor end)=a and estado in ('analisando','pendente','duvida','respondendo') and expira<=now() and (token is not null or tentativas>=2);
  if exists(select 1 from gestao_sala_interna.tramite_passo t join gestao_sala_interna.protocolos p on (p.id,p.versao)=(t.protocolo,t.versao) where p.estado='entregue' and (case when t.estado in ('duvida','respondendo') then t.destinatario else t.revisor end)=a and t.expira>now()) then continue;end if;
  select t.protocolo,t.versao,t.ordem into r from gestao_sala_interna.tramite_passo t join gestao_sala_interna.protocolos p on (p.id,p.versao)=(t.protocolo,t.versao)
   where (case when t.estado='duvida' then t.destinatario else t.revisor end)=a and p.estado='entregue' and t.estado in ('pendente','duvida') and (t.expira is null or t.expira<=now())
   and not exists(select 1 from gestao_sala_interna.tramite_passo ant where (ant.protocolo,ant.versao)=(t.protocolo,t.versao) and ant.ordem<t.ordem and ant.estado<>'conforme')
   order by t.atualizado,p.numero limit 1 for update of t skip locked;
  if not found then continue;end if;
  segredo=encode(extensions.gen_random_bytes(32),'hex');
  update gestao_sala_interna.tramite_passo set ticket_hash=encode(sha256(convert_to(segredo,'UTF8')),'hex'),expira=now()+interval '4 minutes',tentativas=tentativas+1
   where (protocolo,versao,ordem)=(r.protocolo,r.versao,r.ordem);
  perform net.http_post(url:='https://kvdfnmwuxmpalsyuytwt.supabase.co/functions/v1/painel-producao',
   headers:=jsonb_build_object('Content-Type','application/json','x-tramite-ticket',segredo),body:=jsonb_build_object('id',r.protocolo),timeout_milliseconds:=145000);
 end loop;
end $$;

create or replace function public.painel_tramite_assumir(p_id uuid,p_ticket text) returns jsonb language plpgsql security definer set search_path='' as $$
declare p gestao_sala_interna.protocolos%rowtype; r gestao_sala_interna.tramite_passo%rowtype; c gestao_sala_interna.cota%rowtype; t uuid:=gen_random_uuid();
begin
 select * into p from gestao_sala_interna.protocolos where id=p_id and estado='entregue' for update;
 if not found then return null;end if;
 select * into r from gestao_sala_interna.tramite_passo where protocolo=p_id and versao=p.versao and estado<>'conforme' order by ordem limit 1 for update;
 if not found or r.estado not in ('pendente','duvida') or (r.estado='duvida' and (r.destinatario is null or r.destinatario='direcao')) or r.expira is null or r.expira<=now() or r.ticket_hash is distinct from encode(sha256(convert_to(coalesce(p_ticket,''),'UTF8')),'hex') then return null;end if;
 select * into c from gestao_sala_interna.cota where ativo and somente_promocional and vence_em>now()+interval '3 minutes' and saldo_verificado_usd-comprometido_usd>=0.18 limit 1 for update;
 if not found then
  update gestao_sala_interna.tramite_passo set estado='sem_cota',ticket_hash=null,expira=null,atualizado=now() where(protocolo,versao,ordem)=(p.id,p.versao,r.ordem);return '{"pausa":true}'::jsonb;
 end if;
 update gestao_sala_interna.cota set comprometido_usd=comprometido_usd+0.18 where ciclo=c.ciclo;
 insert into gestao_sala_interna.reservas(token,ciclo,valor) values(t,c.ciclo,0.18);
 update gestao_sala_interna.tramite_passo set estado=case when r.estado='duvida' then 'respondendo' else 'analisando' end,ticket_hash=null,token=t,atualizado=now() where (protocolo,versao,ordem)=(p.id,p.versao,r.ordem);
 return jsonb_build_object('id',p.id,'numero',p.numero,'versao',p.versao,'area',p.area,'revisor',r.revisor,'modo',case when r.estado='duvida' then 'responder_duvida' else 'revisar' end,'respondente',case when r.estado='duvida' then r.destinatario end,'pergunta',r.pergunta,
 'consultas',coalesce((select jsonb_agg(jsonb_build_object('destinatario',cns.destinatario,'pergunta',cns.pergunta,'resposta',cns.resposta,'resultado',cns.resultado) order by cns.criado) from gestao_sala_interna.tramite_consulta cns where (cns.protocolo,cns.versao,cns.ordem)=(p.id,p.versao,r.ordem) and cns.resultado is not null),'[]'),
 'balancos',case when r.estado='duvida' then coalesce((select jsonb_agg(jsonb_build_object('titulo',g.titulo,'area',g.area,'data',g.data_corte,'resumo',left(g.resumo,1500),'paginas',(select jsonb_agg(jsonb_build_object('pagina',n,'texto',left(txt,3200)) order by n) from (
 select txt,n from jsonb_array_elements_text(to_jsonb(g.paginas)) with ordinality seg(txt,n)
 order by ts_rank(to_tsvector('portuguese',txt),websearch_to_tsquery('portuguese',regexp_replace(left(r.pergunta,450),'[[:space:]]+',' OR ','g'))) desc,n limit 5) trechos))) from public.gestao_referencias g where g.area=r.destinatario),'[]') end,
 'contexto_area',case when r.estado='duvida' and r.destinatario='financas' then jsonb_build_object('livro_mensal_agregado',(select coalesce(jsonb_agg(to_jsonb(s) order by mes),'[]') from (
 select mes,sum(entrada) entradas_livro,sum(saida) despesas_vigentes from (
 select date_trunc('month',entry_date)::date mes,sum(amount_paid) entrada,0::numeric saida from public.finance_entries where school_id='da5d33a5-616a-4abc-8f88-78f5ecb85cd4' and entry_date>=date_trunc('month',now() at time zone 'America/Manaus')-interval '11 months' group by 1
 union all select date_trunc('month',expense_date)::date,0,sum(amount) from public.finance_expenses where school_id='da5d33a5-616a-4abc-8f88-78f5ecb85cd4' and expense_date>=date_trunc('month',now() at time zone 'America/Manaus')-interval '11 months' group by 1) x group by mes) s),'data_consulta',now() at time zone 'America/Manaus') end,'titulo',p.titulo,'pedido',p.pedido,
 'texto',e.texto,'fontes',e.fontes,'esclarecimento',case when r.resposta is not null then r.pergunta||chr(10)||r.resposta end,
 'pareceres',coalesce((select jsonb_agg(jsonb_build_object('revisor',a.revisor,'parecer',a.parecer) order by a.ordem) from gestao_sala_interna.tramite_passo a where (a.protocolo,a.versao)=(p.id,p.versao) and a.ordem<r.ordem),'[]'::jsonb),
 'vinculos',coalesce((select jsonb_agg(jsonb_build_object('numero',outro.numero,'area',outro.area,'titulo',outro.titulo,'relacao',v.descricao)) from gestao_sala_interna.tramite_vinculos v join gestao_sala_interna.protocolos outro on outro.id=case when v.principal=p.id then v.complementar else v.principal end where p.id in(v.principal,v.complementar)),'[]'::jsonb),
 'token',t,'org',c.organizacao,'projeto',c.projeto) from gestao_sala_interna.entregas e where(e.protocolo,e.versao)=(p.id,p.versao);
end $$;

create or replace function public.painel_tramite_concluir_roteado(p_id uuid,p_token uuid,p_resultado text,p_parecer text,p_custo numeric,p_erro text,p_destino text) returns boolean language plpgsql security definer set search_path='' as $$
declare p gestao_sala_interna.protocolos%rowtype; r gestao_sala_interna.tramite_passo%rowtype; decisao text:=p_resultado; relato text:=btrim(p_parecer);destino text:=nullif(btrim(p_destino),''); repetido boolean;
begin
 select * into p from gestao_sala_interna.protocolos where id=p_id for update;
 select * into r from gestao_sala_interna.tramite_passo where protocolo=p_id and token=p_token and estado='analisando' for update;
 if not found then return false;end if;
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
end $$;

create or replace function public.painel_tramite_concluir(p_id uuid,p_token uuid,p_resultado text,p_parecer text,p_custo numeric,p_erro text) returns boolean language sql security definer set search_path='' as $$
 select public.painel_tramite_concluir_roteado(p_id,p_token,p_resultado,p_parecer,p_custo,p_erro,'direcao')
$$;
create or replace function public.painel_tramite_esclarecer(p_id uuid,p_token uuid,p_resultado text,p_texto text,p_custo numeric,p_erro text) returns boolean language plpgsql security definer set search_path='' as $$
declare p gestao_sala_interna.protocolos%rowtype; r gestao_sala_interna.tramite_passo%rowtype; texto text:=btrim(p_texto);
begin
 select * into p from gestao_sala_interna.protocolos where id=p_id for update;
 select * into r from gestao_sala_interna.tramite_passo where protocolo=p_id and token=p_token and estado='respondendo' for update;
 if not found then return false;end if;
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
end $$;

create or replace function public.painel_tramite_responder(p_id uuid,p_versao int,p_texto text,p_revisor text,p_pergunta text) returns void language plpgsql security definer set search_path='' as $$
declare p gestao_sala_interna.protocolos%rowtype;
begin
 if coalesce(gestao_sala_interna.perfil(),'') not in ('diretor','integro_admin') then raise exception 'O esclarecimento cabe à Direção.';end if;
 if coalesce(length(btrim(p_texto)),0) not between 1 and 3000 then raise exception 'Escreva um esclarecimento de até 3.000 caracteres.';end if;
 select * into strict p from gestao_sala_interna.protocolos where id=p_id for update;
 if p.estado<>'entregue' or p.versao is distinct from p_versao then raise exception 'O protocolo mudou.';end if;
 update gestao_sala_interna.tramite_passo set estado='pendente',resposta_por='direcao',resposta=btrim(p_texto),atualizado=now(),tentativas=0 where protocolo=p_id and versao=p_versao and estado='duvida' and coalesce(destinatario,'direcao')='direcao' and revisor=p_revisor and pergunta=p_pergunta;
 if not found then raise exception 'Esta dúvida já foi respondida ou mudou.';end if;
 insert into gestao_sala_interna.movimentos(protocolo,versao,tipo,detalhe,autor) values(p_id,p_versao,'tramite_resposta',p_revisor||' — '||btrim(p_texto),auth.uid());
end $$;

create or replace function public.painel_tramite_retomar(p_id uuid,p_versao int,p_revisor text) returns void language plpgsql security definer set search_path='' as $$
declare p gestao_sala_interna.protocolos%rowtype;
begin
 if gestao_sala_interna.perfil() is null then raise exception 'Acesso restrito à gestão.';end if;
 select * into strict p from gestao_sala_interna.protocolos where id=p_id for update;
 if p.estado<>'entregue' or p.versao is distinct from p_versao then raise exception 'O protocolo mudou.';end if;
 update gestao_sala_interna.tramite_passo set estado=case when destinatario is not null and destinatario<>'direcao' and resposta is null then 'duvida' else 'pendente' end,atualizado=now(),tentativas=0,parecer=null where protocolo=p_id and versao=p_versao and revisor=p_revisor and estado in ('pausado','sem_cota');
 if not found then raise exception 'Não há conferência pausada para retomar.';end if;
 insert into gestao_sala_interna.movimentos(protocolo,versao,tipo,detalhe,autor) values(p_id,p_versao,'tramite_retomado',p_revisor,auth.uid());
end $$;

CREATE OR REPLACE FUNCTION public.painel_detalhe(p_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if gestao_sala_interna.perfil() is null then raise exception 'Acesso restrito.'; end if;
 return (select jsonb_build_object('tramite',gestao_sala_interna.tramite_status(p),
 'pareceres',coalesce((select jsonb_agg(jsonb_build_object('versao',t.versao,'ordem',t.ordem,'revisor',t.revisor,'estado',t.estado,'parecer',t.parecer,'pergunta',t.pergunta,'resposta',t.resposta,'resposta_por',t.resposta_por,'destinatario',case when t.estado='duvida' then coalesce(t.destinatario,'direcao') else t.destinatario end,'consultas',coalesce((select jsonb_agg(jsonb_build_object('destinatario',q.destinatario,'pergunta',q.pergunta,'resposta',q.resposta,'resultado',q.resultado,'respondido',q.respondido) order by q.criado) from gestao_sala_interna.tramite_consulta q where (q.protocolo,q.versao,q.ordem)=(t.protocolo,t.versao,t.ordem)),'[]'),'atualizado',t.atualizado) order by t.versao desc,t.ordem) from gestao_sala_interna.tramite_passo t where t.protocolo=p.id),'[]'),
 'vinculos',coalesce((select jsonb_agg(jsonb_build_object('id',outro.id,'numero',outro.numero,'area',outro.area,'titulo',outro.titulo,'relacao',v.descricao) order by outro.numero) from gestao_sala_interna.tramite_vinculos v join gestao_sala_interna.protocolos outro on outro.id=case when v.principal=p.id then v.complementar else v.principal end where p.id in (v.principal,v.complementar)),'[]'),
 'pedido',p.pedido,'tema',p.tema,'reuniao',p.reuniao,'plano',p.plano,'rascunho',p.rascunho,'pesquisa',p.pesquisa,'fontes',p.fontes,
 'entregas',coalesce((select jsonb_agg(jsonb_build_object('versao',e.versao,'criado',e.criado,'texto',e.texto,'modelo',e.modelo,'fontes',e.fontes) order by e.versao desc) from gestao_sala_interna.entregas e where e.protocolo=p.id),'[]'),
 'conversa',coalesce((select jsonb_agg(jsonb_build_object('id',m.id,'versao',m.versao,'comentario',m.detalhe,'recebido',m.criado,'autor',au.full_name,'estado',j.estado,'lido',j.lido,'analisando',j.analise,'escrevendo',j.escrita,'respondido',j.fim,'resposta',j.resposta,'revisao',j.versao_entrega,'ajuste',j.ajuste is not null,'erro',j.erro) order by m.id desc) from gestao_sala_interna.movimentos m join gestao_sala_interna.atendimento j on j.movimento=m.id left join public.profiles au on au.id=m.autor where m.protocolo=p.id),'[]'),
 'historico',coalesce((select jsonb_agg(jsonb_build_object('tipo',m.tipo,'versao',m.versao,'detalhe',m.detalhe,'criado',m.criado,'autor',a.full_name) order by m.id desc) from gestao_sala_interna.movimentos m left join public.profiles a on a.id=m.autor where m.protocolo=p.id),'[]'))
 from gestao_sala_interna.protocolos p where id=p_id);
end $function$;

revoke all on function public.painel_tramite_concluir_roteado(uuid,uuid,text,text,numeric,text,text),public.painel_tramite_esclarecer(uuid,uuid,text,text,numeric,text) from public,anon,authenticated;
grant execute on function public.painel_tramite_concluir_roteado(uuid,uuid,text,text,numeric,text,text),public.painel_tramite_esclarecer(uuid,uuid,text,text,numeric,text) to service_role;
notify pgrst,'reload schema';
