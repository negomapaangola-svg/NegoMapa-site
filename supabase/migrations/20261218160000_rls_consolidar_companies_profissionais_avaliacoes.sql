-- T10 / aviso multiple_permissive_policies, lote 5: companies, profissionais e avaliacoes.
-- Só se juntam políticas PERMISSIVE; as RESTRICTIVE ficam como estão.
-- As políticas de administração (ALL ou por ação) passam a ser uma condição is_admin() em cada ação.
-- A leitura pública para anon fica numa política própria, com a mesma condição de antes.
begin;

-- companies
drop policy if exists admin_select_all_companies on public.companies;
drop policy if exists companies_select_own on public.companies;
drop policy if exists admin_update_all_companies on public.companies;
drop policy if exists companies_update_own on public.companies;
drop policy if exists admin_delete_all_companies on public.companies;
drop policy if exists companies_delete_own on public.companies;

create policy companies_select on public.companies
  for select to authenticated
  using (
    (select is_admin())
    or user_id = (select auth.uid())
  );

create policy companies_update on public.companies
  for update to authenticated
  using (
    (select is_admin())
    or (user_id = (select auth.uid()) and negomapa_private.is_account_active((select auth.uid())))
  )
  with check (
    (select is_admin())
    or (user_id = (select auth.uid()) and negomapa_private.is_account_active((select auth.uid())))
  );

create policy companies_delete on public.companies
  for delete to authenticated
  using (
    (select is_admin())
    or user_id = (select auth.uid())
  );

-- profissionais
drop policy if exists profissionais_all_admin on public.profissionais;
drop policy if exists profissionais_select_auth on public.profissionais;
drop policy if exists profissionais_insert_auth on public.profissionais;
drop policy if exists profissionais_update_auth on public.profissionais;
drop policy if exists profissionais_delete_auth on public.profissionais;

create policy profissionais_select on public.profissionais
  for select to authenticated
  using (
    (select is_admin())
    or estado = 'aprovado'::text
    or user_id = (select auth.uid())
  );

create policy profissionais_insert on public.profissionais
  for insert to authenticated
  with check (
    (select is_admin())
    or user_id = (select auth.uid())
  );

create policy profissionais_update on public.profissionais
  for update to authenticated
  using (
    (select is_admin())
    or user_id = (select auth.uid())
  )
  with check (
    (select is_admin())
    or user_id = (select auth.uid())
  );

create policy profissionais_delete on public.profissionais
  for delete to authenticated
  using (
    (select is_admin())
    or user_id = (select auth.uid())
  );

-- avaliacoes
drop policy if exists avaliacoes_admin_all on public.avaliacoes;
drop policy if exists avaliacoes_select_approved on public.avaliacoes;
drop policy if exists avaliacoes_insert_own on public.avaliacoes;
drop policy if exists avaliacoes_update_own on public.avaliacoes;
drop policy if exists avaliacoes_delete_own on public.avaliacoes;

create policy avaliacoes_select_anon on public.avaliacoes
  for select to anon
  using (
    ((profissional_id is null) or (exists (
      select 1 from profissionais p
      where p.id = avaliacoes.profissional_id and p.estado = 'aprovado'::text
    )))
    and ((company_id is null) or negomapa_private.empresa_aprovada_publica(company_id))
    and ((servico_id is null) or (exists (
      select 1 from servicos s
      where s.id = avaliacoes.servico_id and s.estado = 'aprovado'::text
    )))
    and ((vaga_id is null) or (exists (
      select 1 from vagas v
      where v.id = avaliacoes.vaga_id and v.estado = 'aprovado'::text
    )))
  );

create policy avaliacoes_select on public.avaliacoes
  for select to authenticated
  using (
    (select is_admin())
    or (
      ((profissional_id is null) or (exists (
        select 1 from profissionais p
        where p.id = avaliacoes.profissional_id and p.estado = 'aprovado'::text
      )))
      and ((company_id is null) or negomapa_private.empresa_aprovada_publica(company_id))
      and ((servico_id is null) or (exists (
        select 1 from servicos s
        where s.id = avaliacoes.servico_id and s.estado = 'aprovado'::text
      )))
      and ((vaga_id is null) or (exists (
        select 1 from vagas v
        where v.id = avaliacoes.vaga_id and v.estado = 'aprovado'::text
      )))
    )
  );

create policy avaliacoes_insert on public.avaliacoes
  for insert to authenticated
  with check (
    (select is_admin())
    or (
      user_id = (select auth.uid())
      and (
        (profissional_id is not null and exists (
          select 1 from profissionais p
          where p.id = avaliacoes.profissional_id and p.estado = 'aprovado'::text
        ))
        or (company_id is not null and exists (
          select 1 from companies c
          where c.id = avaliacoes.company_id and c.is_approved = true
        ))
        or (servico_id is not null and exists (
          select 1 from servicos s
          where s.id = avaliacoes.servico_id and s.estado = 'aprovado'::text
        ))
        or (vaga_id is not null and exists (
          select 1 from vagas v
          where v.id = avaliacoes.vaga_id and v.estado = 'aprovado'::text
        ))
      )
    )
  );

create policy avaliacoes_update on public.avaliacoes
  for update to authenticated
  using (
    (select is_admin())
    or user_id = (select auth.uid())
  )
  with check (
    (select is_admin())
    or user_id = (select auth.uid())
  );

create policy avaliacoes_delete on public.avaliacoes
  for delete to authenticated
  using (
    (select is_admin())
    or user_id = (select auth.uid())
  );

commit;
