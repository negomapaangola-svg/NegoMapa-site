import { hrefDescobrir, type ParamsDescobrir } from '@/lib/descobrir/params';
import { EditorialPageImage } from '@/components/ui/EditorialPageImage';
import type { CategoriaDescobrir, ResultadoDescobrir } from '@/lib/descobrir/buscar-servicos';
import type { ResultadoProdutos } from '@/lib/descobrir/buscar-produtos';
import { SeparadoresTipo } from './SeparadoresTipo';
import { FiltrosDescobrir } from './FiltrosDescobrir';
import { EstadoSemResultados } from './EstadoSemResultados';
import { PaginacaoDescobrir } from './PaginacaoDescobrir';
import { PageHeader, SearchBar, FilterChips, SettingsSheet, ResultsHeader, ProductCard, ServiceCard } from '@/components/ui/CatalogComponents';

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
  const resultados = ehProdutos ? produtos?.produtos ?? [] : servicos?.servicos ?? [];
  const total = ehProdutos ? produtos?.total ?? 0 : servicos?.total ?? 0;
  const limitado = !ehProdutos && Boolean(servicos?.limitado);
  const categoriasRapidas = categorias.slice(0, 3).map((categoria) => ({
    label: categoria.nome,
    value: categoria.slug,
    href: hrefDescobrir(params, { categoria: categoria.slug, pagina: 1 }),
  }));

  return (
    <section className="bg-white py-8 dark:bg-navy-dark lg:py-10" aria-labelledby="descobrir-titulo">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <EditorialPageImage src={ehProdutos ? "/images/home/produtos.webp" : "/images/home/servicos.webp"} alt={ehProdutos ? "Produtos disponíveis numa empresa angolana" : "Técnico angolano a trabalhar numa instalação eléctrica"} />
        <PageHeader title="Descobrir" description={ehProdutos
          ? 'Encontre produtos de empresas angolanas por pesquisa, categoria, província, preço e estado.'
          : 'Encontre serviços em Angola por pesquisa, categoria, província, preço e avaliação.'} />
        <div className="mt-5">
          <SearchBar action={`/descobrir?tipo=${params.tipo}`} defaultValue={params.q} placeholder="O que procura hoje?" />
        </div>
        <SeparadoresTipo params={params} />
        <div className="mt-5 space-y-4">
          <FilterChips items={categoriasRapidas} value={params.categoria} className="!grid !grid-cols-3 gap-2" />
          <SettingsSheet activeCount={[params.q, params.categoria, params.provincia, params.municipio, params.preco, params.avaliacao, params.estado_produto, params.entrega, params.disponibilidade, params.bairro, params.faz_entrega].filter(Boolean).length}><FiltrosDescobrir params={params} categorias={categorias} municipios={municipios} /></SettingsSheet>
        </div>
        <div className="mt-6">
          <ResultsHeader count={total} label={ehProdutos ? 'produtos' : 'serviços'}>
            {limitado && <span className="text-xs text-neutral-500">Avaliação aplicada aos primeiros 300 serviços</span>}
          </ResultsHeader>
        </div>
        {resultados.length > 0 ? (
          <ul id="resultados-descobrir" className={(ehProdutos ? "grid grid-cols-1 gap-5" : "grid grid-cols-1 gap-5 md:grid-cols-3 xl:grid-cols-4") + " transition-opacity duration-200 aria-busy:opacity-50"} aria-label={ehProdutos ? 'Resultados de produtos' : 'Resultados de serviços'}>
            {ehProdutos ? (produtos?.produtos ?? []).map((item) => (
              <li key={item.id}>
                <ProductCard product={{ name: item.titulo, description: item.resumo ?? (item.empresa_nome ? 'Loja: ' + item.empresa_nome : item.descricao), href: `/produto/${item.slug}`, price: item.preco_promocional ?? item.preco,
                  priceType: item.preco_tipo, fulfilment: [item.disponibilidade === 'esgotado' ? 'Esgotado' : item.disponibilidade === 'por_encomenda' ? 'Só por encomenda' : 'Disponível hoje', item.faz_entrega ? 'Com entrega' : 'Sem entrega'].join(' · '), location: [item.empresa_bairro, item.municipio, item.provincia].filter(Boolean).join(', ') || 'Angola',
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
        ) : <EstadoSemResultados params={params} categorias={categorias} />}
        <PaginacaoDescobrir params={params} totalPaginas={totalPaginas} />
      </div>
    </section>
  );
}
