-- Testes manuais de T5 (MFA para administradores). Executar no SQL editor do Supabase como postgres.
-- Não criar utilizadores de teste nem alterar contas reais. Ler e comparar apenas.

-- 1. Funções existem e têm execução só para authenticated (esperado: anon_execute = false, auth_execute = true).
select
  has_function_privilege('anon', 'public.is_admin_papel()', 'execute') as anon_papel,
  has_function_privilege('authenticated', 'public.is_admin_papel()', 'execute') as auth_papel;

-- 2. Antes da Fase 2: is_admin() ainda não exige aal2 (verificar definição).
select pg_get_functiondef('public.is_admin()'::regprocedure) like '%aal2%' as is_admin_exige_aal2;
-- Esperado antes da Fase 2: false. Depois da Fase 2: true.

-- 3. Administradores sem TOTP verificado (deve ser vazio antes da Fase 2).
select a.user_id
from public.admin_users a
join public.profiles p on p.id = a.user_id and p.is_active
where not exists (
  select 1 from auth.mfa_factors f
  where f.user_id = a.user_id and f.factor_type = 'totp' and f.status = 'verified'
);

-- 4. Depois da Fase 2 (manual, com sessão de administrador aal1 em outro browser): as consultas de admin devem devolver erro ou vazio.
--    Com sessão aal2: devem funcionar normalmente.
