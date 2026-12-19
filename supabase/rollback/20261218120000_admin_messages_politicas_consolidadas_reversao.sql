-- Reversão: repõe as quatro políticas originais de admin_messages.
begin;

drop policy if exists admin_messages_insert on public.admin_messages;
drop policy if exists admin_messages_select on public.admin_messages;

create policy admin_messages_insert_admin_reply on public.admin_messages
  for insert to authenticated
  with check (
    (select is_admin())
    and sender_id = (select auth.uid())
    and recipient_id is not null
    and parent_id is not null
  );

create policy admin_messages_insert_user on public.admin_messages
  for insert to authenticated
  with check (
    sender_id = (select auth.uid())
    and recipient_id is null
    and parent_id is null
  );

create policy admin_messages_select_admin on public.admin_messages
  for select to authenticated
  using ((select is_admin()));

create policy admin_messages_select_own on public.admin_messages
  for select to authenticated
  using (
    sender_id = (select auth.uid())
    or recipient_id = (select auth.uid())
  );

commit;
