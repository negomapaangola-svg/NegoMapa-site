-- Segunda versão da correcção de produtos_publicos.
-- Acrescenta apenas campos operacionais/comerciais à view interna.
-- Nunca expõe rua, referencia_localizacao ou ponto_referencia.
-- Preparação para revisão/staging. NÃO APLICAR EM PRODUÇÃO sem autorização.

BEGIN;

-- 1. Pré-teste fail-closed: arquitectura, RLS e políticas dedicadas ao owner.
DO $preflight$
DECLARE
  v_owner oid;
  v_products oid := 'public.produtos'::regclass;
  v_companies oid := 'public.companies'::regclass;
  v_private oid := to_regclass('negomapa_private.v_produtos_publicos');
  v_public oid := to_regclass('public.produtos_publicos');
BEGIN
  SELECT oid INTO v_owner
  FROM pg_catalog.pg_roles
  WHERE rolname = 'negomapa_public_view_owner';

  IF v_owner IS NULL
     OR EXISTS (
       SELECT 1 FROM pg_catalog.pg_roles
       WHERE oid = v_owner
         AND (rolcanlogin OR rolsuper OR rolbypassrls OR rolinherit
              OR rolcreatedb OR rolcreaterole OR rolreplication)
     ) THEN
    RAISE EXCEPTION 'Papel negomapa_public_view_owner ausente ou com atributos inseguros';
  END IF;

  IF v_private IS NULL OR NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_class
    WHERE oid = v_private AND relkind = 'v'
      AND pg_catalog.pg_get_userbyid(relowner) = 'negomapa_public_view_owner'
      AND reloptions @> ARRAY['security_barrier=true']
      AND reloptions @> ARRAY['security_invoker=false']
  ) THEN
    RAISE EXCEPTION 'View interna, owner ou opções inesperadas';
  END IF;

  IF v_public IS NULL OR NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_class
    WHERE oid = v_public AND relkind = 'v'
      AND reloptions @> ARRAY['security_invoker=true']
  ) THEN
    RAISE EXCEPTION 'A view pública tem de existir e ser SECURITY INVOKER';
  END IF;

  IF NOT (SELECT relrowsecurity FROM pg_catalog.pg_class WHERE oid = v_products)
     OR NOT (SELECT relrowsecurity FROM pg_catalog.pg_class WHERE oid = v_companies) THEN
    RAISE EXCEPTION 'RLS tem de estar activo em produtos e companies';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_policies
    WHERE schemaname = 'public' AND tablename = 'produtos'
      AND policyname = 'negomapa_public_view_owner_select'
      AND cmd = 'SELECT'
      AND 'negomapa_public_view_owner' = ANY (roles::text[])
  ) OR NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_policies
    WHERE schemaname = 'public' AND tablename = 'companies'
      AND policyname = 'negomapa_public_view_owner_select'
      AND cmd = 'SELECT'
      AND 'negomapa_public_view_owner' = ANY (roles::text[])
  ) THEN
    RAISE EXCEPTION 'Faltam políticas SELECT dedicadas ao owner em produtos/companies';
  END IF;

  IF NOT has_schema_privilege('negomapa_public_view_owner', 'public', 'USAGE') THEN
    RAISE EXCEPTION 'O owner da view não tem USAGE no schema public';
  END IF;
END
$preflight$;

-- 2. Reforçar as políticas RLS dedicadas ao owner da view.
-- A existência de uma policy com o nome esperado não é suficiente:
-- a empresa tem de estar aprovada no booleano E no estado operacional.
DROP POLICY IF EXISTS negomapa_public_view_owner_select ON public.produtos;
CREATE POLICY negomapa_public_view_owner_select
  ON public.produtos
  FOR SELECT
  TO negomapa_public_view_owner
  USING (
    estado_aprovacao = 'aprovado'
    AND EXISTS (
      SELECT 1
      FROM public.companies AS c
      WHERE c.id = produtos.company_id
        AND c.is_approved IS TRUE
        AND c.estado = 'aprovado'
        AND negomapa_private.is_account_active(c.user_id)
    )
  );

DROP POLICY IF EXISTS negomapa_public_view_owner_select ON public.companies;
CREATE POLICY negomapa_public_view_owner_select
  ON public.companies
  FOR SELECT
  TO negomapa_public_view_owner
  USING (
    is_approved IS TRUE
    AND estado = 'aprovado'
    AND negomapa_private.is_account_active(user_id)
  );

-- 3. Privilégios mínimos para a view interna e para avaliação das policies RLS.
-- Não concede SELECT geral nas tabelas nem qualquer privilégio a anon.
GRANT USAGE ON SCHEMA negomapa_private TO negomapa_public_view_owner;
GRANT EXECUTE ON FUNCTION negomapa_private.is_account_active(uuid)
  TO negomapa_public_view_owner;
GRANT SELECT (
  preco_promocional,
  quantidade_stock,
  disponibilidade,
  faz_entrega,
  custo_entrega,
  tempo_entrega,
  bairros_entrega,
  permite_levantamento,
  company_id
) ON TABLE public.produtos TO negomapa_public_view_owner;

GRANT SELECT (
  id,
  user_id,
  name,
  bairro,
  whatsapp,
  horario_atendimento,
  is_approved,
  estado
) ON TABLE public.companies TO negomapa_public_view_owner;

-- Colunas usadas apenas pelas expressões RLS, não projectadas na view.
GRANT SELECT (estado_aprovacao)
  ON TABLE public.produtos TO negomapa_public_view_owner;

-- 4. Acrescentar as 13 colunas no fim, preservando as 12 colunas existentes.
-- A view pertence ao papel restrito; actualizar sob esse papel e remover CREATE no fim.
-- O membro postgres tem associação administrativa, mas SET está desactivado.
-- Activar SET apenas durante a alteração da view e restaurar a opção original.
GRANT negomapa_public_view_owner TO postgres WITH SET TRUE;
GRANT CREATE ON SCHEMA negomapa_private TO negomapa_public_view_owner;
SET ROLE negomapa_public_view_owner;

-- A RLS é aplicada ao papel owner nas duas tabelas-base.
CREATE OR REPLACE VIEW negomapa_private.v_produtos_publicos
WITH (security_barrier = true, security_invoker = false)
AS
SELECT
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
  c.name AS empresa_nome,
  c.bairro AS empresa_bairro,
  c.whatsapp AS empresa_whatsapp,
  c.horario_atendimento
FROM public.produtos AS p
JOIN public.companies AS c
  ON c.id = p.company_id;

RESET ROLE;
GRANT negomapa_public_view_owner TO postgres WITH SET FALSE;
REVOKE CREATE ON SCHEMA negomapa_private FROM negomapa_public_view_owner;

-- SECURITY INVOKER na view pública exige acesso do chamador à view interna.
GRANT USAGE ON SCHEMA negomapa_private TO anon, authenticated, service_role;
GRANT SELECT ON TABLE negomapa_private.v_produtos_publicos
  TO anon, authenticated, service_role;

-- 5. A view pública continua SECURITY INVOKER e apenas projecta a view interna.
CREATE OR REPLACE VIEW public.produtos_publicos
WITH (security_invoker = true)
AS
SELECT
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
  horario_atendimento
FROM negomapa_private.v_produtos_publicos;

GRANT SELECT ON TABLE public.produtos_publicos
  TO anon, authenticated, service_role;

-- 6. Validação final: nomes/ordem, owner grants, RLS e ausência de campos privados.
DO $validation$
DECLARE
  v_private oid := 'negomapa_private.v_produtos_publicos'::regclass;
  v_public oid := 'public.produtos_publicos'::regclass;
  v_expected text[] := ARRAY[
    'id', 'categoria_id', 'titulo', 'slug', 'descricao', 'preco',
    'preco_tipo', 'estado_produto', 'entrega', 'provincia',
    'municipio', 'criado_em', 'preco_promocional', 'quantidade_stock',
    'disponibilidade', 'faz_entrega', 'custo_entrega', 'tempo_entrega',
    'bairros_entrega', 'permite_levantamento', 'company_id',
    'empresa_nome', 'empresa_bairro', 'empresa_whatsapp',
    'horario_atendimento'
  ];
  v_private_cols text[];
  v_public_cols text[];
BEGIN
  SELECT array_agg(attname::text ORDER BY attnum)
    INTO v_private_cols
  FROM pg_catalog.pg_attribute
  WHERE attrelid = v_private AND attnum > 0 AND NOT attisdropped;

  SELECT array_agg(attname::text ORDER BY attnum)
    INTO v_public_cols
  FROM pg_catalog.pg_attribute
  WHERE attrelid = v_public AND attnum > 0 AND NOT attisdropped;

  IF v_private_cols IS DISTINCT FROM v_expected
     OR v_public_cols IS DISTINCT FROM v_expected THEN
    RAISE EXCEPTION 'Projecção inesperada; interna=%; pública=%',
      v_private_cols, v_public_cols;
  END IF;

  IF EXISTS (
    SELECT 1 FROM unnest(v_public_cols) AS col
    WHERE col IN ('rua', 'referencia_localizacao', 'ponto_referencia')
  ) THEN
    RAISE EXCEPTION 'Campo privado de localização foi exposto';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_policies
    WHERE schemaname = 'public' AND tablename = 'produtos'
      AND policyname = 'negomapa_public_view_owner_select'
      AND cmd = 'SELECT'
      AND 'negomapa_public_view_owner' = ANY (roles::text[])
      AND qual LIKE '%estado_aprovacao%'
      AND qual LIKE '%estado%'
      AND qual LIKE '%aprovado%'
  ) OR NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_policies
    WHERE schemaname = 'public' AND tablename = 'companies'
      AND policyname = 'negomapa_public_view_owner_select'
      AND cmd = 'SELECT'
      AND 'negomapa_public_view_owner' = ANY (roles::text[])
      AND qual LIKE '%is_approved%'
      AND qual LIKE '%estado%'
      AND qual LIKE '%aprovado%'
  ) THEN
    RAISE EXCEPTION 'As políticas RLS do owner não exigem aprovação operacional completa';
  END IF;

    IF NOT has_column_privilege('negomapa_public_view_owner', 'public.produtos', 'preco_promocional', 'SELECT')
     OR NOT has_column_privilege('negomapa_public_view_owner', 'public.produtos', 'quantidade_stock', 'SELECT')
     OR NOT has_column_privilege('negomapa_public_view_owner', 'public.produtos', 'disponibilidade', 'SELECT')
     OR NOT has_column_privilege('negomapa_public_view_owner', 'public.produtos', 'faz_entrega', 'SELECT')
     OR NOT has_column_privilege('negomapa_public_view_owner', 'public.produtos', 'custo_entrega', 'SELECT')
     OR NOT has_column_privilege('negomapa_public_view_owner', 'public.produtos', 'tempo_entrega', 'SELECT')
     OR NOT has_column_privilege('negomapa_public_view_owner', 'public.produtos', 'bairros_entrega', 'SELECT')
     OR NOT has_column_privilege('negomapa_public_view_owner', 'public.produtos', 'permite_levantamento', 'SELECT')
     OR NOT has_column_privilege('negomapa_public_view_owner', 'public.companies', 'id', 'SELECT')
     OR NOT has_column_privilege('negomapa_public_view_owner', 'public.companies', 'user_id', 'SELECT')
     OR NOT has_column_privilege('negomapa_public_view_owner', 'public.produtos', 'estado_aprovacao', 'SELECT')
     OR NOT has_column_privilege('negomapa_public_view_owner', 'public.companies', 'name', 'SELECT')
     OR NOT has_column_privilege('negomapa_public_view_owner', 'public.companies', 'bairro', 'SELECT')
     OR NOT has_column_privilege('negomapa_public_view_owner', 'public.companies', 'whatsapp', 'SELECT')
     OR NOT has_column_privilege('negomapa_public_view_owner', 'public.companies', 'horario_atendimento', 'SELECT')
     OR NOT has_column_privilege('negomapa_public_view_owner', 'public.companies', 'is_approved', 'SELECT')
     OR NOT has_column_privilege('negomapa_public_view_owner', 'public.companies', 'estado', 'SELECT')
     OR NOT has_schema_privilege('negomapa_public_view_owner', 'negomapa_private', 'USAGE')
     OR NOT has_function_privilege('negomapa_public_view_owner', 'negomapa_private.is_account_active(uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'Faltam privilégios de coluna ao owner da view interna';
  END IF;

  IF NOT has_table_privilege('anon', v_public, 'SELECT')
     OR NOT has_table_privilege('authenticated', v_public, 'SELECT')
     OR NOT has_table_privilege('service_role', v_public, 'SELECT') THEN
    RAISE EXCEPTION 'Falta SELECT na view pública';
  END IF;
END
$validation$;

COMMIT;

-- Intencionalmente ausentes da projecção pública:
-- public.companies.rua, public.companies.referencia_localizacao,
-- public.produtos.ponto_referencia.
