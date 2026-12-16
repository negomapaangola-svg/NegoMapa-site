begin;

-- C1 (auditoria 17/12/2026): anon e authenticated tinham SELECT ao nível da tabela
-- em public.profissionais e public.companies, o que expunha bi_numero, bi_foto_path,
-- telefone, motivo_rejeicao, avaliado_*, latitude/longitude_aproximada e, em companies,
-- nif e documentos.
--
-- Substitui a migração pendente 20261118220000 (que só cobria authenticated e não foi aplicada).
--
-- Decisões:
-- - Só se retira SELECT. INSERT/UPDATE/DELETE e as políticas RLS ficam como estão.
-- - companies / authenticated: mantém-se o SELECT de colunas completo. Pela RLS,
--   authenticated só lê a própria empresa (companies_select_own) ou tudo se for admin
--   (admin_select_all_companies). Por isso não há exposição cruzada entre contas.
-- - profissionais / authenticated: exclui-se bi_*, telefone, motivo_rejeicao, avaliado_*
--   e coordenadas, porque profissionais_select_auth deixa ler qualquer perfil aprovado.
--   O dono lê o BI pelo RPC obter_bi_proprio. O telefone do dono precisa de alteração
--   em src/lib/actions/conta.ts (linha ~417) ANTES de aplicar esta migração.
-- - As funções de RLS que consultam companies/profissionais são SECURITY DEFINER
--   (search_path=""), por isso anon não precisa de user_id para as políticas.

revoke select on table public.profissionais from anon;
revoke select on table public.companies from anon;

-- anon: apenas o que as páginas públicas, os embeds e as políticas de anon usam.
grant select (
  id, nome, slug, bio, provincia, municipio, bairro, estado, avatar_url, portfolio,
  whatsapp, anos_experiencia, disponibilidade, disponibilidade_dias,
  disponibilidade_horarios, especialidades, experiencia_faixa, faixa_preco_desde,
  categoria_id, created_at, updated_at
) on table public.profissionais to anon;

grant select (
  id, name, slug, sector, province, city, bairro, description, logo_url, portfolio,
  whatsapp, website, horario_atendimento, is_verified, is_approved, estado, created_at
) on table public.companies to anon;

-- authenticated: profissionais sem dados privados de outros perfis.
revoke select on table public.profissionais from authenticated;
grant select (
  id, user_id, nome, slug, bio, provincia, municipio, bairro, estado, avatar_url,
  portfolio, whatsapp, anos_experiencia, disponibilidade, disponibilidade_dias,
  disponibilidade_horarios, especialidades, experiencia_faixa, faixa_preco_desde,
  categoria_id, created_at, updated_at, profile_completed_at
) on table public.profissionais to authenticated;

-- authenticated: companies mantém o SELECT de tabela (ver decisão acima).
grant select on table public.companies to authenticated;

-- Registo para o guardião: a migração 20261118220000 deixa de ser aplicável.
commit;
