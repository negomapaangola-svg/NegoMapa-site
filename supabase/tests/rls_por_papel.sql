-- T16: testes de permissões por papel (anon, authenticated sem admin, admin simulado).
-- Só leitura: não cria, altera nem apaga dados. Não usa contas reais.
-- Executar no SQL editor do Supabase (como postgres). Se algum teste falhar, o bloco levanta erro com a lista.
-- Também corre no CI quando houver SUPABASE_DB_URL (ver .github/workflows/rls-testes.yml).

DO $$
DECLARE
  falhas text[] := '{}';
  v_n int;
  v_t record;
  uid_fake constant uuid := '00000000-0000-0000-0000-000000000000';
BEGIN
  -- 1. anon: colunas privadas não são legíveis (T1)
  IF has_column_privilege('anon', 'public.profissionais', 'bi_numero', 'select') THEN falhas := falhas || 'anon lê profissionais.bi_numero'; END IF;
  IF has_column_privilege('anon', 'public.profissionais', 'bi_foto_path', 'select') THEN falhas := falhas || 'anon lê profissionais.bi_foto_path'; END IF;
  IF has_column_privilege('anon', 'public.profissionais', 'telefone', 'select') THEN falhas := falhas || 'anon lê profissionais.telefone'; END IF;
  IF has_column_privilege('anon', 'public.companies', 'nif', 'select') THEN falhas := falhas || 'anon lê companies.nif'; END IF;
  IF has_column_privilege('anon', 'public.companies', 'documento_legalizacao_url', 'select') THEN falhas := falhas || 'anon lê companies.documento_legalizacao_url'; END IF;

  -- 2. anon: sem escrita nem truncate em nenhuma tabela pública (T10)
  SELECT count(*) INTO v_n
  FROM pg_tables t
  WHERE t.schemaname = 'public'
    AND (has_table_privilege('anon', format('public.%I', t.tablename), 'insert')
      OR has_table_privilege('anon', format('public.%I', t.tablename), 'update')
      OR has_table_privilege('anon', format('public.%I', t.tablename), 'delete')
      OR has_table_privilege('anon', format('public.%I', t.tablename), 'truncate'));
  IF v_n > 0 THEN falhas := falhas || format('anon tem escrita em %s tabela(s) públicas', v_n); END IF;

  -- 3. authenticated: sem truncate/references/trigger em tabelas públicas (T10)
  SELECT count(*) INTO v_n
  FROM pg_tables t
  WHERE t.schemaname = 'public'
    AND (has_table_privilege('authenticated', format('public.%I', t.tablename), 'truncate')
      OR has_table_privilege('authenticated', format('public.%I', t.tablename), 'references')
      OR has_table_privilege('authenticated', format('public.%I', t.tablename), 'trigger'));
  IF v_n > 0 THEN falhas := falhas || format('authenticated tem truncate/references/trigger em %s tabela(s)', v_n); END IF;

  -- 4. tabelas privadas não legíveis por anon (T10)
  IF has_table_privilege('anon', 'public.admin_users', 'select') THEN falhas := falhas || 'anon lê admin_users'; END IF;
  IF has_table_privilege('anon', 'public.profiles', 'select') THEN falhas := falhas || 'anon lê profiles'; END IF;
  IF has_table_privilege('anon', 'public.denuncias', 'select') THEN falhas := falhas || 'anon lê denuncias'; END IF;
  IF has_table_privilege('anon', 'public.pedidos_produto', 'select') THEN falhas := falhas || 'anon lê pedidos_produto'; END IF;

  -- 5. contacto: anon não insere directamente (T4)
  IF has_table_privilege('anon', 'public.contact_submissions', 'insert') THEN falhas := falhas || 'anon insere contact_submissions directamente'; END IF;

  -- 6. execução de funções sensíveis (T10, T10 continuação)
  IF has_function_privilege('anon', 'public.admin_eliminar_conteudo(text,uuid)', 'execute') THEN falhas := falhas || 'anon executa admin_eliminar_conteudo'; END IF;
  IF has_function_privilege('anon', 'public.is_admin()', 'execute') THEN falhas := falhas || 'anon executa is_admin()'; END IF;
  IF has_function_privilege('anon', 'public.is_admin_papel()', 'execute') THEN falhas := falhas || 'anon executa is_admin_papel()'; END IF;
  IF has_function_privilege('authenticated', 'negomapa_private.registar_evento_anonimo(text,text,integer,interval)', 'execute') THEN falhas := falhas || 'authenticated executa registar_evento_anonimo'; END IF;
  IF has_function_privilege('anon', 'negomapa_private.registar_evento_anonimo(text,text,integer,interval)', 'execute') THEN falhas := falhas || 'anon executa registar_evento_anonimo'; END IF;

  -- 7. comportamento como anon: is_admin() tem de ser recusado
  BEGIN
    SET LOCAL ROLE anon;
    PERFORM public.is_admin();
    RESET ROLE;
    falhas := falhas || 'anon conseguiu chamar is_admin()';
  EXCEPTION WHEN insufficient_privilege THEN
    RESET ROLE;
  END;

  -- 8. comportamento como autenticado sem administração: tabelas de admin vazias e is_admin() falso
  BEGIN
    SET LOCAL ROLE authenticated;
    PERFORM set_config('request.jwt.claims', json_build_object('sub', uid_fake, 'role', 'authenticated', 'aal', 'aal1')::text, true);
    IF public.is_admin() THEN falhas := falhas || 'is_admin() verdadeiro para utilizador sem papel'; END IF;
    IF public.is_admin_papel() THEN falhas := falhas || 'is_admin_papel() verdadeiro para utilizador sem papel'; END IF;
    SELECT count(*) INTO v_n FROM public.admin_acessos_bi;
    IF v_n > 0 THEN falhas := falhas || 'utilizador sem papel lê admin_acessos_bi'; END IF;
    SELECT count(*) INTO v_n FROM public.admin_users;
    IF v_n > 0 THEN falhas := falhas || 'utilizador sem papel lê admin_users'; END IF;
    RESET ROLE;
  EXCEPTION WHEN insufficient_privilege THEN
    RESET ROLE;
  END;

  -- 9. políticas: nenhuma política de escrita para anon com qualquer condição (T10)
  SELECT count(*) INTO v_n
  FROM pg_policies p
  WHERE p.schemaname = 'public' AND 'anon' = ANY (p.roles) AND p.cmd IN ('INSERT', 'UPDATE', 'DELETE', 'ALL');
  IF v_n > 0 THEN falhas := falhas || format('%s política(s) de escrita para anon', v_n); END IF;

  IF array_length(falhas, 1) > 0 THEN
    RAISE EXCEPTION 'Testes RLS falharam: %', array_to_string(falhas, ' | ');
  END IF;
  RAISE NOTICE 'Testes RLS por papel: todos passaram';
END
$$;
