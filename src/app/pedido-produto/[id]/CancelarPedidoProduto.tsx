'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { cancelarPedidoProdutoCliente } from '@/lib/actions/pedidos-produtos'
import { useConfirmarAcao } from '@/components/ui/ConfirmarAcao'
import { IosSpinner } from '@/components/ui/IosSpinner'

export function CancelarPedidoProduto({ pedidoId }: { pedidoId: string }) {
  const router = useRouter()
  const [pending, startTransition] = React.useTransition()
  const [erro, setErro] = React.useState<string | null>(null)
  const { confirmar, modalConfirmacao } = useConfirmarAcao()

  async function cancelar() {
    if (!(await confirmar({
      titulo: 'Cancelar este pedido?',
      descricao: 'A loja será informada e o stock volta a ficar disponível.',
      textoConfirmar: 'Cancelar pedido',
      textoCancelar: 'Voltar',
      destrutiva: true,
    }))) return
    setErro(null)
    startTransition(async () => {
      const resultado = await cancelarPedidoProdutoCliente(pedidoId)
      if (resultado.success) {
        router.refresh()
      } else {
        setErro(resultado.error ?? 'Não foi possível cancelar o pedido.')
      }
    })
  }

  return (
    <div className="mt-6 space-y-2 rounded-lg bg-white p-5 text-left dark:bg-neutral-800">
      {modalConfirmacao}
      <p className="text-sm text-neutral-600 dark:text-cream-text">
        Se já não precisar do produto, pode cancelar o pedido enquanto estiver aceite.
      </p>
      <button
        type="button"
        onClick={cancelar}
        disabled={pending}
        className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-red-300 px-4 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:cursor-wait disabled:opacity-60 dark:border-red-900 dark:text-red-300 dark:hover:bg-red-950/30"
      >
        {pending && <IosSpinner className="h-4 w-4" />}
        {pending ? 'A cancelar…' : 'Cancelar pedido'}
      </button>
      {erro && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{erro}</p>}
    </div>
  )
}
