import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { getUser } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase-server';
import { MainLayout } from '@/components/layout/MainLayout';
import { Card } from '@/components/ui/Card';
import { formatCurrency } from '@/lib/utils';

export const metadata = {
  title: 'Pedido | NegóMapa',
  description: 'Acompanhe o estado do seu pedido.',
};

const etapasEntrega = [
  { valor: 'enviado', rotulo: 'Enviado' },
  { valor: 'aceite', rotulo: 'Aceite' },
  { valor: 'a_preparar', rotulo: 'A preparar' },
  { valor: 'a_caminho', rotulo: 'A caminho' },
  { valor: 'entregue', rotulo: 'Entregue' },
];

const etapasLevantamento = [
  { valor: 'enviado', rotulo: 'Enviado' },
  { valor: 'aceite', rotulo: 'Aceite' },
  { valor: 'a_preparar', rotulo: 'A preparar' },
  { valor: 'pronto', rotulo: 'Pronto' },
  { valor: 'entregue', rotulo: 'Entregue' },
];

export default async function PedidoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getUser();

  if (!user) {
    redirect(`/login?redirectTo=${encodeURIComponent(`/pedidos/${id}`)}`);
  }

  const supabase = await createSupabaseServerClient();

  const { data: pedido } = await supabase
    .from('pedidos_produto')
    .select('id, numero_pedido, produto_id, empresa_id, quantidade, modo_recebimento, subtotal, taxa_entrega, total, estado, criado_em')
    .eq('id', id)
    .eq('cliente_id', user.id)
    .maybeSingle();

  if (!pedido) notFound();

  const [{ data: produto }, { data: empresa }] = await Promise.all([
    supabase.from('produtos_publicos').select('titulo, slug').eq('id', pedido.produto_id).maybeSingle(),
    supabase.from('companies').select('name, whatsapp').eq('id', pedido.empresa_id).maybeSingle(),
  ]);

  const etapas = pedido.modo_recebimento === 'entrega' ? etapasEntrega : etapasLevantamento;
  const encerrado = pedido.estado === 'recusado' || pedido.estado === 'cancelado';
  const indiceActual = etapas.findIndex((etapa) => etapa.valor === pedido.estado);
  const whatsapp = empresa?.whatsapp?.replace(/\D/g, '');
  const mensagem = encodeURIComponent(`Olá, fiz o pedido ${pedido.numero_pedido} no NegóMapa.`);

  return (
    <MainLayout>
      <section className="bg-cream py-12 dark:bg-navy-dark">
        <div className="mx-auto max-w-2xl px-4 sm:px-6">
          <div className="text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-green-100 text-3xl text-green-700 dark:bg-green-900/30 dark:text-green-300">✓</div>
            <h1 className="mt-4 text-3xl font-bold text-ink dark:text-cream">
              {encerrado ? (pedido.estado === 'recusado' ? 'Pedido recusado' : 'Pedido cancelado') : 'Pedido enviado à loja'}
            </h1>
            <p className="mt-2 text-sm text-neutral-600 dark:text-cream-text">Número do pedido: {pedido.numero_pedido}</p>
          </div>

          <Card variant="liquid" padding="lg" className="mt-8 border-card-border">
            <h2 className="text-lg font-bold text-ink dark:text-cream">Resumo</h2>
            <div className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between"><span className="text-neutral-600 dark:text-cream-text">Produto</span><span className="font-semibold text-ink dark:text-cream">{produto?.titulo ?? 'Produto'}</span></div>
              <div className="flex justify-between"><span className="text-neutral-600 dark:text-cream-text">Loja</span><span className="font-semibold text-ink dark:text-cream">{empresa?.name ?? '—'}</span></div>
              <div className="flex justify-between"><span className="text-neutral-600 dark:text-cream-text">Quantidade</span><span className="font-semibold text-ink dark:text-cream">{pedido.quantidade}</span></div>
              <div className="flex justify-between"><span className="text-neutral-600 dark:text-cream-text">Entrega</span><span className="font-semibold text-ink dark:text-cream">{formatCurrency(Number(pedido.taxa_entrega))}</span></div>
              <div className="flex justify-between border-t border-card-border pt-2"><span className="font-bold text-ink dark:text-cream">Total</span><span className="font-bold text-orange-600 dark:text-orange-400">{formatCurrency(Number(pedido.total))}</span></div>
            </div>
          </Card>

          {!encerrado && (
            <Card variant="liquid" padding="lg" className="mt-6 border-card-border">
              <h2 className="text-lg font-bold text-ink dark:text-cream">Estado do pedido</h2>
              <ol className="mt-4 flex items-start justify-between gap-1">
                {etapas.map((etapa, indice) => {
                  const feita = indice <= indiceActual;
                  return (
                    <li key={etapa.valor} className="flex flex-1 flex-col items-center text-center">
                      <span className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold ${feita ? 'bg-orange-500 text-white' : 'bg-neutral-200 text-neutral-500 dark:bg-neutral-700'}`}>{feita ? '✓' : indice + 1}</span>
                      <span className={`mt-2 text-[11px] font-semibold ${feita ? 'text-ink dark:text-cream' : 'text-neutral-500 dark:text-cream-text'}`}>{etapa.rotulo}</span>
                    </li>
                  );
                })}
              </ol>
            </Card>
          )}

          <div className="mt-8 grid grid-cols-2 gap-3">
            {whatsapp && (
              <a href={`https://wa.me/${whatsapp}?text=${mensagem}`} target="_blank" rel="noopener noreferrer" className="rounded-xl bg-orange-500 px-4 py-4 text-center text-sm font-bold text-white hover:bg-orange-600">WhatsApp</a>
            )}
            {produto?.slug && (
              <Link href={`/produto/${produto.slug}`} className="rounded-xl border border-card-border bg-white/70 px-4 py-4 text-center text-sm font-bold text-ink hover:bg-white dark:bg-neutral-800/70 dark:text-cream">Ver produto</Link>
            )}
          </div>
        </div>
      </section>
    </MainLayout>
  );
}
