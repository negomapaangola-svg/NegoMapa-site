-- Pedidos de serviços publicados por empresas.
create table if not exists public.pedidos_servico_empresa (
  id uuid primary key default gen_random_uuid(),
  servico_id uuid not null references public.servicos(id) on delete cascade,
  empresa_id uuid not null references public.companies(id) on delete cascade,
  cliente_id uuid not null references auth.users(id) on delete cascade,
  titulo text not null check (char_length(titulo) between 3 and 200),
  descricao text not null check (char_length(descricao) between 10 and 2000),
  provincia text not null,
  data_preferida date,
  orcamento numeric check (orcamento is null or orcamento >= 0),
  contacto text not null check (char_length(contacto) between 3 and 120),
  estado text not null default 'novo' check (estado in ('novo','em_analise','aceite','recusado','concluido','cancelado')),
  criada_em timestamptz not null default now(),
  actualizado_em timestamptz not null default now()
);
create index if not exists pedidos_servico_empresa_empresa_idx on public.pedidos_servico_empresa (empresa_id, estado, criada_em desc);
create index if not exists pedidos_servico_empresa_cliente_idx on public.pedidos_servico_empresa (cliente_id, criada_em desc);
alter table public.pedidos_servico_empresa enable row level security;
drop policy if exists "cliente cria pedido para servico de empresa" on public.pedidos_servico_empresa;
create policy "cliente cria pedido para servico de empresa" on public.pedidos_servico_empresa
for insert to authenticated with check (
  cliente_id = auth.uid()
  and exists (
    select 1 from public.servicos s
    join public.companies c on c.id = s.company_id
    join public.profiles p on p.id = auth.uid()
    where s.id = servico_id and s.company_id = empresa_id
      and s.estado = 'aprovado' and c.is_approved = true
      and c.estado = 'aprovado' and p.is_active = true and p.account_type = 'cliente'
  )
);
drop policy if exists "cliente consulta os seus pedidos de servico empresa" on public.pedidos_servico_empresa;
create policy "cliente consulta os seus pedidos de servico empresa" on public.pedidos_servico_empresa
for select to authenticated using (cliente_id = auth.uid());
drop policy if exists "empresa consulta pedidos dos seus servicos" on public.pedidos_servico_empresa;
create policy "empresa consulta pedidos dos seus servicos" on public.pedidos_servico_empresa
for select to authenticated using (
  exists (select 1 from public.companies c where c.id = empresa_id and c.user_id = auth.uid())
);
drop policy if exists "empresa actualiza pedidos dos seus servicos" on public.pedidos_servico_empresa;
create policy "empresa actualiza pedidos dos seus servicos" on public.pedidos_servico_empresa
for update to authenticated
using (exists (select 1 from public.companies c where c.id = empresa_id and c.user_id = auth.uid()))
with check (exists (select 1 from public.companies c where c.id = empresa_id and c.user_id = auth.uid()));
