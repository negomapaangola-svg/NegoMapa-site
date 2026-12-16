-- Remove a aprovação automática disparada pela primeira imagem.
-- A publicação é agora uma operação explícita, validada pela RPC
-- publicar_produto_imediatamente após verificar empresa, propriedade e imagem.
begin;

drop trigger if exists trg_produto_aprovar_apos_primeira_imagem
  on public.produto_imagens;

commit;
