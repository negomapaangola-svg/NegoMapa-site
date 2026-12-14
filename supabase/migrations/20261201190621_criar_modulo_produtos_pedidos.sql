alter table public.produtos
  add column if not exists preco_promocional numeric,
  add column if not exists quantidade_stock integer,
  add column if not exists disponibilidade text not null default 'disponivel_hoje',
  add column if not exists faz_entrega boolean not null default false,
  add column if not exists custo_entrega numeric,
  add column if not exists tempo_entrega text,
  add column if not exists bairros_entrega text[] default '{}',
  add column if not exists permite_levantamento boolean not null default true,
  add column if not exists ponto_referencia text;

create table if not exists public.pedidos_produto (
  id uuid primary key default gen_random_uuid(),
  numero_pedido text not null unique default 'NP-' || to_char(now(), 'YYMMDD') || '-' || upper(substr(md5(random()::text), 1, 6)),
  produto_id uuid not null references public.produtos(id) on delete cascade,
  empresa_id uuid not null references public.companies(id) on delete cascade,
  cliente_id uuid references auth.users(id) on delete set null,
  nome_cliente text not null,
  telefone text not null,
  quantidade integer not null check (quantidade > 0),
  modo_recebimento text not null check (modo_recebimento in ('levantamento', 'entrega')),
  endereco text,
  bairro text,
  ponto_referencia text,
  preferencia_pagamento text not null default 'cash'
    check (preferencia_pagamento in ('multicaixa_express', 'tpa', 'cash', 'transferencia')),
  observacoes text,
  subtotal numeric not null default 0 check (subtotal >= 0),
  taxa_entrega numeric not null default 0 check (taxa_entrega >= 0),
  total numeric not null default 0 check (total >= 0),
  estado text not null default 'enviado'
    check (estado in ('enviado', 'aceite', 'a_preparar', 'a_caminho', 'pronto', 'entregue', 'recusado', 'cancelado')),
  criado_em timestamptz not null default now(),
  actualizado_em timestamptz not null default now()
);

create index if not exists pedidos_produto_empresa_estado_idx
  on public.pedidos_produto (empresa_id, estado, criado_em desc);

create index if not exists pedidos_produto_cliente_idx
  on public.pedidos_produto (cliente_id, criado_em desc);

create index if not exists produtos_publicos_idx
  on public.produtos (estado_aprovacao, disponibilidade, provincia);

alter table public.pedidos_produto enable row level security;

create policy "clientes podem criar pedidos"
  on public.pedidos_produto
  for insert
  to anon, authenticated
  with check (
    exists (
      select 1
      from public.produtos p
      join public.companies c on c.id = p.company_id
      where p.id = produto_id
        and c.id = empresa_id
        and p.estado_aprovacao = 'aprovado'
        and c.estado = 'aprovado'
    )
  );

create policy "cliente ve os proprios pedidos"
  on public.pedidos_produto
  for select
  to authenticated
  using (cliente_id = auth.uid());

create policy "empresa ve pedidos dos seus produtos"
  on public.pedidos_produto
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.companies c
      where c.id = empresa_id
        and c.user_id = auth.uid()
    )
  );

create policy "empresa atualiza pedidos dos seus produtos"
  on public.pedidos_produto
  for update
  to authenticated
  using (
    exists (
      select 1
      from public.companies c
      where c.id = empresa_id
        and c.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1
      from public.companies c
      where c.id = empresa_id
        and c.user_id = auth.uid()
    )
  );

create policy "administradores gerem todos os pedidos"
  on public.pedidos_produto
  for all
  to authenticated
  using (
    exists (select 1 from public.admin_users a where a.user_id = auth.uid())
  )
  with check (
    exists (select 1 from public.admin_users a where a.user_id = auth.uid())
  );