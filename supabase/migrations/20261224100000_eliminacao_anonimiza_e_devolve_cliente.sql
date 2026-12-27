-- Fase 4 de contas (M7, M9): eliminação preserva dados de terceiros e devolve a conta a cliente.
-- Não aplicada em produção. Revertível por supabase/rollback/20261224100000_eliminacao_anonimiza_e_devolve_cliente_reversao.sql.

begin;

-- 1. Colunas que passam a aceitar NULL para manter registos de terceiros sem o titular.
alter table public.conversas alter column cliente_id drop not null;
alter table public.pedidos_servico alter column cliente_id drop not null;
alter table public.candidaturas alter column user_id drop not null;
alter table public.candidaturas alter column vaga_id drop not null;
alter table public.mensagens alter column remetente_id drop not null;
alter table public.pedidos_produto alter column empresa_id drop not null;
alter table public.pedidos_produto alter column produto_id drop not null;

-- 2. Proteção de campos: a devolução a cliente só é permitida dentro da função própria
--    (flag local à transação, definida apenas por negomapa_private.devolver_conta_a_cliente).
create or replace function negomapa_private.guard_account_managed_fields()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
BEGIN
  IF NOT public.is_admin() THEN
    IF tg_table_name = 'companies' THEN
      IF new.id IS DISTINCT FROM old.id
         OR new.user_id IS DISTINCT FROM old.user_id
         OR new.slug IS DISTINCT FROM old.slug
         OR new.is_verified IS DISTINCT FROM old.is_verified
         OR new.is_approved IS DISTINCT FROM old.is_approved
         OR new.nif IS DISTINCT FROM old.nif
         OR new.estado_legalizacao IS DISTINCT FROM old.estado_legalizacao
         OR new.documento_legalizacao_url IS DISTINCT FROM old.documento_legalizacao_url
         OR new.documento_legalizacao_path IS DISTINCT FROM old.documento_legalizacao_path
         OR new.documents_url IS DISTINCT FROM old.documents_url
         OR new.estado IS DISTINCT FROM old.estado
         OR new.motivo_decisao IS DISTINCT FROM old.motivo_decisao
         OR new.decidido_em IS DISTINCT FROM old.decidido_em
         OR new.decidido_por IS DISTINCT FROM old.decidido_por
         OR new.created_at IS DISTINCT FROM old.created_at THEN
        RAISE EXCEPTION 'Campos de aprovação, legais e de propriedade só podem ser alterados pela administração'
          USING ERRCODE = '42501';
      END IF;

      IF new.email IS DISTINCT FROM old.email
         AND old.email IS NOT NULL THEN
        RAISE EXCEPTION 'O email empresarial só pode ser alterado pela administração.'
          USING ERRCODE = '42501';
      END IF;
    ELSIF tg_table_name = 'profissionais' THEN
      IF new.id IS DISTINCT FROM old.id
         OR new.user_id IS DISTINCT FROM old.user_id
         OR new.slug IS DISTINCT FROM old.slug
         OR new.estado IS DISTINCT FROM old.estado
         OR new.motivo_rejeicao IS DISTINCT FROM old.motivo_rejeicao
         OR new.avaliado_em IS DISTINCT FROM old.avaliado_em
         OR new.avaliado_por IS DISTINCT FROM old.avaliado_por
         OR new.bi_numero IS DISTINCT FROM old.bi_numero
         OR new.bi_foto_path IS DISTINCT FROM old.bi_foto_path
         OR new.created_at IS DISTINCT FROM old.created_at THEN
        RAISE EXCEPTION 'Campos de aprovação, identificação e propriedade só podem ser alterados pela administração'
          USING ERRCODE = '42501';
      END IF;
    ELSIF tg_table_name = 'profiles' THEN
      IF new.id IS DISTINCT FROM old.id
         OR new.is_admin IS DISTINCT FROM old.is_admin
         OR new.is_active IS DISTINCT FROM old.is_active
         OR new.deleted_at IS DISTINCT FROM old.deleted_at
         OR new.deleted_by IS DISTINCT FROM old.deleted_by
         OR new.deletion_reason IS DISTINCT FROM old.deletion_reason
         OR new.created_at IS DISTINCT FROM old.created_at THEN
        RAISE EXCEPTION 'Campos de função, estado e eliminação só podem ser alterados pela administração'
          USING ERRCODE = '42501';
      END IF;

      IF new.account_type IS DISTINCT FROM old.account_type
         AND old.account_type IS NOT NULL
         AND coalesce(current_setting('negomapa.devolucao_cliente', true), '') IS DISTINCT FROM 'on' THEN
        RAISE EXCEPTION 'O tipo de conta já foi escolhido e não pode ser alterado.'
          USING ERRCODE = '42501';
      END IF;
    END IF;
  END IF;

  RETURN new;
END;
$function$;

-- 3. Devolve a conta a cliente (única via de alteração do tipo depois de escolhido, fora da administração).
create or replace function negomapa_private.devolver_conta_a_cliente(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
BEGIN
  PERFORM set_config('negomapa.devolucao_cliente', 'on', true);
  UPDATE public.profiles SET account_type = 'cliente' WHERE id = p_user_id;
  PERFORM set_config('negomapa.devolucao_cliente', 'off', true);
END;
$function$;

-- 4. Remove uma empresa preservando os registos de outras pessoas.
create or replace function negomapa_private.remover_empresa_preservando_terceiros(p_company_id uuid)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
BEGIN
  -- Anonimização: os triggers de proteção de pedidos bloqueiam a anulação de colunas.
  ALTER TABLE public.pedidos_produto DISABLE TRIGGER trg_proteger_pedido_produto;
  ALTER TABLE public.pedidos_servico DISABLE TRIGGER pedidos_servico_validar_servico;
  -- Candidaturas de terceiros ficam registadas, sem vaga.
  UPDATE public.candidaturas SET vaga_id = NULL
  WHERE vaga_id IN (SELECT id FROM public.vagas WHERE company_id = p_company_id);
  UPDATE public.avaliacoes SET vaga_id = NULL
  WHERE vaga_id IN (SELECT id FROM public.vagas WHERE company_id = p_company_id);
  UPDATE public.denuncias SET vaga_id = NULL
  WHERE vaga_id IN (SELECT id FROM public.vagas WHERE company_id = p_company_id);
  DELETE FROM public.notificacoes
  WHERE referencia_id IN (SELECT id FROM public.vagas WHERE company_id = p_company_id);
  DELETE FROM public.vagas WHERE company_id = p_company_id;

  -- Pedidos de serviço e avaliações de clientes ficam, sem serviço.
  UPDATE public.pedidos_servico SET servico_id = NULL
  WHERE servico_id IN (SELECT id FROM public.servicos WHERE company_id = p_company_id);
  UPDATE public.avaliacoes SET servico_id = NULL
  WHERE servico_id IN (SELECT id FROM public.servicos WHERE company_id = p_company_id);
  UPDATE public.denuncias SET servico_id = NULL
  WHERE servico_id IN (SELECT id FROM public.servicos WHERE company_id = p_company_id);
  DELETE FROM public.servicos WHERE company_id = p_company_id;

  -- Pedidos de produto de clientes ficam, sem empresa nem produto.
  UPDATE public.pedidos_produto SET empresa_id = NULL, produto_id = NULL
  WHERE empresa_id = p_company_id
     OR produto_id IN (SELECT id FROM public.produtos WHERE company_id = p_company_id);
  ALTER TABLE public.produto_imagens DISABLE TRIGGER trg_produto_imagens_validar_minimo;
  DELETE FROM public.produto_imagens
  WHERE produto_id IN (SELECT id FROM public.produtos WHERE company_id = p_company_id);
  ALTER TABLE public.produto_imagens ENABLE TRIGGER trg_produto_imagens_validar_minimo;
  DELETE FROM public.produtos WHERE company_id = p_company_id;

  -- Conversas de clientes ficam, sem empresa; mensagens enviadas pela empresa ficam anónimas.
  UPDATE public.mensagens SET remetente_id = NULL
  WHERE conversa_id IN (SELECT id FROM public.conversas WHERE empresa_id = p_company_id)
    AND remetente_id IN (SELECT user_id FROM public.companies WHERE id = p_company_id);
  UPDATE public.conversas SET empresa_id = NULL WHERE empresa_id = p_company_id;

  UPDATE public.avaliacoes SET company_id = NULL WHERE company_id = p_company_id;
  UPDATE public.denuncias SET company_id = NULL WHERE company_id = p_company_id;
  ALTER TABLE public.pedidos_produto ENABLE TRIGGER trg_proteger_pedido_produto;
  ALTER TABLE public.pedidos_servico ENABLE TRIGGER pedidos_servico_validar_servico;
  DELETE FROM public.companies WHERE id = p_company_id;
END;
$function$;

-- 5. Remove um perfil profissional preservando os registos de outras pessoas.
create or replace function negomapa_private.remover_profissional_preservando_terceiros(p_profissional_id uuid)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
BEGIN
  -- Anonimização: os triggers de proteção de pedidos bloqueiam a anulação de colunas.
  ALTER TABLE public.pedidos_produto DISABLE TRIGGER trg_proteger_pedido_produto;
  ALTER TABLE public.pedidos_servico DISABLE TRIGGER pedidos_servico_validar_servico;
  UPDATE public.pedidos_servico SET servico_id = NULL
  WHERE servico_id IN (SELECT id FROM public.servicos WHERE profissional_id = p_profissional_id);
  UPDATE public.pedidos_servico SET profissional_id = NULL WHERE profissional_id = p_profissional_id;
  UPDATE public.avaliacoes SET servico_id = NULL
  WHERE servico_id IN (SELECT id FROM public.servicos WHERE profissional_id = p_profissional_id);
  UPDATE public.denuncias SET servico_id = NULL
  WHERE servico_id IN (SELECT id FROM public.servicos WHERE profissional_id = p_profissional_id);
  DELETE FROM public.servicos WHERE profissional_id = p_profissional_id;

  UPDATE public.mensagens SET remetente_id = NULL
  WHERE conversa_id IN (SELECT id FROM public.conversas WHERE profissional_id = p_profissional_id)
    AND remetente_id IN (SELECT user_id FROM public.profissionais WHERE id = p_profissional_id);
  UPDATE public.conversas SET profissional_id = NULL WHERE profissional_id = p_profissional_id;

  UPDATE public.avaliacoes SET profissional_id = NULL WHERE profissional_id = p_profissional_id;
  UPDATE public.denuncias SET profissional_id = NULL WHERE profissional_id = p_profissional_id;
  ALTER TABLE public.pedidos_produto ENABLE TRIGGER trg_proteger_pedido_produto;
  ALTER TABLE public.pedidos_servico ENABLE TRIGGER pedidos_servico_validar_servico;
  DELETE FROM public.profissionais WHERE id = p_profissional_id;
END;
$function$;

-- 6. Eliminação da própria conta: apaga o que é do titular e anonimiza o resto.
create or replace function public.eliminar_conta_fisicamente(p_account_id uuid, p_confirmation text)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
DECLARE
  v_actor uuid := auth.uid();
  v_is_admin boolean;
  v_id uuid;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Sessão inválida' USING ERRCODE = '42501';
  END IF;

  IF p_confirmation IS DISTINCT FROM 'ELIMINAR' THEN
    RAISE EXCEPTION 'Confirmação inválida' USING ERRCODE = '22023';
  END IF;

  SELECT public.is_admin() INTO v_is_admin;

  IF v_actor <> p_account_id AND NOT v_is_admin THEN
    RAISE EXCEPTION 'Acesso negado' USING ERRCODE = '42501';
  END IF;

  IF EXISTS (SELECT 1 FROM public.admin_users WHERE user_id = p_account_id) THEN
    RAISE EXCEPTION 'Contas administrativas estão protegidas contra eliminação' USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = p_account_id) THEN
    RAISE EXCEPTION 'Conta não encontrada' USING ERRCODE = 'P0002';
  END IF;

  -- Como empresa e como profissional: remove o registo e preserva os dados de terceiros.
  FOR v_id IN SELECT id FROM public.companies WHERE user_id = p_account_id LOOP
    PERFORM negomapa_private.remover_empresa_preservando_terceiros(v_id);
  END LOOP;

  FOR v_id IN SELECT id FROM public.profissionais WHERE user_id = p_account_id LOOP
    PERFORM negomapa_private.remover_profissional_preservando_terceiros(v_id);
  END LOOP;

  -- Como cliente: os registos de outras pessoas ficam, sem o nome do titular.
  DELETE FROM public.pedidos_produto WHERE cliente_id = p_account_id;

  UPDATE public.account_status_audit SET actor_id = NULL WHERE actor_id = p_account_id;
  UPDATE public.account_status_audit SET target_id = NULL WHERE target_id = p_account_id;
  UPDATE public.admin_account_deletion_audit SET account_id = NULL WHERE account_id = p_account_id;
  UPDATE public.admin_account_deletion_audit SET admin_id = NULL WHERE admin_id = p_account_id;
  UPDATE public.admin_content_deletion_audit SET admin_id = NULL WHERE admin_id = p_account_id;

  DELETE FROM public.admin_messages
  WHERE parent_id IN (SELECT id FROM public.admin_messages WHERE sender_id = p_account_id OR recipient_id = p_account_id);
  DELETE FROM public.admin_messages WHERE sender_id = p_account_id OR recipient_id = p_account_id;

  ALTER TABLE public.pedidos_produto DISABLE TRIGGER trg_proteger_pedido_produto;
  ALTER TABLE public.pedidos_servico DISABLE TRIGGER pedidos_servico_validar_servico;
  UPDATE public.conversas SET cliente_id = NULL WHERE cliente_id = p_account_id;
  UPDATE public.mensagens SET remetente_id = NULL WHERE remetente_id = p_account_id;
  UPDATE public.pedidos_servico SET cliente_id = NULL WHERE cliente_id = p_account_id;
  ALTER TABLE public.pedidos_produto ENABLE TRIGGER trg_proteger_pedido_produto;
  ALTER TABLE public.pedidos_servico ENABLE TRIGGER pedidos_servico_validar_servico;

  DELETE FROM public.candidaturas WHERE user_id = p_account_id;
  UPDATE public.avaliacoes SET user_id = NULL WHERE user_id = p_account_id;
  DELETE FROM public.denuncias WHERE user_id = p_account_id;
  DELETE FROM public.preferencias_cliente WHERE user_id = p_account_id;

  DELETE FROM public.notificacoes WHERE user_id = p_account_id;
  DELETE FROM public.preferencias_notificacao WHERE user_id = p_account_id;
  DELETE FROM public.conta_detalhes WHERE user_id = p_account_id;

  UPDATE public.produtos SET criado_por = NULL WHERE criado_por = p_account_id;
  UPDATE public.produtos SET avaliado_por = NULL WHERE avaliado_por = p_account_id;
  UPDATE public.denuncias SET resolvida_por = NULL WHERE resolvida_por = p_account_id;

  DELETE FROM public.profiles WHERE id = p_account_id;
  DELETE FROM auth.users WHERE id = p_account_id;

  RETURN jsonb_build_object('eliminado', true, 'account_id', p_account_id);
END;
$function$;

-- 7. Administração: eliminar empresa usa a mesma remoção e devolve a conta a cliente (M7).
create or replace function public.admin_eliminar_conteudo(p_entity_type text, p_entity_id uuid)
returns void
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_admin uuid := auth.uid();
  v_label text;
  v_owner uuid;
  v_encontrado boolean := false;
begin
  if v_admin is null or not public.is_admin() then
    raise exception 'ACESSO_NEGADO';
  end if;

  if p_entity_type = 'servico' then
    select titulo into v_label from public.servicos where id = p_entity_id;
    v_encontrado := found;
    delete from public.pedidos_servico where servico_id = p_entity_id;
    delete from public.avaliacoes where servico_id = p_entity_id;
    delete from public.denuncias where servico_id = p_entity_id;
    delete from public.servicos where id = p_entity_id;
  elsif p_entity_type = 'vaga' then
    select titulo into v_label from public.vagas where id = p_entity_id;
    v_encontrado := found;
    delete from public.candidaturas where vaga_id = p_entity_id;
    delete from public.avaliacoes where vaga_id = p_entity_id;
    delete from public.denuncias where vaga_id = p_entity_id;
    delete from public.vagas where id = p_entity_id;
  elsif p_entity_type = 'produto' then
    select titulo into v_label from public.produtos where id = p_entity_id;
    v_encontrado := found;
    delete from public.produto_imagens where produto_id = p_entity_id;
    delete from public.produtos where id = p_entity_id;
  elsif p_entity_type = 'empresa' then
    select name, user_id into v_label, v_owner from public.companies where id = p_entity_id;
    v_encontrado := found;
    if v_encontrado then
      perform negomapa_private.remover_empresa_preservando_terceiros(p_entity_id);
      perform negomapa_private.devolver_conta_a_cliente(v_owner);
    end if;
  else
    raise exception 'TIPO_INVALIDO';
  end if;

  if not v_encontrado then
    raise exception 'REGISTO_NAO_ENCONTRADO';
  end if;

  insert into public.admin_content_deletion_audit
    (admin_id, entity_type, entity_id, entity_label)
  values
    (v_admin, p_entity_type, p_entity_id, v_label);
end;
$function$;

-- 8. Dono: apaga a própria empresa ou perfil profissional por função (sem DELETE direto), devolvendo a conta a cliente.
create or replace function public.eliminar_empresa_propria(p_company_id uuid)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
DECLARE
  v_owner uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Sessão inválida' USING ERRCODE = '42501';
  END IF;

  SELECT user_id INTO v_owner FROM public.companies WHERE id = p_company_id;
  IF NOT FOUND OR v_owner IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'Acesso negado' USING ERRCODE = '42501';
  END IF;

  PERFORM negomapa_private.remover_empresa_preservando_terceiros(p_company_id);
  PERFORM negomapa_private.devolver_conta_a_cliente(v_owner);
  RETURN jsonb_build_object('eliminado', true);
END;
$function$;

create or replace function public.eliminar_perfil_profissional_proprio(p_profissional_id uuid)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
DECLARE
  v_owner uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Sessão inválida' USING ERRCODE = '42501';
  END IF;

  SELECT user_id INTO v_owner FROM public.profissionais WHERE id = p_profissional_id;
  IF NOT FOUND OR v_owner IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'Acesso negado' USING ERRCODE = '42501';
  END IF;

  PERFORM negomapa_private.remover_profissional_preservando_terceiros(p_profissional_id);
  PERFORM negomapa_private.devolver_conta_a_cliente(v_owner);
  RETURN jsonb_build_object('eliminado', true);
END;
$function$;

-- 9. Sem DELETE direto de empresas e perfis profissionais (M7).
drop policy if exists companies_delete on public.companies;
drop policy if exists profissionais_delete on public.profissionais;

-- 10. Permissões: funções auxiliares só para funções definer; funções do dono só para autenticados.
revoke execute on function negomapa_private.devolver_conta_a_cliente(uuid) from public, anon, authenticated;
revoke execute on function negomapa_private.remover_empresa_preservando_terceiros(uuid) from public, anon, authenticated;
revoke execute on function negomapa_private.remover_profissional_preservando_terceiros(uuid) from public, anon, authenticated;
revoke execute on function public.eliminar_empresa_propria(uuid) from public, anon;
grant execute on function public.eliminar_empresa_propria(uuid) to authenticated;
revoke execute on function public.eliminar_perfil_profissional_proprio(uuid) from public, anon;
grant execute on function public.eliminar_perfil_profissional_proprio(uuid) to authenticated;

commit;
