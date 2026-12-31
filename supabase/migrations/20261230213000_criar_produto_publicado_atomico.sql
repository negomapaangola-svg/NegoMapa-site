-- Criação atómica de produto publicado.
-- Insere o produto, associa a imagem e publica numa única transação: ou fica tudo criado,
-- ou não fica nada. A fotografia é enviada para o armazenamento antes desta chamada
-- (o caminho já inclui o id do produto), e a aplicação remove-a se esta função falhar.
-- Mantém security invoker: as políticas RLS aplicam-se como antes.
-- NÃO aplicada: aguarda autorização explícita para correr na base de dados.

begin;

create or replace function public.criar_produto_publicado(
  p_produto_id uuid,
  p_dados jsonb,
  p_imagem_path text
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_company uuid := nullif(p_dados->>'company_id', '')::uuid;
begin
  if v_user is null then
    raise exception 'É necessário iniciar sessão.' using errcode = '42501';
  end if;

  -- Só empresas aprovadas, pertencentes a quem chama, podem publicar.
  if not exists (
    select 1 from public.companies c
    where c.id = v_company
      and c.user_id = v_user
      and c.is_approved is true
      and c.estado = 'aprovado'
  ) then
    raise exception 'Só empresas aprovadas podem publicar produtos imediatamente.'
      using errcode = '42501';
  end if;

  if p_imagem_path is null or p_imagem_path = '' then
    raise exception 'Associe uma imagem ao produto antes de o publicar.'
      using errcode = '23514';
  end if;

  insert into public.produtos (
    id, company_id, estado_aprovacao, criado_por, categoria_id, titulo, resumo, descricao, slug,
    preco, preco_promocional, quantidade_stock, disponibilidade, faz_entrega, custo_entrega,
    tempo_entrega, bairros_entrega, permite_levantamento, ponto_referencia, estado_produto,
    entrega, provincia, municipio, preco_tipo
  ) values (
    p_produto_id,
    v_company,
    'pendente',
    v_user,
    nullif(p_dados->>'categoria_id', '')::uuid,
    p_dados->>'titulo',
    p_dados->>'resumo',
    p_dados->>'descricao',
    p_dados->>'slug',
    nullif(p_dados->>'preco', '')::numeric,
    nullif(p_dados->>'preco_promocional', '')::numeric,
    nullif(p_dados->>'quantidade_stock', '')::integer,
    p_dados->>'disponibilidade',
    (p_dados->>'faz_entrega')::boolean,
    nullif(p_dados->>'custo_entrega', '')::numeric,
    p_dados->>'tempo_entrega',
    coalesce(array(select jsonb_array_elements_text(coalesce(p_dados->'bairros_entrega', '[]'::jsonb))), '{}'::text[]),
    coalesce((p_dados->>'permite_levantamento')::boolean, true),
    p_dados->>'ponto_referencia',
    p_dados->>'estado_produto',
    p_dados->>'entrega',
    p_dados->>'provincia',
    p_dados->>'municipio',
    p_dados->>'preco_tipo'
  );

  insert into public.produto_imagens (produto_id, url, ordem)
  values (p_produto_id, p_imagem_path, 0);

  -- Mesma passagem que publicar_produto_imediatamente, dentro desta transação.
  perform pg_catalog.set_config('negomapa.publicar_produto_imediato', 'on', true);

  update public.produtos
  set estado_aprovacao = 'aprovado',
      avaliado_em = now(),
      avaliado_por = null
  where id = p_produto_id;

  return p_produto_id;
end;
$$;

revoke all on function public.criar_produto_publicado(uuid, jsonb, text) from public, anon;
grant execute on function public.criar_produto_publicado(uuid, jsonb, text) to authenticated;

commit;
