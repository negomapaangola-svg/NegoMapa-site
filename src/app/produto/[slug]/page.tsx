import { FolhaInferior } from '@/components/ui/FolhaInferior';
import type { Metadata } from 'next';
import { linkWhatsApp } from '@/lib/telefone';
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
  const precoTexto = produto.preco_tipo === 'sob_consulta' ? 'Sob consulta' : `${formatCurrency(precoActual ?? 0)} Kz`;
  const whatsapp = linkWhatsApp(produto.empresa_whatsapp);
  const localizacaoLoja = [produto.empresa_bairro, produto.municipio, produto.provincia].filter(Boolean).join(', ');

  return (
    <MainLayout>
      <section className="bg-white py-4 dark:bg-navy-dark lg:py-8" aria-labelledby="produto-titulo">
        <div className="mx-auto w-full px-2 pb-28 sm:px-4">
          <Link href="/descobrir?tipo=produtos" className="inline-flex items-center gap-1 text-sm text-neutral-500 hover:text-orange-500 dark:text-cream-text/70 dark:hover:text-orange-300">
            ← Voltar aos produtos
          </Link>
          <div className="mt-3">
            <div className="grid gap-8 md:grid-cols-2">
              <div className="space-y-3">
                <div className="relative aspect-[4/3] w-full overflow-hidden rounded-lg bg-neutral-100 dark:bg-neutral-700">
                  <Image src={produto.imagens[0] ?? IMAGENS.servicoPadrao} alt={produto.titulo} width={1200} height={900} priority sizes="(max-width: 768px) 100vw, 50vw" className="h-full w-full object-cover" />
                </div>
                {produto.imagens.length > 1 && (
                  <div className="grid grid-cols-3 gap-3">
                    {produto.imagens.slice(1, 6).map((url, indice) => (
                      <div key={url} className="relative aspect-square overflow-hidden rounded-lg bg-neutral-100 dark:bg-neutral-700">
                        <Image src={url} alt={`${produto.titulo} — imagem ${indice + 2}`} width={400} height={400} loading="lazy" sizes="(max-width: 768px) 33vw, 150px" className="h-full w-full object-cover" />
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div>
                {produto.categoria && <span className="inline-flex rounded-full bg-neutral-100 px-3 py-1 text-sm font-medium text-orange-700 dark:bg-neutral-800 dark:text-orange-300">{produto.categoria.nome}</span>}
                <h1 id="produto-titulo" className="mt-3 text-2xl font-semibold text-ink dark:text-cream">{produto.titulo}</h1>
                {produto.resumo && <p className="mt-2 text-sm text-neutral-600 dark:text-cream-text">{produto.resumo}</p>}
                <p className="mt-3 text-2xl font-semibold text-orange-600 dark:text-orange-400">{precoTexto}</p>
                {produto.preco_promocional !== null && produto.preco !== null && <p className="text-sm text-neutral-500 line-through">{formatCurrency(produto.preco)} Kz</p>}
                <p className="mt-3 text-sm font-semibold">{produto.disponibilidade === 'esgotado' ? 'Esgotado' : produto.disponibilidade === 'por_encomenda' ? 'Só por encomenda' : 'Disponível hoje'}{produto.quantidade_stock !== null ? ` · ${produto.quantidade_stock} em stock` : ''}</p>
                <p className="mt-2 text-sm text-neutral-600 dark:text-cream-text">Loja: {produto.empresa_nome}{produto.empresa_bairro ? ` · ${produto.empresa_bairro}` : ''}</p>
                {produto.descricao && <div className="mt-6"><h2 className="text-lg font-semibold text-ink dark:text-cream">Descrição completa</h2><p className="mt-2 whitespace-pre-wrap text-neutral-700 dark:text-neutral-300">{produto.descricao}</p></div>}
                <div className="mt-6 space-y-2">
                  <FolhaInferior icone="truck" rotulo="Entrega e pagamento">
                <dl className="space-y-3 text-sm">
                  <div><dt className="font-semibold text-ink dark:text-cream">Localização</dt><dd className="text-neutral-600 dark:text-cream-text">{localizacao}</dd></div>
                  <div><dt className="font-semibold text-ink dark:text-cream">Estado</dt><dd className="text-neutral-600 dark:text-cream-text">{produto.estado_produto === 'novo' ? 'Novo' : 'Usado'}</dd></div>
                  <div><dt className="font-semibold text-ink dark:text-cream">Entrega</dt><dd className="text-neutral-600 dark:text-cream-text">{produto.faz_entrega ? `${rotulosEntrega[produto.entrega] ?? 'Disponível'}${produto.custo_entrega !== null ? ` · ${formatCurrency(produto.custo_entrega)} Kz` : ''}` : 'Não disponível'}</dd></div>
                  <div><dt className="font-semibold text-ink dark:text-cream">Tempo de entrega</dt><dd className="text-neutral-600 dark:text-cream-text">{produto.tempo_entrega ?? 'A combinar com a loja'}</dd></div>
                  {produto.bairros_entrega?.length ? <div><dt className="font-semibold text-ink dark:text-cream">Bairros de entrega</dt><dd className="text-neutral-600 dark:text-cream-text">{produto.bairros_entrega.join(', ')}</dd></div> : null}
                  <div><dt className="font-semibold text-ink dark:text-cream">Formas de pagamento</dt><dd className="text-neutral-600 dark:text-cream-text">Multicaixa Express · TPA · Cash · Transferência</dd></div>
                  <div><dt className="font-semibold text-ink dark:text-cream">Levantamento</dt><dd className="text-neutral-600 dark:text-cream-text">{produto.permite_levantamento ? [produto.empresa_bairro, produto.municipio, produto.provincia].filter(Boolean).join(' · ') || 'Confirmar endereço com a loja' : 'Não disponível'}</dd></div>
                </dl>
                  </FolhaInferior>
                  <FolhaInferior icone="pin" rotulo="Loja e localização" resumo={produto.empresa_nome}>
                    <dl className="space-y-3 text-sm">
                  {produto.horario_atendimento && <div><dt className="font-semibold text-ink dark:text-cream">Horário da loja</dt><dd className="text-neutral-600 dark:text-cream-text">{produto.horario_atendimento}</dd></div>}
                  {localizacaoLoja && <div><dt className="font-semibold text-ink dark:text-cream">Mapa aproximado da loja</dt><dd className="mt-2 overflow-hidden rounded-lg border border-card-border"><iframe title={'Mapa aproximado de '+produto.empresa_nome} src={`https://www.google.com/maps?q=${encodeURIComponent(localizacaoLoja)}&output=embed`} loading="lazy" referrerPolicy="no-referrer-when-downgrade" className="h-48 w-full border-0" /></dd><dd className="mt-2"><a className="font-semibold text-orange-600 underline" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(localizacaoLoja)}`} target="_blank" rel="noreferrer">Como chegar</a></dd></div>}
                    </dl>
                  </FolhaInferior>
                  <FolhaInferior icone="star" rotulo="Avaliações da loja" resumo={produto.avaliacoes.length ? `${produto.avaliacoes.length} recente(s)` : 'Sem avaliações'}>
                <section aria-labelledby="avaliacoes-produto"><h3 id="avaliacoes-produto" className="sr-only">Avaliações da loja</h3>{produto.avaliacoes.length ? <ul className="mt-3 space-y-3">{produto.avaliacoes.map((a: { nota:number; comentario:string|null; created_at:string }, i:number) => <li key={i} className="rounded-lg border border-card-border bg-white p-3 dark:bg-neutral-800"><p className="font-semibold text-orange-600">{'★'.repeat(a.nota)}{'☆'.repeat(5-a.nota)}</p>{a.comentario && <p className="mt-1 text-sm text-neutral-700 dark:text-cream-text">{a.comentario}</p>}<time className="mt-1 block text-xs text-neutral-500">{new Date(a.created_at).toLocaleDateString('pt-AO')}</time></li>)}</ul> : <p className="mt-2 text-sm text-neutral-500">Ainda não existem avaliações públicas desta loja.</p>}</section>
                  </FolhaInferior>
                </div>
                {produto.outrosProdutos.length > 0 && <section className="mt-7" aria-labelledby="outros-produtos"><h2 id="outros-produtos" className="text-lg font-semibold text-ink dark:text-cream">Outros produtos da mesma loja</h2><ul className="mt-3 grid grid-cols-2 gap-3">{produto.outrosProdutos.map((item: {id:string;slug:string;titulo:string;preco:number|null;preco_promocional:number|null}) => <li key={item.id} className="rounded-lg border border-card-border bg-white p-3 dark:bg-neutral-800"><Link href={'/produto/'+item.slug} className="font-semibold text-ink hover:text-orange-600 dark:text-cream">{item.titulo}</Link><p className="mt-1 text-sm font-semibold text-orange-600">{formatCurrency(item.preco_promocional ?? item.preco ?? 0)} Kz</p></li>)}</ul></section>}
              </div>
            </div>
          </div>
        </div>
      </section>
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-card-border bg-white/95 px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur dark:bg-neutral-900/95 md:hidden">
        <div className="mx-auto grid max-w-5xl grid-cols-2 gap-3">
          <Link href={`/produto/${produto.slug}/pedido`} className="inline-flex min-h-12 items-center justify-center rounded-xl bg-orange-500 px-4 py-3 text-center font-semibold text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 focus-visible:ring-offset-2">Fazer Pedido</Link>
          {whatsapp ? <a href={whatsapp} target="_blank" rel="noreferrer" className="inline-flex min-h-12 items-center justify-center rounded-xl border border-green-600 px-4 py-3 text-center font-semibold text-green-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-500 focus-visible:ring-offset-2 dark:text-green-300">WhatsApp</a> : <span className="inline-flex min-h-12 items-center justify-center rounded-xl border border-card-border px-4 py-3 text-center text-sm text-neutral-600 dark:text-neutral-400">WhatsApp indisponível</span>}
        </div>
      </div>
    </MainLayout>
  );
}
