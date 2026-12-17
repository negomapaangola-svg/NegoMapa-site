-- Testes de verificação (resultado esperado entre parênteses).
select 'anon execute criar_perfil_provisorio (false)', has_function_privilege('anon', 'negomapa_private.criar_perfil_provisorio()', 'EXECUTE');
select 'auth execute guard_account_managed_fields (false)', has_function_privilege('authenticated', 'negomapa_private.guard_account_managed_fields()', 'EXECUTE');
select 'anon execute admin_eliminar_conteudo (false)', has_function_privilege('anon', 'public.admin_eliminar_conteudo(text, uuid)', 'EXECUTE');
select 'auth execute admin_eliminar_conteudo (true)', has_function_privilege('authenticated', 'public.admin_eliminar_conteudo(text, uuid)', 'EXECUTE');
-- Com sessão de utilizador sem permissões de admin, admin_eliminar_conteudo deve devolver ACESSO_NEGADO.
