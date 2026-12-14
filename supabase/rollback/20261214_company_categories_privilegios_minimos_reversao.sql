-- Reversão própria da proposta 20261214_restringir_privilegios_company_categories.sql.
-- NÃO executar sem autorização explícita.
-- Repõe os grants directos anteriormente observados para anon e authenticated.
begin;
grant all privileges on table public.company_categories
  to anon, authenticated;
commit;
