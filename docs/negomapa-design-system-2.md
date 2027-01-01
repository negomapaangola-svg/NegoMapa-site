# NegóMapa Design System 2.0

## Objectivo
Criar uma experiência moderna, clara e acolhedora para clientes, profissionais e empresas. A referência é a clareza, o feedback imediato e a consistência de interação popularizados por produtos como o Duolingo — sem copiar a sua identidade, personagens ou gamificação.

## Princípios
1. A tarefa principal de cada ecrã deve ser evidente.
2. O movimento confirma uma ação ou orienta a atenção; não deve atrasar tarefas.
3. Cor comunica função e estado, não é decoração.
4. Componentes partilhados devem manter comportamento e espaçamento consistentes.
5. A experiência deve funcionar com toque, teclado, leitores de ecrã e movimento reduzido.

## Cores de marca
| Token | Valor | Utilização |
|---|---|---|
| Navy | `#0F2A4A` | Estrutura, títulos e elementos de confiança |
| Orange | `#FF5A1F` | Ação principal e destaque |
| Gold | `#F5B400` | Destaques pontuais |
| Green | `#2FB573` | Sucesso e progresso |
| White | `#FFFFFF` | Superfícies e cartões |

Os tokens CSS são `--nm-brand-navy`, `--nm-brand-orange`, `--nm-brand-gold` e `--nm-brand-green`. Os tokens existentes do Tailwind mantêm-se compatíveis para evitar alterações involuntárias em páginas antigas.

## Superfícies e componentes
- Cartões: cantos de 16 px, contorno discreto e sombra curta.
- Cartões interactivos: elevação de 2 px apenas em hover; em toque não dependem do hover.
- Botões: área de toque mínima de 44 px, cantos arredondados, estado pressionado perceptível e foco visível.
- Formulários: rótulos persistentes, erros junto ao campo e estado de envio com `aria-busy`.
- Navegação: manter posição e hierarquia consistentes entre áreas públicas e autenticadas.

## Movimento e feedback
| Padrão | Duração orientadora | Utilização |
|---|---:|---|
| Resposta de toque | 140 ms | Botões e controlos |
| Transição comum | 200 ms | Cartões e estados |
| Entrada de conteúdo | 280 ms | Conteúdo de página |
| Confirmação | 360 ms | Sucesso pontual |
| Progresso | 420 ms | Alteração de progresso |

Classes disponíveis:
- `.nm-page-enter`: entrada subtil de conteúdo.
- `.nm-feedback-success`: confirmação visual breve.
- `.nm-skeleton`: placeholder de carregamento.
- `.nm-progress-track` e `.nm-progress-fill`: progresso.
- `.nm-card` e `.nm-card-interactive`: superfícies.
- `.nm-button-depth`: resposta de pressão.

A preferência `prefers-reduced-motion` desativa os movimentos não essenciais. Não aplicar animações em loop a elementos que não estejam a comunicar carregamento.

## Ilustração e personagem
A mascote, se vier a ser criada, deve ter desenho original e ser usada apenas em onboarding, estados vazios e confirmações com valor emocional. Não substituir informação funcional por ilustrações nem usar a mascote em todos os ecrãs.

## Estados
- Carregamento: skeletons com dimensões próximas ao conteúdo final.
- Sucesso: confirmação curta, texto explícito e animação discreta.
- Erro: mensagem clara, próxima da ação ou campo que falhou; nunca depender apenas da cor.
- Vazio: explicar por que não há conteúdo e apresentar uma próxima ação relevante.
- Desactivado: contraste suficiente para continuar legível, sem sugerir que o controlo está activo.

## Acessibilidade e desempenho
- Respeitar movimento reduzido e contraste elevado.
- Manter foco de teclado visível.
- Não usar cor como único indicador de estado.
- Evitar animações de layout extensas, partículas e efeitos permanentes.
- Priorizar CSS leve e não adicionar dependências de animação para microinterações simples.

## Aplicação gradual
Aplicar os tokens e componentes partilhados primeiro. Depois migrar páginas por área, validando em mobile e desktop, tema claro/escuro e estados de carregamento/erro/sucesso. Não alterar regras de negócio ou fluxos de autenticação neste trabalho.
