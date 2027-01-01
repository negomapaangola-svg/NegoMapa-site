'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/Button'
import { eliminarServicoProfissional } from '@/lib/actions/eliminacao'

export function EliminarServicoProfissionalButton({ servicoId }: { servicoId: string }) {
  const router = useRouter()
  const [pending, startTransition] = React.useTransition()
  const [error, setError] = React.useState<string | null>(null)

  function eliminar() {
    const mensagem = 'O serviço deixará de estar disponível. Pedidos e avaliações anteriores serão preservados sem ligação ao serviço. Esta acção não pode ser revertida.'
    if (!window.confirm(mensagem)) return

    setError(null)
    startTransition(async () => {
      const result = await eliminarServicoProfissional(servicoId)
      if (!result.success) {
        setError(result.error ?? 'Não foi possível eliminar o serviço.')
        return
      }
      router.refresh()
    })
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <Button variant="destructive" size="sm" disabled={pending} onClick={eliminar}>
        {pending ? 'A eliminar…' : 'Eliminar'}
      </Button>
      {error && <p role="alert" className="text-xs text-red-700 dark:text-red-300">{error}</p>}
    </div>
  )
}
