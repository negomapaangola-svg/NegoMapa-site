-- Reversão de 20261222120000: remove a função atómica de eliminação própria.
-- Não repõe qualquer dado; a eliminação já concluída não é revertida por este ficheiro.
begin;

drop function if exists public.eliminar_conta_propria_completa(text);

commit;
