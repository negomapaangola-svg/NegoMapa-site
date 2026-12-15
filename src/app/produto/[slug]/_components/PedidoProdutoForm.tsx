'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/Button'
import { criarPedidoProduto } from '@/lib/actions/produtos-pedidos'

type Props = {
  produtoId: string
  titulo: string
  stock: number | null
  fazEntrega: boolean
  permiteLevantamento: boolean
  custoEntrega: number | null
}

const campo = 'mt-1 w-full rounded-xl border border-card-border bg-white px-3 py-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-orange-500 dark:bg-neutral-800 dark:text-cream'
const rotulo = 'block text-sm font-medium text-ink dark:text-cream'

export function PedidoProdutoForm({ produtoId, titulo, stock, fazEntrega, permiteLevantamento, custoEntrega }: Props) {
  const router = useRouter()
  const [pending, startTransition] = React.useTransition()
  const [modo, setModo] = React.useState(fazEntrega ? 'entrega' : 'levantamento')
  const [resultado, setResultado] = React.useState<{ ok: boolean; texto: string } | null>(null)

  function submeter(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setResultado(null)
    const data = new FormData(event.currentTarget)
    data.set('produto_id', produtoId)
    startTransition(async () => {
      const response = await criarPedidoProduto(data)
      if (!response.success) {
        setResultado({ ok: false, texto: response.error ?? 'Não foi possível enviar o pedido.' })
        return
      }
      setResultado({ ok: true, texto: `Pedido ${response.numeroPedido} enviado. A empresa irá confirmar a disponibilidade e os próximos passos.` })
      router.refresh()
    })
  }

  return (
    <form onSubmit={submeter} className="mt-8 space-y-4 rounded-2xl border border-card-border bg-white/70 p-5 dark:bg-neutral-900/70">
      <div><h2 className="text-lg font-semibold text-ink dark:text-cream">Fazer pedido</h2><p className="text-sm text-neutral-500 dark:text-neutral-400">{titulo}</p></div>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={rotulo}>Nome de quem recebe *
          <input name="nome_cliente" required minLength={2} maxLength={120} className={campo} />
        </label>
        <label className={rotulo}>Telefone *
          <input name="telefone" required type="tel" minLength={7} maxLength={40} className={campo} />
        </label>
        <label className={rotulo}>Quantidade *
          <input name="quantidade" type="number" required min="1" max={stock ?? 1000} defaultValue="1" className={campo} />
        </label>
        <label className={rotulo}>Forma de recebimento *
          <select name="modo_recebimento" value={modo} onChange={e => setModo(e.target.value)} className={campo}>
            {fazEntrega && <option value="entrega">Entrega ao domicílio</option>}
            {permiteLevantamento && <option value="levantamento">Levantamento</option>}
          </select>
        </label>
        {modo === 'entrega' && <>
          <label className={`${rotulo} sm:col-span-2`}>Morada completa *
            <input name="endereco" required minLength={4} className={campo} />
          </label>
          <label className={rotulo}>Bairro *
            <input name="bairro" required minLength={2} className={campo} />
          </label>
          <label className={rotulo}>Ponto de referência
            <input name="ponto_referencia" className={campo} />
          </label>
        </>}
        <label className={rotulo}>Preferência de pagamento
          <select name="preferencia_pagamento" defaultValue="cash" className={campo}>
            <option value="cash">Dinheiro no acto da entrega/levantamento</option>
            <option value="multicaixa_express">Multicaixa Express</option>
            <option value="tpa">TPA</option>
            <option value="transferencia">Transferência bancária</option>
          </select>
        </label>
        <label className={`${rotulo} sm:col-span-2`}>Observações
          <textarea name="observacoes" rows={2} maxLength={1000} className={campo} />
        </label>
      </div>
      {modo === 'entrega' && <p className="text-sm text-neutral-600 dark:text-neutral-300">Taxa de entrega indicada: {custoEntrega === null ? 'a confirmar' : `${custoEntrega.toLocaleString('pt-PT')} Kz`}. O valor final será confirmado pela empresa.</p>}
      {resultado && <p role="status" aria-live="polite" className={resultado.ok ? 'rounded-xl bg-green-50 p-3 text-sm text-green-800 dark:bg-green-950/30 dark:text-green-200' : 'rounded-xl bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950/30 dark:text-red-200'}>{resultado.texto}</p>}
      <Button type="submit" disabled={pending || (!fazEntrega && !permiteLevantamento)}>{pending ? 'A enviar pedido…' : 'Confirmar pedido'}</Button>
      <p className="text-xs text-neutral-500 dark:text-neutral-400">O envio do pedido não representa pagamento. Aguarde a confirmação da empresa.</p>
    </form>
  )
}
