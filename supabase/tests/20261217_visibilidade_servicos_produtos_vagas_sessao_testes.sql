-- Testes de A6. Executar DEPOIS de aplicar 20261217120000. Só leitura.
do $$
declare
  n_aprovadas int;
  n_ok int;
begin
  -- As funções devolvem true exactamente para empresas com is_approved = true.
  select count(*) into n_aprovadas from public.companies where is_approved is true;
  select count(*) into n_ok from public.companies c
   where negomapa_private.empresa_aprovada_publica(c.id) = (c.is_approved is true);
  if n_ok <> (select count(*) from public.companies) then
    raise exception 'FALHA: empresa_aprovada_publica não coincide com is_approved';
  end if;

  -- Privilégios de execução para os papéis de sessão e anónimo.
  if not has_function_privilege('authenticated', 'negomapa_private.empresa_aprovada_publica(uuid)', 'EXECUTE') then
    raise exception 'FALHA: authenticated sem EXECUTE em empresa_aprovada_publica';
  end if;
  if not has_function_privilege('anon', 'negomapa_private.empresa_conta_ativa(uuid)', 'EXECUTE') then
    raise exception 'FALHA: anon sem EXECUTE em empresa_conta_ativa';
  end if;

  -- As políticas deixaram de consultar public.companies nas expressões de visibilidade.
  if exists (
    select 1 from pg_policies
     where schemaname = 'public'
       and tablename in ('servicos','vagas','produtos','produto_imagens','avaliacoes')
       and policyname in ('active_owner_authenticated_select','servicos_select_auth','vagas_select_auth',
                          'produtos_select_publico','produto_imagens_select_publico','avaliacoes_select_approved')
       and (qual like '%FROM companies%' or qual like '%from companies%' or qual like '%public.companies%')
       and qual not like '%empresa_%'
  ) then
    raise exception 'FALHA: alguma política de visibilidade ainda consulta companies directamente';
  end if;

  raise notice 'OK: visibilidade de A6 conforme (% empresas aprovadas).', n_aprovadas;
end $$;
