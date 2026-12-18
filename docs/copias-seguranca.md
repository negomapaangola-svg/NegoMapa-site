# Cópias de segurança da base de dados

Estado: a rotina está criada (`.github/workflows/copia-seguranca-base.yml`), mas ainda **não foi executada**
porque precisa de dois segredos. Enquanto não estiverem configurados, não há cópias.

## Configuração (uma vez)

1. Em Supabase > Project Settings > Database, copiar a **Session pooler** URL (porta 5432). A ligação directa
   usa IPv6 e não funciona nos executores do GitHub.
2. Em GitHub > Settings > Secrets and variables > Actions, criar:
   - `SUPABASE_DB_URL`: a URL copiada, com a senha da base.
   - `BACKUP_PASSPHRASE`: senha longa (mínimo 24 caracteres). Guardar num gestor de senhas. Sem ela a cópia não se abre.
3. Executar manualmente o workflow "Cópia de segurança da base de dados" (workflow_dispatch) e confirmar que
   gera o artefacto `copia-base-…`.

## Onde ficam as cópias

- Artefactos do GitHub, retidos 14 dias. Estão cifrados. O repositório é público, por isso nunca desativar a cifra.
- Ficheiros de Storage (documentos, fotografias) **não** estão incluídos. São uma cópia separada e ainda por fazer.

## Restauro (testar pelo menos uma vez por trimestre)

1. Descarregar o artefacto e verificar a integridade:
   `sha256sum -c copia-base.sha256`
2. Decifrar:
   `openssl enc -d -aes-256-cbc -pbkdf2 -iter 600000 -in copia-base.sql.gz.enc -out copia.sql.gz -pass env:BACKUP_PASSPHRASE`
   `gunzip copia.sql.gz`
3. Restaurar **num projeto de teste**, nunca no de produção. Num plano gratuito, criar um projeto novo só para o teste.
   `psql "<URL do projeto de teste>" -v ON_ERROR_STOP=0 -f copia.sql`
   Os erros de objetos já existentes no Supabase (extensões, esquemas internos) são esperados. Verificar as tabelas
   e as contagens de linhas depois.
4. Registar a data do teste e o resultado na secção abaixo.

## Histórico de testes de restauro

- 2026-12-18 — Restauro automático no workflow (execução 50312823006, commit `de91e56`): **passou**. Cópia gerada, cifrada, restaurada numa base descartável dentro do contentor e verificada (`profiles` com linhas). Os erros "role already exists" e "reserved" nos registos são esperados: os papéis criam-se com `|| true`.
- Pendente: o restauro automático confirma que o ficheiro cifrado se descifra e carrega. Não substitui um teste manual trimestral, com revisão das contagens de tabelas.
