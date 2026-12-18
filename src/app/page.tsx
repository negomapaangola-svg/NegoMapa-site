import Link from 'next/link';
import { MainLayout } from '@/components/layout/MainLayout';
import { MobileBottomNav } from '@/components/layout/MobileBottomNav';
import { ProductCard } from '@/components/ui/CatalogComponents';
import { buscarProdutosDescobrir, obterCategoriasProdutos } from '@/lib/descobrir/buscar-produtos';
import { lerParametros } from '@/lib/descobrir/params';
import { obterLocalizacaoCliente } from '@/lib/actions/perfil-pessoal';

const CATEGORIAS = [
  { nome: 'Alimentação', icon: '🥖' },
  { nome: 'Bebidas', icon: '🥤' },
  { nome: 'Higiene', icon: '🧴' },
  { nome: 'Construção', icon: '🧱' },
  { nome: 'Farmácia', icon: '💊' },
  { nome: 'Serviços', icon: '🛠️' },
];

export default async function Home() {
  const params = lerParametros({ tipo: 'produtos' });
  const localizacao = await obterLocalizacaoCliente();
  const [resultado, categoriasDisponiveis] = await Promise.all([buscarProdutosDescobrir(params, localizacao), obterCategoriasProdutos()]);
  const produtos = resultado.produtos.filter((item) => Boolean(item.imagem)).sort((a, b) => Number(a.disponibilidade === 'esgotado') - Number(b.disponibilidade === 'esgotado')).slice(0, 6);
  const localizacaoLabel = [localizacao?.bairro, localizacao?.municipio].filter(Boolean).join(', ') || 'Definir localização';

  return (
    <MainLayout hideGlobalSearch>
      <main className="mx-auto w-full max-w-3xl px-4 pb-28 pt-5 sm:px-6" aria-label="Início do NegóMapa">
        <form action="/descobrir" method="get" role="search" className="flex min-h-14 items-center gap-2 rounded-2xl border border-card-border bg-white px-4 shadow-sm dark:bg-neutral-900">
          <input type="hidden" name="tipo" value="produtos" />
          <label htmlFor="home-search" className="sr-only">O que procura hoje?</label>
          <input id="home-search" name="q" type="search" placeholder="O que procura hoje?" className="min-w-0 flex-1 bg-transparent py-3 text-base outline-none" />
          <button type="submit" aria-label="Pesquisar" className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-orange-500 text-xl text-white">⌕</button>
        </form>

        <div className="mt-4">
          <Link href="/conta/perfil" className="inline-flex min-h-11 items-center gap-2 rounded-full bg-orange-50 px-4 text-sm font-semibold text-orange-800 dark:bg-orange-950/40 dark:text-orange-200">
            <span aria-hidden="true">📍</span> {localizacaoLabel} <span aria-hidden="true">⌄</span>
          </Link>
        </div>

        <section className="mt-7" aria-labelledby="categorias-title">
          <h1 id="categorias-title" className="text-xl font-bold text-ink dark:text-cream">Categorias</h1>
          <div className="mt-3 grid grid-cols-3 gap-3">
            {CATEGORIAS.map((categoria) => (
              <Link key={categoria.nome} href={(() => { const encontrada = categoriasDisponiveis.find((item) => item.nome.trim().toLocaleLowerCase() === categoria.nome.toLocaleLowerCase()); return encontrada ? `/descobrir?tipo=produtos&categoria=${encodeURIComponent(encontrada.slug)}` : `/descobrir?tipo=produtos&q=${encodeURIComponent(categoria.nome)}`; })()} className="flex aspect-square flex-col items-center justify-center gap-2 rounded-2xl border border-card-border bg-white p-2 text-center shadow-sm transition-colors hover:border-orange-400 dark:bg-neutral-900">
                <span aria-hidden="true" className="text-3xl">{categoria.icon}</span>
                <span className="text-sm font-semibold text-ink dark:text-cream">{categoria.nome}</span>
              </Link>
            ))}
          </div>
        </section>

        <section className="mt-8" aria-labelledby="perto-title">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 id="perto-title" className="text-xl font-bold text-ink dark:text-cream">Perto de ti</h2>
            <Link href="/descobrir?tipo=produtos" className="shrink-0 text-sm font-semibold text-orange-600 hover:underline dark:text-orange-400">Ver tudo →</Link>
          </div>
          {produtos.length ? (
            <ul className="space-y-4">
              {produtos.map((item) => (
                <li key={item.id}>
                  <ProductCard variant="home" product={{
                    name: item.titulo,
                    href: `/produto/${item.slug}`,
                    image: item.imagem,
                    price: item.preco_promocional ?? item.preco,
                    priceType: item.preco_tipo,
                    location: item.empresa_bairro || item.municipio || item.provincia,
                    distanceKm: item.distancia_km,
                    fulfilment: item.disponibilidade === 'esgotado' ? 'Esgotado' : item.disponibilidade === 'por_encomenda' ? 'Só por encomenda' : 'Disponível hoje',
                    rating: item.avaliacao ? { media: item.avaliacao.media, total: item.avaliacao.total } : null,
                  }} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-2xl border border-dashed border-card-border p-6 text-center text-sm text-neutral-600 dark:text-neutral-300">Ainda não há produtos com fotografia disponíveis nesta zona.</p>
          )}
        </section>
      </main>
      <MobileBottomNav active="home" />
    </MainLayout>
  );
}
