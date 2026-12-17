-- Testes de verificação de T10. Resultados esperados entre parênteses.
select 'anon insert servicos_publicos (false)', has_table_privilege('anon', 'public.servicos_publicos', 'INSERT');
select 'anon update servicos_publicos (false)', has_table_privilege('anon', 'public.servicos_publicos', 'UPDATE');
select 'anon delete produtos_publicos (false)', has_table_privilege('anon', 'public.produtos_publicos', 'DELETE');
select 'anon truncate servicos (false)', has_table_privilege('anon', 'public.servicos', 'TRUNCATE');
select 'anon select profiles (false)', has_table_privilege('anon', 'public.profiles', 'SELECT');
select 'anon select admin_users (false)', has_table_privilege('anon', 'public.admin_users', 'SELECT');
select 'anon select servicos (true)', has_table_privilege('anon', 'public.servicos', 'SELECT');
select 'anon select servicos_publicos (true)', has_table_privilege('anon', 'public.servicos_publicos', 'SELECT');
select 'anon select categorias (true)', has_table_privilege('anon', 'public.categorias', 'SELECT');
select 'auth truncate companies (false)', has_table_privilege('authenticated', 'public.companies', 'TRUNCATE');
select 'auth insert companies (true)', has_table_privilege('authenticated', 'public.companies', 'INSERT');
select 'anon execute admin_eliminar_conteudo (false)', has_function_privilege('anon', 'public.admin_eliminar_conteudo(text, uuid)', 'EXECUTE');
select 'auth execute admin_eliminar_conteudo (true)', has_function_privilege('authenticated', 'public.admin_eliminar_conteudo(text, uuid)', 'EXECUTE');
