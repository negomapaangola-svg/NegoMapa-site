begin;

-- Reversão de 20261217130000: repõe os privilégios e a política de INSERT anónimo.
-- ATENÇÃO: repõe os privilégios amplos (incluindo TRUNCATE para anon e authenticated).

alter table public.contact_submissions
  drop constraint if exists contact_submissions_mensagem_chk,
  drop constraint if exists contact_submissions_telefone_chk,
  drop constraint if exists contact_submissions_email_chk,
  drop constraint if exists contact_submissions_nome_chk;

drop policy if exists contact_submissions_admin_select on public.contact_submissions;

create policy "Allow insert from anon"
  on public.contact_submissions
  for insert
  to anon
  with check (true);

grant select, insert, update, delete, truncate, references, trigger
  on table public.contact_submissions to anon, authenticated;

commit;
