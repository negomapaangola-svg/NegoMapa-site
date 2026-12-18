-- Reversão de 20261218100000_admin_exige_mfa.sql: repõe is_admin() sem exigir aal2 (definição de 20261115080000).
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_users AS a
    JOIN public.profiles AS p ON p.id = a.user_id
    WHERE a.user_id = auth.uid()
      AND p.is_active IS TRUE
  );
$function$;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;
