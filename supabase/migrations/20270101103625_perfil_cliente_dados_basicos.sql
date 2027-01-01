begin;
create or replace function public.update_customer_basic_profile(p_nome text,p_morada text,p_telefone text)
returns void language plpgsql security definer set search_path = ''
as $function$
declare v_user uuid := auth.uid();
begin
  if v_user is null or public.is_admin() then raise exception 'Acesso negado' using errcode='42501'; end if;
  if p_nome is null or char_length(btrim(p_nome)) not between 2 and 80
     or p_morada is null or char_length(btrim(p_morada)) not between 5 and 240
     or p_telefone is null or p_telefone !~ '^\+?[0-9 ()-]{7,20}$'
     or length(regexp_replace(p_telefone,'[^0-9]','','g')) not between 7 and 15 then
    raise exception 'Preencha nome, morada e telefone válidos.' using errcode='22023';
  end if;
  update public.profiles set nome=btrim(p_nome),morada=btrim(p_morada),telefone=btrim(p_telefone),
    profile_completed_at=now(),updated_at=now()
  where id=v_user and account_type='cliente' and is_active=true and account_status='active';
  if not found then raise exception 'Só uma conta cliente activa pode alterar estes dados.' using errcode='42501'; end if;
end; $function$;
revoke all on function public.update_customer_basic_profile(text,text,text) from public,anon;
grant execute on function public.update_customer_basic_profile(text,text,text) to authenticated;
commit;