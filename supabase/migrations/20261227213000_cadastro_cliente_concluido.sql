-- Marca quando a conta de cliente concluiu o cadastro (nome, contacto e localização).
-- Aditiva: não altera dados existentes. Contas antigas ficam com NULL até concluírem o cadastro.
alter table public.profiles add column if not exists profile_completed_at timestamptz;

-- Permissão por coluna: o cliente só pode gravar a sua própria data de conclusão.
grant update (profile_completed_at) on public.profiles to authenticated;
