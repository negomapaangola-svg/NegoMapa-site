-- Fluxo seguro de pedidos de produto: preço/stock calculados no servidor e estados controlados.
begin;

alter table public.produtos
  add column if not exists resumo text,
  add constraint produtos_resumo_limite check (resumo is null or char_length(btrim(resumo)) <= 180);

-- Apenas clientes autenticados podem criar e consultar os seus pedidos.
drop policy if exists "clientes podem criar pedidos" on public.pedidos_produto;
drop policy if exists "cliente ve os proprios pedidos" on public.pedidos_produto;
drop policy if exists "empresa ve pedidos dos seus produtos" on public.pedidos_produto;
drop policy if exists "empresa atualiza pedidos dos seus produtos" on public.pedidos_produto;

create policy pedidos_produto_cliente_insert
  on public.pedidos_produto for insert to authenticated
  with check (
    cliente_id = (select auth.uid())
    and exists (
      select 1 from public.profiles pf
      where pf.id = (select auth.uid())
        and pf.account_type = 'cliente'
        and pf.is_active is true
    )
  );

create policy pedidos_produto_cliente_select
  on public.pedidos_produto for select to authenticated
  using (cliente_id = (select auth.uid()));

create policy pedidos_produto_empresa_select
  on public.pedidos_produto for select to authenticated
  using (exists (
    select 1 from public.companies c
    where c.id = empresa_id and c.user_id = (select auth.uid())
  ));

create policy pedidos_produto_empresa_update
  on public.pedidos_produto for update to authenticated
  using (exists (
    select 1 from public.companies c
    where c.id = empresa_id and c.user_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.companies c
    where c.id = empresa_id and c.user_id = (select auth.uid())
  ));

revoke insert, update, delete on public.pedidos_produto from anon;
revoke all on public.pedidos_produto from public;
grant select, insert, update on public.pedidos_produto to authenticated;

create or replace function public.proteger_pedido_produto()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_produto record;
  v_preco numeric;
  v_taxa numeric := 0;
  v_estado_conta text;
  v_dono uuid;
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

  -- Só o proprietário da empresa pode alterar o estado. Os restantes dados são imutáveis.
  select c.user_id into v_dono
  from public.companies c where c.id = old.empresa_id;

  if v_dono is distinct from auth.uid() then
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
$$;

drop trigger if exists trg_proteger_pedido_produto on public.pedidos_produto;
create trigger trg_proteger_pedido_produto
before insert or update on public.pedidos_produto
for each row execute function public.proteger_pedido_produto();

revoke all on function public.proteger_pedido_produto() from public, anon, authenticated;

-- A morada exacta da loja só é revelada ao cliente do pedido (ou à empresa)
-- depois de um pedido de levantamento ser aceite.
create or replace function public.obter_localizacao_levantamento_pedido(p_pedido_id uuid)
returns table (
  empresa_nome text,
  rua text,
  bairro text,
  municipio text,
  provincia text,
  referencia text,
  horario_atendimento text
)
language plpgsql
security definer
set search_path = ''
as $location$
begin
  if auth.uid() is null then
    raise exception 'É necessário iniciar sessão.' using errcode = '42501';
  end if;

  return query
  select c.name, c.rua, c.bairro, p.municipio, p.provincia,
         c.referencia_localizacao, c.horario_atendimento
  from public.pedidos_produto o
  join public.produtos p on p.id = o.produto_id
  join public.companies c on c.id = o.empresa_id
  where o.id = p_pedido_id
    and o.modo_recebimento = 'levantamento'
    and o.estado in ('aceite', 'a_preparar', 'pronto', 'entregue')
    and (o.cliente_id = auth.uid() or c.user_id = auth.uid())
    and p.estado_aprovacao = 'aprovado'
    and c.is_approved is true
    and c.estado = 'aprovado';

  if not found then
    raise exception 'A localização exacta só fica disponível após a aceitação de um pedido de levantamento.' using errcode = '42501';
  end if;
end;
$location$;

revoke all on function public.obter_localizacao_levantamento_pedido(uuid) from public, anon;
grant execute on function public.obter_localizacao_levantamento_pedido(uuid) to authenticated;

-- Activar notificações em tempo real para o acompanhamento do cliente.
do $body$
begin
  if not exists (
    select 1 from pg_catalog.pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'pedidos_produto'
  ) then
    alter publication supabase_realtime add table public.pedidos_produto;
  end if;
end
$body$;

commit;
