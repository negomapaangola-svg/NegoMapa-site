'use client'

import * as React from 'react'
import { actualizarEstadoPedidoProduto } from '@/lib/actions/produtos-pedidos'
import { Button } from '@/components/ui/Button'

type Pedido = {
  id: string; numero_pedido: string; produto_id: string; nome_cliente: string; telefone: string
  quantidade: number; modo_recebimento: string; endereco: string | null; bairro: string | null
  ponto_referencia: string | null; preferencia_pagamento: string; observacoes: string | null
  subtotal: number; taxa_entrega: number; total: number; estado: string; criado_em: string
  produto: { titulo: string } | { titulo: string }[] | null
}

const rotulos: Record<string, string> = {
  enviado: 'Enviado', aceite: 'Aceite', a_preparar: 'A preparar', a_caminho: 'A caminho',
  pronto: 'Pronto para levantamento', entregue: 'Entregue', recusado: 'Recusado', cancelado: 'Cancelado',
}

export function PedidosProdutoEmpresa({ pedidos: iniciais, empresaId }: { pedidos: Pedido[]; empresaId: string }) {
  const [pedidos, setPedidos] = React.useState(iniciais)
  const [pendingId, setPendingId] = React.useState<string | null>(null)
  const [erro, setErro] = React.useState<string | null>(null)

  async function alterar(id: string, estado: string) {
    setPendingId(id); setErro(null)
    const result = await actualizarEstadoPedidoProduto(id, estado, empresaId)
    if (!result.success) setErro(result.error ?? 'Não foi possível actualizar o pedido.')
    else setPedidos(current => current.map(p => p.id === id ? { ...p, estado } : p))
    setPendingId(null)
  }

  if (!pedidos.length) return <p className="text-sm text-neutral-600 dark:text-cream-text">Ainda não recebeu pedidos de produtos.</p>

  return <div className="space-y-4">
    {erro && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950/30 dark:text-red-200">{erro}</p>}
    {pedidos.map(p => {
      const produto = Array.isArray(p.produto) ? p.produto[0] : p.produto
      const proximos = p.estado === 'enviado' ? ['aceite', 'recusado']
        : p.estado === 'aceite' ? ['a_preparar', 'recusado']
        : p.estado === 'a_preparar' ? [p.modo_recebimento === 'entrega' ? 'a_caminho' : 'pronto']
        : p.estado === 'a_caminho' && p.modo_recebimento === 'entrega' ? ['entregue']
        : p.estado === 'pronto' && p.modo_recebimento === 'levantamento' ? ['entregue'] : []
      return <article key={p.id} className="space-y-3 rounded-xl border border-card-border bg-white/70 p-4 dark:bg-neutral-900/60">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div><p className="font-semibold text-ink dark:text-cream">{p.numero_pedido}</p><p className="text-sm text-neutral-600 dark:text-neutral-300">{produto?.titulo ?? 'Produto'} · {new Date(p.criado_em).toLocaleString('pt-PT')}</p></div>
          <span className="rounded-full bg-orange-100 px-3 py-1 text-xs font-semibold text-orange-800 dark:bg-orange-950/40 dark:text-orange-200">{rotulos[p.estado] ?? p.estado}</span>
        </div>
        <div className="grid gap-2 text-sm sm:grid-cols-2">
          <p><strong>Cliente:</strong> {p.nome_cliente}</p><p><strong>Telefone:</strong> {p.telefone}</p>
          <p><strong>Quantidade:</strong> {p.quantidade}</p><p><strong>Recebimento:</strong> {p.modo_recebimento === 'entrega' ? 'Entrega' : 'Levantamento'}</p>
          {p.modo_recebimento === 'entrega' && <p className="sm:col-span-2"><strong>Morada:</strong> {[p.endereco, p.bairro, p.ponto_referencia].filter(Boolean).join(' · ')}</p>}
          <p><strong>Pagamento:</strong> {p.preferencia_pagamento.replaceAll('_', ' ')}</p>
          <p><strong>Total estimado:</strong> {Number(p.total).toLocaleString('pt-PT')} Kz</p>
          {p.observacoes && <p className="sm:col-span-2"><strong>Observações:</strong> {p.observacoes}</p>}
        </div>
        {proximos.length > 0 && <div className="flex flex-wrap gap-2 border-t border-card-border pt-3">{proximos.map(next => <Button key={next} size="sm" variant={next === 'recusado' ? 'outline' : 'primary'} disabled={pendingId === p.id} onClick={() => alterar(p.id, next)}>{pendingId === p.id ? 'A actualizar…' : rotulos[next]}</Button>)}</div>}
      </article>
    })}
  </div>
}
