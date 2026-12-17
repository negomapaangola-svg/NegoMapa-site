-- Reversão de 20261217160000_minimo_privilegio_anon.sql.
-- Repõe os privilégios anteriores. Usar só se a migração causar falhas e for necessário repor o acesso.
-- Atenção: repõe acesso de escrita de anon, que é uma falha de segurança.

grant insert, update, delete, truncate, references, trigger on all tables in schema public to anon;
grant select on public.admin_users, public.admin_content_deletion_audit, public.denuncias,
  public.preferencias_notificacao, public.profiles, public.pedidos_produto to anon;
grant truncate, references, trigger on all tables in schema public to authenticated;

grant execute on function public.admin_eliminar_conteudo(text, uuid) to anon, public;
grant execute on function public.impedir_eliminacao_vaga_com_notificacoes() to anon, public;
grant execute on function public.produtos_actualizar_timestamp() to anon, public;
grant execute on function public.proteger_publicacao_servico() to anon, public;
grant execute on function public.proteger_publicacao_vaga() to anon, public;
grant execute on function public.touch_profile_updated_at_b2() to anon, public;
grant execute on function public.validar_referencia_notificacao_vaga() to anon, public;

alter default privileges for role postgres in schema public grant all on tables to anon;
alter default privileges for role postgres in schema public grant execute on functions to anon;
