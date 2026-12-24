-- Reversão da migração 20261224110000: remove a aprovação única de empresa.
begin;

drop function if exists public.admin_aprovar_empresa(uuid, text);

commit;
