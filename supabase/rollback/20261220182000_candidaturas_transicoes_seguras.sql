-- Reversão do bloqueio de transições de estado de candidaturas.
BEGIN;
DROP TRIGGER IF EXISTS candidaturas_validar_transicao_estado ON public.candidaturas;
DROP FUNCTION IF EXISTS public.validar_transicao_estado_candidatura();
COMMIT;
