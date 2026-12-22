-- Eliminação própria atómica: uma única chamada RPC trata do estado, do manifesto de Storage e da remoção dos dados.
-- Não altera RLS, políticas de leitura pública nem colunas existentes.
-- Não aplicada: fica registada como pendente até autorização explícita.
begin;

create or replace function public.eliminar_conta_propria_completa(p_confirmation text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_status text;
  v_manifest jsonb;
begin
  if v_user is null or exists (select 1 from public.admin_users a where a.user_id = v_user) then
    raise exception 'Conta inválida para eliminação própria' using errcode = '42501';
  end if;

  if p_confirmation is distinct from 'ELIMINAR' then
    raise exception 'Confirmação inválida. Escreva exactamente ELIMINAR.' using errcode = '22023';
  end if;

  select p.account_status into v_status
  from public.profiles p
  where p.id = v_user
  for update;

  if not found then
    raise exception 'Conta não encontrada' using errcode = 'P0002';
  end if;

  if v_status not in ('active', 'deactivated', 'suspended', 'pending_deletion') then
    raise exception 'Esta conta não pode ser eliminada neste estado' using errcode = '22023';
  end if;

  if v_status <> 'pending_deletion' then
    perform negomapa_private.change_account_status(v_user, 'request_deletion');
  end if;

  -- Manifesto capturado antes da eliminação; a Storage API remove estes ficheiros depois de a base de dados concluir.
  v_manifest := public.get_own_account_deletion_storage_manifest();

  perform public.eliminar_conta_fisicamente(v_user, 'ELIMINAR');

  return jsonb_build_object('eliminado', true, 'objects', coalesce(v_manifest -> 'objects', '[]'::jsonb));
end;
$$;

revoke all on function public.eliminar_conta_propria_completa(text) from public, anon;
grant execute on function public.eliminar_conta_propria_completa(text) to authenticated;

commit;
