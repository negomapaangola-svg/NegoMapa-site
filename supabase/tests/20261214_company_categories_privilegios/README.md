# Proposta de privilégios mínimos para company_categories

A proposta revoga os privilégios directos de `PUBLIC`, `anon` e `authenticated` sobre `public.company_categories`. O cadastro continua a escrever através de `public.create_company_profile_and_request(jsonb)`, uma função `SECURITY DEFINER`; a tabela não tem políticas RLS para acesso directo.

## Teste descartável

O teste usa o fixture existente da migração 20261201 e uma instância PostgreSQL temporária. Não requer ligação ao Supabase nem credenciais.

Ordem:
1. `00_esquema_minimo_simulado.sql`
2. `supabase/migrations/20261201_company_onboarding_categories_legalizacao.sql`
3. Simular grants prévios: `GRANT ALL PRIVILEGES ON TABLE public.company_categories TO anon, authenticated` e `GRANT SELECT ON TABLE public.company_categories TO PUBLIC`
4. `supabase/propostas/20261214_restringir_privilegios_company_categories.sql`
5. `10_testes_rpc_e_privilegios.sql`
6. `20_testes_privilegios.sql`

O job `PostgreSQL descartável — grants e RPC` do workflow `.github/workflows/validate.yml` executa esta sequência num serviço PostgreSQL efémero em cada PR que altere os ficheiros relevantes. O teste falha se qualquer privilégio directo persistir, se a permissão EXECUTE da RPC mudar ou se a RPC real deixar de criar o perfil e a associação à categoria.

A reversão está em `supabase/rollback/20261214_company_categories_privilegios_minimos_reversao.sql`. Não executar sem decisão e autorização explícitas.
