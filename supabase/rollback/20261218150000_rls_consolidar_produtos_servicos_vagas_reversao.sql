-- Reversão do lote 4: repõe as políticas originais de produtos, produto_imagens, servicos e vagas.
begin;

-- produtos
drop policy if exists produtos_select_anon on public.produtos;
drop policy if exists produtos_select on public.produtos;
drop policy if exists produtos_insert on public.produtos;
drop policy if exists produtos_update on public.produtos;
drop policy if exists produtos_delete on public.produtos;

create policy produtos_all_admin on public.produtos
  for all to authenticated
  using (is_admin())
  with check (is_admin());

create policy produtos_select_proprietario on public.produtos
  for select to authenticated
  using (exists (select 1 from companies c where c.id = produtos.company_id and c.user_id = (select auth.uid())));

create policy produtos_select_publico on public.produtos
  for select to anon, authenticated
  using (estado_aprovacao = 'aprovado'::text and negomapa_private.empresa_aprovada_publica(company_id));

create policy produtos_insert_proprietario on public.produtos
  for insert to authenticated
  with check (exists (select 1 from companies c where c.id = produtos.company_id and c.user_id = (select auth.uid())));

create policy produtos_update_proprietario on public.produtos
  for update to authenticated
  using (exists (select 1 from companies c where c.id = produtos.company_id and c.user_id = (select auth.uid())))
  with check (exists (select 1 from companies c where c.id = produtos.company_id and c.user_id = (select auth.uid())));

create policy produtos_delete_proprietario on public.produtos
  for delete to authenticated
  using (exists (select 1 from companies c where c.id = produtos.company_id and c.user_id = (select auth.uid())));

-- produto_imagens
drop policy if exists produto_imagens_select_anon on public.produto_imagens;
drop policy if exists produto_imagens_select on public.produto_imagens;
drop policy if exists produto_imagens_insert on public.produto_imagens;
drop policy if exists produto_imagens_update on public.produto_imagens;
drop policy if exists produto_imagens_delete on public.produto_imagens;

create policy produto_imagens_all_admin on public.produto_imagens
  for all to authenticated
  using (is_admin())
  with check (is_admin());

create policy produto_imagens_select_proprietario on public.produto_imagens
  for select to authenticated
  using (exists (
    select 1 from produtos p join companies c on c.id = p.company_id
    where p.id = produto_imagens.produto_id and c.user_id = (select auth.uid())
  ));

create policy produto_imagens_select_publico on public.produto_imagens
  for select to anon, authenticated
  using (exists (
    select 1 from produtos p
    where p.id = produto_imagens.produto_id and p.estado_aprovacao = 'aprovado'::text
      and negomapa_private.empresa_aprovada_publica(p.company_id)
  ));

create policy produto_imagens_insert_proprietario on public.produto_imagens
  for insert to authenticated
  with check (exists (
    select 1 from produtos p join companies c on c.id = p.company_id
    where p.id = produto_imagens.produto_id and c.user_id = (select auth.uid())
  ));

create policy produto_imagens_update_proprietario on public.produto_imagens
  for update to authenticated
  using (exists (
    select 1 from produtos p join companies c on c.id = p.company_id
    where p.id = produto_imagens.produto_id and c.user_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from produtos p join companies c on c.id = p.company_id
    where p.id = produto_imagens.produto_id and c.user_id = (select auth.uid())
  ));

create policy produto_imagens_delete_proprietario on public.produto_imagens
  for delete to authenticated
  using (exists (
    select 1 from produtos p join companies c on c.id = p.company_id
    where p.id = produto_imagens.produto_id and c.user_id = (select auth.uid())
  ));

-- servicos
drop policy if exists servicos_select on public.servicos;
drop policy if exists servicos_insert on public.servicos;
drop policy if exists servicos_update on public.servicos;
drop policy if exists servicos_delete_admin on public.servicos;

create policy servicos_all_admin on public.servicos
  for all to authenticated
  using (is_admin())
  with check (is_admin());

create policy servicos_select_auth on public.servicos
  for select to authenticated
  using (
    (estado = 'aprovado'::text and (
      (company_id is not null and negomapa_private.empresa_aprovada_publica(company_id))
      or (profissional_id is not null and exists (select 1 from profissionais p where p.id = servicos.profissional_id and p.estado = 'aprovado'::text))
    ))
    or exists (select 1 from companies c where c.id = servicos.company_id and c.user_id = (select auth.uid()))
    or exists (select 1 from profissionais p where p.id = servicos.profissional_id and p.user_id = (select auth.uid()))
  );

create policy servicos_insert_auth on public.servicos
  for insert to authenticated
  with check (
    (company_id is not null and profissional_id is null and exists (select 1 from companies c where c.id = servicos.company_id and c.user_id = (select auth.uid())))
    or (profissional_id is not null and company_id is null and exists (select 1 from profissionais p where p.id = servicos.profissional_id and p.user_id = (select auth.uid())))
  );

create policy servicos_update_auth on public.servicos
  for update to authenticated
  using (
    (company_id is not null and exists (select 1 from companies c where c.id = servicos.company_id and c.user_id = (select auth.uid())))
    or (profissional_id is not null and exists (select 1 from profissionais p where p.id = servicos.profissional_id and p.user_id = (select auth.uid())))
  )
  with check (
    (company_id is not null and profissional_id is null and exists (select 1 from companies c where c.id = servicos.company_id and c.user_id = (select auth.uid())))
    or (profissional_id is not null and company_id is null and exists (select 1 from profissionais p where p.id = servicos.profissional_id and p.user_id = (select auth.uid())))
  );

-- vagas
drop policy if exists vagas_select on public.vagas;
drop policy if exists vagas_insert on public.vagas;
drop policy if exists vagas_update on public.vagas;
drop policy if exists vagas_delete on public.vagas;

create policy vagas_all_admin on public.vagas
  for all to authenticated
  using (is_admin())
  with check (is_admin());

create policy vagas_select_auth on public.vagas
  for select to authenticated
  using (
    (estado = 'aprovado'::text and negomapa_private.empresa_aprovada_publica(company_id))
    or company_id in (select c.id from companies c where c.user_id = (select auth.uid()))
  );

create policy vagas_insert_auth on public.vagas
  for insert to authenticated
  with check (company_id in (select companies.id from companies where companies.user_id = (select auth.uid())));

create policy vagas_update_auth on public.vagas
  for update to authenticated
  using (company_id in (select companies.id from companies where companies.user_id = (select auth.uid())))
  with check (company_id in (select companies.id from companies where companies.user_id = (select auth.uid())));

create policy vagas_delete_owner on public.vagas
  for delete to authenticated
  using (exists (select 1 from companies c where c.id = vagas.company_id and c.user_id = (select auth.uid())));

commit;
