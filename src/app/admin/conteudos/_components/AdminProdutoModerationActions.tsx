'use client'

import * as React from 'react'
import { Button } from '@/components/ui/Button'
import { avaliarProdutoAdmin } from '@/lib/actions/produtos-pedidos'

export function AdminProdutoModerationActions({ produtoId, onEstadoAlterado }: {
  produtoId: string
  onEstadoAlterado: (produtoId: string, estado: 'aprovado' | 'rejeitado') => void
}) {
  const [pending, setPending] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  async function avaliar(decisao: 'aprovado' | 'rejeitado') {
    let motivo: string | undefined
    if (decisao === 'rejeitado') {
      const resposta = window.prompt('Indique o motivo da rejeição (mínimo 10 caracteres):')
      if (resposta === null) return
      motivo = resposta.trim()
      if (motivo.length < 10 || motivo.length > 1000) {
        setError('O motivo deve ter entre 10 e 1.000 caracteres.')
        return
      }
    }
    setPending(true)
    setError(null)
    const result = await avaliarProdutoAdmin(produtoId, decisao, motivo)
    setPending(false)
    if (!result.success) {
      setError(result.error ?? 'Não foi possível avaliar o produto.')
      return
    }
    onEstadoAlterado(produtoId, decisao)
  }

  return (
    <div className="mt-3 flex flex-wrap gap-2">
      <Button size="sm" disabled={pending} onClick={() => avaliar('aprovado')}>{pending ? 'A guardar…' : 'Aprovar produto'}</Button>
      <Button size="sm" variant="outline" disabled={pending} onClick={() => avaliar('rejeitado')}>Rejeitar</Button>
      {error && <p role="alert" className="w-full text-xs text-red-700 dark:text-red-300">{error}</p>}
    </div>
  )
}
