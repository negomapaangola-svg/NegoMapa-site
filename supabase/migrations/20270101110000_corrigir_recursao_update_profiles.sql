-- Corrige 42P17 (infinite recursion) em UPDATE de public.profiles pelo próprio utilizador.
-- O WITH CHECK anterior fazia SELECT a public.profiles dentro da própria política.
-- Passa a comparar com o valor armazenado através de uma função SECURITY DEFINER.
-- Em produção: corrigir_recursao_update_profiles + reverter_update_profiles_conta_ativa
-- (a versão intermédia com is_account_active foi revertida para seguir a intenção de
-- 20261117215015_restringir_acesso_perfil_privado, que removeu a exigência de conta ativa
-- em profiles e mantém a proteção pelos triggers de campos geridos).
-- Mantém: id = auth.uid() e is_admin inalterado.

CREATE OR REPLACE FUNCTION negomapa_private.is_admin_armazenado()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $$
  SELECT COALESCE((SELECT p.is_admin FROM public.profiles AS p WHERE p.id = auth.uid()), false);
$$;

REVOKE ALL ON FUNCTION negomapa_private.is_admin_armazenado() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION negomapa_private.is_admin_armazenado() TO authenticated;

ALTER POLICY users_update_own_profile ON public.profiles
  USING (id = (SELECT auth.uid()))
  WITH CHECK (
    id = (SELECT auth.uid())
    AND is_admin IS NOT DISTINCT FROM negomapa_private.is_admin_armazenado()
  );
