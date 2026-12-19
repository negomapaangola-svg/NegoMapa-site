-- Reversão do lote 5: repõe as políticas originais de companies, profissionais e avaliacoes.
begin;

-- companies
drop policy if exists companies_select on public.companies;
drop policy if exists companies_update on public.companies;
drop policy if exists companies_delete on public.companies;

create policy admin_select_all_companies on public.companies
  for select to authenticated
  using ((select is_admin()));

create policy companies_select_own on public.companies
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy admin_update_all_companies on public.companies
  for update to authenticated
  using ((select is_admin()))
  with check ((select is_admin()));

create policy companies_update_own on public.companies
  for update to authenticated
  using (user_id = (select auth.uid()) and negomapa_private.is_account_active((select auth.uid())))
  with check (user_id = (select auth.uid()) and negomapa_private.is_account_active((select auth.uid())));

create policy admin_delete_all_companies on public.companies
  for delete to authenticated
  using ((select is_admin()));

create policy companies_delete_own on public.companies
  for delete to authenticated
  using (user_id = (select auth.uid()));

-- profissionais
drop policy if exists profissionais_select on public.profissionais;
drop policy if exists profissionais_insert on public.profissionais;
drop policy if exists profissionais_update on public.profissionais;
drop policy if exists profissionais_delete on public.profissionais;

create policy profissionais_all_admin on public.profissionais
  for all to authenticated
  using (is_admin())
  with check (is_admin());

create policy profissionais_select_auth on public.profissionais
  for select to authenticated
  using (estado = 'aprovado'::text or user_id = (select auth.uid()));

create policy profissionais_insert_auth on public.profissionais
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy profissionais_update_auth on public.profissionais
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy profissionais_delete_auth on public.profissionais
  for delete to authenticated
  using (user_id = (select auth.uid()));

-- avaliacoes
drop policy if exists avaliacoes_select_anon on public.avaliacoes;
drop policy if exists avaliacoes_select on public.avaliacoes;
drop policy if exists avaliacoes_insert on public.avaliacoes;
drop policy if exists avaliacoes_update on public.avaliacoes;
drop policy if exists avaliacoes_delete on public.avaliacoes;

create policy avaliacoes_admin_all on public.avaliacoes
  for all to authenticated
  using (is_admin())
  with check (is_admin());

create policy avaliacoes_select_approved on public.avaliacoes
  for select to anon, authenticated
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

create policy avaliacoes_insert_own on public.avaliacoes
  for insert to authenticated
  with check (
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
  );

create policy avaliacoes_update_own on public.avaliacoes
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy avaliacoes_delete_own on public.avaliacoes
  for delete to authenticated
  using (user_id = (select auth.uid()));

commit;
