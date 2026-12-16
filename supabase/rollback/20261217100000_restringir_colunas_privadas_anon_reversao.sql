begin;

-- Reversão de 20261217100000: repõe o SELECT de tabela para anon e authenticated.
-- ATENÇÃO: repõe a exposição de C1. Usar só para restaurar um estado conhecido,
-- nunca como solução permanente.
revoke select (
  id, nome, slug, bio, provincia, municipio, bairro, estado, avatar_url, portfolio,
  whatsapp, anos_experiencia, disponibilidade, disponibilidade_dias,
  disponibilidade_horarios, especialidades, experiencia_faixa, faixa_preco_desde,
  categoria_id, created_at, updated_at
) on table public.profissionais from anon;
revoke select (
  id, name, slug, sector, province, city, bairro, description, logo_url, portfolio,
  whatsapp, website, horario_atendimento, is_verified, is_approved, estado, created_at
) on table public.companies from anon;

revoke select (
  id, user_id, nome, slug, bio, provincia, municipio, bairro, estado, avatar_url,
  portfolio, whatsapp, anos_experiencia, disponibilidade, disponibilidade_dias,
  disponibilidade_horarios, especialidades, experiencia_faixa, faixa_preco_desde,
  categoria_id, created_at, updated_at, profile_completed_at
) on table public.profissionais from authenticated;

grant select on table public.profissionais to anon, authenticated;
grant select on table public.companies to anon;

commit;
