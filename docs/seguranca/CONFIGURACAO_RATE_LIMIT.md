# Configuração operacional do rate limiting

A Fase 2 exige duas variáveis exclusivamente do servidor:

- SUPABASE_SERVICE_ROLE_KEY: chave de serviço do projecto Supabase, mantida apenas no ambiente de servidor. Nunca usar prefixo NEXT_PUBLIC_.
- RATE_LIMIT_HMAC_SECRET: segredo aleatório exclusivo para gerar HMAC-SHA-256 dos identificadores. Deve ter pelo menos 32 caracteres e não pode ser reutilizado de outras aplicações.

## Ambientes

Configurar ambas as variáveis nos ambientes Vercel necessários (Preview e Production) e voltar a publicar o deployment depois de guardar as alterações. Não colocar valores reais em ficheiros, commits, issues, logs ou mensagens.

A ausência de qualquer variável, falha de ligação à RPC ou erro de validação faz os fluxos protegidos responderem com 503. Este comportamento é intencional: não desactivar silenciosamente a protecção.

## Rotação

A rotação de RATE_LIMIT_HMAC_SECRET altera as chaves HMAC e reinicia os contadores activos para os identificadores afectados. Fazer a rotação de forma coordenada, registar a data e monitorizar o tráfego e os bloqueios após a alteração.

## Limites iniciais

| Fluxo | Limite | Bloqueio |
|---|---:|---:|
| Login por IP | 10 / 15 min | 15 min |
| Login por email | 5 / 15 min | 15 min |
| Pesquisa pública | 60 / min | 1 min |
| Acesso a BI | 20 / min / conta | 5 min |
| Proxy de imagens | 120 / min | 1 min |

Os valores são uma baseline inicial e devem ser ajustados com métricas reais, evitando bloquear utilizadores legítimos em redes partilhadas.

## Privacidade e retenção

A tabela privada guarda apenas HMAC-SHA-256, contagem e timestamps. O segredo HMAC não é guardado na base de dados. A limpeza de entradas antigas é oportunista após 48 horas; a operação deve monitorizar o crescimento da tabela e adoptar uma limpeza agendada quando houver acesso operacional ao projecto.
