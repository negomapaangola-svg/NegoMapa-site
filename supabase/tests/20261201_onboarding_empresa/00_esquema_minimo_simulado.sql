-- Esquema mínimo SIMULADO para validar 20261201 num Postgres local descartável.
-- NUNCA executar em produção. Não contém dados reais.
do $r$ begin if not exists (select 1 from pg_roles where rolname=$q$anon$q$) then create role anon nologin; end if; if not exists (select 1 from pg_roles where rolname=$q$authenticated$q$) then create role authenticated nologin; end if; end $r$;
create schema auth;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth to anon, authenticated; grant execute on function auth.uid() to anon, authenticated;
create table public.admin_users(user_id uuid primary key);
create function public.is_admin() returns boolean language sql stable security definer set search_path='' as $$ select exists(select 1 from public.admin_users where user_id = auth.uid()) $$;
create table public.profiles(id uuid primary key, account_type text not null default 'cliente', account_status text not null default 'active');
create table public.profissionais(id uuid primary key default gen_random_uuid(), user_id uuid unique);
create table public.categorias(id uuid primary key default gen_random_uuid(), nome text not null, ativo boolean not null default true);
create table public.companies(
  id uuid primary key default gen_random_uuid(), user_id uuid, name text not null, slug text not null unique,
  sector text, province text, city text, bairro text, latitude_aproximada numeric, longitude_aproximada numeric,
  description text, phone text, whatsapp text, email text, website text, logo_url text, nif text,
  estado_legalizacao text, documento_legalizacao_path text, is_approved boolean default false, created_at timestamptz default now());
create table public.account_type_change_requests(id uuid primary key default gen_random_uuid(), user_id uuid, requested_account_type text, display_name text, status text default 'pending');
create function public.request_account_type_change(p_type text, p_name text) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_id uuid; begin
  insert into public.account_type_change_requests(user_id, requested_account_type, display_name) values (auth.uid(), p_type, p_name) returning id into v_id;
  return jsonb_build_object('request_id', v_id, 'account_type', p_type); end $$;
-- Estado anterior da RPC (versão 20261127) com os mesmos privilégios.
create function public.create_company_profile_and_request(p_profile_data jsonb) returns jsonb language plpgsql security definer set search_path='' as $$ begin return '{}'::jsonb; end $$;
revoke all on function public.create_company_profile_and_request(jsonb) from public, anon;
grant execute on function public.create_company_profile_and_request(jsonb) to authenticated;
grant usage on schema public to anon, authenticated;
grant select on public.companies to authenticated;  -- estado actual em produção (20261118172540)
-- Dados legados: uma empresa com estado fora do novo CHECK (para testar NOT VALID).
insert into public.companies(name, slug, estado_legalizacao) values ('Legado Lda', 'legado-lda', 'em_processo');
insert into public.categorias(id, nome) values ('11111111-1111-1111-1111-111111111111','Construção'),('22222222-2222-2222-2222-222222222222','Limpeza');
insert into public.categorias(id, nome, ativo) values ('33333333-3333-3333-3333-333333333333','Inactiva', false);
