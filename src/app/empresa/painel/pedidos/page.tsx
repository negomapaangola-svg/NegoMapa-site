import Link from 'next/link'
import { FormSubmitButton } from '@/components/ui/FormSubmitButton'
import { redirect } from 'next/navigation'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { getUserCompany } from '@/lib/actions/vagas'
import { MainLayout } from '@/components/layout/MainLayout'
import { OrdersRealtimeRefresh } from './OrdersRealtimeRefresh'
import { actualizarEstadoPedidoProduto } from '@/lib/actions/pedidos-produtos'

const rotulos: Record<string,string> = { enviado:'Novo', aceite:'Aceite', a_preparar:'A preparar', a_caminho:'A caminho', pronto:'Pronto para levantar', entregue:'Entregue', recusado:'Recusado', cancelado:'Cancelado' }

export default async function PedidosEmpresaPage({ searchParams }: { searchParams: Promise<{ empresa?: string; estado?: string }> }) {
  const { empresa, estado } = await searchParams
  const company = await getUserCompany(empresa)
  if (!company) redirect('/login?redirectTo=/empresa/painel/pedidos')
  const supabase = await createSupabaseServerClient()
  let query = supabase.from('pedidos_produto').select('id,numero_pedido,nome_cliente,telefone,quantidade,modo_recebimento,total,estado,criado_em,produto:produtos(titulo)').eq('empresa_id', company.id).order('criado_em', { ascending:false })
  if (estado === 'em_preparacao') query = query.in('estado', ['aceite','a_preparar','a_caminho','pronto'])
  else if (estado && Object.keys(rotulos).includes(estado)) query = query.eq('estado', estado)
  const hojeLuanda = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Luanda', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
  const inicioHoje = new Date(hojeLuanda + 'T00:00:00+01:00').toISOString()
  const [{ data: pedidos, error }, { data: todosHoje }] = await Promise.all([
    query,
    supabase.from('pedidos_produto').select('total,criado_em').eq('empresa_id', company.id).gte('criado_em', inicioHoje)
  ])
  const totalHoje = (todosHoje ?? []).reduce((s,p) => s + Number(p.total), 0)
  return <MainLayout><section className="min-h-screen bg-white px-4 py-8 dark:bg-navy-dark"><div className="mx-auto max-w-4xl"><OrdersRealtimeRefresh empresaId={company.id}/>
    <h1 className="text-2xl font-semibold text-ink dark:text-cream">Pedidos · {company.name}</h1>
    <p className="mt-2 text-sm text-neutral-600 dark:text-cream-text">Hoje: {(todosHoje ?? []).length} pedidos · {new Intl.NumberFormat('pt-AO').format(totalHoje)} Kz</p>
    <nav className="my-6 flex gap-2 overflow-x-auto" aria-label="Filtrar pedidos">{[['enviado','Novos'],['em_preparacao','A preparar'],['entregue','Entregues']].map(([v,l]) => <Link key={v} href={v ? '/empresa/painel/pedidos?estado='+v : '/empresa/painel/pedidos'} className={'shrink-0 rounded-full border px-4 py-2 text-sm font-semibold '+((estado ?? '')===v?'border-orange-500 bg-neutral-100 text-orange-800':'border-card-border bg-white text-ink dark:bg-neutral-800 dark:text-cream')}>{l}</Link>)}</nav>
    {error ? <p role="alert">Não foi possível carregar os pedidos.</p> : (pedidos ?? []).length === 0 ? <p className="rounded-lg bg-white p-6 dark:bg-neutral-800">Ainda não recebeu pedidos.</p> : <ul className="space-y-3">{(pedidos ?? []).map(p => { const produto = Array.isArray(p.produto) ? p.produto[0] : p.produto; return <li key={p.id} className="rounded-lg border border-card-border bg-white p-4 dark:bg-neutral-800"><div className="flex justify-between gap-3"><div><strong>{p.numero_pedido}</strong><p className="mt-1 text-xs text-neutral-500">{new Intl.DateTimeFormat('pt-AO',{hour:'2-digit',minute:'2-digit',day:'2-digit',month:'2-digit',timeZone:'Africa/Luanda'}).format(new Date(p.criado_em))}</p></div><span className="rounded-full bg-neutral-100 px-3 py-1 text-xs font-semibold text-orange-800">{rotulos[p.estado] ?? p.estado}</span></div><p className="mt-2 font-semibold">{p.nome_cliente}</p><p className="text-sm">{produto?.titulo ?? 'Produto'} · {p.quantidade} unidade(s)</p><p className="mt-1 text-sm">{p.modo_recebimento === 'entrega' ? 'Entrega' : 'Levantamento'} · {new Intl.NumberFormat('pt-AO').format(Number(p.total))} Kz</p><div className="mt-3 flex flex-wrap gap-2"><Link className="inline-flex rounded-lg bg-orange-500 px-4 py-2 text-sm font-semibold text-ink" href={'/empresa/painel/pedidos/'+p.id}>Ver detalhe</Link>{p.estado === 'enviado' && <><form action={actualizarEstadoPedidoProduto}><input type="hidden" name="pedido_id" value={p.id}/><input type="hidden" name="estado" value="aceite"/><FormSubmitButton pendingText="A aceitar…" className="rounded-lg border border-green-600 px-4 py-2 text-sm font-semibold text-green-700 disabled:cursor-wait disabled:opacity-50">Aceitar</FormSubmitButton></form><form action={actualizarEstadoPedidoProduto}><input type="hidden" name="pedido_id" value={p.id}/><input type="hidden" name="estado" value="recusado"/><FormSubmitButton pendingText="A recusar…" className="rounded-lg border border-red-600 px-4 py-2 text-sm font-semibold text-red-700 disabled:cursor-wait disabled:opacity-50">Recusar</FormSubmitButton></form></>}</div></li> })}</ul>}
  </div></section></MainLayout>
}
