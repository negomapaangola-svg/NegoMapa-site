-- Testes de T4 (pesquisa e uploads). Executar DEPOIS de aplicar 20261217150000. Só leitura.
do $$
begin
  if not has_function_privilege('service_role', 'negomapa_private.registar_evento_anonimo(text,text,integer,interval)', 'EXECUTE') then
    raise exception 'FALHA: service_role sem EXECUTE em registar_evento_anonimo';
  end if;
  if has_function_privilege('anon', 'negomapa_private.registar_evento_anonimo(text,text,integer,interval)', 'EXECUTE')
     or has_function_privilege('authenticated', 'negomapa_private.registar_evento_anonimo(text,text,integer,interval)', 'EXECUTE') then
    raise exception 'FALHA: anon ou authenticated podem executar registar_evento_anonimo';
  end if;
  if not exists (select 1 from pg_constraint
                  where conrelid = 'negomapa_private.limite_eventos'::regclass
                    and conname = 'limite_eventos_identidade_chk') then
    raise exception 'FALHA: falta a constraint de identidade em limite_eventos';
  end if;
  raise notice 'OK: limites de pesquisa e uploads conformes.';
end $$;
