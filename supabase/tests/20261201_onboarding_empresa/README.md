# Validação local da migração 20261201

Ambiente descartável apenas. Sem credenciais e sem ligação ao Supabase.

```bash
initdb -D /tmp/pg -U postgres -A trust
pg_ctl -D /tmp/pg -o "-p 55432 -k /tmp -c listen_addresses=''" start
P="psql -h /tmp -p 55432 -U postgres -v ON_ERROR_STOP=1"
$P -c "create database neg_mig"
$P -d neg_mig -f supabase/tests/20261201_onboarding_empresa/00_esquema_minimo_simulado.sql
$P -d neg_mig -f supabase/migrations/20261201_company_onboarding_categories_legalizacao.sql
psql -h /tmp -p 55432 -U postgres -d neg_mig -f supabase/tests/20261201_onboarding_empresa/10_testes_rpc_e_privilegios.sql
```

Resultado esperado: 30 linhas `PASSOU`, zero `FALHOU`.
