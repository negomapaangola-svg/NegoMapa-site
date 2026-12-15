import { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { getUser, isAdmin } from '@/lib/auth'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { MainLayout } from '@/components/layout/MainLayout'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card'
import { listarMeusPedidos, obterServicoParaPedido } from '@/lib/actions/pedidos-servico'
import { PedidosCliente } from './_components/PedidosCliente'

export const metadata: Metadata = {
  title: 'Os Meus Pedidos | NegóMapa',
  description: 'Crie e acompanhe os seus pedidos de serviços e produtos na NegóMapa.',
}

const estadosProduto: Record<string, string> = {
  enviado: 'Enviado à empresa', aceite: 'Aceite', a_preparar: 'A preparar',
  a_caminho: 'A caminho', pronto: 'Pronto para levantamento',
  entregue: 'Entregue', recusado: 'Recusado', cancelado: 'Cancelado',
}

export default async function PedidosPage({
  searchParams,
}: {
  searchParams: Promise<{ servico?: string; profissional?: string }>
}) {
  const user = await getUser()
  if (!user) redirect('/login?redirectTo=/pedidos')
  if (await isAdmin()) redirect('/admin')

  const { servico, profissional } = await searchParams
  const prefill = servico && profissional ? await obterServicoParaPedido(servico, profissional) : null
  const resultado = await listarMeusPedidos()
  const supabase = await createSupabaseServerClient()
  const { data: pedidosProduto, error: erroProdutos } = await supabase
    .from('pedidos_produto')
    .select('id,numero_pedido,nome_cliente,quantidade,modo_recebimento,total,estado,criado_em,produto:produtos(titulo)')
    .eq('cliente_id', user.id)
    .order('criado_em', { ascending: false })

  return (
    <MainLayout>
      <section className="min-h-screen bg-cream py-12 dark:bg-navy-dark lg:py-16">
        <div className="mx-auto max-w-3xl space-y-6 px-4 sm:px-6 lg:px-8">
          <Card variant="liquid" padding="lg">
            <CardHeader className="space-y-2">
              <CardTitle as="h1" className="text-3xl md:text-4xl">Os Meus Pedidos</CardTitle>
              <p className="text-neutral-600 dark:text-cream-text/80">Crie e acompanhe pedidos de serviços e produtos.</p>
            </CardHeader>
            <CardContent className="mt-6">
              {resultado.success ? <PedidosCliente pedidos={resultado.data} prefill={prefill} /> : <p role="alert" className="text-red-700 dark:text-red-300">{resultado.error}</p>}
            </CardContent>
          </Card>

          <Card variant="liquid" padding="lg">
            <CardHeader><CardTitle as="h2">Pedidos de produtos</CardTitle><p className="text-sm text-neutral-600 dark:text-cream-text">Acompanhe a confirmação, preparação e entrega das suas compras.</p></CardHeader>
            <CardContent>
              {erroProdutos ? <p role="alert" className="text-sm text-red-700 dark:text-red-300">Não foi possível carregar os pedidos de produtos.</p> : !pedidosProduto?.length ? <p className="text-sm text-neutral-600 dark:text-cream-text">Ainda não existem pedidos de produtos.</p> : (
                <ul className="divide-y divide-neutral-100 dark:divide-neutral-800">
                  {pedidosProduto.map((pedido) => {
                    const produto = Array.isArray(pedido.produto) ? pedido.produto[0] : pedido.produto
                    return <li key={pedido.id} className="space-y-2 py-4">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div><p className="font-semibold text-ink dark:text-cream">{produto?.titulo ?? 'Produto'}</p><p className="text-xs text-neutral-500 dark:text-neutral-400">{pedido.numero_pedido} · {new Date(pedido.criado_em).toLocaleString('pt-PT')}</p></div>
                        <span className="rounded-full bg-orange-100 px-3 py-1 text-xs font-semibold text-orange-800 dark:bg-orange-950/40 dark:text-orange-200">{estadosProduto[pedido.estado] ?? pedido.estado}</span>
                      </div>
                      <p className="text-sm text-neutral-600 dark:text-neutral-300">{pedido.quantidade} unidade(s) · {pedido.modo_recebimento === 'entrega' ? 'Entrega ao domicílio' : 'Levantamento'} · {Number(pedido.total).toLocaleString('pt-PT')} Kz</p>
                    </li>
                  })}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </section>
    </MainLayout>
  )
}
