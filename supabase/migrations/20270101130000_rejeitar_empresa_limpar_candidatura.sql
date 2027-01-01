create or replace function public.admin_rejeitar_empresa(p_company_id uuid,p_reason text)
returns jsonb language plpgsql security definer set search_path = ''
as $function$
declare v_admin uuid := auth.uid(); v_user uuid; v_request uuid;
begin
  if v_admin is null or not public.is_admin() then raise exception 'Acesso negado' using errcode='42501'; end if;
  if p_reason is null or char_length(btrim(p_reason)) not between 10 and 1000 then
    raise exception 'Indique um motivo entre 10 e 1000 caracteres.' using errcode='22023';
  end if;
  select user_id into v_user from public.companies where id=p_company_id for update;
  if not found then raise exception 'Empresa não encontrada.' using errcode='P0002'; end if;
  select id into v_request from public.account_type_change_requests
   where user_id=v_user and requested_account_type='empresa' and status='pending'
   order by requested_at desc limit 1 for update;
  if v_request is null then raise exception 'Não existe candidatura empresarial pendente.' using errcode='22023'; end if;
  return public.admin_review_account_type_change(v_request,'reject',btrim(p_reason));
end; $function$;
revoke all on function public.admin_rejeitar_empresa(uuid,text) from public,anon;
grant execute on function public.admin_rejeitar_empresa(uuid,text) to authenticated;