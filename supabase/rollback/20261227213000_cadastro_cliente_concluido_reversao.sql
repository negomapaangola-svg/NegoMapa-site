-- Reversão: remove a data de conclusão do cadastro de cliente.
revoke update (profile_completed_at) on public.profiles from authenticated;
alter table public.profiles drop column if exists profile_completed_at;
