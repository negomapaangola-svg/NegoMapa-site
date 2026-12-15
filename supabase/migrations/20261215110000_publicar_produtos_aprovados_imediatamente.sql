-- Publicação imediata e segura de produtos de empresas já aprovadas.
-- A aprovação só ocorre depois de a imagem privada estar carregada e associada.
-- A função RPC valida a propriedade da empresa e a presença da imagem.

begin;

create or replace function public.produtos_proteger_estado()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  total_imagens integer;
  publicar_imediato boolean :=
    current_setting('negomapa.publicar_produto_imediato', true) = 'on';
  empresa_aprovada boolean;
begin
  if not public.is_admin() then
    if tg_op = 'INSERT' then
      new.criado_por := auth.uid();
      new.estado_aprovacao := 'pendente';
      new.motivo_rejeicao := null;
      new.avaliado_em := null;
      new.avaliado_por := null;
    else
      if new.estado_aprovacao is distinct from old.estado_aprovacao then
        select c.is_approved is true and c.estado = 'aprovado'
          into empresa_aprovada
        from public.companies c
        where c.id = old.company_id
          and c.user_id = auth.uid();

        if not (
          publicar_imediato
          and old.estado_aprovacao = 'pendente'
          and new.estado_aprovacao = 'aprovado'
          and coalesce(empresa_aprovada, false)
          and exists (
            select 1 from public.produto_imagens pi
            where pi.produto_id = old.id
          )
        ) then
          raise exception 'Sem permissão para alterar a aprovação do produto.'
            using errcode = '42501';
        end if;
      end if;

      if new.motivo_rejeicao is distinct from old.motivo_rejeicao
         or new.avaliado_em is distinct from old.avaliado_em
         or new.avaliado_por is distinct from old.avaliado_por then
        if not (
          publicar_imediato
          and old.estado_aprovacao = 'pendente'
          and new.estado_aprovacao = 'aprovado'
          and coalesce(empresa_aprovada, false)
        ) then
          raise exception 'Sem permissão para alterar os dados de moderação do produto.'
            using errcode = '42501';
        end if;
      end if;

      if new.company_id is distinct from old.company_id
         or new.criado_por is distinct from old.criado_por then
        raise exception 'Sem permissão para alterar a empresa ou o criador do produto.'
          using errcode = '42501';
      end if;
    end if;
  end if;

  if new.estado_aprovacao = 'aprovado'
     and (tg_op = 'INSERT' or new.estado_aprovacao is distinct from old.estado_aprovacao) then
    select count(*) into total_imagens
    from public.produto_imagens
    where produto_id = new.id;

    if total_imagens < 1 then
      raise exception 'O produto precisa de pelo menos 1 imagem para ser aprovado.'
        using errcode = 'check_violation';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_produtos_proteger_estado on public.produtos;
create trigger trg_produtos_proteger_estado
  before insert or update on public.produtos
  for each row execute function public.produtos_proteger_estado();

create or replace function public.publicar_produto_imediatamente(p_produto_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_empresa_id uuid;
  v_dono uuid;
  v_empresa_aprovada boolean;
  v_estado_empresa text;
  v_estado_produto text;
begin
  if auth.uid() is null then
    raise exception 'É necessário iniciar sessão.' using errcode = '42501';
  end if;

  select p.company_id, p.estado_aprovacao, c.user_id, c.is_approved, c.estado
    into v_empresa_id, v_estado_produto, v_dono, v_empresa_aprovada, v_estado_empresa
  from public.produtos p
  join public.companies c on c.id = p.company_id
  where p.id = p_produto_id
  for update of p;

  if not found
     or v_dono is distinct from auth.uid()
     or v_empresa_aprovada is not true
     or v_estado_empresa is distinct from 'aprovado' then
    raise exception 'Só empresas aprovadas podem publicar produtos imediatamente.'
      using errcode = '42501';
  end if;

  if v_estado_produto is distinct from 'pendente' then
    raise exception 'O produto já não está pendente de publicação.'
      using errcode = '23514';
  end if;

  if not exists (
    select 1 from public.produto_imagens pi
    where pi.produto_id = p_produto_id
  ) then
    raise exception 'Associe uma imagem ao produto antes de o publicar.'
      using errcode = '23514';
  end if;

  perform pg_catalog.set_config('negomapa.publicar_produto_imediato', 'on', true);

  update public.produtos
  set estado_aprovacao = 'aprovado',
      avaliado_em = now(),
      avaliado_por = null
  where id = p_produto_id;
end;
$$;

revoke all on function public.publicar_produto_imediatamente(uuid) from public, anon;
grant execute on function public.publicar_produto_imediatamente(uuid) to authenticated;

commit;
