-- Reversão: remove o aviso à empresa quando um pedido de produto é cancelado.
begin;

drop trigger if exists trg_notificar_empresa_pedido_produto_cancelado on public.pedidos_produto;
drop function if exists public.notificar_empresa_pedido_produto_cancelado();

commit;
