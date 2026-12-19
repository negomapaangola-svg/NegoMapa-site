# Monitorização e alertas

## O que já existe

- **Erros da aplicação (Vercel)**: registados nos registos de execução. Consultar com a ferramenta de erros de execução
  do projeto (últimas 24 h ou 7 dias, agrupados por tipo). Plano gratuito: os registos de execução ficam
  disponíveis por pouco tempo (uma hora nos registos de execução individuais), por isso a análise tem de ser feita
  regularmente.
- **Base de dados (Supabase)**: consultores de segurança, desempenho e saúde no painel. Rever depois de cada migração.
- **Páginas de erro**: `src/app/error.tsx`, `src/app/global-error.tsx` e `src/app/not-found.tsx`. Mostram uma mensagem
  clara e um código de referência. Não mostram detalhes técnicos nem dados pessoais.

## Linha de base (17/12/2026, últimos 7 dias)

Sete grupos de erros, todos de regras de negócio ou validação: publicação de produto sem empresa aprovada ou sem
imagem válida, pedido sem stock, e um erro de permissão (42501) em criação de pedido de produto a 16/12/2026.
Este último é anterior às alterações de T10. Se reaparecer, investigar antes de qualquer outra alteração.

## Alertas recomendados (configurar manualmente)

1. **Disponibilidade externa** (UptimeRobot, plano gratuito): **configurado em 18/12/2026**. Pede a página inicial
   a cada 5 minutos e avisa o responsável quando não responde. Rever a conta se o responsável mudar.
2. **Pico de erros**: no painel da Vercel, alerta quando o número de erros de execução sobe acima do habitual.
3. **Consultores do Supabase**: rever mensalmente, ou depois de cada migração, os avisos de segurança.

## Registos sem dados pessoais (M5)

- Os erros são registados com `registarErro` (`src/lib/log-seguro.ts`): fica o contexto e o código do erro
  (por exemplo `[código 23505]`), nunca o objeto completo. O Supabase pode incluir valores reais na
  mensagem de detalhe (por exemplo um email já existente), e essa mensagem não deve chegar aos registos.
- Ao acrescentar novos registos, usar `registarErro` em vez de `console.error(..., error)`.

## Ainda não implementado

- Captura de erros com contexto (por exemplo Sentry). Precisa de conta e de uma chave (DSN). Decisão a tomar.
- Alertas automáticos sobre falhas de cópias de segurança: o workflow falha, mas o aviso chega apenas pelo
  GitHub. Ligar as notificações do GitHub ao email do responsável.
