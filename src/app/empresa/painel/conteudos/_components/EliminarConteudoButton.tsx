'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/Button'
import { eliminarServico, eliminarProduto } from '@/lib/actions/eliminacao'
import { useConfirmarAcao } from '@/components/ui/ConfirmarAcao'

type Props = {
  tipo: 'servico' | 'produto'
  id: string
  empresaId: string
}

export function EliminarConteudoButton({ tipo, id, empresaId }: Props) {
  const router = useRouter()
  const [pending, startTransition] = React.useTransition()
  const [error, setError] = React.useState<string | null>(null)

  const { confirmar, modalConfirmacao } = useConfirmarAcao()

  async function eliminar() {
    const descricao = tipo === 'produto'
      ? 'O produto e as suas imagens serão removidos. Os pedidos anteriores serão preservados no histórico, sem ligação ao produto.'
      : 'O serviço será removido. Os pedidos, avaliações e denúncias anteriores serão preservados, sem ligação ao serviço.'
    if (!(await confirmar({
      titulo: tipo === 'produto' ? 'Eliminar o produto?' : 'Eliminar o serviço?',
      descricao,
      textoConfirmar: 'Eliminar',
      destrutiva: true,
    }))) return

    setError(null)
    startTransition(async () => {
      const result = tipo === 'servico'
        ? await eliminarServico(id, empresaId)
        : await eliminarProduto(id, empresaId)

      if (!result.success) {
        setError(result.error ?? 'Não foi possível eliminar o registo.')
        return
      }
      router.refresh()
    })
  }

  return (
    <div className="flex flex-col items-end gap-1">
      {modalConfirmacao}
      <Button variant="destructive" size="sm" disabled={pending} onClick={eliminar}>
        {pending ? 'A eliminar…' : 'Eliminar'}
      </Button>
      {error && <p role="alert" className="text-xs text-red-700 dark:text-red-300">{error}</p>}
    </div>
  )
}
