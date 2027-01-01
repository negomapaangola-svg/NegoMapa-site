begin;
CREATE OR REPLACE FUNCTION negomapa_private.guard_account_managed_fields()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  IF NOT public.is_admin() THEN
    IF tg_table_name = 'companies' AND current_setting('negomapa.reabertura_empresa', true) IS DISTINCT FROM 'on' THEN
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
         OR new.bi_numero IS DISTINCT FROM old.bi_numero
         OR new.bi_foto_path IS DISTINCT FROM old.bi_foto_path
         OR new.created_at IS DISTINCT FROM old.created_at THEN
        RAISE EXCEPTION 'Campos de aprovação, identificação e propriedade só podem ser alterados pela administração'
          USING ERRCODE = '42501';
      END IF;

      IF current_setting('negomapa.reabertura_profissional', true) IS DISTINCT FROM 'on'
         AND (new.estado IS DISTINCT FROM old.estado
              OR new.motivo_rejeicao IS DISTINCT FROM old.motivo_rejeicao
              OR new.avaliado_em IS DISTINCT FROM old.avaliado_em
              OR new.avaliado_por IS DISTINCT FROM old.avaliado_por) THEN
        RAISE EXCEPTION 'Campos de aprovação, identificação e propriedade só podem ser alterados pela administração'
          USING ERRCODE = '42501';
      END IF;
    ELSIF tg_table_name = 'profiles' THEN
      IF new.id IS DISTINCT FROM old.id
         OR new.is_admin IS DISTINCT FROM old.is_admin
         OR new.deleted_at IS DISTINCT FROM old.deleted_at
         OR new.deleted_by IS DISTINCT FROM old.deleted_by
         OR new.deletion_reason IS DISTINCT FROM old.deletion_reason
         OR new.created_at IS DISTINCT FROM old.created_at THEN
        RAISE EXCEPTION 'Campos de função, estado e eliminação só podem ser alterados pela administração'
          USING ERRCODE = '42501';
      END IF;
      IF new.is_active IS DISTINCT FROM old.is_active
         AND current_setting('negomapa.account_lifecycle', true) IS DISTINCT FROM 'on' THEN
        RAISE EXCEPTION 'O estado da conta só pode ser alterado pelo fluxo de candidatura ou administração'
          USING ERRCODE = '42501';
      END IF;

      IF new.account_type IS DISTINCT FROM old.account_type THEN
        IF new.account_type = 'cliente'
           AND coalesce(current_setting('negomapa.customer_signup', true), '') IS DISTINCT FROM 'on' THEN
          RAISE EXCEPTION 'O tipo cliente só pode ser atribuído pelo formulário completo de cadastro.'
            USING ERRCODE = '42501';
        END IF;
        IF new.account_type IN ('profissional','empresa')
           AND coalesce(current_setting('negomapa.account_lifecycle', true), '') IS DISTINCT FROM 'on' THEN
          RAISE EXCEPTION 'O tipo profissional ou empresa só pode ser atribuído após aprovação administrativa.'
            USING ERRCODE = '42501';
        END IF;
        IF old.account_type IS NOT NULL
           AND coalesce(current_setting('negomapa.devolucao_cliente', true), '') IS DISTINCT FROM 'on' THEN
          RAISE EXCEPTION 'O tipo de conta já foi escolhido e não pode ser alterado.'
            USING ERRCODE = '42501';
        END IF;
      END IF;
    END IF;
  END IF;

  RETURN new;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.complete_customer_signup(p_nome text, p_morada text, p_telefone text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_user uuid := auth.uid(); v_type text; v_status text;
begin
  if v_user is null or public.is_admin() then raise exception 'Sessão inválida' using errcode = '42501'; end if;
  if p_nome is null or char_length(btrim(p_nome)) not between 2 and 80
     or p_morada is null or char_length(btrim(p_morada)) not between 5 and 240
     or p_telefone is null or p_telefone !~ '^\+?[0-9 ()-]{7,20}$'
     or length(regexp_replace(p_telefone, '[^0-9]', '', 'g')) not between 7 and 15 then
    raise exception 'Preencha nome, morada e telefone válidos.' using errcode = '22023';
  end if;
  if exists (select 1 from public.account_type_change_requests where user_id = v_user) then
    raise exception 'Esta identidade tem uma candidatura profissional ou empresarial; não pode ser convertida em cliente.' using errcode = '22023';
  end if;
  select account_type, account_status into v_type, v_status from public.profiles where id = v_user for update;
  if not found then raise exception 'Perfil de autenticação não encontrado.' using errcode = 'P0002'; end if;
  if v_status is distinct from 'active' then raise exception 'A identidade não está activa.' using errcode = '22023'; end if;
  if v_type is not null then raise exception 'O tipo de conta já foi definido.' using errcode = '22023'; end if;
  perform set_config('negomapa.customer_signup','on',true);
  update public.profiles set account_type='cliente', nome=btrim(p_nome), morada=btrim(p_morada),
    telefone=btrim(p_telefone), whatsapp=null, avatar_url=null,
    localizacao_provincia=null, localizacao_municipio=null, localizacao_bairro=null,
    latitude_aproximada=null, longitude_aproximada=null, consentimento_localizacao=false,
    consentimento_actualizado_em=null, profile_completed_at=now(), updated_at=now()
  where id=v_user;
  return jsonb_build_object('status','active','account_type','cliente');
end; $function$
;
commit;