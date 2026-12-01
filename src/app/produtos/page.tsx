import Link from 'next/link';
import Image from 'next/image';
import { createSupabaseServerClient } from '@/lib/supabase-server';
import { Card } from '@/components/ui/Card';
import { formatCurrency } from '@/lib/utils';
import { IMAGENS } from '@/lib/imagens';

export const metadata = {
  title: 'Produtos | NegóMapa',
  description: 'Encontre produtos de empresas angolanas por categoria, localização e preço.',
};

type Produto = {
  id: string;
  slug: string;
  titulo: string;
  descricao: string | null;
  preco: number | null;
  preco_tipo: string;
  entrega: string;
  provincia: string;
  municipio: string | null;
  categoria_id: string;
  produto_imagens: { url: string; ordem: number }[];
};

export default async function ProdutosPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; categoria?: string }>;
}) {
  const { q = '', categoria = '' } = await searchParams;
  const supabase = await createSupabaseServerClient();

  let consulta = supabase
    .from('produtos_publicos')
    .select('id, slug, titulo, descricao, preco, preco_tipo, entrega, provincia, municipio, categoria_id, produto_imagens(url, ordem)')
    .order('criado_em', { ascending: false })
    .limit(48);

  if (q.trim()) {
    consulta = consulta.ilike('titulo', `%${q.trim()}%`);
  }

  if (categoria) {
    consulta = consulta.eq('categoria_id', categoria);
  }

  const { data: produtos } = await consulta;
  const { data: categorias } = await supabase
    .from('categorias')
    .select('id, nome')
    .eq('ativo', true)
    .order('nome');

  const lista = (produtos ?? []) as Produto[];

  return (
    <main className="min-h-screen bg-cream pb-24 dark:bg-navy-dark">
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <h1 className="text-3xl font-bold text-ink dark:text-cream">Produtos</h1>
        <p className="mt-2 text-sm text-neutral-600 dark:text-cream-text">
          Encontre produtos de empresas verificadas em Angola.
        </p>

        <form className="mt-6 space-y-4">
          <input
            type="search"
            name="q"
            defaultValue={q}
            placeholder="Pesquisar produto"
            className="w-full rounded-xl border border-card-border bg-white/70 px-4 py-3 dark:bg-neutral-800/70 dark:text-cream"
          />

          <select
            name="categoria"
            defaultValue={categoria}
            className="w-full rounded-xl border border-card-border bg-white/70 px-4 py-3 dark:bg-neutral-800/70 dark:text-cream"
          >
            <option value="">Todas as categorias</option>
            {(categorias ?? []).map((item) => (
              <option key={item.id} value={item.id}>{item.nome}</option>
            ))}
          </select>

          <button
            type="submit"
            className="w-full rounded-xl bg-orange-500 px-6 py-3 text-sm font-bold text-white hover:bg-orange-600"
          >
            Aplicar filtros
          </button>
        </form>

        {lista.length === 0 ? (
          <Card variant="liquid" padding="lg" className="mt-8 border-card-border">
            <div className="py-10 text-center">
              <h2 className="text-xl font-bold text-ink dark:text-cream">Nenhum produto encontrado</h2>
              <p className="mt-2 text-sm text-neutral-600 dark:text-cream-text">
                Tente outra pesquisa ou remova os filtros.
              </p>
            </div>
          </Card>
        ) : (
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {lista.map((produto) => {
              const imagem = produto.produto_imagens?.[0]?.url ?? null;
              const descricao = produto.descricao
                ? produto.descricao.length > 90
                  ? `${produto.descricao.slice(0, 90)}...`
                  : produto.descricao
                : 'Produto disponível no NegóMapa.';
              const localizacao = [produto.provincia, produto.municipio].filter(Boolean).join(', ');
              const preco = produto.preco_tipo === 'sob_consulta' ? 'Sob consulta' : `${formatCurrency(produto.preco ?? 0)} Kz`;

              return (
                <Card key={produto.id} variant="liquid" padding="lg" className="flex flex-col border-card-border">
                  <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-neutral-100 dark:bg-neutral-700">
                    <Image
                      src={imagem ?? IMAGENS.servicoPadrao}
                      alt={produto.titulo}
                      width={600}
                      height={450}
                      className="h-full w-full object-cover"
                    />
                  </div>

                  <h2 className="mt-4 text-lg font-bold text-ink dark:text-cream">{produto.titulo}</h2>
                  <p className="mt-1 text-sm text-neutral-600 dark:text-cream-text">{descricao}</p>
                  <p className="mt-3 text-xl font-bold text-orange-600 dark:text-orange-400">{preco}</p>
                  <p className="mt-1 text-sm text-neutral-600 dark:text-cream-text">{localizacao || 'Angola'}</p>

                  <Link
                    href={`/produto/${produto.slug}`}
                    className="mt-5 rounded-xl bg-orange-500 px-4 py-3 text-center text-sm font-bold text-white hover:bg-orange-600"
                  >
                    Ver detalhes
                  </Link>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
