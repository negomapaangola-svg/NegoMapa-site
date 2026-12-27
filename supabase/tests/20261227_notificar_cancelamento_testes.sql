-- Teste de catálogo: o gatilho de aviso de cancelamento existe, a função é SECURITY DEFINER
-- e não é executável por anon nem authenticated.
do $$
declare
  v_secdef boolean;
  v_anon boolean;
  v_auth boolean;
begin
  if not exists (
    select 1 from pg_trigger t
    where t.tgname = 'trg_notificar_empresa_pedido_produto_cancelado'
      and t.tgrelid = 'public.pedidos_produto'::regclass
  ) then
    raise exception 'FALHOU: gatilho de cancelamento em pedidos_produto não existe';
  end if;

  select p.prosecdef into v_secdef
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname = 'notificar_empresa_pedido_produto_cancelado';

  if v_secdef is distinct from true then
    raise exception 'FALHOU: função não é SECURITY DEFINER';
  end if;

  v_anon := has_function_privilege('anon', 'public.notificar_empresa_pedido_produto_cancelado()', 'EXECUTE');
  v_auth := has_function_privilege('authenticated', 'public.notificar_empresa_pedido_produto_cancelado()', 'EXECUTE');
  if v_anon or v_auth then
    raise exception 'FALHOU: função executável por anon ou authenticated';
  end if;

  raise notice 'OK: gatilho de cancelamento existe, função SECURITY DEFINER e sem execução para anon/authenticated';
end $$;
