alter table gestao_sala_interna.atendimento add column ajuste text, add column versao_entrega int;
alter table gestao_sala_interna.entregas add column modelo text;
create function gestao_sala_interna.iniciar_revisao(p_id uuid) returns void language plpgsql security definer set search_path='' as $$
declare p gestao_sala_interna.protocolos%rowtype; ids bigint[]; v_orientacao text;
begin
 select * into strict p from gestao_sala_interna.protocolos where id=p_id for update;
 if p.estado not in ('entregue','aceito','recusado','conselho') then return; end if;
 select array_agg(m.id order by m.id),string_agg('Comentário da direção: '||m.detalhe||chr(10)||'Ajuste identificado: '||j.ajuste||chr(10)||'Análise já registrada: '||coalesce(j.resposta,''),chr(10)||chr(10) order by m.id)
 into ids,v_orientacao from gestao_sala_interna.atendimento j join gestao_sala_interna.movimentos m on m.id=j.movimento
 where m.protocolo=p.id and j.ajuste is not null and j.versao_entrega is null and j.estado='respondido';
 if ids is null then return;end if;
 update gestao_sala_interna.atendimento set versao_entrega=p.versao+1 where movimento=any(ids);
 update gestao_sala_interna.protocolos set versao=p.versao+1,estado='producao',fase='redigir',orientacao=v_orientacao,
   rascunho=null,erro=null,proxima=now(),tentativa=0,atualizado=now() where id=p.id;
 insert into gestao_sala_interna.movimentos(protocolo,versao,tipo,detalhe) values(p.id,p.versao+1,'revisao_coordenacao','Nova proposta em produção a partir de comentário da direção.');
end $$;
create function gestao_sala_interna.revisao_apos_entrega() returns trigger language plpgsql security definer set search_path='' as $$
begin perform gestao_sala_interna.iniciar_revisao(new.id);return new;end $$;
create trigger revisao_apos_entrega after update of estado on gestao_sala_interna.protocolos for each row when (new.estado='entregue' and old.estado='producao') execute function gestao_sala_interna.revisao_apos_entrega();

create function public.painel_comentario_concluir(p_mov bigint,p_token uuid,p_texto text,p_erro text,p_custo numeric,p_ajuste text) returns boolean language plpgsql security definer set search_path='' as $$
declare pid uuid;
begin
 select protocolo into strict pid from gestao_sala_interna.movimentos where id=p_mov;
 perform 1 from gestao_sala_interna.protocolos where id=pid for update;
 if not public.painel_comentario_fim(p_mov,p_token,p_texto,p_erro,p_custo) then return false;end if;
 if p_erro is null and nullif(btrim(p_ajuste),'') is not null then
  update gestao_sala_interna.atendimento set ajuste=left(p_ajuste,3000) where movimento=p_mov;
  perform gestao_sala_interna.iniciar_revisao(pid);
 end if;
 return true;
end $$;
revoke all on function gestao_sala_interna.iniciar_revisao(uuid),gestao_sala_interna.revisao_apos_entrega(),public.painel_comentario_concluir(bigint,uuid,text,text,numeric,text) from public,anon,authenticated;
grant execute on function public.painel_comentario_concluir(bigint,uuid,text,text,numeric,text) to service_role;
create or replace function public.painel_detalhe(p_id uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if gestao_sala_interna.perfil() is null then raise exception 'Acesso restrito.'; end if;
 return (select jsonb_build_object('pedido',p.pedido,'tema',p.tema,'reuniao',p.reuniao,'plano',p.plano,'rascunho',p.rascunho,'pesquisa',p.pesquisa,'fontes',p.fontes,
 'entregas',coalesce((select jsonb_agg(jsonb_build_object('versao',e.versao,'criado',e.criado,'texto',e.texto,'modelo',e.modelo,'fontes',e.fontes) order by e.versao desc) from gestao_sala_interna.entregas e where e.protocolo=p.id),'[]'),
 'conversa',coalesce((select jsonb_agg(jsonb_build_object('id',m.id,'versao',m.versao,'comentario',m.detalhe,'recebido',m.criado,'autor',au.full_name,'estado',j.estado,'lido',j.lido,'analisando',j.analise,'escrevendo',j.escrita,'respondido',j.fim,'resposta',j.resposta,'revisao',j.versao_entrega,'ajuste',j.ajuste is not null,'erro',j.erro) order by m.id desc) from gestao_sala_interna.movimentos m join gestao_sala_interna.atendimento j on j.movimento=m.id left join public.profiles au on au.id=m.autor where m.protocolo=p.id),'[]'),
 'historico',coalesce((select jsonb_agg(jsonb_build_object('tipo',m.tipo,'versao',m.versao,'detalhe',m.detalhe,'criado',m.criado,'autor',a.full_name) order by m.id desc) from gestao_sala_interna.movimentos m left join public.profiles a on a.id=m.autor where m.protocolo=p.id),'[]'))
 from gestao_sala_interna.protocolos p where id=p_id);
end $$;
create or replace function public.painel_assumir(p_id uuid,p_ticket text) returns jsonb language plpgsql security definer set search_path='' as $$
declare p gestao_sala_interna.protocolos%rowtype; c gestao_sala_interna.cota%rowtype; t uuid:=gen_random_uuid(); limite numeric:=0.35; refs jsonb; contexto jsonb;
begin
 select * into p from gestao_sala_interna.protocolos where id=p_id and estado='producao' and token is null and expira>now() and ticket_hash=encode(sha256(convert_to(p_ticket,'UTF8')),'hex') for update;
 if not found then return null; end if;
 select * into c from gestao_sala_interna.cota where ativo and somente_promocional and vence_em>now()+interval '3 minutes' and saldo_verificado_usd-comprometido_usd>=limite limit 1 for update;
 if not found then
   update gestao_sala_interna.protocolos set estado='aguardando_cota',ticket_hash=null,expira=null,atualizado=now() where id=p_id;
   return jsonb_build_object('pausa',true);
 end if;
 update gestao_sala_interna.cota set comprometido_usd=comprometido_usd+limite where ciclo=c.ciclo;
 insert into gestao_sala_interna.reservas(token,ciclo,valor) values(t,c.ciclo,limite);
 update gestao_sala_interna.protocolos set token=t,ticket_hash=null,atualizado=now() where id=p_id;
 if p.fase<>'pesquisar' then
   select coalesce(jsonb_agg(jsonb_build_object('area',area,'titulo',titulo,'data',data_corte,'resumo',left(resumo,1900),'paginas',(
    select coalesce(jsonb_agg(jsonb_build_object('pag',ord,'texto',left(txt,2000))),'[]') from
     (select txt,ord from jsonb_array_elements_text(to_jsonb(g.paginas)) with ordinality v(txt,ord)
      order by ts_rank(to_tsvector('portuguese',txt),plainto_tsquery('portuguese',p.titulo)) desc, ord limit 2) trechos))),'[]') into refs from public.gestao_referencias g;
   select coalesce(jsonb_agg(to_jsonb(h)),'[]') into contexto from (select left(i.texto,750) pedido,left(i.resultado,750) resposta from public.gestao_reuniao_itens i where i.reuniao_id=p.reuniao order by created_at desc limit 6) h;
 end if;
 return jsonb_build_object('id',p.id,'numero',p.numero,'area',p.area,'titulo',p.titulo,'tema',p.tema,'fase',p.fase,'versao',p.versao,'pedido',p.pedido,'plano',p.plano,'pesquisa',p.pesquisa,'fontes',p.fontes,'rascunho',p.rascunho,'orientacao',p.orientacao,'balancos',refs,'reuniao',contexto,
 'anexo',(select left(d.trecho,5500) from public.gestao_reuniao_itens i join public.gestao_reuniao_pdfs d on d.id=i.anexo_id where i.id=p.tarefa),
 'anterior',(select e.texto from gestao_sala_interna.entregas e where protocolo=p_id order by versao desc limit 1),'token',t,'org',c.organizacao,'projeto',c.projeto);
end $$;

create or replace function public.painel_finalizar(p_id uuid,p_token uuid,p_texto text,p_fontes jsonb,p_pdf text,p_custo numeric,p_erro text) returns boolean language plpgsql security definer set search_path='' as $$
declare p gestao_sala_interna.protocolos%rowtype;
begin
 select * into p from gestao_sala_interna.protocolos where id=p_id and token=p_token and estado='producao' for update;
 if not found then return false; end if;
 if p_custo is not null then perform public.gestao_liquidar_credito(p_token,p_custo); end if;
 if p_erro is not null then
   update gestao_sala_interna.protocolos set estado='pausado',erro=left(p_erro,300),token=null,expira=null,atualizado=now() where id=p_id;
   insert into gestao_sala_interna.movimentos(protocolo,versao,tipo,detalhe) values(p_id,p.versao,'pausado',left(p_erro,300));
   return true;
 end if;
 if coalesce(length(p_texto),0)=0 then raise exception 'Etapa vazia'; end if;
 if p.fase='revisar' then
   if left(coalesce(p_pdf,''),6)<>'JVBERi' then raise exception 'PDF inválido'; end if;
   insert into gestao_sala_interna.entregas(protocolo,versao,texto,fontes,pdf,modelo) values(p.id,p.versao,p_texto,p.fontes,p_pdf,'balanco-1');
 end if;
 update gestao_sala_interna.protocolos set
   plano=case when fase='planejar' then p_texto else plano end,
   pesquisa=case when fase='pesquisar' then p_texto else pesquisa end,
   fontes=case when fase='pesquisar' then p_fontes else fontes end,
   rascunho=case when fase='redigir' then p_texto else rascunho end,
   fase=case fase when 'planejar' then 'pesquisar' when 'pesquisar' then 'redigir' when 'redigir' then 'revisar' else 'finalizado' end,
   estado=case when fase='revisar' then 'entregue' else 'producao' end,erro=null,token=null,expira=null,tentativa=0,proxima=now(),atualizado=now() where id=p_id;
 insert into gestao_sala_interna.movimentos(protocolo,versao,tipo) values(p_id,p.versao,case when p.fase='revisar' then 'entregue' else p.fase end);
 if p.fase='revisar' and p.tarefa is not null then
   update public.gestao_reuniao_itens set status='concluida',resultado='Protocolo '||p.numero||' entregue no Painel. Versão '||p.versao||'.'||chr(10)||left(p_texto,22000),autor_resultado=p.area
     where id=p.tarefa and status='pendente';
 end if;
 return true;
end $$;


notify pgrst,'reload schema';
