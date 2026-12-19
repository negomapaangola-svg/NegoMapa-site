-- T10 / aviso multiple_permissive_policies, lote 3: pedidos_servico e pedidos_produto.
-- Só se juntam políticas PERMISSIVE para authenticated; as RESTRICTIVE ficam como estão.
-- A política "administradores gerem todos os pedidos" (ALL) separa-se por ação.
begin;

-- pedidos_servico: leitura (admin, cliente, profissional aprovado)
drop policy if exists pedidos_servico_select_admin on public.pedidos_servico;
drop policy if exists pedidos_servico_select_cliente on public.pedidos_servico;
drop policy if exists pedidos_servico_select_profissional on public.pedidos_servico;

create policy pedidos_servico_select on public.pedidos_servico
  for select to authenticated
  using (
    (select is_admin())
    or cliente_id = (select auth.uid())
    or (profissional_id is not null and profissional_id = (select profissional_aprovado_id()))
  );

-- pedidos_servico: atualização (cliente cancela; profissional aprovado)
drop policy if exists pedidos_servico_update_cliente_cancelar on public.pedidos_servico;
drop policy if exists pedidos_servico_update_profissional on public.pedidos_servico;

create policy pedidos_servico_update on public.pedidos_servico
  for update to authenticated
  using (
    (cliente_id = (select auth.uid()) and estado = any (array['novo'::text, 'em_analise'::text]))
    or (profissional_id is not null and profissional_id = (select profissional_aprovado_id()))
  )
  with check (
    (cliente_id = (select auth.uid()) and estado = 'cancelado'::text)
    or (profissional_id is not null and profissional_id = (select profissional_aprovado_id()))
  );

-- pedidos_produto: leitura (admin, cliente, empresa dona)
drop policy if exists "administradores gerem todos os pedidos" on public.pedidos_produto;
drop policy if exists pedidos_produto_cliente_select on public.pedidos_produto;
drop policy if exists pedidos_produto_empresa_select on public.pedidos_produto;

create policy pedidos_produto_select on public.pedidos_produto
  for select to authenticated
  using (
    exists (select 1 from admin_users a where a.user_id = (select auth.uid()))
    or cliente_id = (select auth.uid())
    or exists (
      select 1 from companies c
      where c.id = pedidos_produto.empresa_id and c.user_id = (select auth.uid())
    )
  );

-- pedidos_produto: inserção (admin, cliente ativo)
drop policy if exists pedidos_produto_cliente_insert on public.pedidos_produto;

create policy pedidos_produto_insert on public.pedidos_produto
  for insert to authenticated
  with check (
    exists (select 1 from admin_users a where a.user_id = (select auth.uid()))
    or (
      cliente_id = (select auth.uid())
      and exists (
        select 1 from profiles pf
        where pf.id = (select auth.uid())
          and pf.is_active is true
          and pf.account_type = any (array['cliente'::text, 'profissional'::text, 'empresa'::text])
      )
    )
  );

-- pedidos_produto: atualização (admin, empresa dona)
drop policy if exists pedidos_produto_empresa_update on public.pedidos_produto;

create policy pedidos_produto_update on public.pedidos_produto
  for update to authenticated
  using (
    exists (select 1 from admin_users a where a.user_id = (select auth.uid()))
    or exists (
      select 1 from companies c
      where c.id = pedidos_produto.empresa_id and c.user_id = (select auth.uid())
    )
  )
  with check (
    exists (select 1 from admin_users a where a.user_id = (select auth.uid()))
    or exists (
      select 1 from companies c
      where c.id = pedidos_produto.empresa_id and c.user_id = (select auth.uid())
    )
  );

-- pedidos_produto: apagar (só admin; antes vinha do ALL)
create policy pedidos_produto_delete_admin on public.pedidos_produto
  for delete to authenticated
  using (exists (select 1 from admin_users a where a.user_id = (select auth.uid())));

commit;
