-- Avisos nativos usam o mesmo histórico persistente que o Painel.
drop trigger if exists android_movimento on gestao_sala_interna.movimentos;
create trigger android_movimento
after insert on gestao_sala_interna.movimentos for each row
when (new.tipo in (
  'aberto','entregue','resposta_comentario','aceito','recusado','conselho',
  'revisao','revisao_encaminhada','em_aplicacao','finalizado','duvida','esclarecimento',
  'tramite_duvida','tramite_ajuste','pronto_direcao','consulta_setor','consulta_respondida'
))
execute function gestao_sala_interna.android_evento();

drop trigger if exists android_resposta on public.gestao_reuniao_itens;
create trigger android_resposta
after update of resultado on public.gestao_reuniao_itens for each row
when (
  new.tipo = 'tarefa' and new.resultado is not null
  and old.resultado is distinct from new.resultado
  and new.responsavel in ('financas','tecnologia','juridico','qualidade','secretaria_geral','pedagogico')
)
execute function gestao_sala_interna.android_evento();
