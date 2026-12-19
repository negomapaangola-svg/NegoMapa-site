-- Teste de catálogo do lote 2: nenhuma ação tem mais de uma política permissiva para authenticated
-- em categorias, candidaturas ou conversas.
do $$
declare
  r record;
  n int := 0;
begin
  for r in
    select tablename, cmd, count(*) as total
      from pg_policies
     where schemaname = 'public'
       and tablename in ('categorias', 'candidaturas', 'conversas')
       and permissive = 'PERMISSIVE'
       and 'authenticated' = any (roles::text[])
     group by tablename, cmd
    having count(*) > 1
  loop
    n := n + 1;
    raise notice 'FALHOU: %.% tem % políticas permissivas', r.tablename, r.cmd, r.total;
  end loop;
  if n > 0 then
    raise exception 'FALHOU: % combinações tabela/ação com mais de uma política', n;
  end if;
  raise notice 'OK: categorias, candidaturas e conversas com uma política permissiva por ação para authenticated';
end $$;
