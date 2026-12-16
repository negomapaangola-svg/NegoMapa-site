-- Testes de C1. Executar DEPOIS de aplicar 20261217100000 numa base local ou descartável.
-- Não executar em produção como teste: é só leitura de privilégios, sem escrita.
do $$
declare
  col text;
  proibidas_anon text[] := array['bi_numero','bi_foto_path','telefone','motivo_rejeicao',
    'avaliado_em','avaliado_por','latitude_aproximada','longitude_aproximada'];
  proibidas_companies_anon text[] := array['nif','email','phone','rua','referencia_localizacao',
    'documento_legalizacao_path','documento_legalizacao_url','motivo_decisao','decidido_em',
    'decidido_por','user_id','documents_url','latitude_aproximada','longitude_aproximada'];
  proibidas_auth text[] := array['bi_numero','bi_foto_path','telefone','motivo_rejeicao',
    'avaliado_em','avaliado_por','latitude_aproximada','longitude_aproximada'];
begin
  foreach col in array proibidas_anon loop
    if has_column_privilege('anon', 'public.profissionais', col, 'SELECT') then
      raise exception 'FALHA: anon lê profissionais.%', col;
    end if;
    if has_column_privilege('authenticated', 'public.profissionais', col, 'SELECT') then
      raise exception 'FALHA: authenticated lê profissionais.%', col;
    end if;
  end loop;
  foreach col in array proibidas_companies_anon loop
    if has_column_privilege('anon', 'public.companies', col, 'SELECT') then
      raise exception 'FALHA: anon lê companies.%', col;
    end if;
  end loop;
  if not has_column_privilege('anon', 'public.profissionais', 'nome', 'SELECT') then
    raise exception 'FALHA: anon deixou de ler profissionais.nome (páginas públicas)';
  end if;
  if not has_column_privilege('authenticated', 'public.profissionais', 'user_id', 'SELECT') then
    raise exception 'FALHA: authenticated deixou de ler profissionais.user_id (políticas)';
  end if;
  if has_table_privilege('anon', 'public.companies', 'SELECT') is distinct from false then
    raise exception 'FALHA: anon mantém SELECT de tabela em companies';
  end if;
  if has_table_privilege('anon', 'public.profissionais', 'SELECT') is distinct from false then
    raise exception 'FALHA: anon mantém SELECT de tabela em profissionais';
  end if;
  raise notice 'OK: privilégios de colunas de C1 conformes.';
end $$;
