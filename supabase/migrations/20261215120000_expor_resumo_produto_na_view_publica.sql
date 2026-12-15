-- Acrescenta o resumo comercial à projecção pública sem expor localização exacta.
-- Requer as migrações de segurança de produtos_publicos (PR #77).

begin;

-- Pré-condições explícitas: esta migração depende das duas migrações
-- de segurança da PR #77, já validadas e aplicadas antes desta.
do $preflight$
declare
  v_owner oid;
  v_private oid := to_regclass('negomapa_private.v_produtos_publicos');
  v_public oid := to_regclass('public.produtos_publicos');
  v_private_cols integer;
  v_public_cols integer;
begin
  select oid into v_owner from pg_catalog.pg_roles
  where rolname = 'negomapa_public_view_owner';

  if v_owner is null or v_private is null or v_public is null then
    raise exception 'Dependência em falta: aplicar primeiro a PR #77 (role e views seguras).';
  end if;

  if exists (
    select 1 from pg_catalog.pg_roles
    where oid = v_owner
      and (rolcanlogin or rolsuper or rolbypassrls or rolinherit
           or rolcreatedb or rolcreaterole or rolreplication)
  ) then
    raise exception 'O papel proprietário da view tem atributos inesperados.';
  end if;

  if not exists (
    select 1 from pg_catalog.pg_class
    where oid = v_private and relkind = 'v'
      and pg_catalog.pg_get_userbyid(relowner) = 'negomapa_public_view_owner'
      and reloptions @> array['security_barrier=true']
      and reloptions @> array['security_invoker=false']
  ) or not exists (
    select 1 from pg_catalog.pg_class
    where oid = v_public and relkind = 'v'
      and reloptions @> array['security_invoker=true']
  ) then
    raise exception 'As views não correspondem à arquitectura segura da PR #77.';
  end if;

  select count(*) into v_private_cols from pg_catalog.pg_attribute
  where attrelid = v_private and attnum > 0 and not attisdropped;
  select count(*) into v_public_cols from pg_catalog.pg_attribute
  where attrelid = v_public and attnum > 0 and not attisdropped;

  if v_private_cols <> 25 or v_public_cols <> 25 then
    raise exception 'Esperadas 25 colunas nas views da PR #77; interna=%, pública=%',
      v_private_cols, v_public_cols;
  end if;
end
$preflight$;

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
