import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getUser } from '@/lib/auth'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { MainLayout } from '@/components/layout/MainLayout'

const rotulos: Record<string,string> = { enviado:'Confirmado', aceite:'Aceite', a_preparar:'A preparar', a_caminho:'A caminho', pronto:'Pronto para levantar', entregue:'Entregue', recusado:'Recusado', cancelado:'Cancelado' }

export default async function MeusPedidosProdutoPage() {
  const user = await getUser()
  if (!user) redirect('/login?redirectTo=/pedidos/produtos')
  const supabase = await createSupabaseServerClient()
  const { data: pedidos, error } = await supabase.from('pedidos_produto').select('id,numero_pedido,quantidade,total,estado,criado_em,produto:produtos(titulo)').eq('cliente_id',user.id).order('criado_em',{ascending:false})
  return <MainLayout><section className="min-h-screen bg-white px-4 py-8 dark:bg-navy-dark"><div className="mx-auto max-w-3xl"><h1 className="text-2xl font-semibold text-ink dark:text-cream">Os meus pedidos de produtos</h1>
    {error ? <p role="alert" className="mt-5">Não foi possível carregar os pedidos.</p> : (pedidos ?? []).length===0 ? <p className="mt-5 rounded-lg bg-white p-5 dark:bg-neutral-800">Ainda não fez pedidos de produtos.</p> : <ul className="mt-6 space-y-3">{(pedidos ?? []).map(p => { const produto = Array.isArray(p.produto)?p.produto[0]:p.produto; return <li key={p.id} className="rounded-lg border border-card-border bg-white p-4 dark:bg-neutral-800"><div className="flex justify-between gap-3"><strong>{p.numero_pedido}</strong><span className="text-sm font-semibold text-orange-700">{rotulos[p.estado] ?? p.estado}</span></div><p className="mt-2">{produto?.titulo} · {p.quantidade} unidade(s)</p><p className="font-semibold">{new Intl.NumberFormat('pt-AO').format(Number(p.total))} Kz</p><Link className="mt-3 inline-block text-sm font-semibold text-orange-600 underline" href={'/pedido-produto/'+p.id}>Acompanhar pedido</Link></li> })}</ul>}
  </div></section></MainLayout>
}
