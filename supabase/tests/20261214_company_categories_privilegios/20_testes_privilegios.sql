-- Testes após a proposta de revogação, em Postgres descartável.
-- Pré-requisitos: 00_esquema_minimo_simulado.sql, migração 20261201,
-- grants legados simulados, proposta de revogação e 10_testes_rpc_e_privilegios.sql.
\set ON_ERROR_STOP on

do $test$
declare
  v_role text;
  v_privilege text;
begin
  foreach v_role in array array['anon', 'authenticated'] loop
    foreach v_privilege in array array[
      'SELECT', 'INSERT', 'UPDATE', 'DELETE',
      'TRUNCATE', 'REFERENCES', 'TRIGGER'
    ] loop
      if has_table_privilege(v_role, 'public.company_categories', v_privilege) then
        raise exception 'Privilégio inesperado: % tem % em company_categories', v_role, v_privilege;
      end if;
    end loop;
  end loop;

  if not has_function_privilege(
    'authenticated',
    'public.create_company_profile_and_request(jsonb)',
    'EXECUTE'
  ) then
    raise exception 'authenticated perdeu EXECUTE na RPC de cadastro';
  end if;

  if has_function_privilege(
    'anon',
    'public.create_company_profile_and_request(jsonb)',
    'EXECUTE'
  ) then
    raise exception 'anon não devia ter EXECUTE na RPC de cadastro';
  end if;
end;
$test$;

-- Exercita a RPC real da migração 20261201 com uma sessão authenticated.
insert into public.profiles(id)
values ('aaaaaaaa-0000-0000-0000-000000000006');

set role authenticated;
select set_config(
  'request.jwt.claim.sub',
  'aaaaaaaa-0000-0000-0000-000000000006',
  false
);
select public.create_company_profile_and_request(
  '{"name":"Zeta Lda","slug":"zeta-lda","categorias":["11111111-1111-1111-1111-111111111111"]}'::jsonb
);
reset role;

do $verify_rpc$
begin
  if not exists (
    select 1 from public.companies
    where user_id = 'aaaaaaaa-0000-0000-0000-000000000006'
      and slug = 'zeta-lda'
  ) then
    raise exception 'A RPC não criou o perfil empresarial';
  end if;

  if (
    select count(*)
    from public.company_categories cc
    join public.companies c on c.id = cc.company_id
    where c.user_id = 'aaaaaaaa-0000-0000-0000-000000000006'
  ) <> 1 then
    raise exception 'A RPC não gravou a associação à categoria';
  end if;
end;
$verify_rpc$;

\echo 'PASSOU: privilégios directos removidos e RPC authenticated funcional.'
