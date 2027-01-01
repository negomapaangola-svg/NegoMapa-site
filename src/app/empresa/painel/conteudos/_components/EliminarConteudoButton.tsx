'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/Button'
import { eliminarServico, eliminarProduto } from '@/lib/actions/eliminacao'

type Props = {
  tipo: 'servico' | 'produto'
  id: string
  empresaId: string
}

export function EliminarConteudoButton({ tipo, id, empresaId }: Props) {
  const router = useRouter()
  const [pending, startTransition] = React.useTransition()
  const [error, setError] = React.useState<string | null>(null)
  const [warning, setWarning] = React.useState<string | null>(null)

  function eliminar() {
    const mensagem = tipo === 'servico'
      ? 'O serviço deixará de estar disponível. Pedidos, avaliações e denúncias anteriores serão preservados sem ligação ao serviço. Esta acção não pode ser revertida.'
      : 'O produto deixará de estar disponível. Pedidos anteriores serão preservados sem ligação ao produto. As imagens serão removidas. Esta acção não pode ser revertida.'
    if (!window.confirm(mensagem)) return

    setError(null)
    setWarning(null)
    startTransition(async () => {
      const result = tipo === 'servico'
        ? await eliminarServico(id, empresaId)
        : await eliminarProduto(id, empresaId)

      if (!result.success) {
        setError(result.error ?? 'Não foi possível eliminar o registo.')
        return
      }
      setWarning(result.warning ?? null)
      router.refresh()
    })
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <Button variant="destructive" size="sm" disabled={pending} onClick={eliminar}>
        {pending ? 'A eliminar…' : 'Eliminar'}
      </Button>
      {error && <p role="alert" className="text-xs text-red-700 dark:text-red-300">{error}</p>}
      {warning && <p role="status" className="max-w-xs text-xs text-amber-700 dark:text-amber-300">{warning}</p>}
    </div>
  )
}
