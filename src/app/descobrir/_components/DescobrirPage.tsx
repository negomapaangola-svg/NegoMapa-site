import { hrefDescobrir, type ParamsDescobrir } from '@/lib/descobrir/params';
import type { CategoriaDescobrir, ResultadoDescobrir } from '@/lib/descobrir/buscar-servicos';
import type { ResultadoProdutos } from '@/lib/descobrir/buscar-produtos';
import { SeparadoresTipo } from './SeparadoresTipo';
import { FiltrosDescobrir } from './FiltrosDescobrir';
import { FiltrosProdutosSheet } from './FiltrosProdutosSheet';
import Link from 'next/link';
import { EmptyState } from '@/components/ui/EmptyState';
import { PaginacaoDescobrir } from './PaginacaoDescobrir';
import { PageHeader, SearchBar, FilterChips, SettingsSheet, ResultsHeader, ProductCard, ServiceCard } from '@/components/ui/CatalogComponents';
import { formatCurrency } from '@/lib/utils';
import { EditorialPageImage } from '@/components/ui/EditorialPageImage';
import { MobileBottomNav } from '@/components/layout/MobileBottomNav';

interface DescobrirPageProps {
  params: ParamsDescobrir;
  categorias: CategoriaDescobrir[];
  municipios: string[];
  totalPaginas: number;
  servicos?: ResultadoDescobrir;
  produtos?: ResultadoProdutos;
}

export function DescobrirPage({ params, categorias, municipios, totalPaginas, servicos, produtos }: DescobrirPageProps) {
  const ehProdutos = params.tipo === 'produtos';
  const produtosComFoto = (produtos?.produtos ?? []).filter((item) => Boolean(item.imagem));
  const resultados = ehProdutos ? produtosComFoto : servicos?.servicos ?? [];
  const total = ehProdutos ? produtos?.total ?? 0 : servicos?.total ?? 0;
  const limitado = !ehProdutos && Boolean(servicos?.limitado);
  const categoriasRapidas = categorias.slice(0, 8).map((categoria) => ({
    label: categoria.nome,
    value: categoria.slug,
    href: hrefDescobrir(params, { categoria: categoria.slug, pagina: 1 }),
  }));

  return (
    <>
    <section className="bg-cream py-10 dark:bg-navy-dark lg:py-16" aria-labelledby="descobrir-titulo">
      <div className="mx-auto max-w-7xl px-4 pb-20 pt-4 sm:px-6 lg:px-8">
        <EditorialPageImage src={ehProdutos ? "/images/home/produtos.webp" : "/images/home/servicos.webp"} alt={ehProdutos ? "Produtos disponíveis numa empresa angolana" : "Técnico angolano a trabalhar numa instalação eléctrica"} />
        {ehProdutos && <Link href="/" className="mb-3 inline-flex min-h-11 items-center text-sm font-semibold text-neutral-600 dark:text-neutral-300">← Voltar</Link>}
        <PageHeader title={ehProdutos ? "Produtos" : "Descobrir"} description={ehProdutos ? undefined : 'Encontre serviços em Angola por pesquisa, categoria, província, preço e avaliação.'} />
        <div className="mt-5">
          <SearchBar action={`/descobrir?tipo=${params.tipo}`} defaultValue={params.q} placeholder={ehProdutos ? "Pesquisar produto" : "O que procura hoje?"} />
        </div>
        {!ehProdutos && <SeparadoresTipo params={params} />}
        <div className="mt-5 space-y-4">
          {ehProdutos ? (
            <div className="flex items-center gap-3 overflow-x-auto pb-2">
              <FiltrosProdutosSheet key={[params.categoria, params.bairro, params.preco, params.disponibilidade, params.faz_entrega].join("|")} params={params} categorias={categorias} />
              <Link href={hrefDescobrir(params, { disponibilidade: params.disponibilidade === 'disponivel_hoje' ? '' : 'disponivel_hoje', pagina: 1 })} className="inline-flex min-h-12 shrink-0 items-center rounded-full border border-card-border bg-white px-5 text-sm font-semibold dark:bg-neutral-900">Disponível hoje</Link>
              <Link href={hrefDescobrir(params, { faz_entrega: params.faz_entrega === 'sim' ? '' : 'sim', pagina: 1 })} className="inline-flex min-h-12 shrink-0 items-center rounded-full border border-card-border bg-white px-5 text-sm font-semibold dark:bg-neutral-900">Com entrega</Link>
              <Link href="/conta/perfil" title="Definir a localização para ordenar produtos próximos" className="inline-flex min-h-12 shrink-0 items-center rounded-full border border-card-border bg-white px-5 text-sm font-semibold dark:bg-neutral-900">Perto de mim</Link>
            </div>
          ) : (
            <>
              <FilterChips items={categoriasRapidas} value={params.categoria} />
              <SettingsSheet activeCount={[params.q, params.categoria, params.provincia, params.municipio, params.preco, params.avaliacao].filter(Boolean).length}>
                <FiltrosDescobrir params={params} categorias={categorias} municipios={municipios} />
              </SettingsSheet>
            </>
          )}
        </div>
        <div className="mt-6">
          <ResultsHeader count={total} label={ehProdutos ? 'produtos' : 'serviços'}>
            {limitado && <span className="text-xs text-neutral-500">Avaliação aplicada aos primeiros 300 serviços</span>}
          </ResultsHeader>
        </div>
        {resultados.length > 0 ? (
          <ul className={ehProdutos ? "grid grid-cols-1 gap-4" : "grid grid-cols-1 gap-5 md:grid-cols-3 xl:grid-cols-4"} aria-label={ehProdutos ? 'Resultados de produtos' : 'Resultados de serviços'}>
            {ehProdutos ? produtosComFoto.map((item) => (
              <li key={item.id}>
                <ProductCard product={{ name: item.titulo, description: item.resumo ?? (item.empresa_nome ? 'Loja: ' + item.empresa_nome : item.descricao), href: `/produto/${item.slug}`, price: item.preco_promocional ?? item.preco, priceLabel: item.preco_tipo === 'sob_consulta' || (item.preco_promocional ?? item.preco) === null ? 'Sob consulta' : formatCurrency(item.preco_promocional ?? item.preco ?? 0),
                  priceType: item.preco_tipo, fulfilment: item.disponibilidade === 'esgotado' ? 'Esgotado' : item.disponibilidade === 'por_encomenda' ? 'Só por encomenda' : 'Disponível hoje', location: [item.empresa_bairro, item.municipio, item.provincia].filter(Boolean).join(', ') || 'Angola',
                  image: item.imagem, whatsapp: item.empresa_whatsapp, companyName: item.empresa_nome ?? undefined, distanceKm: item.distancia_km, rating: item.avaliacao, mapHref: 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent([item.empresa_bairro, item.municipio, item.provincia].filter(Boolean).join(', ')) }} />
              </li>
            )) : (servicos?.servicos ?? []).map((item) => (
              <li key={item.id}>
                <ServiceCard service={{ name: item.titulo, description: item.descricao, href: `/servico/${item.slug}`, price: item.preco,
                  priceType: item.preco_tipo, providerName: item.prestador_nome ?? undefined,
                  providerHref: item.prestador_slug ? `/profissional/${item.prestador_slug}` : undefined,
                  whatsapp: item.prestador_whatsapp, location: [item.municipio, item.provincia].filter(Boolean).join(', ') || 'Angola' }} />
              </li>
            ))}
          </ul>
        ) : <EmptyState title={ehProdutos ? 'Nenhum produto encontrado.' : 'Nenhum serviço encontrado.'} description="Experimente alterar a pesquisa ou remover os filtros aplicados." action={<Link href={`/descobrir?tipo=${params.tipo}`} className="text-sm font-semibold text-orange-600 underline">Remover filtros</Link>} />}
        <PaginacaoDescobrir params={params} totalPaginas={totalPaginas} />
      </div>
    </section>
    {ehProdutos && <MobileBottomNav active="products" />}
    </>
  );
}
