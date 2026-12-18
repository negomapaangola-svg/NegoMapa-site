import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { MainLayout } from '@/components/layout/MainLayout';
import { Card } from '@/components/ui/Card';
import { createSupabaseServerClient } from '@/lib/supabase-server';
import { formatCurrency } from '@/lib/utils';
import { obterDistanciasAproximadas } from '@/lib/actions/proximidade';
import { getMediaAvaliacoes } from '@/lib/actions/avaliacoes';

interface ProdutoRaw {
  id: string;
  categoria_id: string;
  slug: string;
  titulo: string;
  descricao: string | null;
  resumo: string | null;
  preco: number | null;
  preco_tipo: string;
  estado_produto: string;
  entrega: string;
  provincia: string;
  municipio: string | null;
  preco_promocional: number | null;
  quantidade_stock: number | null;
  disponibilidade: string;
  faz_entrega: boolean;
  custo_entrega: number | null;
  tempo_entrega: string | null;
  bairros_entrega: string[] | null;
  permite_levantamento: boolean;
  company_id: string;
  empresa_nome: string;
  empresa_bairro: string | null;
  empresa_whatsapp: string | null;
  horario_atendimento: string | null;
}

async function obterProduto(slug: string) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('produtos_publicos')
    .select('id, categoria_id, slug, titulo, descricao, resumo, preco, preco_promocional, preco_tipo, estado_produto, entrega, provincia, municipio, quantidade_stock, disponibilidade, faz_entrega, custo_entrega, tempo_entrega, bairros_entrega, permite_levantamento, company_id, empresa_nome, empresa_bairro, empresa_whatsapp, horario_atendimento')
    .eq('slug', slug)
    .maybeSingle();

  if (error || !data) {
    if (error) console.error('Erro ao buscar produto público. Código:', error.code);
    return null;
  }

  const produto = data as ProdutoRaw;
  const [{ data: categoria }, { data: imagens }, { data: avaliacoes }, { data: outros }] = await Promise.all([
    supabase.from('categorias').select('id,nome,slug').eq('id', produto.categoria_id).maybeSingle(),
    supabase.from('produto_imagens_publicas').select('url,ordem').eq('produto_id', produto.id).order('ordem'),
    supabase.from('avaliacoes').select('nota,comentario,created_at').eq('company_id', produto.company_id).order('created_at', { ascending: false }).limit(5),
    supabase.from('produtos_publicos').select('id,slug,titulo,preco,preco_promocional').eq('company_id', produto.company_id).neq('id', produto.id).limit(4),
  ]);
  const urls: string[] = [];
  for (const imagem of imagens ?? []) {
    const { data: assinada } = await supabase.storage.from('produtos').createSignedUrl(imagem.url, 60 * 60);
    if (assinada?.signedUrl) urls.push(assinada.signedUrl);
  }
  if (urls.length === 0) return null;
  return { ...produto, categoria, imagens: urls, avaliacoes: avaliacoes ?? [], outrosProdutos: outros ?? [] };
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

  const localizacao = [produto.provincia, produto.municipio].filter(Boolean).join(', ') || 'Angola';
  const precoActual = produto.preco_promocional ?? produto.preco;
  const precoTexto = produto.preco_tipo === 'sob_consulta' || precoActual === null ? 'Sob consulta' : formatCurrency(precoActual);
  const whatsapp = produto.empresa_whatsapp?.replace(/\D/g, '') ?? '';
  const localizacaoLoja = [produto.empresa_bairro, produto.municipio, produto.provincia].filter(Boolean).join(', ');
  const [distancias, resumoAvaliacoes] = await Promise.all([
    obterDistanciasAproximadas('produto', [produto.id]),
    getMediaAvaliacoes({ tipo: 'empresa', id: produto.company_id }),
  ]);
  const distanciaLoja = distancias[produto.id];
  const totalAvaliacoes = resumoAvaliacoes.total;
  const mediaAvaliacoes = resumoAvaliacoes.media;

  return (
    <MainLayout hideHeader>
      <section className="bg-cream pb-10 pt-0 dark:bg-navy-dark lg:pb-16" aria-labelledby="produto-titulo">
        <div className="mx-auto max-w-5xl px-0 pb-28 sm:px-6 lg:px-8">
          <Card variant="liquid" padding="none" className="overflow-hidden border-card-border">
            <div className="flex flex-col">
              <div className="relative aspect-[16/9] w-full overflow-hidden bg-neutral-100 dark:bg-neutral-700">
                <Image src={produto.imagens[0]} alt={produto.titulo} fill priority sizes="100vw" className="object-cover" />
                <Link href="/descobrir?tipo=produtos" className="absolute left-4 top-4 inline-flex min-h-11 items-center rounded-full bg-white/95 px-4 text-sm font-bold text-ink shadow-md">← Voltar</Link>
              </div>
              <div className="p-5 sm:p-8">
                <h1 id="produto-titulo" className="text-3xl font-bold text-ink dark:text-cream">{produto.titulo}</h1>
                {produto.resumo && <p className="mt-2 text-sm text-neutral-600 dark:text-cream-text">{produto.resumo}</p>}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-2xl font-extrabold text-orange-600 dark:text-orange-400">{precoTexto}</p>
                  <span className="inline-flex items-center gap-2 text-sm font-semibold"><span aria-hidden="true" className={`h-2.5 w-2.5 rounded-full ${produto.disponibilidade === 'esgotado' ? 'bg-neutral-400' : 'bg-green-500'}`} />{produto.disponibilidade === 'esgotado' ? 'Esgotado' : produto.disponibilidade === 'por_encomenda' ? 'Só por encomenda' : 'Disponível hoje'}</span>
                </div>
                {produto.preco_promocional !== null && produto.preco !== null && <p className="text-sm text-neutral-500 line-through">{formatCurrency(produto.preco)}</p>}
                <p className="mt-3 text-sm font-semibold text-amber-600">★ {mediaAvaliacoes ? mediaAvaliacoes.toFixed(1).replace('.', ',') : 'Sem avaliação'} <span className="font-normal text-neutral-500">{totalAvaliacoes ? `e ${totalAvaliacoes} avaliações` : ''}</span></p>
                <div className="mt-5 rounded-xl bg-neutral-50 p-4 dark:bg-neutral-800">
                  <p className="font-bold text-ink dark:text-cream">{produto.empresa_nome}</p>
                  <p className="mt-1 text-sm text-neutral-600 dark:text-cream-text">{localizacaoLoja || localizacao}</p>
                  {typeof distanciaLoja === "number" && <p className="mt-1 text-sm text-neutral-600 dark:text-cream-text">{distanciaLoja.toLocaleString("pt-AO")} km de ti</p>}
                  {produto.horario_atendimento && <p className="mt-1 text-sm text-neutral-600 dark:text-cream-text">{produto.horario_atendimento}</p>}
                </div>
                <dl className="mt-6 space-y-3 text-sm">
                  <div><dt className="font-semibold text-ink dark:text-cream">Localização</dt><dd className="text-neutral-600 dark:text-cream-text">{localizacao}</dd></div>
                  <div><dt className="font-semibold text-ink dark:text-cream">Estado</dt><dd className="text-neutral-600 dark:text-cream-text">{produto.estado_produto === 'novo' ? 'Novo' : 'Usado'}</dd></div>
                  <div><dt className="font-semibold text-ink dark:text-cream">Entrega</dt><dd className="text-neutral-600 dark:text-cream-text">{produto.faz_entrega ? `${rotulosEntrega[produto.entrega] ?? 'Disponível'}${produto.custo_entrega !== null ? ` · ${formatCurrency(produto.custo_entrega)}` : ''}` : 'Não disponível'}</dd></div>
                  <div><dt className="font-semibold text-ink dark:text-cream">Tempo de entrega</dt><dd className="text-neutral-600 dark:text-cream-text">{produto.tempo_entrega ?? 'A combinar com a loja'}</dd></div>
                  {produto.bairros_entrega?.length ? <div><dt className="font-semibold text-ink dark:text-cream">Bairros de entrega</dt><dd className="text-neutral-600 dark:text-cream-text">{produto.bairros_entrega.join(', ')}</dd></div> : null}
                  <div><dt className="font-semibold text-ink dark:text-cream">Formas de pagamento</dt><dd className="text-neutral-600 dark:text-cream-text">Confirmar formas de pagamento aceites com a loja</dd></div>
                  <div><dt className="font-semibold text-ink dark:text-cream">Levantamento</dt><dd className="text-neutral-600 dark:text-cream-text">{produto.permite_levantamento ? 'Disponível — confirmar endereço e eventual custo com a loja' : 'Não disponível'}</dd></div>
                  {localizacaoLoja && <div><dt className="font-semibold text-ink dark:text-cream">Mapa aproximado da loja</dt><dd className="mt-2 overflow-hidden rounded-xl border border-card-border"><iframe title={'Mapa aproximado de '+produto.empresa_nome} src={`https://www.google.com/maps?q=${encodeURIComponent(localizacaoLoja)}&output=embed`} loading="lazy" referrerPolicy="no-referrer-when-downgrade" className="h-48 w-full border-0" /></dd><dd className="mt-2"><a className="font-semibold text-orange-600 underline" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(localizacaoLoja)}`} target="_blank" rel="noreferrer">Como chegar</a></dd></div>}
                </dl>
                {produto.descricao && <div className="mt-6"><h2 className="text-lg font-semibold text-ink dark:text-cream">Descrição completa</h2><p className="mt-2 whitespace-pre-wrap text-neutral-700 dark:text-neutral-300">{produto.descricao}</p></div>}
                <section className="mt-7" aria-labelledby="avaliacoes-produto"><h2 id="avaliacoes-produto" className="text-lg font-semibold text-ink dark:text-cream">Avaliações</h2>{produto.avaliacoes.length ? <ul className="mt-3 space-y-3">{produto.avaliacoes.map((a: { nota:number; comentario:string|null; created_at:string }, i:number) => <li key={i} className="rounded-xl border border-card-border bg-white p-3 dark:bg-neutral-800"><p className="font-semibold text-orange-600">{'★'.repeat(a.nota)}{'☆'.repeat(5-a.nota)}</p>{a.comentario && <p className="mt-1 text-sm text-neutral-700 dark:text-cream-text">{a.comentario}</p>}<time className="mt-1 block text-xs text-neutral-500">{new Date(a.created_at).toLocaleDateString('pt-AO')}</time></li>)}</ul> : <p className="mt-2 text-sm text-neutral-500">Ainda não existem avaliações públicas desta loja.</p>}</section>

              </div>
            </div>
          </Card>
        </div>
      </section>
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-card-border bg-white/95 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur dark:bg-neutral-900/95">
        <div className="mx-auto flex max-w-5xl items-center gap-3">
          {whatsapp ? <a href={`https://wa.me/${whatsapp}`} target="_blank" rel="noreferrer" aria-label="Contactar loja por WhatsApp" className="inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-green-600 text-green-700 dark:text-green-300"><svg aria-hidden="true" viewBox="0 0 24 24" width="26" height="26" fill="currentColor"><path d="M20.52 3.48A11.86 11.86 0 0 0 12.08 0C5.53 0 .2 5.33.2 11.88c0 2.09.55 4.14 1.6 5.95L.1 24l6.32-1.66a11.9 11.9 0 0 0 5.66 1.44h.01c6.55 0 11.88-5.33 11.88-11.88 0-3.17-1.24-6.15-3.45-8.42ZM12.09 21.7h-.01a9.86 9.86 0 0 1-5.02-1.37l-.36-.21-3.75.98 1-3.66-.24-.38a9.83 9.83 0 1 1 8.38 4.64Zm5.4-7.36c-.3-.15-1.77-.87-2.05-.97-.28-.1-.48-.15-.68.15-.2.3-.78.97-.96 1.17-.18.2-.35.22-.65.07-.3-.15-1.27-.47-2.42-1.49-.9-.8-1.5-1.79-1.67-2.09-.18-.3-.02-.46.13-.61.13-.13.3-.35.45-.53.15-.18.2-.3.3-.5.1-.2.05-.38-.03-.53-.08-.15-.68-1.64-.93-2.24-.24-.59-.49-.51-.68-.52h-.58c-.2 0-.53.08-.81.38-.28.3-1.06 1.04-1.06 2.54s1.09 2.95 1.24 3.15c.15.2 2.14 3.27 5.19 4.59.73.32 1.3.51 1.74.65.73.23 1.4.2 1.92.12.59-.09 1.77-.73 2.02-1.44.25-.71.25-1.32.18-1.44-.08-.13-.28-.2-.58-.35Z"/></svg></a> : <span className="h-14 w-14 shrink-0" />}
          <Link href={`/produto/${produto.slug}/pedido`} className="inline-flex min-h-14 flex-1 items-center justify-center rounded-xl bg-orange-500 px-5 text-center font-bold text-white shadow-sm hover:bg-orange-600">Fazer Pedido</Link>
        </div>
      </div>
    </MainLayout>
  );
}
