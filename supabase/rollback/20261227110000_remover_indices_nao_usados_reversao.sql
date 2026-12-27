-- Reversão: recria os 16 índices removidos com a definição original.
begin;

create index if not exists account_type_change_requests_pending_idx on public.account_type_change_requests using btree (requested_at) where (status = 'pending'::text);
create index if not exists admin_acessos_bi_profissional_idx on public.admin_acessos_bi using btree (profissional_id, acessado_em desc);
create index if not exists admin_messages_inbox_idx on public.admin_messages using btree (created_at desc) where (recipient_id is null);
create index if not exists idx_categorias_slug on public.categorias using btree (slug);
create index if not exists idx_denuncias_estado on public.denuncias using btree (estado);
create index if not exists profiles_deleted_at_idx on public.profiles using btree (deleted_at) where (deleted_at is not null);
create index if not exists profiles_is_active_idx on public.profiles using btree (is_active) where (is_active is true);
create index if not exists idx_profissionais_municipio on public.profissionais using btree (municipio);
create index if not exists idx_profissionais_provincia on public.profissionais using btree (provincia);
create index if not exists idx_profissionais_slug on public.profissionais using btree (slug);
create index if not exists idx_servicos_municipio on public.servicos using btree (municipio);
create index if not exists idx_servicos_provincia on public.servicos using btree (provincia);
create index if not exists idx_vagas_categoria on public.vagas using btree (categoria);
create index if not exists idx_vagas_provincia on public.vagas using btree (provincia);
create index if not exists idx_produtos_estado_aprovacao on public.produtos using btree (estado_aprovacao);
create index if not exists idx_produtos_provincia on public.produtos using btree (provincia);

commit;
