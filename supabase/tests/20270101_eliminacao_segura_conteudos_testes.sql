-- Executar depois da migração 20270101143000_corrigir_eliminacao_segura_conteudos.sql.
-- Teste somente de leitura: confirma privilégios e invariantes de preservação.
DO $$
DECLARE
  v_admin_def text;
  v_empresa_def text;
  v_remover_empresa_def text;
  v_notificacao_def text;
BEGIN
  IF NOT has_function_privilege('authenticated', 'public.eliminar_conteudo_empresa(text,uuid,uuid)', 'EXECUTE')
     OR has_function_privilege('anon', 'public.eliminar_conteudo_empresa(text,uuid,uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'FALHA: privilégios inesperados em eliminar_conteudo_empresa';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'pedidos_servico_empresa_servico_id_fkey'
      AND conrelid = 'public.pedidos_servico_empresa'::regclass
      AND confdeltype = 'n'
  ) OR NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'pedidos_servico_empresa_empresa_id_fkey'
      AND conrelid = 'public.pedidos_servico_empresa'::regclass
      AND confdeltype = 'n'
  ) THEN
    RAISE EXCEPTION 'FALHA: pedidos empresariais de serviço não preservam snapshots com SET NULL';
  END IF;

  IF NOT has_function_privilege('authenticated', 'public.eliminar_servico_profissional(uuid)', 'EXECUTE')
     OR has_function_privilege('anon', 'public.eliminar_servico_profissional(uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'FALHA: privilégios inesperados em eliminar_servico_profissional';
  END IF;

  SELECT lower(pg_get_functiondef('public.admin_eliminar_conteudo(text,uuid)'::regprocedure))
    INTO v_admin_def;
  IF position('delete from public.candidaturas' IN v_admin_def) > 0
     OR position('delete from public.pedidos_servico' IN v_admin_def) > 0
     OR position('vaga_historica_preservada' IN v_admin_def) = 0 THEN
    RAISE EXCEPTION 'FALHA: função administrativa apaga histórico ou permite apagar vaga';
  END IF;

  SELECT lower(pg_get_functiondef('public.eliminar_conteudo_empresa(text,uuid,uuid)'::regprocedure))
    INTO v_empresa_def;
  IF position('update public.pedidos_produto' IN v_empresa_def) = 0
     OR position('set produto_id = null' IN v_empresa_def) = 0
     OR position('update public.pedidos_servico' IN v_empresa_def) = 0
     OR position('set servico_id = null' IN v_empresa_def) = 0 THEN
    RAISE EXCEPTION 'FALHA: eliminação pelo proprietário não preserva pedidos';
  END IF;

  SELECT lower(pg_get_functiondef('negomapa_private.remover_empresa_preservando_terceiros(uuid)'::regprocedure))
    INTO v_remover_empresa_def;
  IF position('delete from public.notificacoes' IN v_remover_empresa_def) > 0
     OR position('update public.notificacoes set referencia_id = null' IN v_remover_empresa_def) = 0 THEN
    RAISE EXCEPTION 'FALHA: eliminação de empresa apaga notificações em vez de preservar o registo';
  END IF;

  SELECT lower(pg_get_functiondef('public.validar_referencia_notificacao_vaga()'::regprocedure))
    INTO v_notificacao_def;
  IF position('negomapa.preservar_notificacoes_vaga' IN v_notificacao_def) = 0 THEN
    RAISE EXCEPTION 'FALHA: trigger não suporta preservação de notificações sem referência';
  END IF;

  RAISE NOTICE 'OK: privilégios, pedidos, candidaturas, notificações e bloqueio de eliminação de vagas verificados.';
END
$$;
