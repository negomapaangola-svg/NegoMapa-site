-- Suspensão administrativa e privilégios de eliminação (fase 2 da auditoria de contas).
-- A3: a remoção física deixa de estar executável por utilizadores autenticados (é chamada só por funções internas).
-- C2: a desactivação administrativa passa pela máquina de estados (account_status = 'suspended'),
--     e uma suspensão aplicada por um administrador só pode ser revertida por um administrador.
-- Não aplicada: fica registada como pendente até autorização explícita.
begin;

-- A3
revoke execute on function public.eliminar_conta_fisicamente(uuid, text) from authenticated;

-- C2 (1/2): transições de estado. Igual à versão anterior, com guarda na restauração de suspensões administrativas.
create or replace function negomapa_private.change_account_status(p_target uuid, p_action text, p_reason text default null::text, p_confirmation text default null::text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_actor uuid := auth.uid();
  v_previous text;
  v_new text;
  v_suspended_by uuid;
begin
  if v_actor is null then
    raise exception 'Sessão inválida' using errcode = '42501';
  end if;

  if v_actor <> p_target and not public.is_admin() then
    raise exception 'Só pode alterar a sua própria conta' using errcode = '42501';
  end if;

  select account_status into v_previous
  from public.profiles
  where id = p_target
  for update;

  if not found then
    raise exception 'Conta não encontrada' using errcode = 'P0002';
  end if;

  if v_previous = 'deleted' then
    raise exception 'Uma conta eliminada não pode ser restaurada ou alterada' using errcode = '22023';
  end if;

  case p_action
    when 'deactivate' then
      if v_previous <> 'active' then
        raise exception 'Apenas contas activas podem ser desactivadas' using errcode = '22023';
      end if;
      v_new := 'deactivated';
    when 'reactivate' then
      if v_previous <> 'deactivated' then
        raise exception 'Apenas contas desactivadas podem ser reactivadas' using errcode = '22023';
      end if;
      v_new := 'active';
    when 'suspend' then
      if v_previous not in ('active', 'deactivated') then
        raise exception 'Esta conta não pode ser suspensa neste estado' using errcode = '22023';
      end if;
      if p_reason is null or char_length(btrim(p_reason)) < 10 then
        raise exception 'Indique um motivo com pelo menos 10 caracteres' using errcode = '22023';
      end if;
      v_new := 'suspended';
    when 'restore' then
      if v_previous not in ('deactivated', 'suspended') then
        raise exception 'Apenas contas desactivadas ou suspensas podem ser restauradas' using errcode = '22023';
      end if;
      -- Suspensão aplicada por administrador: a própria conta não a pode reverter.
      if v_previous = 'suspended' and v_actor = p_target then
        select a.actor_id into v_suspended_by
        from public.account_status_audit a
        where a.target_id = p_target and a.new_status = 'suspended'
        order by a.occurred_at desc
        limit 1;
        if v_suspended_by is distinct from p_target then
          raise exception 'Conta suspensa por administração só pode ser restaurada por um administrador' using errcode = '42501';
        end if;
      end if;
      v_new := 'active';
    when 'request_deletion' then
      if v_previous not in ('active', 'deactivated', 'suspended') then
        raise exception 'Esta conta não pode pedir eliminação neste estado' using errcode = '22023';
      end if;
      v_new := 'pending_deletion';
    when 'confirm_deletion' then
      if v_previous <> 'pending_deletion' then
        raise exception 'É necessário pedir a eliminação antes de a confirmar' using errcode = '22023';
      end if;
      if p_confirmation is distinct from 'ELIMINAR' then
        raise exception 'Confirmação inválida' using errcode = '22023';
      end if;
      v_new := 'deleted';
    else
      raise exception 'Acção inválida' using errcode = '22023';
  end case;

  perform set_config('negomapa.self_service_account', 'on', true);

  update public.profiles
  set account_status = v_new,
      deleted_by = case when v_new = 'deleted' then v_actor else deleted_by end,
      deletion_reason = case when p_reason is not null then btrim(p_reason) else deletion_reason end,
      updated_at = now()
  where id = p_target;

  perform negomapa_private.record_account_status_action(
    v_actor, p_target, p_action, v_previous, v_new, p_reason
  );

  return jsonb_build_object('status', v_new);
end;
$function$;

-- C2 (2/2): a desactivação administrativa usa a mesma transição de suspensão, em vez de alterar só is_active.
create or replace function public.admin_deactivate_account(p_account_id uuid, p_account_type text, p_reason text, p_confirm boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
DECLARE
  v_profile public.profiles%ROWTYPE;
  v_audit_id uuid := pg_catalog.gen_random_uuid();
  v_dependencies jsonb;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_admin() THEN
    RAISE EXCEPTION 'Acesso negado' USING ERRCODE = '42501';
  END IF;

  IF p_confirm IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'Confirmação explícita obrigatória' USING ERRCODE = '22023';
  END IF;

  IF p_account_id IS NULL OR p_account_id = auth.uid() THEN
    RAISE EXCEPTION 'Conta inválida ou não é permitido suspender a própria conta'
      USING ERRCODE = '22023';
  END IF;

  IF p_account_type IS NULL
     OR p_account_type NOT IN ('cliente', 'profissional', 'empresa') THEN
    RAISE EXCEPTION 'Tipo de conta inválido' USING ERRCODE = '22023';
  END IF;

  IF p_reason IS NULL
     OR pg_catalog.char_length(pg_catalog.btrim(p_reason)) NOT BETWEEN 10 AND 1000 THEN
    RAISE EXCEPTION 'O motivo deve ter entre 10 e 1000 caracteres' USING ERRCODE = '22023';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.admin_users AS au WHERE au.user_id = p_account_id
  ) THEN
    RAISE EXCEPTION 'As contas administrativas estão protegidas contra suspensão'
      USING ERRCODE = '42501';
  END IF;

  SELECT p.* INTO v_profile
  FROM public.profiles AS p
  WHERE p.id = p_account_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Conta não encontrada' USING ERRCODE = 'P0002';
  END IF;

  IF COALESCE(v_profile.account_type, 'cliente') IS DISTINCT FROM p_account_type THEN
    RAISE EXCEPTION 'O tipo de conta não corresponde ao registo actual' USING ERRCODE = '22023';
  END IF;

  IF v_profile.is_active IS FALSE THEN
    RAISE EXCEPTION 'A conta já se encontra suspensa ou desactivada' USING ERRCODE = '22023';
  END IF;

  SELECT c.dependencies INTO v_dependencies
  FROM public.admin_list_account_deletion_candidates() AS c
  WHERE c.account_id = p_account_id;

  -- Transição de estado: account_status = 'suspended' e is_active = false pelo trigger de sincronização.
  PERFORM negomapa_private.change_account_status(p_account_id, 'suspend', pg_catalog.btrim(p_reason));

  UPDATE public.profiles
  SET deleted_at = pg_catalog.now(),
      deleted_by = auth.uid(),
      deletion_reason = pg_catalog.btrim(p_reason)
  WHERE id = p_account_id;

  INSERT INTO public.admin_account_deletion_audit (
    id, admin_id, account_id, account_type, reason,
    previous_state, new_state, dependency_counts
  ) VALUES (
    v_audit_id,
    auth.uid(),
    p_account_id,
    p_account_type,
    pg_catalog.btrim(p_reason),
    pg_catalog.jsonb_build_object(
      'is_active', v_profile.is_active,
      'account_status', v_profile.account_status,
      'account_type', v_profile.account_type,
      'deleted_at', v_profile.deleted_at
    ),
    pg_catalog.jsonb_build_object(
      'is_active', false,
      'account_status', 'suspended',
      'status', 'Suspensa',
      'deleted_at', pg_catalog.now()
    ),
    COALESCE(v_dependencies, '{}'::jsonb)
  );

  RETURN pg_catalog.jsonb_build_object(
    'audit_id', v_audit_id,
    'account_id', p_account_id
  );
END;
$function$;

commit;
