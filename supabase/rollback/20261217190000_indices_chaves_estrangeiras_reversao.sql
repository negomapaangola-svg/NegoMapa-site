-- Reversão de 20261217190000_indices_chaves_estrangeiras.sql (apenas remove os índices criados).

drop index if exists public.idx_account_type_change_requests_reviewed_by;
drop index if exists public.idx_admin_content_deletion_audit_admin_id;
drop index if exists public.idx_admin_messages_parent_id;
drop index if exists public.idx_companies_decidido_por;
drop index if exists public.idx_conversas_empresa_id;
drop index if exists public.idx_conversas_profissional_id;
drop index if exists public.idx_denuncias_resolvida_por;
drop index if exists public.idx_mensagens_remetente_id;
drop index if exists public.idx_pedidos_produto_produto_id;
drop index if exists public.idx_pedidos_servico_servico_id;
drop index if exists public.idx_preferencias_cliente_categoria_id;
drop index if exists public.idx_produtos_avaliado_por;
drop index if exists public.idx_produtos_criado_por;
drop index if exists public.idx_profissionais_categoria_id;
