import Link from 'next/link';
import Image from 'next/image';
import { redirect } from 'next/navigation';
import { createSupabaseServerClient } from '@/lib/supabase-server';
import { Card } from '@/components/ui/Card';
import { formatCurrency } from '@/lib/utils';
import { IMAGENS } from '@/lib/imagens';

export const metadata = {
  title: 'Os meus produtos | NegóMapa',
  description: 'Gerencie os produtos publicados pela sua empresa.',
};

const rotulosDisponibilidade: Record<string, string> = {
  disponivel_hoje: 'Disponível hoje',
  so_por_encomenda: 'Só por encomenda',
  esgotado: 'Esgotado',
};

export default async function ProdutosEmpresaPage() {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login?redirect=/empresa/painel/produtos');
  }

  const { data: empresa } = await supabase
    .from('companies')
    .select('id, name')
    .eq('user_id', user.id)
    .eq('estado', 'aprovado')
    .maybeSingle();

  if (!empresa) {
    redirect('/empresa/painel');
  }

  const { data: produtos } = await supabase
    .from('produtos')
    .select('id, slug, titulo, preco, preco_promocional, quantidade_stock, disponibilidade, estado_aprovacao, produto_imagens(url, ordem)')
    .eq('company_id', empresa.id)
    .order('criado_em', { ascending: false });

  const lista = produtos ?? [];

  return (
    <main className="min-h-screen bg-cream pb-24 dark:bg-navy-dark">
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Link href="/empresa/painel" className="text-sm text-neutral-500 hover:text-orange-500 dark:text-cream-text/70">
              ← Voltar ao painel
            </Link>
            <h1 className="mt-3 text-3xl font-bold text-ink dark:text-cream">Os meus produtos</h1>
            <p className="mt-2 text-sm text-neutral-600 dark:text-cream-text">
              {lista.length === 1 ? '1 produto publicado' : `${lista.length} produtos publicados`}
            </p>
          </div>

          <Link
            href="/empresa/painel/produtos/novo"
            className="rounded-xl bg-orange-500 px-5 py-3 text-sm font-bold text-white hover:bg-orange-600"
          >
            Adicionar produto
          </Link>
        </div>

        {lista.length === 0 ? (
          <Card variant="liquid" padding="lg" className="mt-8 border-card-border">
            <div className="py-10 text-center">
              <h2 className="text-xl font-bold text-ink dark:text-cream">Ainda não tem produtos</h2>
              <p className="mx-auto mt-2 max-w-md text-sm text-neutral-600 dark:text-cream-text">
                Publique o seu primeiro produto para que os clientes possam encontrá-lo e fazer pedidos.
              </p>
              <Link
                href="/empresa/painel/produtos/novo"
                className="mt-6 inline-block rounded-xl bg-orange-500 px-6 py-3 text-sm font-bold text-white hover:bg-orange-600"
              >
                Adicionar produto
              </Link>
            </div>
          </Card>
        ) : (
          <div className="mt-8 space-y-4">
            {lista.map((produto) => {
              const imagem = produto.produto_imagens?.[0]?.url ?? null;
              const preco = produto.preco_promocional ?? produto.preco;

              return (
                <Card key={produto.id} variant="liquid" padding="lg" className="border-card-border">
                  <div className="flex flex-col gap-4 sm:flex-row">
                    <div className="relative h-32 w-full shrink-0 overflow-hidden rounded-2xl bg-neutral-100 sm:h-28 sm:w-28 dark:bg-neutral-700">
                      <Image
                        src={imagem ?? IMAGENS.servicoPadrao}
                        alt={produto.titulo}
                        width={240}
                        height={240}
                        className="h-full w-full object-cover"
                      />
                    </div>

                    <div className="flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-semibold text-green-700 dark:bg-green-900/30 dark:text-green-300">
                          Publicado
                        </span>
                        <span className="rounded-full bg-neutral-100 px-3 py-1 text-xs font-semibold text-neutral-700 dark:bg-neutral-800 dark:text-cream-text">
                          {rotulosDisponibilidade[produto.disponibilidade] ?? 'Disponível'}
                        </span>
                      </div>

                      <h2 className="mt-3 text-lg font-bold text-ink dark:text-cream">{produto.titulo}</h2>
                      <p className="mt-1 text-xl font-bold text-orange-600 dark:text-orange-400">
                        {formatCurrency(preco ?? 0)} Kz
                      </p>

                      <p className="mt-2 text-sm text-neutral-600 dark:text-cream-text">
                        {produto.quantidade_stock === null
                          ? 'Stock não informado'
                          : `${produto.quantidade_stock} em stock`}
                      </p>

                      <div className="mt-4 flex flex-wrap gap-3">
                        <Link
                          href={`/produto/${produto.slug}`}
                          className="rounded-xl border border-card-border px-4 py-2 text-sm font-semibold text-ink hover:bg-white/70 dark:text-cream dark:hover:bg-neutral-800/70"
                        >
                          Ver produto
                        </Link>
                      </div>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
