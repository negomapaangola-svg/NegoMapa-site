-- T13: o cliente pode cancelar um pedido de produto em estado "aceite".
-- 1. proteger_pedido_produto: a transição aceite -> cancelado passa a ser permitida ao cliente dono do pedido.
--    O stock continua a ser devolvido pelo mesmo trigger. Nada mais muda.
-- 2. cancelar_pedido_produto_cliente: função controlada. Só cancela pedidos do próprio cliente, em "aceite",
--    com conta ativa.

create or replace function public.proteger_pedido_produto()
 returns trigger
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  v_produto record;
  v_preco numeric;
  v_taxa numeric := 0;
  v_estado_conta text;
  v_dono uuid;
  v_cliente_cancela boolean;
begin
  if tg_op = 'INSERT' then
    if auth.uid() is null or new.cliente_id is distinct from auth.uid() then
      raise exception 'É necessário iniciar sessão como cliente.' using errcode = '42501';
    end if;

    select pf.account_type into v_estado_conta
    from public.profiles pf
    where pf.id = auth.uid() and pf.is_active is true;

    if v_estado_conta is distinct from 'cliente' then
      raise exception 'Apenas contas de cliente activas podem fazer pedidos.' using errcode = '42501';
    end if;

    if char_length(btrim(coalesce(new.nome_cliente, ''))) not between 1 and 120
       or char_length(btrim(coalesce(new.telefone, ''))) not between 9 and 30
       or new.quantidade not between 1 and 99
       or char_length(coalesce(new.observacoes, '')) > 1000
       or char_length(coalesce(new.endereco, '')) > 250
       or char_length(coalesce(new.bairro, '')) > 100
       or char_length(coalesce(new.ponto_referencia, '')) > 250 then
      raise exception 'Os dados do pedido excedem os limites permitidos.' using errcode = '22023';
    end if;

    select p.id, p.company_id, p.preco, p.preco_promocional, p.quantidade_stock,
           p.disponibilidade, p.faz_entrega, p.custo_entrega, p.bairros_entrega, p.permite_levantamento,
           p.estado_aprovacao, c.is_approved, c.estado
      into v_produto
    from public.produtos p
    join public.companies c on c.id = p.company_id
    where p.id = new.produto_id
    for update of p;

    if not found or v_produto.estado_aprovacao <> 'aprovado'
       or v_produto.is_approved is not true or v_produto.estado <> 'aprovado' then
      raise exception 'Este produto já não está disponível.' using errcode = '23514';
    end if;

    if v_produto.disponibilidade = 'esgotado'
       or (v_produto.disponibilidade <> 'por_encomenda'
           and v_produto.quantidade_stock is not null
           and v_produto.quantidade_stock < new.quantidade) then
      raise exception 'Stock insuficiente para a quantidade seleccionada.' using errcode = '23514';
    end if;

    if new.modo_recebimento = 'entrega' then
      if v_produto.faz_entrega is not true then
        raise exception 'Este produto não tem entrega disponível.' using errcode = '23514';
      end if;
      v_taxa := coalesce(v_produto.custo_entrega, 0);
      if v_taxa < 0 then
        raise exception 'A taxa de entrega da loja está inválida.' using errcode = '23514';
      end if;
      if coalesce(btrim(new.endereco), '') = '' or coalesce(btrim(new.bairro), '') = '' then
        raise exception 'Indique o endereço e o bairro para a entrega.' using errcode = '23514';
      end if;
      if coalesce(cardinality(v_produto.bairros_entrega), 0) > 0
         and not exists (
           select 1 from unnest(v_produto.bairros_entrega) b
           where lower(btrim(b)) = lower(btrim(new.bairro))
         ) then
        raise exception 'A loja não faz entregas no bairro indicado.' using errcode = '23514';
      end if;
    elsif new.modo_recebimento = 'levantamento' then
      if v_produto.permite_levantamento is not true then
        raise exception 'O levantamento na loja não está disponível.' using errcode = '23514';
      end if;
    else
      raise exception 'Modo de recebimento inválido.' using errcode = '23514';
    end if;

    v_preco := coalesce(v_produto.preco_promocional, v_produto.preco);
    if v_preco is null or v_preco <= 0
       or (v_produto.preco_promocional is not null and v_produto.preco is not null
           and v_produto.preco_promocional >= v_produto.preco) then
      raise exception 'O preço deste produto não está configurado.' using errcode = '23514';
    end if;

    new.empresa_id := v_produto.company_id;
    new.subtotal := v_preco * new.quantidade;
    new.taxa_entrega := v_taxa;
    new.total := new.subtotal + new.taxa_entrega;
    new.estado := 'enviado';
    new.criado_em := now();
    new.actualizado_em := now();
    return new;
  end if;

  -- Alterações de estado: o proprietário da empresa, ou o cliente dono do pedido ao cancelar um pedido aceite.
  select c.user_id into v_dono
  from public.companies c where c.id = old.empresa_id;

  v_cliente_cancela := old.estado = 'aceite' and new.estado = 'cancelado'
    and auth.uid() is not null and auth.uid() = old.cliente_id;

  if v_dono is distinct from auth.uid() and not v_cliente_cancela then
    raise exception 'Sem permissão para actualizar este pedido.' using errcode = '42501';
  end if;

  if new.id is distinct from old.id
     or new.numero_pedido is distinct from old.numero_pedido
     or new.produto_id is distinct from old.produto_id
     or new.empresa_id is distinct from old.empresa_id
     or new.cliente_id is distinct from old.cliente_id
     or new.nome_cliente is distinct from old.nome_cliente
     or new.telefone is distinct from old.telefone
     or new.quantidade is distinct from old.quantidade
     or new.modo_recebimento is distinct from old.modo_recebimento
     or new.endereco is distinct from old.endereco
     or new.bairro is distinct from old.bairro
     or new.ponto_referencia is distinct from old.ponto_referencia
     or new.preferencia_pagamento is distinct from old.preferencia_pagamento
     or new.observacoes is distinct from old.observacoes
     or new.subtotal is distinct from old.subtotal
     or new.taxa_entrega is distinct from old.taxa_entrega
     or new.total is distinct from old.total
     or new.criado_em is distinct from old.criado_em then
    raise exception 'Os dados e valores do pedido não podem ser alterados.' using errcode = '42501';
  end if;

  if not (
    (old.estado = 'enviado' and new.estado in ('aceite', 'recusado', 'cancelado'))
    or (old.estado = 'aceite' and new.estado in ('a_preparar', 'cancelado'))
    or (old.estado = 'a_preparar' and ((new.estado = 'a_caminho' and old.modo_recebimento = 'entrega') or (new.estado = 'pronto' and old.modo_recebimento = 'levantamento')))
    or (old.estado = 'a_caminho' and new.estado = 'entregue')
    or (old.estado = 'pronto' and new.estado = 'entregue')
  ) then
    raise exception 'Transição de estado inválida.' using errcode = '23514';
  end if;

  if old.estado = 'enviado' and new.estado = 'aceite' then
    update public.produtos
      set quantidade_stock = case
        when quantidade_stock is null then null
        else greatest(quantidade_stock - old.quantidade, 0)
      end,
      disponibilidade = case
        when quantidade_stock is not null and quantidade_stock <= old.quantidade then 'esgotado'
        else disponibilidade
      end
    where id = old.produto_id
      and disponibilidade <> 'por_encomenda'
      and (quantidade_stock is null or quantidade_stock >= old.quantidade);

    if not found and not exists (
      select 1 from public.produtos
      where id = old.produto_id and disponibilidade = 'por_encomenda'
    ) then
      raise exception 'Stock insuficiente para aceitar o pedido.' using errcode = '23514';
    end if;
  end if;

  if old.estado = 'aceite' and new.estado = 'cancelado' then
    update public.produtos
      set quantidade_stock = case
        when quantidade_stock is null then null
        else quantidade_stock + old.quantidade
      end,
      disponibilidade = case
        when disponibilidade = 'esgotado' then 'disponivel_hoje'
        else disponibilidade
      end
    where id = old.produto_id
      and disponibilidade <> 'por_encomenda';
  end if;

  new.actualizado_em := now();
  return new;
end;
$function$;

create or replace function public.cancelar_pedido_produto_cliente(p_pedido_id uuid)
 returns void
 language plpgsql
 security definer
 set search_path to ''
as $function$
begin
  if auth.uid() is null or not negomapa_private.is_account_active(auth.uid()) then
    raise exception 'Sessão inválida.' using errcode = '42501';
  end if;

  update public.pedidos_produto
     set estado = 'cancelado'
   where id = p_pedido_id
     and cliente_id = auth.uid()
     and estado = 'aceite';

  if not found then
    raise exception 'Só pode cancelar pedidos aceites.' using errcode = '23514';
  end if;
end;
$function$;

revoke execute on function public.cancelar_pedido_produto_cliente(uuid) from public, anon;
grant execute on function public.cancelar_pedido_produto_cliente(uuid) to authenticated;
