begin;

-- Reversão de 20261217120000: repõe as expressões USING anteriores e remove as funções.
-- Repõe o problema A6 (utilizadores com sessão não veem empresas aprovadas).

alter policy active_owner_authenticated_select on public.servicos using (
  is_admin() OR ((company_id IS NOT NULL) AND (EXISTS ( SELECT 1 FROM companies c
    WHERE ((c.id = servicos.company_id) AND negomapa_private.is_account_active(c.user_id))))) OR
  ((profissional_id IS NOT NULL) AND (EXISTS ( SELECT 1 FROM profissionais p
    WHERE ((p.id = servicos.profissional_id) AND negomapa_private.is_account_active(p.user_id)))))
);

alter policy servicos_select_auth on public.servicos using (
  ((estado = 'aprovado'::text) AND (((company_id IS NOT NULL) AND (EXISTS ( SELECT 1 FROM companies c
    WHERE ((c.id = servicos.company_id) AND (c.is_approved IS TRUE))))) OR
    ((profissional_id IS NOT NULL) AND (EXISTS ( SELECT 1 FROM profissionais p
    WHERE ((p.id = servicos.profissional_id) AND (p.estado = 'aprovado'::text))))))) OR
  (EXISTS ( SELECT 1 FROM companies c WHERE ((c.id = servicos.company_id) AND (c.user_id = auth.uid())))) OR
  (EXISTS ( SELECT 1 FROM profissionais p WHERE ((p.id = servicos.profissional_id) AND (p.user_id = auth.uid()))))
);

alter policy vagas_select_auth on public.vagas using (
  ((estado = 'aprovado'::text) AND (company_id IN ( SELECT companies.id FROM companies WHERE (companies.is_approved = true)))) OR
  (company_id IN ( SELECT companies.id FROM companies WHERE (companies.user_id = auth.uid())))
);

alter policy active_owner_authenticated_select on public.vagas using (
  is_admin() OR (EXISTS ( SELECT 1 FROM companies c
    WHERE ((c.id = vagas.company_id) AND negomapa_private.is_account_active(c.user_id))))
);

alter policy active_owner_authenticated_select on public.produtos using (
  is_admin() OR (EXISTS ( SELECT 1 FROM companies c
    WHERE ((c.id = produtos.company_id) AND negomapa_private.is_account_active(c.user_id))))
);

alter policy produtos_select_publico on public.produtos using (
  (estado_aprovacao = 'aprovado'::text) AND (EXISTS ( SELECT 1 FROM companies c
    WHERE ((c.id = produtos.company_id) AND (c.is_approved = true))))
);

alter policy active_owner_authenticated_select on public.produto_imagens using (
  is_admin() OR (EXISTS ( SELECT 1 FROM (produtos p JOIN companies c ON ((c.id = p.company_id)))
    WHERE ((p.id = produto_imagens.produto_id) AND negomapa_private.is_account_active(c.user_id))))
);

alter policy produto_imagens_select_publico on public.produto_imagens using (
  EXISTS ( SELECT 1 FROM produtos p WHERE ((p.id = produto_imagens.produto_id) AND (p.estado_aprovacao = 'aprovado'::text)
    AND (EXISTS ( SELECT 1 FROM companies c WHERE ((c.id = p.company_id) AND (c.is_approved = true))))))
);

alter policy active_owner_authenticated_select on public.avaliacoes using (
  is_admin() OR (
    ((profissional_id IS NULL) OR (EXISTS ( SELECT 1 FROM profissionais p
        WHERE ((p.id = avaliacoes.profissional_id) AND negomapa_private.is_account_active(p.user_id)))))
    AND ((company_id IS NULL) OR (EXISTS ( SELECT 1 FROM companies c
        WHERE ((c.id = avaliacoes.company_id) AND negomapa_private.is_account_active(c.user_id)))))
    AND ((servico_id IS NULL) OR (EXISTS ( SELECT 1 FROM (servicos s JOIN profissionais p ON ((p.id = s.profissional_id)))
        WHERE ((s.id = avaliacoes.servico_id) AND negomapa_private.is_account_active(p.user_id)))))
    AND ((vaga_id IS NULL) OR (EXISTS ( SELECT 1 FROM (vagas v JOIN companies c ON ((c.id = v.company_id)))
        WHERE ((v.id = avaliacoes.vaga_id) AND negomapa_private.is_account_active(c.user_id)))))
  )
);

alter policy avaliacoes_select_approved on public.avaliacoes using (
  ((profissional_id IS NULL) OR (EXISTS ( SELECT 1 FROM profissionais p
      WHERE ((p.id = avaliacoes.profissional_id) AND (p.estado = 'aprovado'::text)))))
  AND ((company_id IS NULL) OR (EXISTS ( SELECT 1 FROM companies c
      WHERE ((c.id = avaliacoes.company_id) AND (c.is_approved = true)))))
  AND ((servico_id IS NULL) OR (EXISTS ( SELECT 1 FROM servicos s
      WHERE ((s.id = avaliacoes.servico_id) AND (s.estado = 'aprovado'::text)))))
  AND ((vaga_id IS NULL) OR (EXISTS ( SELECT 1 FROM vagas v
      WHERE ((v.id = avaliacoes.vaga_id) AND (v.estado = 'aprovado'::text)))))
);

drop function if exists negomapa_private.empresa_conta_ativa(uuid);
drop function if exists negomapa_private.empresa_aprovada_publica(uuid);

commit;
