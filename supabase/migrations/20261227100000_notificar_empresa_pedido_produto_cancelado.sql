-- T13 (complemento): avisar a empresa quando um pedido de produto passa a "cancelado".
-- Segue o padrão de notificar_empresa_novo_pedido_produto. A função não é executável por anon nem authenticated.
begin;

create or replace function public.notificar_empresa_pedido_produto_cancelado()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_user_id uuid;
begin
  select c.user_id into v_user_id
  from public.companies c
  where c.id = new.empresa_id;

  if v_user_id is not null then
    insert into public.notificacoes (user_id, tipo, titulo, corpo, canal, referencia_id)
    values (
      v_user_id,
      'pedido_produto_cancelado',
      'Pedido de produto cancelado',
      'Um pedido de produto da sua empresa foi cancelado. Consulte os detalhes na área de gestão de pedidos.',
      'plataforma',
      new.id
    );
  end if;
  return new;
end
$function$;

revoke all on function public.notificar_empresa_pedido_produto_cancelado() from public, anon, authenticated;

drop trigger if exists trg_notificar_empresa_pedido_produto_cancelado on public.pedidos_produto;
create trigger trg_notificar_empresa_pedido_produto_cancelado
after update of estado on public.pedidos_produto
for each row
when (new.estado = 'cancelado' and old.estado is distinct from new.estado)
execute function public.notificar_empresa_pedido_produto_cancelado();

commit;
