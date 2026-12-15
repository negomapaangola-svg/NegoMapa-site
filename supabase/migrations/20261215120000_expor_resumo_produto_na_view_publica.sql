-- Acrescenta o resumo comercial à projecção pública sem expor localização exacta.
-- Requer as migrações de segurança de produtos_publicos (PR #77).

begin;

-- O owner da view interna recebe apenas a nova coluna necessária.
grant select (resumo) on table public.produtos to negomapa_public_view_owner;

create or replace view negomapa_private.v_produtos_publicos
with (security_barrier = true, security_invoker = false)
as
select
  p.id,
  p.categoria_id,
  p.titulo,
  p.slug,
  p.descricao,
  p.preco,
  p.preco_tipo,
  p.estado_produto,
  p.entrega,
  p.provincia,
  p.municipio,
  p.criado_em,
  p.preco_promocional,
  p.quantidade_stock,
  p.disponibilidade,
  p.faz_entrega,
  p.custo_entrega,
  p.tempo_entrega,
  p.bairros_entrega,
  p.permite_levantamento,
  p.company_id,
  c.name as empresa_nome,
  c.bairro as empresa_bairro,
  c.whatsapp as empresa_whatsapp,
  c.horario_atendimento,
  p.resumo
from public.produtos p
join public.companies c on c.id = p.company_id;

create or replace view public.produtos_publicos
with (security_invoker = true)
as
select
  id,
  categoria_id,
  titulo,
  slug,
  descricao,
  preco,
  preco_tipo,
  estado_produto,
  entrega,
  provincia,
  municipio,
  criado_em,
  preco_promocional,
  quantidade_stock,
  disponibilidade,
  faz_entrega,
  custo_entrega,
  tempo_entrega,
  bairros_entrega,
  permite_levantamento,
  company_id,
  empresa_nome,
  empresa_bairro,
  empresa_whatsapp,
  horario_atendimento,
  resumo
from negomapa_private.v_produtos_publicos;

grant usage on schema negomapa_private to anon, authenticated, service_role;
grant select on table negomapa_private.v_produtos_publicos to anon, authenticated, service_role;
grant select on table public.produtos_publicos to anon, authenticated, service_role;

commit;
