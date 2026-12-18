-- T10 / aviso multiple_permissive_policies, lote 2: categorias, candidaturas e conversas.
-- Juntam-se só políticas PERMISSIVE para authenticated; as RESTRICTIVE ficam como estão.
-- Semântica idêntica: o Postgres aplica OR entre permissivas.
begin;

-- categorias: o ALL de admin passa a ações separadas; a leitura junta admin e ativas
drop policy if exists categorias_all_admin on public.categorias;
drop policy if exists categorias_select_auth on public.categorias;

create policy categorias_select on public.categorias
  for select to authenticated
  using (is_admin() or ativo = true);

create policy categorias_insert_admin on public.categorias
  for insert to authenticated
  with check (is_admin());

create policy categorias_update_admin on public.categorias
  for update to authenticated
  using (is_admin())
  with check (is_admin());

create policy categorias_delete_admin on public.categorias
  for delete to authenticated
  using (is_admin());

-- candidaturas: leitura (admin, candidato, empresa dona da vaga)
drop policy if exists candidaturas_select_admin on public.candidaturas;
drop policy if exists candidaturas_select_candidato on public.candidaturas;
drop policy if exists candidaturas_select_empresa on public.candidaturas;

create policy candidaturas_select on public.candidaturas
  for select to authenticated
  using (
    (select is_admin())
    or user_id = (select auth.uid())
    or empresa_dona_da_vaga(vaga_id)
  );

-- candidaturas: atualização (admin, empresa dona da vaga)
drop policy if exists candidaturas_update_admin on public.candidaturas;
drop policy if exists candidaturas_update_empresa on public.candidaturas;

create policy candidaturas_update on public.candidaturas
  for update to authenticated
  using (
    (select is_admin())
    or empresa_dona_da_vaga(vaga_id)
  )
  with check (
    (
      (select is_admin())
      and estado = any (array['em_analise'::text, 'aceite'::text, 'rejeitada'::text])
    )
    or (
      empresa_dona_da_vaga(vaga_id)
      and estado = any (array['enviada'::text, 'vista'::text, 'em_analise'::text, 'aceite'::text, 'rejeitada'::text, 'arquivada'::text])
    )
  );

-- conversas: inserção (cliente, ou empresa/profissional em nome próprio)
drop policy if exists conversas_insert_cliente on public.conversas;
drop policy if exists conversas_insert_empresa_profissional on public.conversas;

create policy conversas_insert on public.conversas
  for insert to authenticated
  with check (
    (
      (cliente_id = (select auth.uid()))
      and ((empresa_id is null) or (not (empresa_id in (
            select e.id from companies e where e.user_id = (select auth.uid())))))
      and ((profissional_id is null) or (not (profissional_id in (
            select p.id from profissionais p where p.user_id = (select auth.uid())))))
      and (
        ((profissional_id is not null) and perfil_profissional_aprovado(profissional_id))
        or ((empresa_id is not null) and empresa_aprovada(empresa_id))
      )
    )
    or (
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
    )
  );

commit;
