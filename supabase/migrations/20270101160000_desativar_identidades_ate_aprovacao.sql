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
         OR new.deleted_at IS DISTINCT FROM old.deleted_at
         OR new.deleted_by IS DISTINCT FROM old.deleted_by
         OR new.deletion_reason IS DISTINCT FROM old.deletion_reason
         OR new.created_at IS DISTINCT FROM old.created_at THEN
        RAISE EXCEPTION 'Campos de função, estado e eliminação só podem ser alterados pela administração'
          USING ERRCODE = '42501';
      END IF;
      IF new.is_active IS DISTINCT FROM old.is_active
         AND current_setting('negomapa.account_lifecycle', true) IS DISTINCT FROM 'on' THEN
        RAISE EXCEPTION 'O estado da conta só pode ser alterado pelo fluxo de candidatura ou administração'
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
$function$
;
CREATE OR REPLACE FUNCTION public.request_account_type_change(p_requested_type text, p_display_name text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_user uuid := auth.uid();
  v_account_type text;
  v_account_status text;
  v_is_active boolean;
  v_existing_id uuid;
  v_existing_type text;
  v_request_id uuid;
  v_has_professional boolean;
  v_has_company boolean;
begin
  if v_user is null then
    raise exception 'Sessão inválida' using errcode = '42501';
  end if;

  if public.is_admin() then
    raise exception 'Contas administrativas não podem pedir mudança de tipo' using errcode = '42501';
  end if;

  if p_requested_type is null or p_requested_type not in ('profissional', 'empresa') then
    raise exception 'Tipo de conta solicitado inválido' using errcode = '22023';
  end if;

  if p_display_name is null or char_length(btrim(p_display_name)) < 2
     or char_length(btrim(p_display_name)) > 160 then
    raise exception 'Indique um nome entre 2 e 160 caracteres' using errcode = '22023';
  end if;

  select account_type, account_status, is_active
    into v_account_type, v_account_status, v_is_active
  from public.profiles
  where id = v_user
  for update;

  if not found then
    raise exception 'Perfil de conta não encontrado' using errcode = 'P0002';
  end if;

  if v_account_type is not null then
    raise exception 'Só identidades sem tipo de conta podem submeter candidaturas' using errcode = '22023';
  end if;

  if not ((v_account_status='active' and v_is_active is true) or (v_account_status='deactivated' and v_is_active is false and exists(select 1 from public.account_type_change_requests x where x.user_id=v_user and x.status='rejected'))) then
    raise exception 'A conta precisa de estar activa para pedir esta mudança' using errcode = '22023';
  end if;

  select exists(select 1 from public.profissionais where user_id = v_user),
         exists(select 1 from public.companies where user_id = v_user)
    into v_has_professional, v_has_company;

  if v_has_professional and v_has_company then
    raise exception 'A conta tem mais de um perfil de negócio associado; contacte o administrador' using errcode = '22023';
  end if;

  if p_requested_type = 'profissional' and v_has_company then
    raise exception 'Esta conta já tem uma empresa associada' using errcode = '22023';
  end if;

  if p_requested_type = 'empresa' and v_has_professional then
    raise exception 'Esta conta já tem um perfil profissional associado' using errcode = '22023';
  end if;

  select id, requested_account_type
    into v_existing_id, v_existing_type
  from public.account_type_change_requests
  where user_id = v_user and status = 'pending'
  for update;

  if found then
    if v_existing_type = p_requested_type then
      perform set_config('negomapa.account_lifecycle','on',true);
      update public.profiles set account_status='deactivated', is_active=false, updated_at=now() where id=v_user;
      return jsonb_build_object(
        'request_id', v_existing_id,
        'status', 'pending',
        'already_pending', true
      );
    end if;
    raise exception 'Já existe um pedido pendente para outro tipo de conta' using errcode = '23505';
  end if;

  insert into public.account_type_change_requests
    (user_id, current_account_type, requested_account_type, display_name)
  values
    (v_user, 'cliente', p_requested_type, btrim(p_display_name))
  returning id into v_request_id;

  perform set_config('negomapa.account_lifecycle','on',true);
  update public.profiles set account_status='deactivated', is_active=false, updated_at=now() where id=v_user;

  return jsonb_build_object(
    'request_id', v_request_id,
    'status', 'pending',
    'already_pending', false
  );
end;
$function$
;
CREATE OR REPLACE FUNCTION public.create_professional_profile_and_request(p_profile_data jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_user uuid := auth.uid();
  v_profile public.profissionais;
  v_profile_id uuid;
  v_existing_id uuid;
  v_existing_estado text;
  v_request jsonb;
begin
  if v_user is null or public.is_admin() then
    raise exception 'Sessão inválida ou conta administrativa' using errcode = '42501';
  end if;
  if jsonb_typeof(p_profile_data) is distinct from 'object' then
    raise exception 'Dados do perfil inválidos' using errcode = '22023';
  end if;
  if exists (
    select 1 from jsonb_object_keys(p_profile_data) as supplied(key)
    where supplied.key not in (
      'nome', 'slug', 'provincia', 'municipio', 'bairro',
      'latitude_aproximada', 'longitude_aproximada', 'categoria_id',
      'especialidades', 'bio', 'experiencia_faixa', 'faixa_preco_desde',
      'disponibilidade', 'telefone', 'whatsapp'
    )
  ) then
    raise exception 'O perfil contém campos não permitidos' using errcode = '22023';
  end if;

  select *
    into v_profile
  from jsonb_populate_record(
    null::public.profissionais,
    p_profile_data || jsonb_build_object('user_id', v_user, 'estado', 'pendente')
  );

  if v_profile.nome is null or char_length(btrim(v_profile.nome)) not between 2 and 120
     or v_profile.slug is null or char_length(v_profile.slug) not between 1 and 190 then
    raise exception 'Nome ou identificador do perfil inválido' using errcode = '22023';
  end if;

  perform 1
  from public.profiles
  where id = v_user
    and account_type is null
    and (
      (account_status = 'active' and is_active is true)
      or (account_status = 'deactivated' and is_active is false
          and exists (select 1 from public.account_type_change_requests r where r.user_id = v_user and r.status = 'rejected'))
    )
  for update;
  if not found then
    raise exception 'A candidatura exige uma identidade sem tipo de conta activo' using errcode = '22023';
  end if;

  if exists (select 1 from public.companies where user_id = v_user) then
    raise exception 'Esta conta já tem um perfil profissional ou empresarial associado' using errcode = '23505';
  end if;

  select p.id, p.estado
    into v_existing_id, v_existing_estado
  from public.profissionais p
  where p.user_id = v_user
  for update;

  if v_existing_id is not null and v_existing_estado is distinct from 'rejeitado' then
    raise exception 'Esta conta já tem um perfil profissional ou empresarial associado' using errcode = '23505';
  end if;

  if v_existing_id is null then
    insert into public.profissionais (
      user_id, nome, slug, provincia, municipio, bairro,
      latitude_aproximada, longitude_aproximada, categoria_id,
      especialidades, bio, experiencia_faixa, faixa_preco_desde,
      disponibilidade, telefone, whatsapp, estado
    ) values (
      v_user, btrim(v_profile.nome), v_profile.slug, v_profile.provincia,
      v_profile.municipio, v_profile.bairro, v_profile.latitude_aproximada,
      v_profile.longitude_aproximada, v_profile.categoria_id,
      v_profile.especialidades, v_profile.bio, v_profile.experiencia_faixa,
      v_profile.faixa_preco_desde, v_profile.disponibilidade,
      v_profile.telefone, v_profile.whatsapp, 'pendente'
    ) returning id into v_profile_id;
  else
    perform set_config('negomapa.reabertura_profissional', 'on', true);
    update public.profissionais
       set nome = btrim(v_profile.nome),
           provincia = v_profile.provincia,
           municipio = v_profile.municipio,
           bairro = v_profile.bairro,
           latitude_aproximada = v_profile.latitude_aproximada,
           longitude_aproximada = v_profile.longitude_aproximada,
           categoria_id = v_profile.categoria_id,
           especialidades = v_profile.especialidades,
           bio = v_profile.bio,
           experiencia_faixa = v_profile.experiencia_faixa,
           faixa_preco_desde = v_profile.faixa_preco_desde,
           disponibilidade = v_profile.disponibilidade,
           telefone = v_profile.telefone,
           whatsapp = v_profile.whatsapp,
           estado = 'pendente',
           motivo_rejeicao = null,
           avaliado_em = null,
           avaliado_por = null
     where id = v_existing_id
    returning id into v_profile_id;
    perform set_config('negomapa.reabertura_profissional', 'off', true);
  end if;

  v_request := public.request_account_type_change('profissional', v_profile.nome);
  return v_request || jsonb_build_object('profile_id', v_profile_id, 'reaberto', v_existing_id is not null);
end;
$function$
;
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
    and account_type is null
    and (
      (account_status = 'active' and is_active is true)
      or (account_status = 'deactivated' and is_active is false
          and exists (select 1 from public.account_type_change_requests r where r.user_id = v_user and r.status = 'rejected'))
    )
  for update;
  if not found then
    raise exception 'A candidatura exige uma identidade sem tipo de conta activo' using errcode = '22023';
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
$function$
;
CREATE OR REPLACE FUNCTION public.admin_review_account_type_change(p_request_id uuid, p_decision text, p_reason text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_admin uuid := auth.uid();
  v_request public.account_type_change_requests%rowtype;
  v_account_type text;
  v_account_status text;
  v_is_active boolean;
  v_province text;
  v_city text;
  v_profile_id uuid;
  v_slug_base text;
  v_slug text;
begin
  if v_admin is null or not public.is_admin() then
    raise exception 'Acesso negado' using errcode = '42501';
  end if;

  if p_decision is null or p_decision not in ('approve', 'reject') then
    raise exception 'Decisão inválida' using errcode = '22023';
  end if;

  if p_reason is null
     or char_length(btrim(p_reason)) < 10
     or char_length(btrim(p_reason)) > 1000 then
    raise exception 'Indique um motivo entre 10 e 1000 caracteres para aprovar ou rejeitar' using errcode = '22023';
  end if;

  select * into v_request
  from public.account_type_change_requests
  where id = p_request_id
  for update;

  if not found then
    raise exception 'Pedido não encontrado' using errcode = 'P0002';
  end if;

  if v_request.status <> 'pending' then
    raise exception 'Este pedido já foi avaliado' using errcode = '22023';
  end if;

  if p_decision = 'reject' then
    update public.account_type_change_requests
    set status = 'rejected',
        reviewed_at = now(),
        reviewed_by = v_admin,
        review_reason = btrim(p_reason)
    where id = v_request.id;

    perform set_config('negomapa.account_lifecycle','on',true);
    update public.profiles set account_status='deactivated', is_active=false,
      nome=null, morada=null, telefone=null, whatsapp=null, avatar_url=null,
      localizacao_provincia=null, localizacao_municipio=null, localizacao_bairro=null,
      latitude_aproximada=null, longitude_aproximada=null,
      consentimento_localizacao=false, consentimento_actualizado_em=null,
      profile_completed_at=null, updated_at=now()
    where id=v_request.user_id;

    if v_request.requested_account_type = 'profissional' then
      delete from public.profissionais where user_id = v_request.user_id;
    else
      delete from public.company_categories
       where company_id in (select id from public.companies where user_id = v_request.user_id);
      delete from public.companies where user_id = v_request.user_id;
    end if;

    return jsonb_build_object(
      'request_id', v_request.id,
      'status', 'rejected',
      'account_type', null
    );
  end if;

  select account_type, account_status, is_active, localizacao_provincia, localizacao_municipio
    into v_account_type, v_account_status, v_is_active, v_province, v_city
  from public.profiles
  where id = v_request.user_id
  for update;

  if not found then
    raise exception 'Perfil da conta não encontrado' using errcode = 'P0002';
  end if;

  if v_account_type is not null then
    raise exception 'A conta já não está no tipo cliente; o pedido não pode ser aprovado' using errcode = '22023';
  end if;

  if not ((v_account_status='active' and v_is_active is true) or (v_account_status='deactivated' and v_is_active is false)) then
    raise exception 'A conta precisa de estar activa para ser aprovada' using errcode = '22023';
  end if;

  v_slug_base := lower(regexp_replace(btrim(v_request.display_name), '[^a-z0-9]+', '-', 'gi'));
  v_slug_base := btrim(v_slug_base, '-');
  if v_slug_base = '' then v_slug_base := 'conta'; end if;
  v_slug := left(v_slug_base || '-' || substr(md5(v_request.id::text || clock_timestamp()::text), 1, 8), 190);

  if v_request.requested_account_type = 'profissional' then
    if exists (select 1 from public.companies where user_id = v_request.user_id) then
      raise exception 'A conta tem uma empresa associada e não pode ser aprovada como profissional' using errcode = '22023';
    end if;

    select id into v_profile_id
    from public.profissionais
    where user_id = v_request.user_id
      and estado in ('pendente', 'aprovado')
    for update;

    if not found and exists (
      select 1 from public.profissionais where user_id = v_request.user_id
    ) then
      raise exception 'O perfil profissional associado está rejeitado ou suspenso' using errcode = '22023';
    elsif not found then
      insert into public.profissionais (user_id, nome, slug, estado)
      values (v_request.user_id, v_request.display_name, v_slug, 'pendente')
      returning id into v_profile_id;
    end if;
  else
    if exists (select 1 from public.profissionais where user_id = v_request.user_id) then
      raise exception 'A conta tem um perfil profissional associado e não pode ser aprovada como empresa' using errcode = '22023';
    end if;

    select id into v_profile_id
    from public.companies
    where user_id = v_request.user_id
      and coalesce(estado, 'pendente') in ('pendente', 'aprovado')
    for update;

    if not found and exists (
      select 1 from public.companies where user_id = v_request.user_id
    ) then
      raise exception 'O perfil empresarial associado está rejeitado ou suspenso' using errcode = '22023';
    elsif not found then
      insert into public.companies
        (user_id, name, slug, sector, province, city, is_approved)
      values
        (v_request.user_id, v_request.display_name, v_slug, 'Geral',
         coalesce(nullif(btrim(v_province), ''), 'Não indicada'),
         nullif(btrim(v_city), ''), false)
      returning id into v_profile_id;
    end if;
  end if;

  -- Único ponto deste fluxo que altera o tipo de conta: aprovação administrativa.
  perform set_config('negomapa.self_service_account', 'on', true);
  perform set_config('negomapa.account_lifecycle','on',true);
  update public.profiles
  set account_type = v_request.requested_account_type,
      account_status='active', is_active=true,
      updated_at = now()
  where id = v_request.user_id;

  if v_request.requested_account_type = 'profissional' then
    update public.profissionais
       set estado = 'aprovado', motivo_rejeicao = null,
           avaliado_em = now(), avaliado_por = v_admin
     where id = v_profile_id;
  else
    update public.companies
       set is_approved = true, estado = 'aprovado',
           motivo_decisao = null, decidido_em = now(), decidido_por = v_admin
     where id = v_profile_id;
  end if;

  update public.account_type_change_requests
  set status = 'approved',
      reviewed_at = now(),
      reviewed_by = v_admin,
      review_reason = btrim(p_reason)
  where id = v_request.id;

  return jsonb_build_object(
    'request_id', v_request.id,
    'status', 'approved',
    'account_type', v_request.requested_account_type,
    'profile_id', v_profile_id
  );
end;
$function$
;
CREATE OR REPLACE FUNCTION public.admin_avaliar_profissional(p_id uuid, p_estado text, p_motivo text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_user_id uuid;
  v_account_type text;
  v_account_status text;
  v_is_active boolean;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Apenas administradores podem avaliar profissionais' USING errcode = '42501';
  END IF;
  IF p_estado NOT IN ('pendente', 'aprovado', 'rejeitado', 'suspenso') THEN
    RAISE EXCEPTION 'Estado inválido' USING errcode = '22023';
  END IF;
  IF p_estado = 'rejeitado' AND (p_motivo IS NULL OR length(btrim(p_motivo)) < 10) THEN
    RAISE EXCEPTION 'O motivo da rejeição é obrigatório (mínimo 10 caracteres)';
  END IF;

  SELECT user_id INTO v_user_id FROM public.profissionais WHERE id = p_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Profissional não encontrado' USING errcode = 'P0002'; END IF;

  IF p_estado = 'aprovado' THEN
    SELECT account_type, account_status, is_active
      INTO v_account_type, v_account_status, v_is_active
    FROM public.profiles WHERE id = v_user_id FOR UPDATE;

    IF NOT FOUND OR NOT ((v_account_status='active' AND v_is_active IS TRUE) OR (v_account_status='deactivated' AND v_is_active IS FALSE)) THEN
      RAISE EXCEPTION 'A conta do profissional tem de estar activa para aprovação' USING errcode = '22023';
    END IF;
    IF v_account_type IS NOT NULL AND v_account_type IS DISTINCT FROM 'profissional' THEN
      RAISE EXCEPTION 'A conta não pode ser aprovada como profissional neste estado' USING errcode = '22023';
    END IF;
    IF EXISTS (SELECT 1 FROM public.companies WHERE user_id = v_user_id) THEN
      RAISE EXCEPTION 'A conta tem uma empresa associada e não pode ser aprovada como profissional' USING errcode = '22023';
    END IF;

    PERFORM set_config('negomapa.account_lifecycle','on',true);
    PERFORM set_config('negomapa.self_service_account', 'on', true);
    UPDATE public.profiles SET account_type = 'profissional', account_status='active', is_active=true, updated_at = now()
    WHERE id = v_user_id AND (account_type IS NULL OR account_type = 'profissional');

    UPDATE public.account_type_change_requests
       SET status = 'approved', reviewed_at = now(), reviewed_by = auth.uid(),
           review_reason = 'Aprovado na avaliação do perfil profissional.'
     WHERE user_id = v_user_id AND requested_account_type = 'profissional' AND status = 'pending';
  END IF;

  IF p_estado = 'rejeitado' THEN
    UPDATE public.account_type_change_requests
       SET status = 'rejected', reviewed_at = now(), reviewed_by = auth.uid(),
           review_reason = btrim(p_motivo)
     WHERE user_id = v_user_id AND requested_account_type = 'profissional' AND status = 'pending';
    PERFORM set_config('negomapa.account_lifecycle','on',true);
    UPDATE public.profiles SET account_status='deactivated', is_active=false,
      nome=null, morada=null, telefone=null, whatsapp=null, avatar_url=null,
      localizacao_provincia=null, localizacao_municipio=null, localizacao_bairro=null,
      latitude_aproximada=null, longitude_aproximada=null,
      consentimento_localizacao=false, consentimento_actualizado_em=null,
      profile_completed_at=null, updated_at=now()
    WHERE id=v_user_id;
    DELETE FROM public.profissionais WHERE id = p_id;
  ELSE
    UPDATE public.profissionais
       SET estado = p_estado, motivo_rejeicao = NULL,
           avaliado_em = now(), avaliado_por = auth.uid()
     WHERE id = p_id;
  END IF;
END
$function$
;
select set_config('negomapa.account_lifecycle','on',true);
update public.profiles p set account_status='deactivated', is_active=false, updated_at=now()
where p.account_type is null and exists(select 1 from public.account_type_change_requests r where r.user_id=p.id and r.status='pending');
commit;