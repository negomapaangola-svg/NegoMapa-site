-- T10: mínimo privilégio na base de dados.
-- 1. Visitantes anónimos (anon) deixam de poder escrever, truncar ou ler tabelas privadas.
--    As vistas públicas e as políticas RLS de leitura pública mantêm-se.
-- 2. Utilizadores autenticados perdem TRUNCATE, REFERENCES e TRIGGER (TRUNCATE ignora RLS).
-- 3. Funções sensíveis deixam de ser executáveis por anon e PUBLIC.
-- 4. Novos objetos criados por postgres deixam de receber acesso a anon por omissão.

revoke insert, update, delete, truncate, references, trigger on all tables in schema public from anon;

revoke select on
  public.admin_users,
  public.admin_content_deletion_audit,
  public.denuncias,
  public.preferencias_notificacao,
  public.profiles,
  public.pedidos_produto
from anon;

revoke truncate, references, trigger on all tables in schema public from authenticated;

revoke execute on function public.admin_eliminar_conteudo(text, uuid) from public, anon;
grant execute on function public.admin_eliminar_conteudo(text, uuid) to authenticated;

revoke execute on function public.impedir_eliminacao_vaga_com_notificacoes() from public, anon;
revoke execute on function public.produtos_actualizar_timestamp() from public, anon;
revoke execute on function public.proteger_publicacao_servico() from public, anon;
revoke execute on function public.proteger_publicacao_vaga() from public, anon;
revoke execute on function public.touch_profile_updated_at_b2() from public, anon;
revoke execute on function public.validar_referencia_notificacao_vaga() from public, anon;

alter default privileges for role postgres in schema public revoke all on tables from anon;
alter default privileges for role postgres in schema public revoke execute on functions from anon;
