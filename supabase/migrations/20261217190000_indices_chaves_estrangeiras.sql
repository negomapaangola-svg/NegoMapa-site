-- T15: índices em chaves estrangeiras sem índice (advisor de performance, 14 casos).
-- Não altera dados nem regras de acesso. Tabelas pequenas: criação normal (não concurrently).

create index if not exists idx_account_type_change_requests_reviewed_by on public.account_type_change_requests (reviewed_by);
create index if not exists idx_admin_content_deletion_audit_admin_id on public.admin_content_deletion_audit (admin_id);
create index if not exists idx_admin_messages_parent_id on public.admin_messages (parent_id);
create index if not exists idx_companies_decidido_por on public.companies (decidido_por);
create index if not exists idx_conversas_empresa_id on public.conversas (empresa_id);
create index if not exists idx_conversas_profissional_id on public.conversas (profissional_id);
create index if not exists idx_denuncias_resolvida_por on public.denuncias (resolvida_por);
create index if not exists idx_mensagens_remetente_id on public.mensagens (remetente_id);
create index if not exists idx_pedidos_produto_produto_id on public.pedidos_produto (produto_id);
create index if not exists idx_pedidos_servico_servico_id on public.pedidos_servico (servico_id);
create index if not exists idx_preferencias_cliente_categoria_id on public.preferencias_cliente (categoria_id);
create index if not exists idx_produtos_avaliado_por on public.produtos (avaliado_por);
create index if not exists idx_produtos_criado_por on public.produtos (criado_por);
create index if not exists idx_profissionais_categoria_id on public.profissionais (categoria_id);
