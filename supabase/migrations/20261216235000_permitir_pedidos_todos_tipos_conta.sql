-- Permite que qualquer conta activa (cliente, profissional ou empresa)
-- faça pedidos de produtos. A identidade continua vinculada a auth.uid().
begin;

drop policy if exists pedidos_produto_cliente_insert on public.pedidos_produto;

create policy pedidos_produto_cliente_insert
  on public.pedidos_produto
  for insert
  to authenticated
  with check (
    cliente_id = (select auth.uid())
    and exists (
      select 1
      from public.profiles pf
      where pf.id = (select auth.uid())
        and pf.is_active is true
        and pf.account_type in ('cliente', 'profissional', 'empresa')
    )
  );

-- Actualiza a validação no trigger existente sem alterar as restantes
-- verificações de produto, stock, preço, entrega e integridade do pedido.
do $migration$
declare
  v_def text;
  v_old text := $old$if v_estado_conta is distinct from 'cliente' then$old$;
  v_new text := $new$if v_estado_conta is null or v_estado_conta not in ('cliente', 'profissional', 'empresa') then$new$;
  v_updated text;
begin
  v_def := pg_catalog.pg_get_functiondef('public.proteger_pedido_produto()'::regprocedure);
  if position(v_old in v_def) = 0 then
    raise exception 'Não foi possível localizar a validação do tipo de conta no trigger proteger_pedido_produto.';
  end if;
  v_updated := replace(v_def, v_old, v_new);
  v_updated := replace(v_updated, 'É necessário iniciar sessão como cliente.', 'É necessário iniciar sessão.');
  v_updated := replace(v_updated, 'Apenas contas de cliente activas podem fazer pedidos.', 'Apenas contas activas podem fazer pedidos.');
  execute v_updated;
end;
$migration$;

commit;
