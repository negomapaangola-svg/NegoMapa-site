import Link from 'next/link'
import { redirect } from 'next/navigation'
import { MainLayout } from '@/components/layout/MainLayout'
import { getUserCompany } from '@/lib/actions/vagas'
import { listarPedidosServicoEmpresa, actualizarEstadoPedidoServicoEmpresa } from '@/lib/actions/pedidos-servico-empresa'

const estados: Record<string,string> = { novo: 'Novo · requer resposta', em_analise: 'Em análise', aceite: 'Aceite · em execução', recusado: 'Recusado', concluido: 'Concluído', cancelado: 'Cancelado' }
const proximosPassos: Record<string,string> = {
  novo: 'Este pedido aguarda a sua resposta. Pode analisar, aceitar ou recusar.',
  em_analise: 'O cliente aguarda uma decisão. Aceite ou recuse quando terminar a análise.',
  aceite: 'O pedido foi aceite. Combine os detalhes com o cliente e marque como concluído quando o serviço terminar.',
  recusado: 'Este pedido foi recusado. Não são necessárias mais acções.',
  concluido: 'O pedido foi marcado como concluído.',
  cancelado: 'Este pedido foi cancelado.',
}
const explicacoes: Record<string,string> = { novo: 'Aguarda a primeira resposta da empresa.', em_analise: 'O pedido está a ser analisado.', aceite: 'Pedido aceite. Marque como concluído depois de prestar o serviço.', recusado: 'Este pedido foi recusado.', concluido: 'Este pedido foi marcado como concluído.', cancelado: 'Este pedido foi cancelado.' }

async function alterar(formData: FormData) {
  'use server'
  await actualizarEstadoPedidoServicoEmpresa(String(formData.get('pedido_id') ?? ''), String(formData.get('estado') ?? ''), String(formData.get('empresa_id') ?? '') || undefined)
}

export default async function PedidosServicoEmpresaPage({ searchParams }: { searchParams: Promise<{ empresa?: string }> }) {
  const { empresa: empresaId } = await searchParams
  const empresa = await getUserCompany(empresaId)
  if (!empresa) redirect('/login?redirectTo=/empresa/painel/pedidos-servico')
  const resultado = await listarPedidosServicoEmpresa(empresa.id)
  return <MainLayout><section className="min-h-screen bg-cream px-4 py-8 dark:bg-navy-dark"><div className="mx-auto max-w-4xl">
    <Link href="/empresa/painel/conteudos" className="inline-flex min-h-11 items-center rounded-lg px-2 text-sm font-semibold text-orange-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:text-orange-300">← Serviços e produtos</Link>
    <h1 className="mt-4 text-3xl font-bold text-ink dark:text-cream">Pedidos de serviços</h1>
    <p className="mt-2 text-sm text-neutral-600 dark:text-cream-text">Pedidos enviados por clientes aos serviços da {empresa.name}.</p>
    {!resultado.success ? <p role="alert" className="mt-6 text-red-700">{resultado.error}</p> : resultado.data.length === 0 ? <p className="mt-6 rounded-xl bg-white p-6 dark:bg-neutral-800">Ainda não recebeu pedidos de serviços.</p> : <ul className="mt-6 space-y-4">{resultado.data.map((p) => { const servico = Array.isArray(p.servico) ? p.servico[0] : p.servico; const acoes = p.estado === 'novo' ? [['em_analise','Marcar em análise'],['aceite','Aceitar'],['recusado','Recusar']] : p.estado === 'em_analise' ? [['aceite','Aceitar'],['recusado','Recusar']] : p.estado === 'aceite' ? [['concluido','Marcar concluído'],['cancelado','Cancelar']] : []; return <li key={p.id} className="rounded-xl border border-card-border bg-white p-5 dark:bg-neutral-900"><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="font-bold text-ink dark:text-cream">{p.titulo}</h2><span className="rounded-full bg-orange-100 px-3 py-1 text-xs font-semibold text-orange-900">{estados[p.estado] ?? p.estado}</span></div><p className="mt-2 text-sm text-neutral-600 dark:text-neutral-300">Serviço: {servico?.titulo ?? 'Serviço'} · {p.provincia}</p><p className="mt-2 rounded-lg bg-neutral-50 px-3 py-2 text-sm text-neutral-700 dark:bg-neutral-800 dark:text-neutral-200">{proximosPassos[p.estado] ?? 'Consulte o estado do pedido para saber a próxima acção.'}</p><p className="mt-2 text-sm text-neutral-600 dark:text-neutral-300">{explicacoes[p.estado] ?? "Consulte o estado do pedido."}</p><p className="mt-3 whitespace-pre-wrap text-sm text-neutral-700 dark:text-neutral-200">{p.descricao}</p><dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2"><div><dt className="text-neutral-500">Contacto do cliente</dt><dd className="font-medium">{p.contacto}</dd></div><div><dt className="text-neutral-500">Data preferida</dt><dd>{p.data_preferida ?? 'Não indicada'}</dd></div><div><dt className="text-neutral-500">Orçamento</dt><dd>{p.orcamento == null ? 'Não indicado' : new Intl.NumberFormat('pt-AO').format(Number(p.orcamento)) + ' Kz'}</dd></div><div><dt className="text-neutral-500">Recebido</dt><dd>{new Intl.DateTimeFormat('pt-AO',{dateStyle:'medium',timeStyle:'short',timeZone:'Africa/Luanda'}).format(new Date(p.criada_em))}</dd></div></dl><div className="mt-4 flex flex-wrap gap-2">{acoes.map(([estado,label]) => <form key={estado} action={alterar}><input type="hidden" name="pedido_id" value={p.id}/><input type="hidden" name="estado" value={estado}/><input type="hidden" name="empresa_id" value={empresa.id}/><button className="inline-flex min-h-11 items-center justify-center rounded-lg border border-orange-600 px-4 py-2 text-sm font-semibold text-orange-800 hover:bg-orange-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:text-orange-300" type="submit">{label}</button></form>)}</div></li> })}</ul>}
  </div></section></MainLayout>
}
