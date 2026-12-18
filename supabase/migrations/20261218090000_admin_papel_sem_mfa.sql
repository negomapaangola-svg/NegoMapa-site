-- T5 (passo 1): função que indica se o utilizador é administrador activo, independentemente do nível de autenticação (aal).
-- Usada pela app para decidir se deve pedir o código MFA. Não altera nenhuma regra de acesso existente.
-- A imposição de aal2 em public.is_admin() fica para a migração 20261218100000, aplicada só depois de todos os administradores terem MFA.

CREATE OR REPLACE FUNCTION public.is_admin_papel()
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

REVOKE ALL ON FUNCTION public.is_admin_papel() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_admin_papel() TO authenticated;
