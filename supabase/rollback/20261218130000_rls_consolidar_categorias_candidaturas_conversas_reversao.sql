-- Reversão do lote 2: repõe as políticas originais de categorias, candidaturas e conversas.
begin;

-- categorias
drop policy if exists categorias_select on public.categorias;
drop policy if exists categorias_insert_admin on public.categorias;
drop policy if exists categorias_update_admin on public.categorias;
drop policy if exists categorias_delete_admin on public.categorias;

create policy categorias_all_admin on public.categorias
  for all to authenticated
  using (is_admin())
  with check (is_admin());

create policy categorias_select_auth on public.categorias
  for select to authenticated
  using (ativo = true);

-- candidaturas
drop policy if exists candidaturas_select on public.candidaturas;
drop policy if exists candidaturas_update on public.candidaturas;

create policy candidaturas_select_admin on public.candidaturas
  for select to authenticated
  using ((select is_admin()));

create policy candidaturas_select_candidato on public.candidaturas
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy candidaturas_select_empresa on public.candidaturas
  for select to authenticated
  using (empresa_dona_da_vaga(vaga_id));

create policy candidaturas_update_admin on public.candidaturas
  for update to authenticated
  using ((select is_admin()))
  with check (
    (select is_admin())
    and estado = any (array['em_analise'::text, 'aceite'::text, 'rejeitada'::text])
  );

create policy candidaturas_update_empresa on public.candidaturas
  for update to authenticated
  using (empresa_dona_da_vaga(vaga_id))
  with check (
    empresa_dona_da_vaga(vaga_id)
    and estado = any (array['enviada'::text, 'vista'::text, 'em_analise'::text, 'aceite'::text, 'rejeitada'::text, 'arquivada'::text])
  );

-- conversas
drop policy if exists conversas_insert on public.conversas;

create policy conversas_insert_cliente on public.conversas
  for insert to authenticated
  with check (
    (cliente_id = (select auth.uid()))
    and ((empresa_id is null) or (not (empresa_id in (
          select e.id from companies e where e.user_id = (select auth.uid())))))
    and ((profissional_id is null) or (not (profissional_id in (
          select p.id from profissionais p where p.user_id = (select auth.uid())))))
    and (
      ((profissional_id is not null) and perfil_profissional_aprovado(profissional_id))
      or ((empresa_id is not null) and empresa_aprovada(empresa_id))
    )
  );

create policy conversas_insert_empresa_profissional on public.conversas
  for insert to authenticated
  with check (
    (cliente_id = (select auth.uid()))
    and (not is_admin())
    and (exists (
          select 1 from profiles p
          where p.id = (select auth.uid())
            and p.is_active is true
            and p.account_type = any (array['empresa'::text, 'profissional'::text])))
    and (empresa_id is not null)
    and (profissional_id is null)
    and (exists (
          select 1 from companies c
          where c.id = conversas.empresa_id
            and c.is_approved is true
            and c.user_id <> (select auth.uid())))
  );

commit;
