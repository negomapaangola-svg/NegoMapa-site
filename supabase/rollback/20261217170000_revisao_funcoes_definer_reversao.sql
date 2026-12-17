-- Reversão de 20261217170000_revisao_funcoes_definer.sql.
-- Repõe a guarda antiga de admin_eliminar_conteudo (só admin_users) e o EXECUTE das funções de trigger.
-- Nota: o corpo antigo está em 20261217160000 e nas versões anteriores; reverter só se for mesmo necessário.

grant execute on function negomapa_private.criar_perfil_provisorio() to public, anon, authenticated;
grant execute on function negomapa_private.guard_account_managed_fields() to public, anon, authenticated;
