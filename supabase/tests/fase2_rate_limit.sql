-- Testes da Fase 2: executar apenas numa base PostgreSQL descartável.
DO $rate_limit$
DECLARE
  v_result record;
  v_hash_count integer;
  v_secret constant text := 'test-hmac-secret-32-bytes-minimum';
BEGIN
  IF has_function_privilege('anon', 'public.consumir_limite_pedido(text,text,text,integer,integer,integer)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.consumir_limite_pedido(text,text,text,integer,integer,integer)', 'EXECUTE') THEN
    RAISE EXCEPTION 'anon/authenticated não podem executar a RPC de rate limiting';
  END IF;
  IF NOT has_function_privilege('service_role', 'public.consumir_limite_pedido(text,text,text,integer,integer,integer)', 'EXECUTE') THEN
    RAISE EXCEPTION 'service_role precisa de executar a RPC de rate limiting';
  END IF;

  IF has_schema_privilege('service_role', 'private', 'USAGE')
     OR has_table_privilege('service_role', 'private.rate_limit_buckets', 'SELECT') THEN
    RAISE EXCEPTION 'service_role não deve aceder directamente à tabela privada de rate limiting';
  END IF;

  SELECT * INTO v_result
    FROM public.consumir_limite_pedido('teste-fase2', 'cliente-a', v_secret, 2, 60, 30);
  IF NOT v_result.allowed OR v_result.remaining <> 1 THEN
    RAISE EXCEPTION 'Primeiro pedido deve ser permitido com um pedido restante';
  END IF;

  SELECT * INTO v_result
    FROM public.consumir_limite_pedido('teste-fase2', 'cliente-a', v_secret, 2, 60, 30);
  IF NOT v_result.allowed OR v_result.remaining <> 0 THEN
    RAISE EXCEPTION 'Segundo pedido deve ser permitido sem pedidos restantes';
  END IF;

  SELECT * INTO v_result
    FROM public.consumir_limite_pedido('teste-fase2', 'cliente-a', v_secret, 2, 60, 30);
  IF v_result.allowed OR v_result.retry_after_seconds <> 30 THEN
    RAISE EXCEPTION 'Terceiro pedido deve activar bloqueio temporário';
  END IF;

  SELECT * INTO v_result
    FROM public.consumir_limite_pedido('teste-fase2', 'cliente-a', v_secret, 2, 60, 30);
  IF v_result.allowed THEN
    RAISE EXCEPTION 'Pedidos seguintes devem continuar bloqueados';
  END IF;

  SELECT * INTO v_result
    FROM public.consumir_limite_pedido('teste-fase2', 'cliente-b', v_secret, 2, 60, 30);
  IF NOT v_result.allowed THEN
    RAISE EXCEPTION 'Identificadores diferentes não podem partilhar o mesmo limite';
  END IF;

  SELECT count(*) INTO v_hash_count
    FROM private.rate_limit_buckets
   WHERE scope = 'teste-fase2' AND identifier_hash ~ '^[0-9a-f]{64}$';
  IF v_hash_count <> 2 THEN
    RAISE EXCEPTION 'A tabela deve guardar apenas hashes HMAC-SHA-256, não identificadores em claro';
  END IF;

  BEGIN
    PERFORM public.consumir_limite_pedido('teste-fase2', 'cliente-c', 'short', 2, 60, 30);
    RAISE EXCEPTION 'Segredo HMAC curto devia ter sido rejeitado';
  EXCEPTION WHEN invalid_parameter_value THEN
    NULL;
  END;

  BEGIN
    PERFORM public.consumir_limite_pedido('', 'cliente-c', v_secret, 2, 60, 30);
    RAISE EXCEPTION 'Scope vazio devia ter sido rejeitado';
  EXCEPTION WHEN invalid_parameter_value THEN
    NULL;
  END;
END
$rate_limit$;
