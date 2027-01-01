begin;
alter table public.account_type_change_requests drop constraint if exists account_type_change_requests_current_account_type_check;
alter table public.account_type_change_requests add constraint account_type_change_requests_current_account_type_check
  check (current_account_type = any (array['cliente'::text,'sem_conta'::text]));
update public.account_type_change_requests r set current_account_type='sem_conta'
where r.status='pending' and exists(select 1 from public.profiles p where p.id=r.user_id and p.account_type is null);
CREATE OR REPLACE FUNCTION public.request_account_type_change(p_requested_type text, p_display_name text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_user uuid := auth.uid();
  v_account_type text;
  v_account_status text;
  v_is_active boolean;
  v_existing_id uuid;
  v_existing_type text;
  v_request_id uuid;
  v_has_professional boolean;
  v_has_company boolean;
begin
  if v_user is null then
    raise exception 'Sessão inválida' using errcode = '42501';
  end if;

  if public.is_admin() then
    raise exception 'Contas administrativas não podem pedir mudança de tipo' using errcode = '42501';
  end if;

  if p_requested_type is null or p_requested_type not in ('profissional', 'empresa') then
    raise exception 'Tipo de conta solicitado inválido' using errcode = '22023';
  end if;

  if p_display_name is null or char_length(btrim(p_display_name)) < 2
     or char_length(btrim(p_display_name)) > 160 then
    raise exception 'Indique um nome entre 2 e 160 caracteres' using errcode = '22023';
  end if;

  select account_type, account_status, is_active
    into v_account_type, v_account_status, v_is_active
  from public.profiles
  where id = v_user
  for update;

  if not found then
    raise exception 'Perfil de conta não encontrado' using errcode = 'P0002';
  end if;

  if v_account_type is not null then
    raise exception 'Só identidades sem tipo de conta podem submeter candidaturas' using errcode = '22023';
  end if;

  if not ((v_account_status='active' and v_is_active is true) or (v_account_status='deactivated' and v_is_active is false and exists(select 1 from public.account_type_change_requests x where x.user_id=v_user and x.status='rejected'))) then
    raise exception 'A conta precisa de estar activa para pedir esta mudança' using errcode = '22023';
  end if;

  select exists(select 1 from public.profissionais where user_id = v_user),
         exists(select 1 from public.companies where user_id = v_user)
    into v_has_professional, v_has_company;

  if v_has_professional and v_has_company then
    raise exception 'A conta tem mais de um perfil de negócio associado; contacte o administrador' using errcode = '22023';
  end if;

  if p_requested_type = 'profissional' and v_has_company then
    raise exception 'Esta conta já tem uma empresa associada' using errcode = '22023';
  end if;

  if p_requested_type = 'empresa' and v_has_professional then
    raise exception 'Esta conta já tem um perfil profissional associado' using errcode = '22023';
  end if;

  select id, requested_account_type
    into v_existing_id, v_existing_type
  from public.account_type_change_requests
  where user_id = v_user and status = 'pending'
  for update;

  if found then
    if v_existing_type = p_requested_type then
      perform set_config('negomapa.account_lifecycle','on',true);
      update public.profiles set account_status='deactivated', is_active=false, updated_at=now() where id=v_user;
      return jsonb_build_object(
        'request_id', v_existing_id,
        'status', 'pending',
        'already_pending', true
      );
    end if;
    raise exception 'Já existe um pedido pendente para outro tipo de conta' using errcode = '23505';
  end if;

  insert into public.account_type_change_requests
    (user_id, current_account_type, requested_account_type, display_name)
  values
    (v_user, 'sem_conta', p_requested_type, btrim(p_display_name))
  returning id into v_request_id;

  perform set_config('negomapa.account_lifecycle','on',true);
  update public.profiles set account_status='deactivated', is_active=false, updated_at=now() where id=v_user;

  return jsonb_build_object(
    'request_id', v_request_id,
    'status', 'pending',
    'already_pending', false
  );
end;
$function$
;
commit;