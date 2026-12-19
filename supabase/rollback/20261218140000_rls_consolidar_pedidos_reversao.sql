-- Reversão do lote 3: repõe as políticas originais de pedidos_servico e pedidos_produto.
begin;

-- pedidos_servico
drop policy if exists pedidos_servico_select on public.pedidos_servico;
drop policy if exists pedidos_servico_update on public.pedidos_servico;

create policy pedidos_servico_select_admin on public.pedidos_servico
  for select to authenticated
  using ((select is_admin()));

create policy pedidos_servico_select_cliente on public.pedidos_servico
  for select to authenticated
  using (cliente_id = (select auth.uid()));

create policy pedidos_servico_select_profissional on public.pedidos_servico
  for select to authenticated
  using (profissional_id is not null and profissional_id = (select profissional_aprovado_id()));

create policy pedidos_servico_update_cliente_cancelar on public.pedidos_servico
  for update to authenticated
  using (cliente_id = (select auth.uid()) and estado = any (array['novo'::text, 'em_analise'::text]))
  with check (cliente_id = (select auth.uid()) and estado = 'cancelado'::text);

create policy pedidos_servico_update_profissional on public.pedidos_servico
  for update to authenticated
  using (profissional_id is not null and profissional_id = (select profissional_aprovado_id()))
  with check (profissional_id is not null and profissional_id = (select profissional_aprovado_id()));

-- pedidos_produto
drop policy if exists pedidos_produto_select on public.pedidos_produto;
drop policy if exists pedidos_produto_insert on public.pedidos_produto;
drop policy if exists pedidos_produto_update on public.pedidos_produto;
drop policy if exists pedidos_produto_delete_admin on public.pedidos_produto;

create policy "administradores gerem todos os pedidos" on public.pedidos_produto
  for all to authenticated
  using (exists (select 1 from admin_users a where a.user_id = (select auth.uid())))
  with check (exists (select 1 from admin_users a where a.user_id = (select auth.uid())));

create policy pedidos_produto_cliente_select on public.pedidos_produto
  for select to authenticated
  using (cliente_id = (select auth.uid()));

create policy pedidos_produto_empresa_select on public.pedidos_produto
  for select to authenticated
  using (exists (
    select 1 from companies c
    where c.id = pedidos_produto.empresa_id and c.user_id = (select auth.uid())
  ));

create policy pedidos_produto_cliente_insert on public.pedidos_produto
  for insert to authenticated
  with check (
    cliente_id = (select auth.uid())
    and exists (
      select 1 from profiles pf
      where pf.id = (select auth.uid())
        and pf.is_active is true
        and pf.account_type = any (array['cliente'::text, 'profissional'::text, 'empresa'::text])
    )
  );

create policy pedidos_produto_empresa_update on public.pedidos_produto
  for update to authenticated
  using (exists (
    select 1 from companies c
    where c.id = pedidos_produto.empresa_id and c.user_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from companies c
    where c.id = pedidos_produto.empresa_id and c.user_id = (select auth.uid())
  ));

commit;
