-- Reversão da migração 20261224100000: repõe as funções, políticas e colunas anteriores.
-- Atenção: repor NOT NULL falha se já existirem registos anonimizados (NULL). Nesse caso,
-- resolver esses registos antes de reverter.
begin;

drop function if exists public.eliminar_empresa_propria(uuid);
drop function if exists public.eliminar_perfil_profissional_proprio(uuid);
drop function if exists negomapa_private.remover_empresa_preservando_terceiros(uuid);
drop function if exists negomapa_private.remover_profissional_preservando_terceiros(uuid);
drop function if exists negomapa_private.devolver_conta_a_cliente(uuid);

-- Políticas DELETE de empresas e perfis profissionais.
create policy companies_delete on public.companies
  for delete to authenticated
  using (
    (select is_admin())
    or user_id = (select auth.uid())
  );

create policy profissionais_delete on public.profissionais
  for delete to authenticated
  using (
    (select is_admin())
    or user_id = (select auth.uid())
  );

-- Proteção de campos anterior (sem exceção de devolução a cliente).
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
         AND old.account_type IS NOT NULL THEN
        RAISE EXCEPTION 'O tipo de conta já foi escolhido e não pode ser alterado.'
          USING ERRCODE = '42501';
      END IF;
    END IF;
  END IF;

  RETURN new;
END;
$function$;

-- Eliminação da conta anterior (versão em produção antes de 20261224100000).
create or replace function public.eliminar_conta_fisicamente(p_account_id uuid, p_confirmation text)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
DECLARE
  v_actor uuid := auth.uid();
  v_is_admin boolean;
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

  DELETE FROM public.pedidos_produto
  WHERE cliente_id = p_account_id
     OR empresa_id IN (SELECT id FROM public.companies WHERE user_id = p_account_id)
     OR produto_id IN (
       SELECT p.id
       FROM public.produtos p
       JOIN public.companies c ON c.id = p.company_id
       WHERE c.user_id = p_account_id
     );

  UPDATE public.account_status_audit SET actor_id = NULL WHERE actor_id = p_account_id;
  UPDATE public.account_status_audit SET target_id = NULL WHERE target_id = p_account_id;
  UPDATE public.admin_account_deletion_audit SET account_id = NULL WHERE account_id = p_account_id;
  UPDATE public.admin_account_deletion_audit SET admin_id = NULL WHERE admin_id = p_account_id;
  UPDATE public.admin_content_deletion_audit SET admin_id = NULL WHERE admin_id = p_account_id;

  DELETE FROM public.admin_messages
  WHERE parent_id IN (SELECT id FROM public.admin_messages WHERE sender_id = p_account_id OR recipient_id = p_account_id);

  DELETE FROM public.admin_messages WHERE sender_id = p_account_id OR recipient_id = p_account_id;

  PERFORM 1 FROM public.companies WHERE user_id = p_account_id;
  IF FOUND THEN
    ALTER TABLE public.produto_imagens DISABLE TRIGGER trg_produto_imagens_validar_minimo;

    DELETE FROM public.produto_imagens WHERE produto_id IN (SELECT id FROM public.produtos WHERE company_id IN (SELECT id FROM public.companies WHERE user_id = p_account_id));
    DELETE FROM public.produtos WHERE company_id IN (SELECT id FROM public.companies WHERE user_id = p_account_id);

    DELETE FROM public.candidaturas WHERE vaga_id IN (SELECT id FROM public.vagas WHERE company_id IN (SELECT id FROM public.companies WHERE user_id = p_account_id));
    DELETE FROM public.avaliacoes WHERE vaga_id IN (SELECT id FROM public.vagas WHERE company_id IN (SELECT id FROM public.companies WHERE user_id = p_account_id));
    DELETE FROM public.denuncias WHERE vaga_id IN (SELECT id FROM public.vagas WHERE company_id IN (SELECT id FROM public.companies WHERE user_id = p_account_id));
    DELETE FROM public.notificacoes WHERE referencia_id IN (SELECT id FROM public.vagas WHERE company_id IN (SELECT id FROM public.companies WHERE user_id = p_account_id));
    DELETE FROM public.vagas WHERE company_id IN (SELECT id FROM public.companies WHERE user_id = p_account_id);

    DELETE FROM public.pedidos_servico WHERE servico_id IN (SELECT id FROM public.servicos WHERE company_id IN (SELECT id FROM public.companies WHERE user_id = p_account_id));
    DELETE FROM public.avaliacoes WHERE servico_id IN (SELECT id FROM public.servicos WHERE company_id IN (SELECT id FROM public.companies WHERE user_id = p_account_id));
    DELETE FROM public.denuncias WHERE servico_id IN (SELECT id FROM public.servicos WHERE company_id IN (SELECT id FROM public.companies WHERE user_id = p_account_id));
    DELETE FROM public.servicos WHERE company_id IN (SELECT id FROM public.companies WHERE user_id = p_account_id);

    DELETE FROM public.mensagens WHERE conversa_id IN (SELECT id FROM public.conversas WHERE empresa_id IN (SELECT id FROM public.companies WHERE user_id = p_account_id));
    DELETE FROM public.conversas WHERE empresa_id IN (SELECT id FROM public.companies WHERE user_id = p_account_id);

    DELETE FROM public.avaliacoes WHERE company_id IN (SELECT id FROM public.companies WHERE user_id = p_account_id);
    DELETE FROM public.denuncias WHERE company_id IN (SELECT id FROM public.companies WHERE user_id = p_account_id);
    DELETE FROM public.companies WHERE user_id = p_account_id;

    ALTER TABLE public.produto_imagens ENABLE TRIGGER trg_produto_imagens_validar_minimo;
  END IF;

  PERFORM 1 FROM public.profissionais WHERE user_id = p_account_id;
  IF FOUND THEN
    DELETE FROM public.pedidos_servico WHERE profissional_id IN (SELECT id FROM public.profissionais WHERE user_id = p_account_id);
    DELETE FROM public.avaliacoes WHERE servico_id IN (SELECT id FROM public.servicos WHERE profissional_id IN (SELECT id FROM public.profissionais WHERE user_id = p_account_id));
    DELETE FROM public.denuncias WHERE servico_id IN (SELECT id FROM public.servicos WHERE profissional_id IN (SELECT id FROM public.profissionais WHERE user_id = p_account_id));
    DELETE FROM public.servicos WHERE profissional_id IN (SELECT id FROM public.profissionais WHERE user_id = p_account_id);

    DELETE FROM public.mensagens WHERE conversa_id IN (SELECT id FROM public.conversas WHERE profissional_id IN (SELECT id FROM public.profissionais WHERE user_id = p_account_id));
    DELETE FROM public.conversas WHERE profissional_id IN (SELECT id FROM public.profissionais WHERE user_id = p_account_id);

    DELETE FROM public.avaliacoes WHERE profissional_id IN (SELECT id FROM public.profissionais WHERE user_id = p_account_id);
    DELETE FROM public.denuncias WHERE profissional_id IN (SELECT id FROM public.profissionais WHERE user_id = p_account_id);
    DELETE FROM public.profissionais WHERE user_id = p_account_id;
  END IF;

  DELETE FROM public.candidaturas WHERE user_id = p_account_id;
  DELETE FROM public.pedidos_servico WHERE cliente_id = p_account_id;

  DELETE FROM public.mensagens WHERE conversa_id IN (SELECT id FROM public.conversas WHERE cliente_id = p_account_id);
  DELETE FROM public.conversas WHERE cliente_id = p_account_id;

  DELETE FROM public.avaliacoes WHERE user_id = p_account_id;
  DELETE FROM public.denuncias WHERE user_id = p_account_id;
  DELETE FROM public.preferencias_cliente WHERE user_id = p_account_id;

  DELETE FROM public.notificacoes WHERE user_id = p_account_id;
  DELETE FROM public.preferencias_notificacao WHERE user_id = p_account_id;
  DELETE FROM public.conta_detalhes WHERE user_id = p_account_id;

  UPDATE public.companies SET decidido_por = NULL WHERE decidido_por = p_account_id;
  UPDATE public.produtos SET criado_por = NULL WHERE criado_por = p_account_id;
  UPDATE public.produtos SET avaliado_por = NULL WHERE avaliado_por = p_account_id;
  UPDATE public.denuncias SET resolvida_por = NULL WHERE resolvida_por = p_account_id;
  UPDATE public.profissionais SET avaliado_por = NULL WHERE avaliado_por = p_account_id;

  DELETE FROM public.profiles WHERE id = p_account_id;
  DELETE FROM auth.users WHERE id = p_account_id;

  RETURN jsonb_build_object('eliminado', true, 'account_id', p_account_id);
END;
$function$;

-- Administração: versão anterior, que apagava a empresa sem devolver a conta a cliente.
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

-- Colunas voltam a NOT NULL (falha se existirem registos anonimizados).
alter table public.conversas alter column cliente_id set not null;
alter table public.pedidos_servico alter column cliente_id set not null;
alter table public.candidaturas alter column user_id set not null;
alter table public.candidaturas alter column vaga_id set not null;
alter table public.mensagens alter column remetente_id set not null;
alter table public.pedidos_produto alter column empresa_id set not null;
alter table public.pedidos_produto alter column produto_id set not null;

commit;
