-- Revisão das funções SECURITY DEFINER (T10, continuação).
-- 1. admin_eliminar_conteudo: a guarda passa a usar public.is_admin(), como as restantes funções
--    de administração. Antes, um administrador com perfil desativado mantinha o acesso.
-- 2. Funções de trigger criar_perfil_provisorio e guard_account_managed_fields: deixam de ser
--    executáveis por clientes. Triggers não precisam de EXECUTE para correr.

create or replace function public.admin_eliminar_conteudo(p_entity_type text, p_entity_id uuid)
 returns void
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  v_admin uuid := auth.uid();
  v_label text;
begin
  if v_admin is null or not public.is_admin() then
    raise exception 'ACESSO_NEGADO';
  end if;

  if p_entity_type = 'servico' then
    select titulo into v_label from public.servicos where id = p_entity_id;
    delete from public.pedidos_servico where servico_id = p_entity_id;
    delete from public.avaliacoes where servico_id = p_entity_id;
    delete from public.denuncias where servico_id = p_entity_id;
    delete from public.servicos where id = p_entity_id;
  elsif p_entity_type = 'vaga' then
    select titulo into v_label from public.vagas where id = p_entity_id;
    delete from public.candidaturas where vaga_id = p_entity_id;
    delete from public.avaliacoes where vaga_id = p_entity_id;
    delete from public.denuncias where vaga_id = p_entity_id;
    delete from public.vagas where id = p_entity_id;
  elsif p_entity_type = 'produto' then
    select titulo into v_label from public.produtos where id = p_entity_id;
    delete from public.produto_imagens where produto_id = p_entity_id;
    delete from public.produtos where id = p_entity_id;
  elsif p_entity_type = 'empresa' then
    select name into v_label from public.companies where id = p_entity_id;

    delete from public.mensagens
    where conversa_id in (select id from public.conversas where empresa_id = p_entity_id);
    delete from public.conversas where empresa_id = p_entity_id;

    delete from public.candidaturas
    where vaga_id in (select id from public.vagas where company_id = p_entity_id);
    delete from public.avaliacoes
    where vaga_id in (select id from public.vagas where company_id = p_entity_id);
    delete from public.denuncias
    where vaga_id in (select id from public.vagas where company_id = p_entity_id);

    delete from public.pedidos_servico
    where servico_id in (select id from public.servicos where company_id = p_entity_id);
    delete from public.avaliacoes
    where servico_id in (select id from public.servicos where company_id = p_entity_id);
    delete from public.denuncias
    where servico_id in (select id from public.servicos where company_id = p_entity_id);

    delete from public.produto_imagens
    where produto_id in (select id from public.produtos where company_id = p_entity_id);

    delete from public.avaliacoes where company_id = p_entity_id;
    delete from public.denuncias where company_id = p_entity_id;
    delete from public.servicos where company_id = p_entity_id;
    delete from public.produtos where company_id = p_entity_id;
    delete from public.vagas where company_id = p_entity_id;
    delete from public.companies where id = p_entity_id;
  else
    raise exception 'TIPO_INVALIDO';
  end if;

  if not found then
    raise exception 'REGISTO_NAO_ENCONTRADO';
  end if;

  insert into public.admin_content_deletion_audit
    (admin_id, entity_type, entity_id, entity_label)
  values
    (v_admin, p_entity_type, p_entity_id, v_label);
end;
$function$;

revoke execute on function public.admin_eliminar_conteudo(text, uuid) from public, anon;
grant execute on function public.admin_eliminar_conteudo(text, uuid) to authenticated;

revoke execute on function negomapa_private.criar_perfil_provisorio() from public, anon, authenticated;
revoke execute on function negomapa_private.guard_account_managed_fields() from public, anon, authenticated;
