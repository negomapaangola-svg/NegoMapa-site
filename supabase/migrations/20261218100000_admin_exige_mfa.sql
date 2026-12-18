-- T5 (passo 2): is_admin() passa a exigir sessão com MFA (aal2).
-- Só aplicar depois de TODOS os administradores terem TOTP inscrito e verificado (ver docs/admin-mfa.md).
-- Efeito: RLS de administração, RPCs e acções com serviço-role (que chamam isAdmin()) recusam sessões aal1.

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
      AND (auth.jwt() ->> 'aal') = 'aal2'
  );
$function$;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;
