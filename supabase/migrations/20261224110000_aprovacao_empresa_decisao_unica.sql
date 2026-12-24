-- Fase 4 de contas (M6): uma única decisão administrativa aprova a empresa e o pedido de tipo.
-- Não aplicada em produção. Reversível por supabase/rollback/20261224110000_aprovacao_empresa_decisao_unica_reversao.sql.

begin;

create or replace function public.admin_aprovar_empresa(p_company_id uuid, p_reason text)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_admin uuid := auth.uid();
  v_owner uuid;
  v_request_id uuid;
  v_nome text;
  v_sector text;
  v_province text;
  v_city text;
  v_description text;
  v_email text;
  v_phone text;
  v_whatsapp text;
  v_perfil_completo boolean;
  v_pedido_resolvido boolean := false;
begin
  if v_admin is null or not public.is_admin() then
    raise exception 'Acesso negado' using errcode = '42501';
  end if;

  if p_reason is null or char_length(btrim(p_reason)) < 10 or char_length(btrim(p_reason)) > 1000 then
    raise exception 'Indique um motivo entre 10 e 1000 caracteres' using errcode = '22023';
  end if;

  select user_id, name, sector, province, city, description, email, phone, whatsapp
    into v_owner, v_nome, v_sector, v_province, v_city, v_description, v_email, v_phone, v_whatsapp
  from public.companies
  where id = p_company_id
  for update;

  if not found then
    raise exception 'Empresa não encontrada' using errcode = 'P0002';
  end if;

  -- Pedido de tipo pendente para empresa: aprovado pela mesma função que o ecrã de pedidos usa.
  select id into v_request_id
  from public.account_type_change_requests
  where user_id = v_owner
    and requested_account_type = 'empresa'
    and status = 'pending'
  limit 1;

  if v_request_id is not null then
    perform public.admin_review_account_type_change(v_request_id, 'approve', btrim(p_reason));
    v_pedido_resolvido := true;
  end if;

  -- Sem pedido pendente, a conta tem de já ser empresa; caso contrário a aprovação não tem sentido.
  if not v_pedido_resolvido and not exists (
    select 1 from public.profiles where id = v_owner and account_type = 'empresa'
  ) then
    raise exception 'A conta não tem pedido de tipo empresa pendente' using errcode = '22023';
  end if;

  v_perfil_completo := coalesce(btrim(v_nome), '') <> ''
    and coalesce(btrim(v_sector), '') <> ''
    and coalesce(btrim(v_province), '') <> ''
    and coalesce(btrim(v_city), '') <> ''
    and coalesce(btrim(v_description), '') <> ''
    and coalesce(btrim(v_email), '') ~ '^[^\s@]+@[^\s@]+\.[^\s@]{2,}$'
    and (coalesce(btrim(v_phone), '') <> '' or coalesce(btrim(v_whatsapp), '') <> '');

  update public.companies
  set is_approved = true,
      estado = 'aprovado',
      motivo_decisao = null,
      decidido_em = now(),
      decidido_por = v_admin,
      profile_completed_at = case when v_perfil_completo then now() else profile_completed_at end
  where id = p_company_id;

  return jsonb_build_object(
    'company_id', p_company_id,
    'estado', 'aprovado',
    'pedido_de_tipo_resolvido', v_pedido_resolvido
  );
end;
$function$;

revoke execute on function public.admin_aprovar_empresa(uuid, text) from public, anon;
grant execute on function public.admin_aprovar_empresa(uuid, text) to authenticated;

commit;
