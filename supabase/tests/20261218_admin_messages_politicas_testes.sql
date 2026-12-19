-- Teste de catálogo: após a consolidação, admin_messages tem uma política permissiva
-- por ação para authenticated, e anon não tem nenhuma.
do $$
declare
  n int;
begin
  select count(*) into n from pg_policies
   where schemaname = 'public' and tablename = 'admin_messages'
     and cmd = 'INSERT' and permissive = 'PERMISSIVE' and 'authenticated' = any(roles::text[]);
  if n <> 1 then raise exception 'FALHOU: INSERT authenticated deveria ter 1 política, tem %', n; end if;

  select count(*) into n from pg_policies
   where schemaname = 'public' and tablename = 'admin_messages'
     and cmd = 'SELECT' and permissive = 'PERMISSIVE' and 'authenticated' = any(roles::text[]);
  if n <> 1 then raise exception 'FALHOU: SELECT authenticated deveria ter 1 política, tem %', n; end if;

  select count(*) into n from pg_policies
   where schemaname = 'public' and tablename = 'admin_messages' and 'anon' = any(roles::text[]);
  if n <> 0 then raise exception 'FALHOU: anon não deveria ter políticas em admin_messages, tem %', n; end if;

  raise notice 'OK: admin_messages com uma política por ação para authenticated; anon sem políticas';
end $$;
