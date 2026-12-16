-- Correcção de segurança da view pública de produtos.
-- Mantém a view interna e o papel proprietário existentes sem os redefinir.
-- A remoção de colunas exige DROP/CREATE; não usar CASCADE.
-- Preparado para revisão e staging. NÃO APLICAR EM PRODUÇÃO sem autorização.

BEGIN;

-- 1. Pré-teste: confirmar a arquitectura interna antes de tocar na view pública.
DO $preflight$
DECLARE
  v_owner_oid oid;
  v_private_oid oid;
  v_public_oid oid;
  v_columns integer;
BEGIN
  SELECT oid INTO v_owner_oid
  FROM pg_catalog.pg_roles
  WHERE rolname = 'negomapa_public_view_owner';

  IF v_owner_oid IS NULL THEN
    RAISE EXCEPTION 'Papel negomapa_public_view_owner inexistente';
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_catalog.pg_roles
    WHERE oid = v_owner_oid
      AND (rolcanlogin OR rolsuper OR rolbypassrls OR rolinherit
           OR rolcreatedb OR rolcreaterole OR rolreplication)
  ) THEN
    RAISE EXCEPTION 'Papel negomapa_public_view_owner tem atributos inesperados';
  END IF;

  v_private_oid := to_regclass('negomapa_private.v_produtos_publicos');
  IF v_private_oid IS NULL THEN
    RAISE EXCEPTION 'View interna negomapa_private.v_produtos_publicos inexistente';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_class c
    WHERE c.oid = v_private_oid
      AND c.relkind = 'v'
      AND pg_catalog.pg_get_userbyid(c.relowner) = 'negomapa_public_view_owner'
      AND c.reloptions @> ARRAY['security_barrier=true']
      AND c.reloptions @> ARRAY['security_invoker=false']
  ) THEN
    RAISE EXCEPTION 'Owner/opções da view interna não correspondem à arquitectura esperada';
  END IF;

  SELECT count(*) INTO v_columns
  FROM pg_catalog.pg_attribute
  WHERE attrelid = v_private_oid
    AND attnum > 0
    AND NOT attisdropped;

  IF v_columns <> 12 THEN
    RAISE EXCEPTION 'A view interna devia ter 12 colunas; encontrou %', v_columns;
  END IF;

  IF NOT has_schema_privilege('anon', 'negomapa_private', 'USAGE')
     OR NOT has_schema_privilege('authenticated', 'negomapa_private', 'USAGE')
     OR NOT has_table_privilege('anon', v_private_oid, 'SELECT')
     OR NOT has_table_privilege('authenticated', v_private_oid, 'SELECT') THEN
    RAISE EXCEPTION 'Faltam USAGE/SELECT para os papéis API na view interna';
  END IF;

  v_public_oid := to_regclass('public.produtos_publicos');
  IF v_public_oid IS NULL OR NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_class
    WHERE oid = v_public_oid AND relkind = 'v'
  ) THEN
    RAISE EXCEPTION 'View pública public.produtos_publicos inexistente ou não é view';
  END IF;
END
$preflight$;

-- 2. A view pública actual tem 28 colunas e a nova projecção tem 12.
-- CREATE OR REPLACE não permite remover colunas; DROP sem CASCADE falha
-- deliberadamente se houver dependências registadas no catálogo.
REVOKE ALL PRIVILEGES ON TABLE public.produtos_publicos
  FROM PUBLIC, anon, authenticated, service_role;

DROP VIEW public.produtos_publicos;

CREATE VIEW public.produtos_publicos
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
  criado_em
FROM negomapa_private.v_produtos_publicos;

-- CREATE VIEW herda os default privileges configurados para postgres no schema public.
-- Revogar tudo na view nova antes de voltar a conceder apenas SELECT.
REVOKE ALL PRIVILEGES ON TABLE public.produtos_publicos
  FROM PUBLIC, anon, authenticated, service_role;

-- 3. Manter leitura pública apenas na view, sem acrescentar grants às tabelas.
GRANT SELECT ON TABLE public.produtos_publicos
  TO anon, authenticated, service_role;

-- 4. Validação final fail-closed.
DO $validation$
DECLARE
  v_public_oid oid;
  v_columns integer;
  v_expected text[] := ARRAY[
    'id', 'categoria_id', 'titulo', 'slug', 'descricao', 'preco',
    'preco_tipo', 'estado_produto', 'entrega', 'provincia',
    'municipio', 'criado_em'
  ];
  v_actual text[];
BEGIN
  v_public_oid := to_regclass('public.produtos_publicos');

  IF v_public_oid IS NULL OR NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_class
    WHERE oid = v_public_oid
      AND relkind = 'v'
      AND reloptions @> ARRAY['security_invoker=true']
  ) THEN
    RAISE EXCEPTION 'A view pública não ficou SECURITY INVOKER';
  END IF;

  SELECT count(*), array_agg(attname::text ORDER BY attnum)
    INTO v_columns, v_actual
  FROM pg_catalog.pg_attribute
  WHERE attrelid = v_public_oid
    AND attnum > 0
    AND NOT attisdropped;

  IF v_columns <> 12 OR v_actual IS DISTINCT FROM v_expected THEN
    RAISE EXCEPTION 'Projecção pública inesperada: % colunas; nomes=%', v_columns, v_actual;
  END IF;

  IF NOT has_table_privilege('anon', v_public_oid, 'SELECT')
     OR NOT has_table_privilege('authenticated', v_public_oid, 'SELECT')
     OR NOT has_table_privilege('service_role', v_public_oid, 'SELECT') THEN
    RAISE EXCEPTION 'Falta SELECT na view pública para um dos papéis esperados';
  END IF;

  IF has_table_privilege('anon', v_public_oid, 'INSERT')
     OR has_table_privilege('authenticated', v_public_oid, 'UPDATE')
     OR has_table_privilege('service_role', v_public_oid, 'DELETE') THEN
    RAISE EXCEPTION 'Foi detectado privilégio de escrita na view pública';
  END IF;

  IF NOT has_table_privilege('anon', 'negomapa_private.v_produtos_publicos', 'SELECT')
     OR NOT has_table_privilege('authenticated', 'negomapa_private.v_produtos_publicos', 'SELECT') THEN
    RAISE EXCEPTION 'O acesso de leitura à view interna deixou de estar disponível';
  END IF;
END
$validation$;

COMMIT;

-- Teste de staging (não incluído nesta migração):
-- Como anon, consultar os slugs de fixtures já existentes para:
-- (a) produto aprovado de conta activa; (b) produto aprovado de conta inactiva.
-- Esperado: (a) visível; (b) não visível. Não criar nem alterar dados nesta migração.
