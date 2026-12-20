-- Restringe privilégios estruturais na tabela de pedidos de serviços de empresas.
-- O papel authenticated usa RLS e operações normais, mas não deve gerir a estrutura da tabela.
revoke truncate, references, trigger
on table public.pedidos_servico_empresa
from authenticated;
