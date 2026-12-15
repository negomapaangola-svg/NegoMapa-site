# Plano de execução — Segurança NegóMapa

**Repositório:** NegoMapa-site  
**Documento de continuidade entre sessões:** manter este ficheiro atualizado em cada fase.  
**Estado geral:** Pendente — Fase 1 (aguarda validação de ambiente e testes)  
**Última atualização:** 2026-12-15

## Objetivo e regras

Executar uma auditoria e correção progressiva dos controlos de segurança, sem comprometer dados, contas, permissões, funcionalidades ou migrações existentes.

Cada requisito só pode ser marcado como **Aprovado** quando existir: (1) implementação/configuração, (2) teste técnico, (3) evidência no ambiente relevante e (4) registo do resultado. Distinguir sempre evidência de código de configuração operacional.

Não aplicar alterações diretamente em produção sem revisão, plano de reversão e autorização apropriada. Nunca incluir dumps com dados, credenciais, tokens ou segredos no repositório.

## Fases

| Fase | Âmbito | Prioridade | Estado |
|---:|---|---|---|
| 1 | MFA e segurança de autenticação | Crítica | Pendente |
| 2 | Rate limiting e proteção anti-abuso | Crítica | Pendente |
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

## Registo de decisões
- Método MFA inicial: TOTP (aplicação autenticadora), não SMS.
- Obrigatoriedade: administradores; opt-in para clientes, profissionais e empresas.
- Segurança deve ser aplicada no servidor e na base de dados, não apenas na UI.
- Sigla PMP permanece por esclarecer; manter como pendente sem inventar significado.

## Continuidade para a próxima sessão
1. Ler este documento.
2. Verificar estado da branch `security/fase-1-mfa` e PR associada.
3. Retomar os itens não concluídos da Fase 1.
4. Concluir os bloqueios listados na Fase 1, obter evidência no Supabase de teste/produção conforme apropriado e actualizar este documento.
5. Não iniciar Fase 2 antes de a Fase 1 estar validada e aceite.
