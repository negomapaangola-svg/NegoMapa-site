import Link from 'next/link'
import { linkWhatsApp } from '@/lib/telefone';
import { FormSubmitButton } from '@/components/ui/FormSubmitButton'
import { notFound, redirect } from 'next/navigation'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { getUserCompany } from '@/lib/actions/vagas'
import { actualizarEstadoPedidoProduto } from '@/lib/actions/pedidos-produtos'
import { MainLayout } from '@/components/layout/MainLayout'

const rotulosEstado: Record<string,string> = { enviado:'Novo', aceite:'Aceite', a_preparar:'A preparar', a_caminho:'A caminho', pronto:'Pronto para levantar', entregue:'Entregue', recusado:'Recusado', cancelado:'Cancelado' }
const rotulosPagamento: Record<string,string> = { multicaixa_express:'Multicaixa Express', tpa:'TPA', cash:'Dinheiro (Cash)', transferencia:'Transferência' }

const estados: Record<string, readonly (readonly [string,string])[]> = { enviado:[['aceite','Aceitar pedido'],['recusado','Recusar pedido']], aceite:[['a_preparar','Marcar como A preparar'],['cancelado','Cancelar pedido']], a_preparar:[], a_caminho:[['entregue','Marcar como Entregue']], pronto:[['entregue','Marcar como Entregue']], entregue:[], recusado:[], cancelado:[] }

export default async function DetalhePedidoEmpresa({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const company = await getUserCompany()
  if (!company) redirect('/login')
  const supabase = await createSupabaseServerClient()
  const { data: p } = await supabase.from('pedidos_produto').select('*,produto:produtos(titulo,preco,preco_promocional)').eq('id',id).eq('empresa_id',company.id).maybeSingle()
  if (!p) notFound()
  const produto = Array.isArray(p.produto) ? p.produto[0] : p.produto
  const whatsapp = linkWhatsApp(p.telefone)
  return <MainLayout><section className="min-h-screen bg-white px-4 py-8 dark:bg-navy-dark"><div className="mx-auto max-w-2xl">
    <Link href="/empresa/painel/pedidos" className="text-sm font-semibold text-orange-700 dark:text-orange-300">← Pedidos</Link>
    <h1 className="mt-4 text-2xl font-semibold text-ink dark:text-cream">Pedido {p.numero_pedido}</h1>
    <p className="mt-2 inline-flex rounded-full bg-neutral-100 px-3 py-1 text-sm font-semibold text-orange-800">{rotulosEstado[p.estado] ?? p.estado}</p>
    <div className="mt-6 space-y-4 rounded-lg bg-white p-5 dark:bg-neutral-800">
      <h2 className="text-lg font-semibold">Dados do cliente</h2><p className="font-semibold">{p.nome_cliente}</p><p><a className="text-orange-700 underline" href={'tel:'+p.telefone}>{p.telefone}</a></p><p>{p.bairro ?? '—'} · {p.endereco ?? 'Levantamento na loja'}</p><p>{p.ponto_referencia ?? ''}</p>
      <hr/><h2 className="text-lg font-semibold">Produto</h2><p>{produto?.titulo} · {p.quantidade} × {new Intl.NumberFormat('pt-AO').format(Number(p.subtotal)/p.quantidade)} Kz</p>
      <hr/><h2 className="text-lg font-semibold">Pagamento</h2><p>{rotulosPagamento[p.preferencia_pagamento] ?? p.preferencia_pagamento}</p><p>Subtotal: {new Intl.NumberFormat('pt-AO').format(Number(p.subtotal))} Kz</p><p>Entrega: {new Intl.NumberFormat('pt-AO').format(Number(p.taxa_entrega))} Kz</p><p className="text-xl font-semibold">Total: {new Intl.NumberFormat('pt-AO').format(Number(p.total))} Kz</p><p>Observações: {p.observacoes || '—'}</p>
    </div>
    {whatsapp && <a href={whatsapp} target="_blank" rel="noreferrer" className="mt-5 block rounded-lg bg-green-600 p-3 text-center font-semibold text-white hover:bg-green-700">Falar no WhatsApp</a>}
    <div className="mt-5 space-y-2">{(p.estado === 'a_preparar' ? (p.modo_recebimento === 'entrega' ? [['a_caminho','Marcar como A caminho']] : [['pronto','Marcar como Pronto para levantar']]) : (estados[p.estado] ?? [])).map(([estado,label]) => <form key={estado} action={actualizarEstadoPedidoProduto}><input type="hidden" name="pedido_id" value={p.id}/><input type="hidden" name="estado" value={estado}/><FormSubmitButton pendingText="A actualizar…" className="w-full rounded-lg bg-orange-500 px-4 py-3 font-semibold text-ink disabled:cursor-wait disabled:opacity-40">{label}</FormSubmitButton></form>)}</div>
  </div></section></MainLayout>
}
