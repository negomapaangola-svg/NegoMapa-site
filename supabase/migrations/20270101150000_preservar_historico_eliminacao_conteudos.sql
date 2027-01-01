-- Preserva o histórico de clientes quando um conteúdo é removido.
-- A remoção do conteúdo desvincula os registos históricos em vez de os apagar.
begin;

alter table public.pedidos_produto
  drop constraint if exists pedidos_produto_produto_id_fkey,
  add constraint pedidos_produto_produto_id_fkey
    foreign key (produto_id) references public.produtos(id) on delete set null;

alter table public.pedidos_produto
  drop constraint if exists pedidos_produto_empresa_id_fkey,
  add constraint pedidos_produto_empresa_id_fkey
    foreign key (empresa_id) references public.companies(id) on delete set null;

alter table public.pedidos_servico
  drop constraint if exists pedidos_servico_servico_id_fkey,
  add constraint pedidos_servico_servico_id_fkey
    foreign key (servico_id) references public.servicos(id) on delete set null;

alter table public.candidaturas
  drop constraint if exists candidaturas_vaga_id_fkey,
  add constraint candidaturas_vaga_id_fkey
    foreign key (vaga_id) references public.vagas(id) on delete set null;

alter table public.denuncias
  drop constraint if exists denuncias_vaga_id_fkey,
  add constraint denuncias_vaga_id_fkey
    foreign key (vaga_id) references public.vagas(id) on delete set null;

alter table public.denuncias
  drop constraint if exists denuncias_company_id_fkey,
  add constraint denuncias_company_id_fkey
    foreign key (company_id) references public.companies(id) on delete set null;

-- Permite ao proprietário eliminar serviços próprios; a política de administrador
-- deixa de ser a única política DELETE. A validação de conta activa mantém-se.
drop policy if exists servicos_delete_admin on public.servicos;
drop policy if exists servicos_delete_owner_or_admin on public.servicos;
create policy servicos_delete_owner_or_admin
on public.servicos for delete to authenticated
using (
  public.is_admin()
  or (
    company_id is not null
    and exists (
      select 1 from public.companies c
      where c.id = servicos.company_id and c.user_id = (select auth.uid())
    )
  )
  or (
    profissional_id is not null
    and exists (
      select 1 from public.profissionais p
      where p.id = servicos.profissional_id and p.user_id = (select auth.uid())
    )
  )
);

-- A função administrativa elimina apenas o conteúdo-alvo. As FKs acima
-- desvinculam pedidos/candidaturas/denúncias, preservando o histórico.
create or replace function public.admin_eliminar_conteudo(
  p_entity_type text,
  p_entity_id uuid
) returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_admin uuid := auth.uid();
  v_label text;
  v_owner uuid;
  v_encontrado boolean := false;
begin
  if v_admin is null or not public.is_admin() then
    raise exception 'ACESSO_NEGADO';
  end if;

  if p_entity_type = 'servico' then
    select titulo into v_label from public.servicos where id = p_entity_id;
    v_encontrado := found;
    if v_encontrado then
      delete from public.servicos where id = p_entity_id;
    end if;
  elsif p_entity_type = 'vaga' then
    select titulo into v_label from public.vagas where id = p_entity_id;
    v_encontrado := found;
    if v_encontrado then
      delete from public.vagas where id = p_entity_id;
    end if;
  elsif p_entity_type = 'produto' then
    select titulo into v_label from public.produtos where id = p_entity_id;
    v_encontrado := found;
    if v_encontrado then
      delete from public.produtos where id = p_entity_id;
    end if;
  elsif p_entity_type = 'empresa' then
    select name, user_id into v_label, v_owner
      from public.companies where id = p_entity_id;
    v_encontrado := found;
    if v_encontrado then
      perform negomapa_private.remover_empresa_preservando_terceiros(p_entity_id);
      perform negomapa_private.devolver_conta_a_cliente(v_owner);
    end if;
  else
    raise exception 'TIPO_INVALIDO';
  end if;

  if not v_encontrado then
    raise exception 'REGISTO_NAO_ENCONTRADO';
  end if;

  insert into public.admin_content_deletion_audit
    (admin_id, entity_type, entity_id, entity_label)
  values (v_admin, p_entity_type, p_entity_id, v_label);
end;
$function$;

commit;
