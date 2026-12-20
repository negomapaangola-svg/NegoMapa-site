-- Teste isolado da máquina de estados; usa tabela temporária e não altera dados de produção.
BEGIN;

CREATE TEMP TABLE candidaturas_estado_teste (estado text NOT NULL);
CREATE TRIGGER candidaturas_estado_teste_validar
  BEFORE UPDATE OF estado ON candidaturas_estado_teste
  FOR EACH ROW
  EXECUTE FUNCTION public.validar_transicao_estado_candidatura();

DO $$
BEGIN
  INSERT INTO pg_temp.candidaturas_estado_teste (estado) VALUES ('enviada');
  UPDATE pg_temp.candidaturas_estado_teste SET estado = 'vista';
  UPDATE pg_temp.candidaturas_estado_teste SET estado = 'em_analise';
  UPDATE pg_temp.candidaturas_estado_teste SET estado = 'aceite';

  BEGIN
    UPDATE pg_temp.candidaturas_estado_teste SET estado = 'enviada';
    RAISE EXCEPTION 'A transição de estado final devia ter sido bloqueada';
  EXCEPTION
    WHEN check_violation THEN
      NULL;
  END;

  UPDATE pg_temp.candidaturas_estado_teste SET estado = 'aceite';
END
$$;

ROLLBACK;
