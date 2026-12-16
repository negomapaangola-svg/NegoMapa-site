-- Esquema isolado que reproduz as dependências mínimas das migrações #77.
-- Executado apenas num PostgreSQL descartável do GitHub Actions.

DO $roles$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN CREATE ROLE service_role NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'negomapa_public_view_owner') THEN
    CREATE ROLE negomapa_public_view_owner NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS;
  END IF;
END
$roles$;

CREATE SCHEMA IF NOT EXISTS negomapa_private;
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role, negomapa_public_view_owner;
GRANT USAGE ON SCHEMA negomapa_private TO anon, authenticated, service_role;

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY,
  is_active boolean NOT NULL DEFAULT true
);

CREATE TABLE public.companies (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES public.profiles(id),
  name text NOT NULL,
  is_approved boolean NOT NULL,
  estado text NOT NULL,
  bairro text,
  whatsapp text,
  horario_atendimento text,
  rua text,
  referencia_localizacao text
);

CREATE TABLE public.produtos (
  id uuid PRIMARY KEY,
  categoria_id uuid NOT NULL,
  titulo text NOT NULL,
  slug text NOT NULL UNIQUE,
  descricao text,
  preco numeric NOT NULL,
  preco_tipo text NOT NULL,
  estado_produto text NOT NULL,
  entrega text NOT NULL,
  provincia text NOT NULL,
  municipio text,
  criado_em timestamptz NOT NULL DEFAULT now(),
  preco_promocional numeric,
  quantidade_stock integer,
  disponibilidade text NOT NULL,
  faz_entrega boolean NOT NULL DEFAULT false,
  custo_entrega numeric,
  tempo_entrega text,
  bairros_entrega text[],
  permite_levantamento boolean NOT NULL DEFAULT false,
  company_id uuid NOT NULL REFERENCES public.companies(id),
  estado_aprovacao text NOT NULL,
  ponto_referencia text
);

ALTER TABLE public.produtos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;

-- Os 12 campos da primeira versão já tinham privilégios mínimos no estado anterior.
GRANT SELECT (
  id, categoria_id, titulo, slug, descricao, preco, preco_tipo,
  estado_produto, entrega, provincia, municipio, criado_em
) ON public.produtos TO negomapa_public_view_owner;

CREATE POLICY negomapa_public_view_owner_select
  ON public.produtos FOR SELECT TO negomapa_public_view_owner USING (true);
CREATE POLICY negomapa_public_view_owner_select
  ON public.companies FOR SELECT TO negomapa_public_view_owner USING (true);

CREATE OR REPLACE FUNCTION negomapa_private.is_account_active(p_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT COALESCE(
    (SELECT p.is_active FROM public.profiles AS p WHERE p.id = p_user_id),
    false
  );
$function$;

CREATE VIEW negomapa_private.v_produtos_publicos
WITH (security_barrier = true, security_invoker = false)
AS
SELECT
  id, categoria_id, titulo, slug, descricao, preco, preco_tipo,
  estado_produto, entrega, provincia, municipio, criado_em
FROM public.produtos;

ALTER VIEW negomapa_private.v_produtos_publicos OWNER TO negomapa_public_view_owner;
GRANT SELECT ON negomapa_private.v_produtos_publicos TO anon, authenticated;

-- Simula a view antiga (28 colunas) com dados de localização privados.
CREATE VIEW public.produtos_publicos
WITH (security_invoker = true)
AS
SELECT
  id, categoria_id, titulo, slug, descricao, preco, preco_tipo,
  estado_produto, entrega, provincia, municipio, criado_em,
  NULL::numeric AS preco_promocional,
  NULL::integer AS quantidade_stock,
  NULL::text AS disponibilidade,
  NULL::boolean AS faz_entrega,
  NULL::numeric AS custo_entrega,
  NULL::text AS tempo_entrega,
  NULL::text[] AS bairros_entrega,
  NULL::boolean AS permite_levantamento,
  NULL::uuid AS company_id,
  NULL::text AS empresa_nome,
  NULL::text AS empresa_bairro,
  NULL::text AS empresa_whatsapp,
  NULL::text AS horario_atendimento,
  NULL::text AS rua,
  NULL::text AS referencia_localizacao,
  NULL::text AS ponto_referencia
FROM negomapa_private.v_produtos_publicos;

GRANT SELECT ON public.produtos_publicos TO anon, authenticated, service_role;
