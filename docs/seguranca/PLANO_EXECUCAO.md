# Plano de execução — Segurança NegóMapa

**Repositório:** NegoMapa-site  
**Documento de continuidade entre sessões:** manter este ficheiro atualizado em cada fase.  
**Estado geral:** Em execução — Fase 2 (Fase 1 pendente)  
**Última atualização:** 2026-12-15

## Objetivo e regras

Executar uma auditoria e correção progressiva dos controlos de segurança, sem comprometer dados, contas, permissões, funcionalidades ou migrações existentes.

Cada requisito só pode ser marcado como **Aprovado** quando existir: (1) implementação/configuração, (2) teste técnico, (3) evidência no ambiente relevante e (4) registo do resultado. Distinguir sempre evidência de código de configuração operacional.

Não aplicar alterações diretamente em produção sem revisão, plano de reversão e autorização apropriada. Nunca incluir dumps com dados, credenciais, tokens ou segredos no repositório.

## Fases

| Fase | Âmbito | Prioridade | Estado |
|---:|---|---|---|
| 1 | MFA e segurança de autenticação | Crítica | Pendente |
| 2 | Rate limiting e proteção anti-abuso | Crítica | Em execução |
| 3 | Validação e sanitização global | Alta | Pendente |
| 4 | Auditoria de SQL Injection e RPCs | Alta | Pendente |
| 5 | Conclusão das migrations e baseline schema-only | Alta | Pendente |
| 6 | Rollback e testes de reversão | Alta | Pendente |
| 7 | Expiração e gestão de sessões | Alta | Pendente |
| 8 | Gestão, rotação e auditoria de secrets | Alta | Pendente |
| 9 | HTTPS, headers e CORS | Alta | Pendente |
| 10 | Logs e auditoria de eventos | Alta | Pendente |
| 11 | Backups e testes de recuperação | Crítica | Pendente |
| 12 | Criptografia em trânsito e em repouso | Alta | Pendente |
| 13 | Auditoria de dependências e supply chain | Alta | Pendente |
| 14 | Monitorização, alertas e resposta a incidentes | Alta | Pendente |
| 15 | PMP (definição pendente) e plano de execução operacional | Alta | Pendente |

## Fase 1 — MFA e segurança de autenticação (Pendente)

### Objetivo
- Exigir TOTP MFA para todas as contas administrativas.
- Permitir MFA voluntária para restantes contas.
- Exigir desafio MFA em todos os acessos de uma conta que tenha um fator verificado.
- Impedir que a interface seja a única fronteira de segurança; validar também proxy, Server Actions e RLS.

### Trabalho previsto
- [x] Rever o cliente Supabase SSR, proxy, login, callback e página de segurança da conta.
- [x] Criar branch isolada `security/fase-1-mfa`.
- [x] Criar fluxo de inscrição TOTP com QR code e verificação inicial.
- [x] Criar fluxo de desafio TOTP após autenticação primária.
- [x] Suportar vários autenticadores TOTP (até ao limite do Supabase), escolha do factor no desafio e remoção de factores com controlo AAL2; a conta administrativa não pode remover o último factor verificado.
- [x] Disponibilizar atalho no painel administrativo para gerir os autenticadores.
- [x] Exigir MFA para administradores no proxy Next.js (com bloqueio 503 em falhas de validação).
- [x] Introduzir `is_admin_role()` para identificação do papel e exigir JWT `aal2` em `is_admin()`, que é a função usada pelas políticas RLS, triggers e RPCs administrativas existentes.
- [x] Registar a nova migration como `pendente` em `supabase/baseline/applied-migrations.txt` (não aplicada em produção).
- [x] Criar teste PostgreSQL isolado para administrador AAL1/AAL2, utilizador comum e privilégios de execução; integrar no workflow `Validate`.
- [ ] Completar inventário de todas as RPCs/policies administrativas e confirmar que não existem verificações paralelas que dispensem `is_admin()`.
- [ ] Confirmar que Server Actions e endpoints que usam clientes privilegiados só os invocam após autorização AAL2.
- [ ] Verificar configuração MFA no projeto Supabase de produção.
- [ ] Testar login por palavra-passe e Google, inscrição, desafio, sessão AAL2, logout, fator removido, conta sem MFA e chamadas diretas à Data API, Storage, RPC e Server Actions.
- [ ] Testar no Supabase alojado a recuperação através do segundo autenticador, remoção do factor perdido e revalidação da sessão.
- [ ] Definir e testar o procedimento de recuperação se o administrador perder todos os autenticadores; não criar bypass de MFA nem permitir remoção do último factor administrativo.
- [ ] Concluir lint, teste de regressão, build e TypeScript no GitHub Actions. A validação PostgreSQL AAL2 e a validação PostgreSQL de grants/RPC passaram no run #511; os dois jobs PostgreSQL passaram no run #521; o job lint/build/TypeScript foi cancelado por concorrência antes de executar e precisa de nova execução com o último commit.
- [ ] Obter preview Vercel; os deployments estão bloqueados pelo limite da conta (`api-deployments-free-per-day`), não por erro de compilação conhecido.
- [x] Abrir PR em draft com limitações e validações pendentes: https://github.com/negomapaangola-svg/NegoMapa-site/pull/81

### Critérios de aceitação
1. Conta administrativa sem TOTP verificado só pode aceder ao fluxo de configuração MFA.
2. Conta administrativa com TOTP verificado mas sessão AAL1 só pode aceder ao fluxo de desafio.
3. Conta administrativa só acede às operações administrativas com sessão AAL2.
4. Utilizadores comuns podem ativar MFA voluntariamente; se ativarem, o desafio é obrigatório.
5. Não existe bypass por Server Action, endpoint API, RLS ou RPC.
6. Recuperação de acesso e perda do dispositivo têm procedimento documentado e testado.
7. Nenhum segredo TOTP, QR code, código temporário ou token é escrito em logs.

### Estado e limitações conhecidas
- O Supabase Auth suporta TOTP e fornece níveis AAL1/AAL2. A configuração MFA do projeto alojado ainda precisa de ser confirmada.
- A migration `20261215120000_exigir_aal2_autorizacao_admin.sql` está registada como `pendente`; não executar em produção até existir validação completa e autorização.
- A ligação ao projeto Supabase não ficou disponível nesta sessão; não foram feitas alterações à base de dados ou ao Auth de produção.
- O teste isolado PostgreSQL confirma que um administrador em AAL1 é reconhecido mas não autorizado, que AAL2 autoriza e que contas comuns não recebem privilégios. Isto valida a função, não substitui os testes de integração no Supabase completo.
- A interface suporta autenticadores de reserva; a remoção de factores verificados exige AAL2 e a conta administrativa mantém sempre pelo menos um factor verificado.
- O Guardião de Migrações voltou a passar depois de registar a nova migration como pendente.
- A ligação ao projeto Supabase continua indisponível; não foi possível confirmar fatores MFA, aplicar migration ou executar testes no projeto alojado.
- A recuperação quando todos os factores são perdidos e a validação das rotas privilegiadas continuam bloqueadoras.
- A branch é isolada; não fazer merge nem deploy sem os testes e a revisão.

## Fase 2 — Rate limiting e proteção anti-abuso (Em execução)

### Objectivo
- Aplicar limites atómicos e consistentes no servidor, não apenas na interface.
- Proteger autenticação, pesquisa pública, acesso a documentos privados e proxy de imagens.
- Não guardar endereços IP, emails ou identificadores de conta em claro na tabela de limites.
- Falhar de forma fechada se o mecanismo de rate limiting não estiver disponível.

### Trabalho implementado
- [x] Criar tabela privada PostgreSQL para janelas de pedidos, contadores e bloqueios temporários.
- [x] Criar RPC transaccional com serialização por chave, limites configuráveis e HMAC-SHA-256 dos identificadores com segredo exclusivo do servidor.
- [x] Restringir a execução da RPC à service role; a tabela fica no schema privado sem grants para anon, authenticated ou service_role, sendo acedida apenas pela função SECURITY DEFINER.
- [x] Criar utilitário exclusivamente servidor, com respostas 429, cabeçalho Retry-After e falha fechada em caso de indisponibilidade.
- [x] Limitar login por endereço de rede (10 tentativas/15 min) e por email normalizado (5 tentativas/15 min).
- [x] Limitar pesquisa pública a 60 pedidos/minuto por endereço de rede.
- [x] Limitar acesso a documentos de BI a 20 pedidos/minuto por conta, com bloqueio de 5 minutos.
- [x] Limitar proxy de imagens a 120 pedidos/minuto por endereço de rede.
- [x] Criar testes PostgreSQL descartáveis para limiar, bloqueio, isolamento de chaves, hashes e privilégios.
- [x] Integrar teste PostgreSQL no workflow Validate, incluindo 20 pedidos concorrentes e confirmação de que só 5 são aceites no limite configurado.
- [ ] Validar lint, TypeScript, testes e build no CI.
- [ ] Confirmar em ambiente Supabase de teste que a migration é aplicada sem conflitos e que a service role está configurada no runtime.
- [ ] Testar os limites através de pedidos HTTP reais, incluindo concorrência e cabeçalhos de proxy do ambiente de alojamento.
- [ ] Rever e alargar os limites a restantes Server Actions/endpoints sensíveis após inventário completo.
- [ ] Definir monitorização operacional de bloqueios, falsos positivos e consumo da tabela; confirmar retenção/limpeza em ambiente real.

### Critérios de aceitação
1. Limites aplicados no servidor e resistentes a pedidos concorrentes.
2. Identificadores de utilizador/rede/email não ficam guardados em claro.
3. Utilizadores anónimos e autenticados não conseguem consultar nem manipular contadores.
4. Pedidos acima do limite recebem HTTP 429 e Retry-After.
5. Falha da RPC ou ausência da chave de serviço não desactiva silenciosamente o controlo.
6. Limites não bloqueiam contas diferentes entre si e são configuráveis por operação.
7. Existem testes automatizados e evidência de validação no ambiente de execução.

### Estado e limitações conhecidas
- A migration 20261215130000_rate_limiting_servidor.sql está pendente; não foi aplicada no Supabase alojado.
- A implementação depende de SUPABASE_SERVICE_ROLE_KEY e RATE_LIMIT_HMAC_SECRET (mínimo de 32 caracteres aleatórios) no servidor. A rotação deste segredo reinicia as janelas activas de rate limit. Se estiver ausente, os fluxos protegidos devolvem 503 em vez de ignorar o rate limit.
- O endereço de rede é obtido de x-real-ip e, como fallback, do primeiro elemento de x-forwarded-for; é necessário confirmar o comportamento do proxy real em produção.
- O contador usa janelas temporais e bloqueio temporário. A limpeza de entradas antigas é oportunista (aproximadamente 1/256 de chaves); a retenção operacional tem de ser monitorizada.
- A implementação cobre os quatro fluxos identificados; ainda não representa rate limiting global de todas as Server Actions.

## Registo de decisões
- Método MFA inicial: TOTP (aplicação autenticadora), não SMS.
- Obrigatoriedade: administradores; opt-in para clientes, profissionais e empresas.
- Segurança deve ser aplicada no servidor e na base de dados, não apenas na UI.
- Sigla PMP permanece por esclarecer; manter como pendente sem inventar significado.

## Continuidade para a próxima sessão
1. Ler este documento.
2. Manter a Fase 1 como Pendente e a PR #81 em draft; não fazer merge nem deploy.
3. Retomar a branch `security/fase-2-rate-limit` e validar CI, migration, variáveis de ambiente e limites HTTP.
4. Completar o inventário dos restantes endpoints/Server Actions e a monitorização operacional.
5. Só marcar a Fase 2 como concluída depois de existir evidência no ambiente relevante.
