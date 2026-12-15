-- Fase 1: invariantes de autorização administrativa AAL2.
-- Executar apenas na base local/descartável depois das migrations.
-- Não cria contas, não altera dados de negócio e não toca em produção.
DO $fase1$
DECLARE
  v_admin_definition text;
  v_role_definition text;
BEGIN
  SELECT pg_get_functiondef('public.is_admin()'::regprocedure)
    INTO v_admin_definition;

  SELECT pg_get_functiondef('public.is_admin_role()'::regprocedure)
    INTO v_role_definition;

  IF v_admin_definition IS NULL
     OR v_admin_definition NOT ILIKE '%auth.jwt%'
     OR v_admin_definition NOT ILIKE '%aal2%' THEN
    RAISE EXCEPTION 'is_admin() não exige explicitamente JWT aal2';
  END IF;

  IF v_role_definition IS NULL
     OR v_role_definition NOT ILIKE '%admin_users%'
     OR v_role_definition ILIKE '%aal2%' THEN
    RAISE EXCEPTION 'is_admin_role() deve identificar apenas o papel administrativo';
  END IF;

  IF has_function_privilege('anon', 'public.is_admin()', 'EXECUTE')
     OR has_function_privilege('anon', 'public.is_admin_role()', 'EXECUTE') THEN
    RAISE EXCEPTION 'anon não pode executar funções de autorização administrativa';
  END IF;

  IF NOT has_function_privilege('authenticated', 'public.is_admin()', 'EXECUTE')
     OR NOT has_function_privilege('authenticated', 'public.is_admin_role()', 'EXECUTE') THEN
    RAISE EXCEPTION 'authenticated precisa de EXECUTE nas funções de autorização';
  END IF;

  IF EXISTS (
    SELECT 1
      FROM pg_policies p
     WHERE p.schemaname = 'public'
       AND (
         coalesce(p.qual, '') ILIKE '%is_admin_role%'
         OR coalesce(p.with_check, '') ILIKE '%is_admin_role%'
       )
  ) THEN
    RAISE EXCEPTION 'Uma policy RLS usa is_admin_role() e permite contornar o requisito AAL2';
  END IF;
END
$fase1$;
