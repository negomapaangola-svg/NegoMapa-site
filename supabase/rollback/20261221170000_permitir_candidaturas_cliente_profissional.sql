-- Reverte a permissão de candidatura para apenas contas cliente activas.
BEGIN;
DROP POLICY IF EXISTS only_clients_can_apply ON public.candidaturas;
CREATE POLICY only_clients_can_apply
  ON public.candidaturas AS RESTRICTIVE
  FOR INSERT TO authenticated
  WITH CHECK (
    NOT (SELECT is_admin())
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (SELECT auth.uid())
        AND p.account_type = 'cliente'
        AND p.is_active IS TRUE
    )
    AND NOT EXISTS (
      SELECT 1 FROM public.companies c
      WHERE c.user_id = (SELECT auth.uid())
    )
    AND NOT EXISTS (
      SELECT 1 FROM public.profissionais pr
      WHERE pr.user_id = (SELECT auth.uid())
    )
  );
DROP POLICY IF EXISTS role_scoped_candidaturas_select ON public.candidaturas;
CREATE POLICY role_scoped_candidaturas_select
  ON public.candidaturas AS RESTRICTIVE
  FOR SELECT TO authenticated
  USING (
    (SELECT is_admin())
    OR (
      user_id = (SELECT auth.uid())
      AND EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.id = (SELECT auth.uid())
          AND p.account_type = 'cliente'
          AND p.is_active IS TRUE
      )
      AND NOT EXISTS (
        SELECT 1 FROM public.companies c
        WHERE c.user_id = (SELECT auth.uid())
      )
      AND NOT EXISTS (
        SELECT 1 FROM public.profissionais pr
        WHERE pr.user_id = (SELECT auth.uid())
      )
    )
    OR (
      empresa_dona_da_vaga(vaga_id)
      AND EXISTS (
        SELECT 1 FROM public.vagas v
        JOIN public.companies c ON c.id = v.company_id
        WHERE v.id = candidaturas.vaga_id
          AND c.user_id = (SELECT auth.uid())
          AND c.is_approved IS TRUE
          AND COALESCE(c.estado, 'aprovado') = 'aprovado'
          AND negomapa_private.is_account_active(c.user_id)
      )
    )
  );
COMMIT;
