-- Teste de catálogo: os 16 índices sem uso já não existem e os índices únicos/chave primária continuam.
do $$
declare
  v_removidos text[] := array[
    'account_type_change_requests_pending_idx','admin_acessos_bi_profissional_idx','admin_messages_inbox_idx',
    'idx_categorias_slug','idx_denuncias_estado','profiles_deleted_at_idx','profiles_is_active_idx',
    'idx_profissionais_municipio','idx_profissionais_provincia','idx_profissionais_slug',
    'idx_servicos_municipio','idx_servicos_provincia','idx_vagas_categoria','idx_vagas_provincia',
    'idx_produtos_estado_aprovacao','idx_produtos_provincia'
  ];
  v_nome text;
  n int := 0;
begin
  foreach v_nome in array v_removidos loop
    if exists (select 1 from pg_class c join pg_namespace s on s.oid = c.relnamespace
               where s.nspname = 'public' and c.relname = v_nome and c.relkind = 'i') then
      n := n + 1;
      raise notice 'FALHOU: índice % ainda existe', v_nome;
    end if;
  end loop;
  if n > 0 then
    raise exception 'FALHOU: % índices ainda existem', n;
  end if;
  if not exists (select 1 from pg_class where relname = 'categorias_slug_key') or
     not exists (select 1 from pg_class where relname = 'profissionais_slug_key') or
     not exists (select 1 from pg_class where relname = 'profissionais_pkey') then
    raise exception 'FALHOU: índice único ou chave primária em falta';
  end if;
  raise notice 'OK: 16 índices sem uso removidos; índices únicos e chaves primárias mantidos';
end $$;
