import { createSupabaseServerClient } from '@/lib/supabase-server';
import type { ParamsDescobrir } from './params';
import { ordenarPorDistanciaEAdministrativa, type LocalizacaoAdministrativa } from '@/lib/localizacao/ordenar-resultados';
import { obterDistanciasAproximadas } from '@/lib/actions/proximidade';

export const RESULTADOS_POR_PAGINA = 12;

export type CategoriaDescobrir = { id: string; nome: string; slug: string };

export type ProdutoDescobrir = {
  id: string;
  slug: string;
  titulo: string;
  descricao?: string | null;
  resumo?: string | null;
  entrega?: string | null;
  preco: number | null;
  preco_tipo: string;
  provincia: string;
  municipio: string | null;
  estado_produto: string;
  imagem: string | null;
  preco_promocional?: number | null;
  quantidade_stock?: number | null;
  disponibilidade?: string | null;
  faz_entrega?: boolean;
  empresa_nome?: string | null;
  empresa_bairro?: string | null;
  empresa_whatsapp?: string | null;
  company_id?: string;
  avaliacao?: { media: number; total: number } | null;
  distancia_km?: number | null;
};

export type ResultadoProdutos = {
  produtos: ProdutoDescobrir[];
  total: number;
};

type LinhaProduto = {
  id: string;
  categoria_id: string;
  slug: string;
  titulo: string;
  descricao: string | null;
  resumo: string | null;
  preco: number | null;
  preco_tipo: string;
  provincia: string;
  municipio: string | null;
  estado_produto: string;
  entrega: string;
  criado_em: string;
  preco_promocional: number | null;
  quantidade_stock: number | null;
  disponibilidade: string;
  faz_entrega: boolean;
  empresa_nome: string | null;
  empresa_bairro: string | null;
  empresa_whatsapp: string | null;
  company_id: string;
};

export async function obterCategoriasProdutos(): Promise<CategoriaDescobrir[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('categorias')
    .select('id, nome, slug')
    .eq('ativo', true)
    .order('nome');

  if (error) {
    console.error('Erro ao buscar categorias (produtos). Código:', error.code);
    return [];
  }

  return (data ?? []) as CategoriaDescobrir[];
}

export async function obterMunicipiosProdutos(provincia: string): Promise<string[]> {
  const supabase = await createSupabaseServerClient();
  let query = supabase
    .from('produtos_publicos')
    .select('municipio')
    .not('municipio', 'is', null);

  if (provincia) {
    query = query.eq('provincia', provincia);
  }

  const { data, error } = await query;
  if (error) {
    console.error('Erro ao buscar municípios (produtos). Código:', error.code);
    return [];
  }

  const municipios = (data ?? [])
    .map((linha) => linha.municipio as string | null)
    .filter((m): m is string => Boolean(m));

  return [...new Set(municipios)].sort();
}

export async function criarUrlImagemProduto(caminho: string): Promise<string | null> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.storage.from('produtos').createSignedUrl(caminho, 60 * 60);
  return data?.signedUrl ?? null;
}

export async function buscarProdutosDescobrir(params: ParamsDescobrir, localizacao: LocalizacaoAdministrativa = null): Promise<ResultadoProdutos> {
  const vazio: ResultadoProdutos = { produtos: [], total: 0 };
  const categorias = await obterCategoriasProdutos();

  const categoria = params.categoria
    ? categorias.find((c) => c.slug === params.categoria)
    : undefined;

  if (params.categoria && !categoria) {
    return vazio;
  }

  const supabase = await createSupabaseServerClient();
  const termo = params.q.replace(/[,()*"\\%_]/g, ' ').trim().slice(0, 100);

  let query = supabase
    .from('produtos_publicos')
    .select('id, categoria_id, slug, titulo, descricao, resumo, preco, preco_promocional, preco_tipo, provincia, municipio, estado_produto, entrega, criado_em, quantidade_stock, disponibilidade, faz_entrega, empresa_nome, empresa_bairro, empresa_whatsapp, company_id', { count: 'exact' })
    .order('criado_em', { ascending: false });

  if (termo) {
    query = query.or(`titulo.ilike.*${termo}*,descricao.ilike.*${termo}*`);
  }

  if (categoria) {
    query = query.eq('categoria_id', categoria.id);
  }

  if (params.provincia) {
    query = query.eq('provincia', params.provincia);
  }

  if (params.municipio) {
    query = query.eq('municipio', params.municipio);
  }

  switch (params.preco) {
    case 'ate-50000':
      query = query.lte('preco', 50000);
      break;
    case '50000-200000':
      query = query.gte('preco', 50000).lte('preco', 200000);
      break;
    case 'acima-200000':
      query = query.gt('preco', 200000);
      break;
    case 'sob-consulta':
      query = query.eq('preco_tipo', 'sob_consulta');
      break;
  }

  if (params.estado_produto) {
    query = query.eq('estado_produto', params.estado_produto);
  }

  if (params.entrega) query = query.eq('entrega', params.entrega);
  if (params.disponibilidade) query = query.eq('disponibilidade', params.disponibilidade);
  if (params.bairro) query = query.ilike('empresa_bairro', '%' + params.bairro.replace(/[%_*]/g, '') + '%');
  if (params.faz_entrega) query = query.eq('faz_entrega', params.faz_entrega === 'sim');

  const inicio = (params.pagina - 1) * RESULTADOS_POR_PAGINA;
  const { data, error } = await query.limit(1000);
  if (error) {
    console.error('Erro ao buscar produtos públicos (descobrir). Código:', error.code);
    return vazio;
  }

  const linhasOriginais = (data ?? []) as LinhaProduto[];
  const distancias = await obterDistanciasAproximadas('produto', linhasOriginais.map((linha) => linha.id));
  const linhasComDistancias = linhasOriginais.map((linha) => ({ ...linha, distancia_km: distancias[linha.id] ?? null }));
  const idsOriginais = linhasOriginais.map((linha) => linha.id);
  const { data: imagensDisponiveis } = idsOriginais.length
    ? await supabase.from('produto_imagens_publicas').select('produto_id,url,ordem').in('produto_id', idsOriginais).order('ordem')
    : { data: [] };
  const idsComFoto = new Set((imagensDisponiveis ?? []).map((imagem) => imagem.produto_id));
  const ordenadas = ordenarPorDistanciaEAdministrativa(linhasComDistancias.filter((linha) => idsComFoto.has(linha.id)), localizacao);
  const linhas = ordenadas.slice(inicio, inicio + RESULTADOS_POR_PAGINA);
  const ids = new Set(linhas.map((linha) => linha.id));
  const imagens = (imagensDisponiveis ?? []).filter((imagem) => ids.has(imagem.produto_id));
  const empresasIds = [...new Set(linhas.map((linha) => linha.company_id))];
  const { data: avaliacoes } = empresasIds.length
    ? await supabase.from('avaliacoes').select('company_id,nota').in('company_id', empresasIds)
    : { data: [] };
  const avaliacoesPorEmpresa = new Map<string, { soma: number; total: number }>();
  for (const avaliacao of avaliacoes ?? []) {
    const atual = avaliacoesPorEmpresa.get(avaliacao.company_id) ?? { soma: 0, total: 0 };
    atual.soma += Number(avaliacao.nota);
    atual.total += 1;
    avaliacoesPorEmpresa.set(avaliacao.company_id, atual);
  }

  const imagensPorProduto = new Map<string, { url: string; ordem: number }[]>();
  for (const imagem of imagens ?? []) {
    const lista = imagensPorProduto.get(imagem.produto_id) ?? [];
    lista.push({ url: imagem.url, ordem: imagem.ordem });
    imagensPorProduto.set(imagem.produto_id, lista);
  }

  const produtos: ProdutoDescobrir[] = [];
  for (const linha of linhas) {
    const primeira = imagensPorProduto.get(linha.id)?.[0];
    const imagem = primeira ? await criarUrlImagemProduto(primeira.url) : null;
    produtos.push({
      id: linha.id, slug: linha.slug, titulo: linha.titulo, descricao: linha.descricao, resumo: linha.resumo, entrega: linha.entrega, preco: linha.preco,
      preco_promocional: linha.preco_promocional,
      quantidade_stock: linha.quantidade_stock,
      disponibilidade: linha.disponibilidade,
      faz_entrega: linha.faz_entrega,
      empresa_nome: linha.empresa_nome,
      empresa_bairro: linha.empresa_bairro,
      empresa_whatsapp: linha.empresa_whatsapp,
      company_id: linha.company_id,
      avaliacao: avaliacoesPorEmpresa.has(linha.company_id) ? { media: avaliacoesPorEmpresa.get(linha.company_id)!.soma / avaliacoesPorEmpresa.get(linha.company_id)!.total, total: avaliacoesPorEmpresa.get(linha.company_id)!.total } : null,
      preco_tipo: linha.preco_tipo, provincia: linha.provincia, municipio: linha.municipio,
      estado_produto: linha.estado_produto, imagem, distancia_km: linha.distancia_km,
    });
  }
  return { produtos, total: ordenadas.length };
}
