-- Testes de T4 (contacto). Executar DEPOIS de aplicar 20261217130000. Só leitura.
do $$
begin
  if has_table_privilege('anon', 'public.contact_submissions', 'INSERT')
     or has_table_privilege('anon', 'public.contact_submissions', 'SELECT')
     or has_table_privilege('anon', 'public.contact_submissions', 'TRUNCATE')
     or has_table_privilege('anon', 'public.contact_submissions', 'DELETE')
     or has_table_privilege('anon', 'public.contact_submissions', 'UPDATE') then
    raise exception 'FALHA: anon mantém privilégios em contact_submissions';
  end if;
  if has_table_privilege('authenticated', 'public.contact_submissions', 'TRUNCATE')
     or has_table_privilege('authenticated', 'public.contact_submissions', 'DELETE')
     or has_table_privilege('authenticated', 'public.contact_submissions', 'UPDATE') then
    raise exception 'FALHA: authenticated mantém escrita em contact_submissions';
  end if;
  if not exists (select 1 from pg_constraint
                  where conrelid = 'public.contact_submissions'::regclass
                    and conname = 'contact_submissions_mensagem_chk') then
    raise exception 'FALHA: falta o CHECK de mensagem';
  end if;
  raise notice 'OK: privilégios e limites de contact_submissions conformes.';
end $$;
