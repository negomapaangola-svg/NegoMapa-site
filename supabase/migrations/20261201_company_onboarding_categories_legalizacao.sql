-- NEGÓMAPA
-- Fase 2: categorias empresariais e legalização do onboarding.
-- Artefacto para revisão. NÃO aplicar sem validar num ambiente de desenvolvimento.

begin;

alter table public.companies
  add column if not exists tipo_documento_legalizacao text;

create table if not exists public.company_categories (
  company_id uuid not null
    references public.companies(id) on delete cascade,
  categoria_id uuid not null
    references public.categorias(id) on delete restrict,
  created_at timestamptz not null default now(),
  constraint company_categories_pkey
    primary key (company_id, categoria_id)
);

create index if not exists company_categories_categoria_id_idx
  on public.company_categories (categoria_id);

alter table public.company_categories enable row level security;

do $migration$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.companies'::regclass
      and conname = 'companies_estado_legalizacao_onboarding_check'
  ) then
    alter table public.companies
      add constraint companies_estado_legalizacao_onboarding_check
      check (
        estado_legalizacao is null
        or estado_legalizacao in (
          'sim',
          'nao',
          'ainda_nao',
          'legalizada'
        )
      ) not valid;
  end if;
end;
$migration$;

create or replace function public.create_company_profile_and_request(
  p_profile_data jsonb
)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_user uuid := auth.uid();
  v_profile public.companies;
  v_profile_id uuid;
  v_request jsonb;
  v_categoria_id uuid;
  v_categorias jsonb;
  v_total_categorias integer := 0;
  v_total_distintas integer := 0;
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

  if exists (select 1 from public.profissionais where user_id = v_user)
     or exists (select 1 from public.companies where user_id = v_user) then
    raise exception 'Esta conta já tem um perfil profissional ou empresarial associado' using errcode = '23505';
  end if;

  insert into public.companies (
    user_id, name, slug, sector, province, city, bairro,
    latitude_aproximada, longitude_aproximada, description,
    phone, whatsapp, email, website, logo_url, nif,
    estado_legalizacao, documento_legalizacao_path,
    tipo_documento_legalizacao, is_approved
  ) values (
    v_user, btrim(v_profile.name), v_profile.slug, v_profile.sector,
    v_profile.province, v_profile.city, v_profile.bairro,
    v_profile.latitude_aproximada, v_profile.longitude_aproximada,
    v_profile.description, v_profile.phone, v_profile.whatsapp,
    v_profile.email, v_profile.website, v_profile.logo_url, v_profile.nif,
    v_profile.estado_legalizacao, v_profile.documento_legalizacao_path,
    v_profile.tipo_documento_legalizacao, false
  ) returning id into v_profile_id;

  for v_categoria_id in
    select item.value::uuid
    from jsonb_array_elements_text(v_categorias) as item(value)
  loop
    insert into public.company_categories (company_id, categoria_id)
    values (v_profile_id, v_categoria_id);
  end loop;

  v_request := public.request_account_type_change('empresa', v_profile.name);
  return v_request || jsonb_build_object('profile_id', v_profile_id);
end;
$function$;

commit;
