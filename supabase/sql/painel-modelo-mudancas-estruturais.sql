-- Configuração de execução exigida quando o protocolo aprovado altera a estrutura de um portal.
CREATE OR REPLACE FUNCTION gestao_sala_interna.execucao_assumir(p_executor text, p_protocolo uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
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
  'mudanca_estrutural_portal',jsonb_build_object('modelo','gpt-6.2-astra','esforco','high'),
  'proposta',(select e.texto from gestao_sala_interna.entregas e where(e.protocolo,e.versao)=(p.id,p.versao)),
  'decisoes',(select jsonb_agg(jsonb_build_object('tipo',m.tipo,'relato',m.detalhe,'data',m.criado) order by m.id) from gestao_sala_interna.movimentos m
     where (m.protocolo,m.versao)=(p.id,p.versao) and m.tipo in ('aceito','em_aplicacao','esclarecimento','pendencia_esclarecida','comentario')),
  'execucao',(select coalesce(jsonb_agg(to_jsonb(h) order by h.id),'[]') from (select r.id,r.acao,r.executor,r.relato,r.evidencia,r.dependencia,r.criado
     from gestao_sala_interna.execucao_registros r where(r.protocolo,r.versao)=(p.id,p.versao) order by id desc limit 20) h));
end $function$
;
