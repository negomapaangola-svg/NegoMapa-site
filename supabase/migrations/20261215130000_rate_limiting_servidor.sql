-- Fase 2: rate limiting atomico para pedidos originados no servidor.
-- As chaves dos identificadores são guardadas como HMAC-SHA-256 com segredo exclusivo do servidor.
CREATE SCHEMA IF NOT EXISTS private;
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

CREATE TABLE IF NOT EXISTS private.rate_limit_buckets (
  scope text NOT NULL CHECK (length(scope) BETWEEN 1 AND 80),
  identifier_hash text NOT NULL CHECK (identifier_hash ~ '^[0-9a-f]{64}$'),
  window_started_at timestamptz NOT NULL,
  request_count integer NOT NULL CHECK (request_count >= 1),
  blocked_until timestamptz,
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (scope, identifier_hash)
);

CREATE INDEX IF NOT EXISTS rate_limit_buckets_updated_at_idx
  ON private.rate_limit_buckets (updated_at);

ALTER TABLE private.rate_limit_buckets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE private.rate_limit_buckets FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA private TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE private.rate_limit_buckets TO service_role;

CREATE OR REPLACE FUNCTION public.consumir_limite_pedido(
  p_scope text,
  p_identifier text,
  p_hash_secret text,
  p_limit integer,
  p_window_seconds integer,
  p_block_seconds integer DEFAULT 60
)
RETURNS TABLE (
  allowed boolean,
  remaining integer,
  retry_after_seconds integer
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, private, extensions
AS $function$
DECLARE
  v_hash text;
  v_now timestamptz := clock_timestamp();
  v_window_started timestamptz;
  v_count integer;
  v_blocked_until timestamptz;
BEGIN
  IF p_scope IS NULL OR length(p_scope) NOT BETWEEN 1 AND 80
     OR p_identifier IS NULL OR length(p_identifier) NOT BETWEEN 1 AND 255
     OR p_hash_secret IS NULL OR length(p_hash_secret) NOT BETWEEN 32 AND 256
     OR p_limit IS NULL OR p_limit < 1 OR p_limit > 10000
     OR p_window_seconds IS NULL OR p_window_seconds < 1 OR p_window_seconds > 86400
     OR p_block_seconds IS NULL OR p_block_seconds < 1 OR p_block_seconds > 86400 THEN
    RAISE EXCEPTION 'Parâmetros de rate limit inválidos' USING ERRCODE = '22023';
  END IF;

  v_hash := encode(extensions.hmac(convert_to(p_scope || ':' || p_identifier, 'UTF8'), convert_to(p_hash_secret, 'UTF8'), 'sha256'), 'hex');

  -- Serializa pedidos concorrentes para a mesma chave, inclusive a primeira inserção.
  PERFORM pg_advisory_xact_lock(hashtextextended(p_scope || ':' || v_hash, 0));

  SELECT b.window_started_at, b.request_count, b.blocked_until
    INTO v_window_started, v_count, v_blocked_until
    FROM private.rate_limit_buckets b
   WHERE b.scope = p_scope AND b.identifier_hash = v_hash
   FOR UPDATE;

  IF NOT FOUND THEN
    INSERT INTO private.rate_limit_buckets (
      scope, identifier_hash, window_started_at, request_count, blocked_until, updated_at
    ) VALUES (p_scope, v_hash, v_now, 1, NULL, v_now);
    allowed := true;
    remaining := p_limit - 1;
    retry_after_seconds := 0;
  ELSIF v_blocked_until IS NOT NULL AND v_blocked_until > v_now THEN
    allowed := false;
    remaining := 0;
    retry_after_seconds := greatest(1, ceil(extract(epoch FROM (v_blocked_until - v_now)))::integer);
  ELSIF v_window_started + make_interval(secs => p_window_seconds) <= v_now THEN
    UPDATE private.rate_limit_buckets
       SET window_started_at = v_now, request_count = 1, blocked_until = NULL, updated_at = v_now
     WHERE scope = p_scope AND identifier_hash = v_hash;
    allowed := true;
    remaining := p_limit - 1;
    retry_after_seconds := 0;
  ELSE
    v_count := v_count + 1;
    IF v_count > p_limit THEN
      v_blocked_until := v_now + make_interval(secs => p_block_seconds);
      UPDATE private.rate_limit_buckets
         SET request_count = v_count, blocked_until = v_blocked_until, updated_at = v_now
       WHERE scope = p_scope AND identifier_hash = v_hash;
      allowed := false;
      remaining := 0;
      retry_after_seconds := p_block_seconds;
    ELSE
      UPDATE private.rate_limit_buckets
         SET request_count = v_count, updated_at = v_now
       WHERE scope = p_scope AND identifier_hash = v_hash;
      allowed := true;
      remaining := p_limit - v_count;
      retry_after_seconds := 0;
    END IF;
  END IF;

  -- Limpeza oportunista de registos antigos, aproximadamente 1 vez em cada 256 chaves.
  IF substr(v_hash, 1, 2) = '00' THEN
    DELETE FROM private.rate_limit_buckets
     WHERE updated_at < v_now - interval '48 hours';
  END IF;

  RETURN NEXT;
END;
$function$;

REVOKE ALL ON FUNCTION public.consumir_limite_pedido(text, text, text, integer, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consumir_limite_pedido(text, text, text, integer, integer, integer) TO service_role;

COMMENT ON TABLE private.rate_limit_buckets IS
  'Contadores temporários de rate limiting; identificadores guardados como HMAC-SHA-256.';
