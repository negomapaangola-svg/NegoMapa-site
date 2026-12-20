# Requisitos de UX — Fluxo de serviços

Este documento transforma as leis de UX seleccionadas em critérios verificáveis para o percurso de profissionais independentes, empresas e clientes.

## Objectivos
1. Publicar um serviço sem sobrecarregar o prestador.
2. Permitir comparar serviços e identificar claramente quem os presta.
3. Enviar um pedido com contexto suficiente e sem dúvidas sobre o destinatário.
4. Permitir que o prestador responda e acompanhe os pedidos sem perder contexto.
5. Manter ambas as partes informadas até ao encerramento do pedido.

## Requisitos por etapa

### 1. Criação e publicação
- Dividir o formulário em grupos lógicos: dados do serviço, preço, localização, disponibilidade e revisão.
- Mostrar progresso e campos obrigatórios/opcionais.
- Preservar rascunhos e valores em caso de erro.
- Validar e normalizar entradas no servidor; apresentar erros junto dos campos.
- Pré-preencher dados da conta sempre que forem fiáveis e disponíveis.
- Antes de publicar, apresentar uma pré-visualização e explicar o que ficará público.

Leis relacionadas: Hick, Miller, Tesler, Postel, Zeigarnik, Goal-Gradient, Proximidade, Fitts e Ease.

### 2. Catálogo e detalhe
- Em cada cartão, tornar evidentes título, categoria, localização, preço ou “Preço sob consulta” e nome do prestador.
- Distinguir explicitamente “Empresa” de “Profissional”.
- Tornar o cartão navegável e manter acções secundárias (ex.: WhatsApp) com áreas de toque independentes.
- No detalhe, manter o CTA principal visível e explicar o que acontece depois do pedido.
- Evitar apresentar dados indisponíveis como se fossem conhecidos.

Leis relacionadas: Staging, Jakob, Von Restorff, Proximidade, Fitts, Bigger Hit Areas, Overall Appeal e Aesthetic-Usability.

### 3. Pedido do cliente
- Repetir o serviço e o prestador seleccionados antes da submissão.
- Pré-preencher o título com o serviço, mantendo-o editável.
- Separar campos obrigatórios e opcionais e explicar o formato esperado.
- Usar alvos de toque com pelo menos 44 px e foco visível.
- Bloquear submissões repetidas enquanto o pedido está a ser enviado.
- Confirmar o envio com o nome do prestador e uma ligação para acompanhar o pedido.
- Actualizar a lista de pedidos após o envio.

Leis relacionadas: Anticipation, Follow Through, Snappy Timing, Doherty, Postel, Tesler, Fitts, Bigger Hit Areas e Ease.

### 4. Caixa de entrada do prestador
- Ordenar pedidos recentes primeiro.
- Dar destaque a pedidos novos e pendentes, sem depender apenas da cor.
- Agrupar descrição, contacto, data pretendida e orçamento.
- Apresentar apenas transições válidas para o estado actual.
- Confirmar visualmente cada alteração e disponibilizar feedback em caso de erro.
- Manter controlos acessíveis por teclado e com alvos de toque generosos.

Leis relacionadas: Frequency of Use, Staging, Von Restorff, Follow Through, Snappy Timing, Proximidade e Hick.

### 5. Acompanhamento pelo cliente
- Mostrar estado, data de envio, prestador e serviço.
- Explicar o significado do estado e o próximo passo esperado.
- Distinguir estados activos, finais e cancelados com texto e não apenas cor.
- Permitir cancelar apenas enquanto a regra de negócio o autorizar.
- Actualizar o acompanhamento depois de uma resposta do prestador.

Leis relacionadas: Pose to Pose, Follow Through, Peak-End, Doherty, Proximidade e Overall Appeal.

## Critérios transversais
- Interface responsiva, com prioridade à utilização móvel.
- Contraste adequado, foco visível, labels associados e mensagens acessíveis (aria-live/role=status).
- Animações curtas e não essenciais; respeitar preferência por movimento reduzido.
- Não usar animação para substituir rótulos, estados ou confirmação textual.
- Manter linguagem consistente entre cliente, profissional e empresa.
- Priorizar tarefas frequentes e reduzir passos sem remover informação necessária.

## Critérios de aceitação
- Um cliente consegue identificar se o prestador é empresa ou profissional antes de pedir.
- O formulário confirma explicitamente o destinatário e o serviço.
- Após submissão, o utilizador recebe feedback e encontra o pedido na lista sem recarregar manualmente.
- O prestador identifica rapidamente pedidos novos e compreende as acções disponíveis.
- Cada estado tem rótulo textual e explicação compreensível.
- Os controlos principais têm pelo menos 44 px de altura e foco visível.
- Erros de validação são apresentados em linguagem clara, sem apagar os dados já introduzidos.
