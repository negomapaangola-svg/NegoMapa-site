import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { MainLayout } from '@/components/layout/MainLayout';
import { Card } from '@/components/ui/Card';
import { createSupabaseServerClient } from '@/lib/supabase-server';
import { formatCurrency } from '@/lib/utils';
import { IMAGENS } from '@/lib/imagens';

interface ProdutoRaw {
  id: string;
  categoria_id: string;
  slug: string;
  titulo: string;
  descricao: string | null;
  preco: number | null;
  preco_promocional: number | null;
  preco_tipo: string;
  estado_produto: string;
  entrega: string;
  provincia: string;
  municipio: string | null;
  quantidade_stock: number | null;
  disponibilidade: string;
  faz_entrega: boolean;
  custo_entrega: number | null;
  tempo_entrega: string | null;
  permite_levantamento: boolean;
  ponto_referencia: string | null;
  company_id: string;
  empresa_nome: string;
  empresa_bairro: string | null;
  empresa_whatsapp: string | null;
  horario_atendimento: string | null;
  rua: string | null;
  referencia_localizacao: string | null;
}

async function obterProduto(slug: string) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('produtos_publicos')
    .select('id, categoria_id, slug, titulo, descricao, preco, preco_promocional, preco_tipo, estado_produto, entrega, provincia, municipio, quantidade_stock, disponibilidade, faz_entrega, custo_entrega, tempo_entrega, permite_levantamento, ponto_referencia, company_id, empresa_nome, empresa_bairro, empresa_whatsapp, horario_atendimento, rua, referencia_localizacao')
    .eq('slug', slug)
    .maybeSingle();

  if (error || !data) {
    if (error) console.error('Erro ao buscar produto público. Código:', error.code);
    return null;
  }

  const produto = data as ProdutoRaw;
  const [{ data: categoria }, { data: imagens }] = await Promise.all([
    supabase.from('categorias').select('id,nome,slug').eq('id', produto.categoria_id).maybeSingle(),
    supabase.from('produto_imagens_publicas').select('url,ordem').eq('produto_id', produto.id).order('ordem'),
  ]);

  const urls: string[] = [];
  for (const imagem of imagens ?? []) {
    const { data: assinada } = await supabase.storage.from('produtos').createSignedUrl(imagem.url, 60 * 60);
    if (assinada?.signedUrl) urls.push(assinada.signedUrl);
  }

  return { ...produto, categoria, imagens: urls };
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const produto = await obterProduto(slug);

  return {
    title: produto?.titulo ?? 'Produto não encontrado',
    description: produto?.descricao ?? 'Produto disponível no NegóMapa.',
  };
}

const rotulosEntrega: Record<string, string> = {
  gratuita: 'Entrega gratuita',
  paga: 'Entrega paga',
  a_combinar: 'Entrega a combinar',
};

export default async function ProdutoPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const produto = await obterProduto(slug);

  if (!produto) notFound();

  const preco = produto.preco_promocional ?? produto.preco;
  const precoTexto = produto.preco_tipo === 'sob_consulta' ? 'Sob consulta' : `${formatCurrency(preco ?? 0)} Kz`;
  const disponivelHoje = produto.disponibilidade === 'disponivel_hoje';
  const whatsapp = produto.empresa_whatsapp?.replace(/\D/g, '');
  const mensagemWhatsApp = encodeURIComponent(`Olá, tenho interesse no produto: ${produto.titulo}. Vi no NegóMapa.`);

  return (
    <MainLayout>
      <section className="bg-cream pb-32 pt-10 dark:bg-navy-dark lg:pt-16">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <Link href="/produtos" className="inline-flex items-center gap-1 text-sm text-neutral-500 hover:text-orange-500 dark:text-cream-text/70 dark:hover:text-orange-300">
            ← Voltar aos produtos
          </Link>

          <Card variant="liquid" padding="lg" className="mt-6 border-card-border">
            <div className="grid gap-8 md:grid-cols-2">
              <div className="space-y-3">
                <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-neutral-100 dark:bg-neutral-700">
                  <Image src={produto.imagens[0] ?? IMAGENS.servicoPadrao} alt={produto.titulo} width={1200} height={900} priority sizes="(max-width: 768px) 100vw, 50vw" className="h-full w-full object-cover" />
                </div>

                {produto.imagens.length > 1 && (
                  <div className="grid grid-cols-3 gap-3">
                    {produto.imagens.slice(1, 6).map((url, indice) => (
                      <div key={url} className="relative aspect-square overflow-hidden rounded-xl bg-neutral-100 dark:bg-neutral-700">
                        <Image src={url} alt={`${produto.titulo} — imagem ${indice + 2}`} width={400} height={400} loading="lazy" sizes="(max-width: 768px) 33vw, 150px" className="h-full w-full object-cover" />
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                {produto.categoria && (
                  <span className="inline-flex rounded-full bg-orange-100 px-3 py-1 text-sm font-medium text-orange-700 dark:bg-orange-900/30 dark:text-orange-300">
                    {produto.categoria.nome}
                  </span>
                )}

                <h1 className="mt-3 text-3xl font-bold text-ink dark:text-cream">{produto.titulo}</h1>
                <p className="mt-3 text-2xl font-bold text-orange-600 dark:text-orange-400">{precoTexto}</p>

                <div className="mt-4 flex flex-wrap gap-2">
                  <span className={`rounded-full px-3 py-1 text-xs font-semibold ${
                    disponivelHoje
                      ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300'
                      : 'bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-cream-text'
                  }`}>
                    {disponivelHoje ? 'Disponível hoje' : 'Só por encomenda'}
                  </span>

                  {produto.faz_entrega && (
                    <span className="rounded-full bg-blue-100 px-3 py-1 text-xs font-semibold text-blue-700 dark:bg-blue-900/30 dark:text-blue-300">
                      Com entrega
                    </span>
                  )}
                </div>

                <dl className="mt-6 space-y-3 text-sm">
                  <div>
                    <dt className="font-semibold text-ink dark:text-cream">Stock</dt>
                    <dd className="text-neutral-600 dark:text-cream-text">
                      {produto.quantidade_stock === null ? 'Stock não informado' : `${produto.quantidade_stock} disponíveis`}
                    </dd>
                  </div>

                  <div>
                    <dt className="font-semibold text-ink dark:text-cream">Entrega</dt>
                    <dd className="text-neutral-600 dark:text-cream-text">
                      {produto.faz_entrega
                        ? `${rotulosEntrega[produto.entrega] ?? 'Entrega a combinar'}${produto.custo_entrega ? ` · ${formatCurrency(produto.custo_entrega)} Kz` : ''}${produto.tempo_entrega ? ` · ${produto.tempo_entrega}` : ''}`
                        : 'Este produto não inclui entrega.'}
                    </dd>
                  </div>

                  {produto.permite_levantamento && (
                    <div>
                      <dt className="font-semibold text-ink dark:text-cream">Levantamento</dt>
                      <dd className="text-neutral-600 dark:text-cream-text">
                        {[produto.rua, produto.empresa_bairro, produto.ponto_referencia].filter(Boolean).join(', ') || 'Local a combinar com a empresa'}
                      </dd>
                    </div>
                  )}

                  <div>
                    <dt className="font-semibold text-ink dark:text-cream">Horário</dt>
                    <dd className="text-neutral-600 dark:text-cream-text">
                      {produto.horario_atendimento ?? 'Horário a confirmar com a empresa'}
                    </dd>
                  </div>
                </dl>

                {produto.descricao && (
                  <div className="mt-6">
                    <h2 className="text-lg font-semibold text-ink dark:text-cream">Descrição</h2>
                    <p className="mt-2 whitespace-pre-wrap text-neutral-700 dark:text-neutral-300">{produto.descricao}</p>
                  </div>
                )}

                <div className="mt-6 rounded-xl border border-card-border bg-white/70 p-4 dark:bg-neutral-800/70">
                  <p className="text-sm font-semibold text-ink dark:text-cream">{produto.empresa_nome}</p>
                  <p className="mt-1 text-sm text-neutral-600 dark:text-cream-text">
                    {[produto.empresa_bairro, produto.municipio, produto.provincia].filter(Boolean).join(', ') || 'Angola'}
                  </p>
                </div>
              </div>
            </div>
          </Card>
        </div>
      </section>

      <div className="fixed inset-x-0 bottom-0 border-t border-card-border bg-white/90 p-4 backdrop-blur dark:bg-neutral-900/90">
        <div className="mx-auto flex max-w-5xl gap-3">
          <Link
            href={`/produto/${produto.slug}/pedir`}
            className="flex-1 rounded-xl bg-orange-500 px-6 py-4 text-center text-base font-bold text-white hover:bg-orange-600"
          >
            Fazer pedido
          </Link>

          {whatsapp && (
            <a
              href={`https://wa.me/${whatsapp}?text=${mensagemWhatsApp}`}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-xl border border-card-border bg-white/70 px-6 py-4 text-center text-base font-bold text-ink hover:bg-white dark:bg-neutral-800/70 dark:text-cream"
            >
              WhatsApp
            </a>
          )}
        </div>
      </div>
    </MainLayout>
  );
}
