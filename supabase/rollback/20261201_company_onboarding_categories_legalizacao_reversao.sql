-- NEGÓMAPA
-- Reversão de 20261201_company_onboarding_categories_legalizacao.sql.
-- Uso apenas manual e com autorização explícita. Não é uma migração.
-- Ordem: repõe a RPC anterior (20261127090000), depois remove os objectos novos.
-- ATENÇÃO: apaga as associações em company_categories e a coluna
-- tipo_documento_legalizacao. Exportar esses dados antes, se existirem.

begin;

create or replace function public.create_company_profile_and_request(
  p_profile_data jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $body$
declare
  v_user uuid := auth.uid();
  v_profile public.companies;
  v_profile_id uuid;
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
      'name', 'slug', 'sector', 'province', 'city', 'bairro',
      'latitude_aproximada', 'longitude_aproximada', 'description',
      'phone', 'whatsapp', 'email', 'website', 'logo_url', 'nif',
      'estado_legalizacao', 'documento_legalizacao_path'
    )
  ) then
    raise exception 'O perfil empresarial contém campos não permitidos' using errcode = '22023';
  end if;

  select *
    into v_profile
  from jsonb_populate_record(
    null::public.companies,
    p_profile_data || jsonb_build_object('user_id', v_user, 'is_approved', false)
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
    estado_legalizacao, documento_legalizacao_path, is_approved
  ) values (
    v_user, btrim(v_profile.name), v_profile.slug, v_profile.sector,
    v_profile.province, v_profile.city, v_profile.bairro,
    v_profile.latitude_aproximada, v_profile.longitude_aproximada,
    v_profile.description, v_profile.phone, v_profile.whatsapp,
    v_profile.email, v_profile.website, v_profile.logo_url, v_profile.nif,
    v_profile.estado_legalizacao, v_profile.documento_legalizacao_path, false
  ) returning id into v_profile_id;

  v_request := public.request_account_type_change('empresa', v_profile.name);
  return v_request || jsonb_build_object('profile_id', v_profile_id);
end;
$body$;

revoke all on function public.create_company_profile_and_request(jsonb)
  from public, anon;
grant execute on function public.create_company_profile_and_request(jsonb)
  to authenticated;

alter table public.companies
  drop constraint if exists companies_estado_legalizacao_onboarding_check;

drop table if exists public.company_categories;

alter table public.companies
  drop column if exists tipo_documento_legalizacao;

commit;
