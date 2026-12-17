begin;

-- Reversão de 20261217140000: remove a função de limite e a tabela de eventos.
-- Sem a função, os pedidos deixam de ser limitados (repõe o estado anterior).

drop function if exists public.registar_evento_limite(text);
drop table if exists negomapa_private.limite_eventos;

commit;
