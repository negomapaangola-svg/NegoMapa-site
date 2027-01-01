begin;
CREATE OR REPLACE FUNCTION public.admin_review_account_type_change(p_request_id uuid, p_decision text, p_reason text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_admin uuid := auth.uid();
  v_request public.account_type_change_requests%rowtype;
  v_account_type text;
  v_account_status text;
  v_province text;
  v_city text;
  v_profile_id uuid;
  v_slug_base text;
  v_slug text;
begin
  if v_admin is null or not public.is_admin() then
    raise exception 'Acesso negado' using errcode = '42501';
  end if;

  if p_decision is null or p_decision not in ('approve', 'reject') then
    raise exception 'Decisão inválida' using errcode = '22023';
  end if;

  if p_reason is null
     or char_length(btrim(p_reason)) < 10
     or char_length(btrim(p_reason)) > 1000 then
    raise exception 'Indique um motivo entre 10 e 1000 caracteres para aprovar ou rejeitar' using errcode = '22023';
  end if;

  select * into v_request
  from public.account_type_change_requests
  where id = p_request_id
  for update;

  if not found then
    raise exception 'Pedido não encontrado' using errcode = 'P0002';
  end if;

  if v_request.status <> 'pending' then
    raise exception 'Este pedido já foi avaliado' using errcode = '22023';
  end if;

  if p_decision = 'reject' then
    update public.account_type_change_requests
    set status = 'rejected',
        reviewed_at = now(),
        reviewed_by = v_admin,
        review_reason = btrim(p_reason)
    where id = v_request.id;

    if v_request.requested_account_type = 'profissional' then
      delete from public.profissionais where user_id = v_request.user_id;
    else
      delete from public.company_categories
       where company_id in (select id from public.companies where user_id = v_request.user_id);
      delete from public.companies where user_id = v_request.user_id;
    end if;

    return jsonb_build_object(
      'request_id', v_request.id,
      'status', 'rejected',
      'account_type', null
    );
  end if;

  select account_type, account_status, localizacao_provincia, localizacao_municipio
    into v_account_type, v_account_status, v_province, v_city
  from public.profiles
  where id = v_request.user_id
  for update;

  if not found then
    raise exception 'Perfil da conta não encontrado' using errcode = 'P0002';
  end if;

  if v_account_type is not null then
    raise exception 'A conta já não está no tipo cliente; o pedido não pode ser aprovado' using errcode = '22023';
  end if;

  if v_account_status is distinct from 'active' then
    raise exception 'A conta precisa de estar activa para ser aprovada' using errcode = '22023';
  end if;

  v_slug_base := lower(regexp_replace(btrim(v_request.display_name), '[^a-z0-9]+', '-', 'gi'));
  v_slug_base := btrim(v_slug_base, '-');
  if v_slug_base = '' then v_slug_base := 'conta'; end if;
  v_slug := left(v_slug_base || '-' || substr(md5(v_request.id::text || clock_timestamp()::text), 1, 8), 190);

  if v_request.requested_account_type = 'profissional' then
    if exists (select 1 from public.companies where user_id = v_request.user_id) then
      raise exception 'A conta tem uma empresa associada e não pode ser aprovada como profissional' using errcode = '22023';
    end if;

    select id into v_profile_id
    from public.profissionais
    where user_id = v_request.user_id
      and estado in ('pendente', 'aprovado')
    for update;

    if not found and exists (
      select 1 from public.profissionais where user_id = v_request.user_id
    ) then
      raise exception 'O perfil profissional associado está rejeitado ou suspenso' using errcode = '22023';
    elsif not found then
      insert into public.profissionais (user_id, nome, slug, estado)
      values (v_request.user_id, v_request.display_name, v_slug, 'pendente')
      returning id into v_profile_id;
    end if;
  else
    if exists (select 1 from public.profissionais where user_id = v_request.user_id) then
      raise exception 'A conta tem um perfil profissional associado e não pode ser aprovada como empresa' using errcode = '22023';
    end if;

    select id into v_profile_id
    from public.companies
    where user_id = v_request.user_id
      and coalesce(estado, 'pendente') in ('pendente', 'aprovado')
    for update;

    if not found and exists (
      select 1 from public.companies where user_id = v_request.user_id
    ) then
      raise exception 'O perfil empresarial associado está rejeitado ou suspenso' using errcode = '22023';
    elsif not found then
      insert into public.companies
        (user_id, name, slug, sector, province, city, is_approved)
      values
        (v_request.user_id, v_request.display_name, v_slug, 'Geral',
         coalesce(nullif(btrim(v_province), ''), 'Não indicada'),
         nullif(btrim(v_city), ''), false)
      returning id into v_profile_id;
    end if;
  end if;

  -- Único ponto deste fluxo que altera o tipo de conta: aprovação administrativa.
  perform set_config('negomapa.self_service_account', 'on', true);
  update public.profiles
  set account_type = v_request.requested_account_type,
      updated_at = now()
  where id = v_request.user_id;

  if v_request.requested_account_type = 'profissional' then
    update public.profissionais
       set estado = 'aprovado', motivo_rejeicao = null,
           avaliado_em = now(), avaliado_por = v_admin
     where id = v_profile_id;
  else
    update public.companies
       set is_approved = true, estado = 'aprovado',
           motivo_decisao = null, decidido_em = now(), decidido_por = v_admin
     where id = v_profile_id;
  end if;

  update public.account_type_change_requests
  set status = 'approved',
      reviewed_at = now(),
      reviewed_by = v_admin,
      review_reason = btrim(p_reason)
  where id = v_request.id;

  return jsonb_build_object(
    'request_id', v_request.id,
    'status', 'approved',
    'account_type', v_request.requested_account_type,
    'profile_id', v_profile_id
  );
end;
$function$
;
commit;