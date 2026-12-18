-- Reversão de 20261218110000_rls_auth_uid_initplan.sql: repõe auth.uid() sem (select ...) nas políticas públicas.
-- ATENÇÃO: esta reversão repõe auth.uid() em todas as políticas que tenham (select auth.uid()), inclusive as que já o tinham antes da migração 20261218110000. Usar só se for necessário.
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
      AND (p.qual ~ '\(select auth\.uid\(\)\)' OR p.with_check ~ '\(select auth\.uid\(\)\)')
  LOOP
    v_qual := replace(r.qual, '(select auth.uid())', 'auth.uid()');
    v_check := replace(r.with_check, '(select auth.uid())', 'auth.uid()');
    EXECUTE format(
      'ALTER POLICY %I ON %I.%I%s%s',
      r.policyname, r.schemaname, r.tablename,
      CASE WHEN r.qual IS NOT NULL THEN ' USING (' || v_qual || ')' ELSE '' END,
      CASE WHEN r.with_check IS NOT NULL THEN ' WITH CHECK (' || v_check || ')' ELSE '' END
    );
  END LOOP;
END
$$;
