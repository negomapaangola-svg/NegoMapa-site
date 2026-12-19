-- Teste de catálogo do lote 4: nenhuma ação tem mais de uma política permissiva
-- para anon ou authenticated em produtos, produto_imagens, servicos ou vagas.
do $$
declare
  r record;
  n int := 0;
begin
  for r in
    select p.tablename, p.cmd, role_name, count(*) as total
      from pg_policies p
      cross join lateral unnest(p.roles::text[]) as role_name
     where p.schemaname = 'public'
       and p.tablename in ('produtos', 'produto_imagens', 'servicos', 'vagas')
       and p.permissive = 'PERMISSIVE'
       and role_name in ('anon', 'authenticated')
     group by p.tablename, p.cmd, role_name
    having count(*) > 1
  loop
    n := n + 1;
    raise notice 'FALHOU: %.% (%) tem % políticas permissivas', r.tablename, r.cmd, r.role_name, r.total;
  end loop;
  if n > 0 then
    raise exception 'FALHOU: % combinações tabela/ação/papel com mais de uma política', n;
  end if;
  raise notice 'OK: produtos, produto_imagens, servicos e vagas com uma política permissiva por ação e papel';
end $$;
