-- Testes de T4 (limite de pedidos). Executar DEPOIS de aplicar 20261217140000. Só leitura.
do $$
begin
  if not has_function_privilege('authenticated', 'public.registar_evento_limite(text)', 'EXECUTE') then
    raise exception 'FALHA: authenticated sem EXECUTE em registar_evento_limite';
  end if;
  if has_function_privilege('anon', 'public.registar_evento_limite(text)', 'EXECUTE') then
    raise exception 'FALHA: anon pode executar registar_evento_limite';
  end if;
  if has_table_privilege('anon', 'negomapa_private.limite_eventos', 'SELECT')
     or has_table_privilege('authenticated', 'negomapa_private.limite_eventos', 'SELECT')
     or has_table_privilege('authenticated', 'negomapa_private.limite_eventos', 'INSERT') then
    raise exception 'FALHA: anon ou authenticated têm acesso directo a limite_eventos';
  end if;
  if not (select relrowsecurity from pg_class where oid = 'negomapa_private.limite_eventos'::regclass) then
    raise exception 'FALHA: RLS desactivada em limite_eventos';
  end if;
  raise notice 'OK: limite de pedidos conforme.';
end $$;
