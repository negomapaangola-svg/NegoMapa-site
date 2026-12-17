-- Reversão de 20261217180000_cliente_cancela_pedido_produto.sql.
-- Remove a função do cliente e repõe o trigger só com permissão do proprietário.
-- Atenção: pedidos já cancelados pelo cliente mantêm o estado "cancelado".

drop function if exists public.cancelar_pedido_produto_cliente(uuid);

-- Repor o trigger: usar a definição de 20261215100000_fluxo_completo_pedidos_produto.sql
-- (função proteger_pedido_produto), sem a exceção v_cliente_cancela.
