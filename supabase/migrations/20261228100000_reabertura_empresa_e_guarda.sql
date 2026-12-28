-- Correcções ao fluxo de mudar de conta. Gerada a partir das definições REAIS de produção
-- (não das do repositório, que divergem: ver nota). Aplicada em produção depois de autorização explícita.
--  1. Guarda de campos geridos: a reabertura de empresa recusada activa o sinal 'negomapa.reabertura_empresa'
--     (a exceção do profissional e a de devolução de cliente mantêm-se iguais às de produção).
--  2. create_company_profile_and_request: empresa recusada é reaberta (mesma linha e slug, estado volta a 'pendente');
--     pendente, aprovada ou suspensa continuam bloqueadas.
--  3. pedido_tipo_conta_pendente(): estado do pedido de mudança de tipo do próprio utilizador.
begin;

CREATE OR REPLACE FUNCTION negomapa_private.guard_account_managed_fields()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  IF NOT public.is_admin() THEN
    IF tg_table_name = 'companies' AND current_setting('negomapa.reabertura_empresa', true) IS DISTINCT FROM 'on' THEN
      IF new.id IS DISTINCT FROM old.id
         OR new.user_id IS DISTINCT FROM old.user_id
         OR new.slug IS DISTINCT FROM old.slug
         OR new.is_verified IS DISTINCT FROM old.is_verified
         OR new.is_approved IS DISTINCT FROM old.is_approved
         OR new.nif IS DISTINCT FROM old.nif
         OR new.estado_legalizacao IS DISTINCT FROM old.estado_legalizacao
         OR new.documento_legalizacao_url IS DISTINCT FROM old.documento_legalizacao_url
         OR new.documento_legalizacao_path IS DISTINCT FROM old.documento_legalizacao_path
         OR new.documents_url IS DISTINCT FROM old.documents_url
         OR new.estado IS DISTINCT FROM old.estado
         OR new.motivo_decisao IS DISTINCT FROM old.motivo_decisao
         OR new.decidido_em IS DISTINCT FROM old.decidido_em
         OR new.decidido_por IS DISTINCT FROM old.decidido_por
         OR new.created_at IS DISTINCT FROM old.created_at THEN
        RAISE EXCEPTION 'Campos de aprovação, legais e de propriedade só podem ser alterados pela administração'
          USING ERRCODE = '42501';
      END IF;

      IF new.email IS DISTINCT FROM old.email
         AND old.email IS NOT NULL THEN
        RAISE EXCEPTION 'O email empresarial só pode ser alterado pela administração.'
          USING ERRCODE = '42501';
      END IF;
    ELSIF tg_table_name = 'profissionais' THEN
      IF new.id IS DISTINCT FROM old.id
         OR new.user_id IS DISTINCT FROM old.user_id
         OR new.slug IS DISTINCT FROM old.slug
         OR new.bi_numero IS DISTINCT FROM old.bi_numero
         OR new.bi_foto_path IS DISTINCT FROM old.bi_foto_path
         OR new.created_at IS DISTINCT FROM old.created_at THEN
        RAISE EXCEPTION 'Campos de aprovação, identificação e propriedade só podem ser alterados pela administração'
          USING ERRCODE = '42501';
      END IF;

      IF current_setting('negomapa.reabertura_profissional', true) IS DISTINCT FROM 'on'
         AND (new.estado IS DISTINCT FROM old.estado
              OR new.motivo_rejeicao IS DISTINCT FROM old.motivo_rejeicao
              OR new.avaliado_em IS DISTINCT FROM old.avaliado_em
              OR new.avaliado_por IS DISTINCT FROM old.avaliado_por) THEN
        RAISE EXCEPTION 'Campos de aprovação, identificação e propriedade só podem ser alterados pela administração'
          USING ERRCODE = '42501';
      END IF;
    ELSIF tg_table_name = 'profiles' THEN
      IF new.id IS DISTINCT FROM old.id
         OR new.is_admin IS DISTINCT FROM old.is_admin
         OR new.is_active IS DISTINCT FROM old.is_active
         OR new.deleted_at IS DISTINCT FROM old.deleted_at
         OR new.deleted_by IS DISTINCT FROM old.deleted_by
         OR new.deletion_reason IS DISTINCT FROM old.deletion_reason
         OR new.created_at IS DISTINCT FROM old.created_at THEN
        RAISE EXCEPTION 'Campos de função, estado e eliminação só podem ser alterados pela administração'
          USING ERRCODE = '42501';
      END IF;

      IF new.account_type IS DISTINCT FROM old.account_type
         AND old.account_type IS NOT NULL
         AND coalesce(current_setting('negomapa.devolucao_cliente', true), '') IS DISTINCT FROM 'on' THEN
        RAISE EXCEPTION 'O tipo de conta já foi escolhido e não pode ser alterado.'
          USING ERRCODE = '42501';
      END IF;
    END IF;
  END IF;

  RETURN new;
END;
$function$;

CREATE OR REPLACE FUNCTION public.create_company_profile_and_request(p_profile_data jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_user uuid := auth.uid();
  v_profile public.companies;
  v_profile_id uuid;
  v_request jsonb;
  v_categoria_id uuid;
  v_categorias jsonb;
  v_total_categorias integer := 0;
  v_total_distintas integer := 0;
  v_slug_base text;
  v_slug text;
  v_sufixo integer := 1;
  v_existing_company_id uuid;
  v_existing_company_estado text;
  v_existing_company_slug text;
begin
  if v_user is null or public.is_admin() then
    raise exception 'Sessão inválida ou conta administrativa' using errcode = '42501';
  end if;

  if jsonb_typeof(p_profile_data) is distinct from 'object' then
    raise exception 'Dados do perfil inválidos' using errcode = '22023';
  end if;

  if exists (
    select 1
    from jsonb_object_keys(p_profile_data) as supplied(key)
    where supplied.key not in (
      'name', 'slug', 'sector', 'province', 'city', 'bairro',
      'latitude_aproximada', 'longitude_aproximada', 'description',
      'phone', 'whatsapp', 'email', 'website', 'logo_url', 'nif',
      'estado_legalizacao', 'documento_legalizacao_path',
      'tipo_documento_legalizacao', 'categorias'
    )
  ) then
    raise exception 'O perfil empresarial contém campos não permitidos' using errcode = '22023';
  end if;

  v_categorias := coalesce(p_profile_data -> 'categorias', '[]'::jsonb);

  if jsonb_typeof(v_categorias) is distinct from 'array' then
    raise exception 'A lista de categorias é inválida' using errcode = '22023';
  end if;

  select
    count(*)::integer,
    count(distinct value)::integer
  into
    v_total_categorias,
    v_total_distintas
  from jsonb_array_elements_text(v_categorias) as item(value);

  if v_total_categorias > 20 then
    raise exception 'Seleccione no máximo 20 categorias' using errcode = '22023';
  end if;

  if v_total_categorias <> v_total_distintas then
    raise exception 'A lista de categorias contém duplicados' using errcode = '22023';
  end if;

  if exists (
    select 1
    from jsonb_array_elements_text(v_categorias) as item(value)
    where item.value !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
  ) then
    raise exception 'Uma ou mais categorias têm identificadores inválidos' using errcode = '22023';
  end if;

  if exists (
    select 1
    from jsonb_array_elements_text(v_categorias) as item(value)
    left join public.categorias c
      on c.id = item.value::uuid
     and c.ativo is true
    where c.id is null
  ) then
    raise exception 'Uma ou mais categorias já não estão disponíveis' using errcode = '22023';
  end if;

  if p_profile_data ? 'estado_legalizacao'
     and p_profile_data ->> 'estado_legalizacao'
       not in ('sim', 'nao', 'ainda_nao', 'legalizada') then
    raise exception 'Estado de legalização inválido' using errcode = '22023';
  end if;

  if length(coalesce(p_profile_data ->> 'tipo_documento_legalizacao', '')) > 80 then
    raise exception 'Tipo de documento demasiado longo' using errcode = '22023';
  end if;

  select *
    into v_profile
  from jsonb_populate_record(
    null::public.companies,
    (p_profile_data - 'categorias')
      || jsonb_build_object('user_id', v_user, 'is_approved', false)
  );

  if v_profile.name is null or char_length(btrim(v_profile.name)) not between 2 and 160
     or v_profile.slug is null or char_length(v_profile.slug) not between 1 and 190 then
    raise exception 'Nome ou identificador da empresa inválido' using errcode = '22023';
  end if;

  perform 1
  from public.profiles
  where id = v_user
    and account_type = 'cliente'
    and account_status = 'active'
  for update;
  if not found then
    raise exception 'Apenas contas cliente activas podem criar este perfil' using errcode = '22023';
  end if;

  if exists (select 1 from public.profissionais where user_id = v_user) then
    raise exception 'Esta conta já tem um perfil profissional ou empresarial associado' using errcode = '23505';
  end if;

  -- Empresa recusada pode ser corrigida e reenviada (mesma linha e slug); pendente ou aprovada bloqueia.
  select c.id, c.estado, c.slug
    into v_existing_company_id, v_existing_company_estado, v_existing_company_slug
  from public.companies c
  where c.user_id = v_user
  for update;

  if v_existing_company_id is not null and v_existing_company_estado is distinct from 'rejeitado' then
    raise exception 'Esta conta já tem um perfil profissional ou empresarial associado' using errcode = '23505';
  end if;

  v_slug_base := left(v_profile.slug, 180);
  v_slug := v_slug_base;
  while v_existing_company_id is null and exists (select 1 from public.companies c where c.slug = v_slug) loop
    v_sufixo := v_sufixo + 1;
    if v_sufixo > 999 then
      raise exception 'Não foi possível gerar um identificador único para a empresa' using errcode = '23505';
    end if;
    v_slug := v_slug_base || '-' || v_sufixo::text;
  end loop;

  if v_existing_company_id is not null then
    perform set_config('negomapa.reabertura_empresa', 'on', true);
    v_slug := v_existing_company_slug;
    update public.companies
       set name = btrim(v_profile.name),
           sector = v_profile.sector,
           province = v_profile.province,
           city = v_profile.city,
           bairro = v_profile.bairro,
           latitude_aproximada = v_profile.latitude_aproximada,
           longitude_aproximada = v_profile.longitude_aproximada,
           description = v_profile.description,
           phone = v_profile.phone,
           whatsapp = v_profile.whatsapp,
           email = v_profile.email,
           website = v_profile.website,
           logo_url = v_profile.logo_url,
           nif = v_profile.nif,
           estado_legalizacao = v_profile.estado_legalizacao,
           documento_legalizacao_path = v_profile.documento_legalizacao_path,
           tipo_documento_legalizacao = v_profile.tipo_documento_legalizacao,
           estado = 'pendente',
           is_approved = false,
           motivo_decisao = null,
           decidido_em = null,
           decidido_por = null
     where id = v_existing_company_id
    returning id into v_profile_id;
    perform set_config('negomapa.reabertura_empresa', 'off', true);
    delete from public.company_categories where company_id = v_profile_id;
  else
  insert into public.companies (
    user_id, name, slug, sector, province, city, bairro,
    latitude_aproximada, longitude_aproximada, description,
    phone, whatsapp, email, website, logo_url, nif,
    estado_legalizacao, documento_legalizacao_path,
    tipo_documento_legalizacao, is_approved
  ) values (
    v_user, btrim(v_profile.name), v_slug, v_profile.sector,
    v_profile.province, v_profile.city, v_profile.bairro,
    v_profile.latitude_aproximada, v_profile.longitude_aproximada,
    v_profile.description, v_profile.phone, v_profile.whatsapp,
    v_profile.email, v_profile.website, v_profile.logo_url, v_profile.nif,
    v_profile.estado_legalizacao, v_profile.documento_legalizacao_path,
    v_profile.tipo_documento_legalizacao, false
  ) returning id into v_profile_id;
  end if;

  for v_categoria_id in
    select item.value::uuid
    from jsonb_array_elements_text(v_categorias) as item(value)
  loop
    insert into public.company_categories (company_id, categoria_id)
    values (v_profile_id, v_categoria_id);
  end loop;

  v_request := public.request_account_type_change('empresa', v_profile.name);
  return v_request || jsonb_build_object('profile_id', v_profile_id, 'slug', v_slug);
end;
$function$;


-- Estado do pedido de mudança de tipo para o próprio utilizador (a tabela não tem leitura directa para authenticated).
create or replace function public.pedido_tipo_conta_pendente()
returns jsonb
language sql
stable
security definer
set search_path to ''
as $function$
  select (
    select jsonb_build_object('tipo', r.requested_account_type, 'pedido_em', r.requested_at)
    from public.account_type_change_requests r
    where r.user_id = auth.uid()
      and r.status = 'pending'
    order by r.requested_at desc
    limit 1
  )
$function$;

revoke all on function public.pedido_tipo_conta_pendente() from public, anon;
grant execute on function public.pedido_tipo_conta_pendente() to authenticated;

commit;
