-- T15 (resto): auth.uid() avaliado uma só vez por consulta nas políticas RLS.
-- Substitui auth.uid() por (select auth.uid()) em USING e WITH CHECK (advisor auth_rls_initplan, 108 políticas em 24 tabelas).
-- Semântica idêntica; só muda o plano de execução. Não altera roles nem o comando de cada política.

DO $$
DECLARE
  r record;
  v_qual text;
  v_check text;
BEGIN
  FOR r IN
    SELECT p.schemaname, p.tablename, p.policyname, p.qual, p.with_check
    FROM pg_policies p
    WHERE p.schemaname = 'public'
      AND ((p.qual ~ 'auth\.uid\(\)' AND p.qual !~ '\(select auth\.uid\(\)\)')
        OR (p.with_check ~ 'auth\.uid\(\)' AND p.with_check !~ '\(select auth\.uid\(\)\)'))
  LOOP
    v_qual := replace(replace(replace(r.qual, '(select auth.uid())', '@@'), 'auth.uid()', '(select auth.uid())'), '@@', '(select auth.uid())');
    v_check := replace(replace(replace(r.with_check, '(select auth.uid())', '@@'), 'auth.uid()', '(select auth.uid())'), '@@', '(select auth.uid())');
    EXECUTE format(
      'ALTER POLICY %I ON %I.%I%s%s',
      r.policyname, r.schemaname, r.tablename,
      CASE WHEN r.qual IS NOT NULL THEN ' USING (' || v_qual || ')' ELSE '' END,
      CASE WHEN r.with_check IS NOT NULL THEN ' WITH CHECK (' || v_check || ')' ELSE '' END
    );
  END LOOP;
END
$$;
