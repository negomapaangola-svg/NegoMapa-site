-- Fase 1: exigir AAL2 em todas as autorizações administrativas na base de dados.
-- is_admin_role() identifica o papel sem conceder privilégios; is_admin()
-- continua a ser a porta de autorização usada por RLS, triggers e RPCs.
-- Assim, o proxy pode encaminhar a conta para o enrolment MFA em AAL1 sem
-- abrir operações administrativas pela Data API.

BEGIN;

CREATE OR REPLACE FUNCTION public.is_admin_role()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT EXISTS (
    SELECT 1
      FROM public.admin_users
     WHERE user_id = (SELECT auth.uid())
  );
$function$;

REVOKE ALL ON FUNCTION public.is_admin_role() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_admin_role() TO authenticated;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT
    (SELECT public.is_admin_role())
    AND (SELECT auth.jwt() ->> 'aal') = 'aal2';
$function$;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

COMMENT ON FUNCTION public.is_admin_role() IS
  'Identifica o papel administrativo sem conceder autorização para operações administrativas.';

COMMENT ON FUNCTION public.is_admin() IS
  'Autoriza operações administrativas apenas quando o utilizador é administrador e a sessão Supabase tem aal=aal2.';

COMMIT;

-- Verificação pós-migração (executar em ambiente de teste):
-- 1) authenticated + JWT aal1: is_admin_role() = true e is_admin() = false
-- 2) authenticated + JWT aal2: is_admin_role() = true e is_admin() = true
-- 3) utilizador comum em aal1/aal2: ambas as funções = false
-- 4) anon: sem EXECUTE nas duas funções
-- 5) confirmar que as policies/RPCs administrativas existentes continuam
--    a chamar public.is_admin(), nunca public.is_admin_role().
