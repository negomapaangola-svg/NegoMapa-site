begin;

-- A6 (auditoria 17/12/2026): utilizadores com sessão não viam serviços, vagas, produtos
-- nem avaliações de empresas aprovadas. Causa: as políticas consultavam public.companies
-- dentro da RLS, e authenticated só lê a própria empresa (companies_select_own).
-- Correcção: duas funções SECURITY DEFINER em negomapa_private (search_path vazio)
-- que consultam companies sem RLS, e ALTER POLICY nas políticas afectadas.
-- Não há DROP de políticas nem de colunas. Reversão em supabase/rollback/.

create or replace function negomapa_private.empresa_aprovada_publica(p_company_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.companies c
     where c.id = p_company_id and c.is_approved is true
  )
$$;

create or replace function negomapa_private.empresa_conta_ativa(p_company_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.companies c
     where c.id = p_company_id and negomapa_private.is_account_active(c.user_id)
  )
$$;

revoke all on function negomapa_private.empresa_aprovada_publica(uuid) from public;
revoke all on function negomapa_private.empresa_conta_ativa(uuid) from public;
grant execute on function negomapa_private.empresa_aprovada_publica(uuid) to anon, authenticated;
grant execute on function negomapa_private.empresa_conta_ativa(uuid) to anon, authenticated;

-- servicos
alter policy active_owner_authenticated_select on public.servicos using (
  is_admin()
  or (company_id is not null and negomapa_private.empresa_conta_ativa(company_id))
  or (profissional_id is not null and exists (
        select 1 from public.profissionais p
         where p.id = servicos.profissional_id and negomapa_private.is_account_active(p.user_id)))
);

alter policy servicos_select_auth on public.servicos using (
  (estado = 'aprovado' and (
     (company_id is not null and negomapa_private.empresa_aprovada_publica(company_id))
     or (profissional_id is not null and exists (
           select 1 from public.profissionais p
            where p.id = servicos.profissional_id and p.estado = 'aprovado'))))
  or exists (select 1 from public.companies c where c.id = servicos.company_id and c.user_id = auth.uid())
  or exists (select 1 from public.profissionais p where p.id = servicos.profissional_id and p.user_id = auth.uid())
);

-- vagas
alter policy vagas_select_auth on public.vagas using (
  (estado = 'aprovado' and negomapa_private.empresa_aprovada_publica(company_id))
  or company_id in (select c.id from public.companies c where c.user_id = auth.uid())
);

alter policy active_owner_authenticated_select on public.vagas using (
  is_admin() or negomapa_private.empresa_conta_ativa(company_id)
);

-- produtos
alter policy active_owner_authenticated_select on public.produtos using (
  is_admin() or negomapa_private.empresa_conta_ativa(company_id)
);

alter policy produtos_select_publico on public.produtos using (
  estado_aprovacao = 'aprovado' and negomapa_private.empresa_aprovada_publica(company_id)
);

-- produto_imagens
alter policy active_owner_authenticated_select on public.produto_imagens using (
  is_admin() or exists (
    select 1 from public.produtos p
     where p.id = produto_imagens.produto_id and negomapa_private.empresa_conta_ativa(p.company_id))
);

alter policy produto_imagens_select_publico on public.produto_imagens using (
  exists (
    select 1 from public.produtos p
     where p.id = produto_imagens.produto_id
       and p.estado_aprovacao = 'aprovado'
       and negomapa_private.empresa_aprovada_publica(p.company_id))
);

-- avaliacoes
alter policy active_owner_authenticated_select on public.avaliacoes using (
  is_admin() or (
    ((profissional_id is null) or exists (
        select 1 from public.profissionais p
         where p.id = avaliacoes.profissional_id and negomapa_private.is_account_active(p.user_id)))
    and ((company_id is null) or negomapa_private.empresa_conta_ativa(company_id))
    and ((servico_id is null) or exists (
        select 1 from public.servicos s
          join public.profissionais p on p.id = s.profissional_id
         where s.id = avaliacoes.servico_id and negomapa_private.is_account_active(p.user_id)))
    and ((vaga_id is null) or exists (
        select 1 from public.vagas v
         where v.id = avaliacoes.vaga_id and negomapa_private.empresa_conta_ativa(v.company_id)))
  )
);

alter policy avaliacoes_select_approved on public.avaliacoes using (
  ((profissional_id is null) or exists (
      select 1 from public.profissionais p
       where p.id = avaliacoes.profissional_id and p.estado = 'aprovado'))
  and ((company_id is null) or negomapa_private.empresa_aprovada_publica(company_id))
  and ((servico_id is null) or exists (
      select 1 from public.servicos s
       where s.id = avaliacoes.servico_id and s.estado = 'aprovado'))
  and ((vaga_id is null) or exists (
      select 1 from public.vagas v
       where v.id = avaliacoes.vaga_id and v.estado = 'aprovado'))
);

commit;
