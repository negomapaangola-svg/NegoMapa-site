-- PROPOSTA — NÃO É UMA MIGRAÇÃO E NÃO APLICAR EM PRODUÇÃO.
-- A RPC create_company_profile_and_request(jsonb) é SECURITY DEFINER e
-- executa os INSERTs como proprietária da função. A tabela não tem políticas
-- RLS de acesso directo; anon/authenticated não precisam de grants na tabela.
-- Aplicar apenas após revisão e validação numa base descartável.
begin;
revoke all privileges on table public.company_categories
  from public, anon, authenticated;
commit;
