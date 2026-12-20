-- Impede transições inválidas de estado mesmo quando a actualização não passa pelas Server Actions.
BEGIN;

DO $$
BEGIN
  IF to_regclass('public.candidaturas') IS NULL THEN
    RAISE EXCEPTION 'Tabela public.candidaturas não encontrada';
  END IF;
  IF EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgrelid = 'public.candidaturas'::regclass
      AND tgname = 'candidaturas_validar_transicao_estado'
      AND NOT tgisinternal
  ) THEN
    RAISE EXCEPTION 'Trigger candidaturas_validar_transicao_estado já existe; verificar drift';
  END IF;
END
$$;

CREATE OR REPLACE FUNCTION public.validar_transicao_estado_candidatura()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
BEGIN
  IF NEW.estado IS NOT DISTINCT FROM OLD.estado THEN
    RETURN NEW;
  END IF;

  IF (OLD.estado = 'enviada' AND NEW.estado IN ('vista', 'em_analise', 'aceite', 'rejeitada', 'arquivada'))
     OR (OLD.estado = 'vista' AND NEW.estado IN ('em_analise', 'aceite', 'rejeitada', 'arquivada'))
     OR (OLD.estado = 'em_analise' AND NEW.estado IN ('aceite', 'rejeitada', 'arquivada')) THEN
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'Transição de candidatura não permitida: % -> %', OLD.estado, NEW.estado
    USING ERRCODE = '23514';
END;
$function$;

REVOKE ALL ON FUNCTION public.validar_transicao_estado_candidatura() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER candidaturas_validar_transicao_estado
  BEFORE UPDATE OF estado ON public.candidaturas
  FOR EACH ROW
  EXECUTE FUNCTION public.validar_transicao_estado_candidatura();

COMMENT ON FUNCTION public.validar_transicao_estado_candidatura() IS
  'Valida no PostgreSQL as transições permitidas dos estados das candidaturas.';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgrelid = 'public.candidaturas'::regclass
      AND tgname = 'candidaturas_validar_transicao_estado'
      AND NOT tgisinternal
  ) THEN
    RAISE EXCEPTION 'Trigger de transições de candidaturas não foi criado';
  END IF;
END
$$;

COMMIT;
