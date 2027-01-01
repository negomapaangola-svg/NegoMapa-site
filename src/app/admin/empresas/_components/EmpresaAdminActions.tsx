'use client'
import * as React from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/Button'
import { aprovarEmpresa, rejeitarEmpresa, suspenderEmpresa } from '@/lib/actions/empresas'
import { eliminarConteudoAdmin } from '@/lib/actions/admin-eliminacao'
import { useToast } from '@/components/ui/ToastProvider'
import { useConfirmarAcao } from '@/components/ui/ConfirmarAcao'

type Props = { empresaId: string; isApproved: boolean }

export function EmpresaAdminActions({ empresaId, isApproved }: Props) {
  const router = useRouter()
  const { toast } = useToast()
  const [pending, startTransition] = React.useTransition()
  const [eliminado, setEliminado] = React.useState(false)
  const { confirmar, modalConfirmacao } = useConfirmarAcao()

  function run(action: (id: string) => Promise<{ success: boolean; error?: string }>) {
    startTransition(async () => {
      try {
        const result = await action(empresaId)
        if (result.success) {
          toast({ type: 'success', title: 'Alteração guardada', description: 'A lista será actualizada.' })
          router.refresh()
        } else {
          toast({ type: 'error', title: 'Não foi possível concluir', description: result.error || 'Tente novamente.' })
        }
      } catch {
        toast({ type: 'error', title: 'Erro inesperado', description: 'Não foi possível concluir a acção. Tente novamente.' })
      }
    })
  }

  function reject() {
    const motivo = window.prompt('Indique o motivo da rejeição (mínimo 10 caracteres):')
    if (motivo === null) return
    if (motivo.trim().length < 10) {
      toast({ type: 'error', title: 'Motivo demasiado curto', description: 'O motivo deve ter pelo menos 10 caracteres.' })
      return
    }
    startTransition(async () => {
      try {
        const result = await rejeitarEmpresa(empresaId, motivo)
        if (result.success) {
          toast({ type: 'success', title: 'Empresa rejeitada' })
          router.refresh()
        } else {
          toast({ type: 'error', title: 'Não foi possível rejeitar', description: result.error || 'Tente novamente.' })
        }
      } catch {
        toast({ type: 'error', title: 'Erro inesperado', description: 'Não foi possível rejeitar a empresa.' })
      }
    })
  }

  async function suspender() {
    if (!(await confirmar({
      titulo: 'Suspender a empresa?',
      descricao: 'A empresa deixará de estar visível na plataforma até ser aprovada novamente.',
      textoConfirmar: 'Suspender',
      destrutiva: true,
    }))) return
    run(suspenderEmpresa)
  }

  async function eliminar() {
    if (!(await confirmar({
      titulo: 'Eliminar a empresa?',
      descricao: 'Esta ação não pode ser revertida.',
      textoConfirmar: 'Eliminar',
      destrutiva: true,
    }))) return
    startTransition(async () => {
      try {
        const result = await eliminarConteudoAdmin('empresa', empresaId)
        if (result.success) {
          setEliminado(true)
          toast({ type: 'success', title: 'Empresa eliminada' })
          router.refresh()
          return
        }
        toast({ type: 'error', title: 'Não foi possível eliminar', description: result.error || 'Tente novamente.' })
      } catch {
        toast({ type: 'error', title: 'Erro inesperado', description: 'Não foi possível eliminar a empresa.' })
      }
    })
  }

  if (eliminado) return null

  return (
    <div className="flex w-full flex-col gap-2 sm:w-auto">
      {modalConfirmacao}
      {isApproved ? (
        <div className="flex flex-col gap-2 sm:flex-row">
          <span className="self-center text-sm font-semibold text-green-700 dark:text-green-400">Aprovada</span>
          <Button variant="destructive" size="sm" disabled={pending} onClick={suspender} className="min-h-10 w-full sm:w-auto">Suspender</Button>
        </div>
      ) : (
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button variant="primary" size="sm" disabled={pending} onClick={() => run(aprovarEmpresa)} className="min-h-10 w-full sm:w-auto">Aprovar</Button>
          <Button variant="destructive" size="sm" disabled={pending} onClick={reject} className="min-h-10 w-full sm:w-auto">Rejeitar</Button>
        </div>
      )}
      <Button variant="destructive" size="sm" disabled={pending} onClick={eliminar} className="min-h-10 w-full sm:w-auto">
        {pending ? 'A eliminar…' : 'Eliminar'}
      </Button>
    </div>
  )
}
