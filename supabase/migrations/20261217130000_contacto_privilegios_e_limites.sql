begin;

-- T4 (auditoria 17/12/2026): contact_submissions.
-- Antes: anon e authenticated tinham todos os privilégios (incluindo TRUNCATE, que a RLS
-- não protege) e a única política era um INSERT anónimo sem limites. Não havia leitura
-- para o administrador.
-- Depois: sem privilégios para anon/authenticated; a gravação passa a ser feita pelo
-- servidor (chave de serviço); o administrador lê por RLS; CHECK de tamanhos e formato.

alter table public.contact_submissions enable row level security;

revoke all on table public.contact_submissions from anon, authenticated;
grant select on table public.contact_submissions to authenticated;

drop policy if exists "Allow insert from anon" on public.contact_submissions;

create policy contact_submissions_admin_select
  on public.contact_submissions
  for select
  to authenticated
  using (public.is_admin());

alter table public.contact_submissions
  add constraint contact_submissions_nome_chk check (char_length(name) between 2 and 120),
  add constraint contact_submissions_email_chk check (
    char_length(email) <= 254 and email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
  add constraint contact_submissions_telefone_chk check (phone is null or char_length(phone) <= 30),
  add constraint contact_submissions_mensagem_chk check (char_length(message) between 10 and 2000);

commit;
