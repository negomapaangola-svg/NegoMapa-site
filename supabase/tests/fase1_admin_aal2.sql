-- Fase 1: testes de autorização administrativa AAL2.
-- Executar depois de fase1_admin_aal2_setup.sql e da migration AAL2,
-- apenas numa base PostgreSQL descartável.
INSERT INTO auth.users (id)
VALUES
  ('00000000-0000-4000-8000-000000000001'),
  ('00000000-0000-4000-8000-000000000002')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.admin_users (user_id)
VALUES ('00000000-0000-4000-8000-000000000001')
ON CONFLICT (user_id) DO NOTHING;

DO $fase1$
DECLARE
  v_admin_definition text;
  v_role_definition text;
  v_admin uuid := '00000000-0000-4000-8000-000000000001';
  v_user uuid := '00000000-0000-4000-8000-000000000002';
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

  PERFORM set_config('request.jwt.claim.sub', v_admin::text, true);
  PERFORM set_config('request.jwt.claims',
    jsonb_build_object('sub', v_admin, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  IF NOT public.is_admin_role() OR public.is_admin() THEN
    RAISE EXCEPTION 'Um administrador em AAL1 deve ser reconhecido como papel, mas não autorizado';
  END IF;

  PERFORM set_config('request.jwt.claims',
    jsonb_build_object('sub', v_admin, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  IF NOT public.is_admin_role() OR NOT public.is_admin() THEN
    RAISE EXCEPTION 'Um administrador em AAL2 deve ser reconhecido e autorizado';
  END IF;

  PERFORM set_config('request.jwt.claim.sub', v_user::text, true);
  PERFORM set_config('request.jwt.claims',
    jsonb_build_object('sub', v_user, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  IF public.is_admin_role() OR public.is_admin() THEN
    RAISE EXCEPTION 'Uma conta comum nunca pode receber autorização administrativa';
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_policies p
    WHERE p.schemaname = 'public'
      AND (
        coalesce(p.qual, '') ILIKE '%is_admin_role%'
        OR coalesce(p.with_check, '') ILIKE '%is_admin_role%'
      )
  ) THEN
    RAISE EXCEPTION 'Uma policy RLS usa is_admin_role() e contorna o requisito AAL2';
  END IF;
END
$fase1$;
