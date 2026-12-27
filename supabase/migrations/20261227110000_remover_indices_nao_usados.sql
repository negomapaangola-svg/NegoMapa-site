-- Limpeza de índices sem uso (aviso unused_index), 16 índices.
-- Ficam de fora: índices únicos ou chave primária, índices que cobrem chaves estrangeiras (T15),
-- e os índices que já não existem. Não toca em dados nem em colunas.
begin;

drop index if exists public.account_type_change_requests_pending_idx;
drop index if exists public.admin_acessos_bi_profissional_idx;
drop index if exists public.admin_messages_inbox_idx;
drop index if exists public.idx_categorias_slug;
drop index if exists public.idx_denuncias_estado;
drop index if exists public.profiles_deleted_at_idx;
drop index if exists public.profiles_is_active_idx;
drop index if exists public.idx_profissionais_municipio;
drop index if exists public.idx_profissionais_provincia;
drop index if exists public.idx_profissionais_slug;
drop index if exists public.idx_servicos_municipio;
drop index if exists public.idx_servicos_provincia;
drop index if exists public.idx_vagas_categoria;
drop index if exists public.idx_vagas_provincia;
drop index if exists public.idx_produtos_estado_aprovacao;
drop index if exists public.idx_produtos_provincia;

commit;
