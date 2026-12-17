-- Testes de T13 (resultado esperado entre parênteses).
select 'anon execute cancelar_pedido_produto_cliente (false)', has_function_privilege('anon', 'public.cancelar_pedido_produto_cliente(uuid)', 'EXECUTE');
select 'auth execute cancelar_pedido_produto_cliente (true)', has_function_privilege('authenticated', 'public.cancelar_pedido_produto_cliente(uuid)', 'EXECUTE');
-- Manual, com duas contas de teste (cliente A e cliente B) e um pedido aceite do cliente A:
--  1. Cliente B chama cancelar_pedido_produto_cliente(id do pedido de A): deve falhar com "Só pode cancelar pedidos aceites."
--  2. Cliente A chama com pedido em "enviado": deve falhar.
--  3. Cliente A chama com pedido em "aceite": deve passar; o stock do produto deve aumentar em quantidade.
--  4. Empresa tenta cancelar pedido aceite pelo painel: continua a funcionar como antes.
