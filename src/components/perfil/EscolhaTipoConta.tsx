'use client'
import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/Button'
import { escolherTipoConta } from '@/lib/actions/perfil-pessoal'

type Tipo = 'cliente' | 'profissional' | 'empresa'

export function EscolhaTipoConta({ tipo, sigla }: { tipo: Tipo; sigla: string }) {
  const [erro, setErro] = useState('')
  const [pendente, start] = useTransition()
  const router = useRouter()

  function escolher() {
    setErro('')
    start(async () => {
      // Primeiro acesso: o papel base de cliente é criado internamente.
      // A candidatura profissional/empresarial só é enviada pelo formulário próprio.
      const resultado = await escolherTipoConta('cliente')
      if (resultado.ok) {
        if (tipo === 'profissional') router.push('/cadastrar-profissional')
        else if (tipo === 'empresa') router.push('/cadastrar-empresa')
        else router.refresh()
      } else {
        setErro(resultado.message)
      }
    })
  }

  const cores = {
    cliente: 'bg-sky-100 text-sky-800 dark:bg-sky-900/60 dark:text-sky-200',
    profissional: 'bg-teal-100 text-teal-800 dark:bg-teal-900/60 dark:text-teal-200',
    empresa: 'bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-200',
  }

  return (
    <div>
      <div
        aria-hidden="true"
        className={
          'mb-4 flex h-12 w-12 items-center justify-center rounded-xl font-heading text-base font-bold ' +
          cores[tipo]
        }
      >
        {sigla}
      </div>

      <Button
        type="button"
        fullWidth
        onClick={escolher}
        loading={pendente}
        disabled={pendente}
        aria-label={`Continuar como ${tipo}`}
      >
        {pendente ? 'A processar…' : 'Continuar'}
      </Button>

      {erro && (
        <p id={`erro-tipo-${tipo}`} role="alert" className="mt-3 text-sm text-red-700 dark:text-red-300">
          {erro}
        </p>
      )}
    </div>
  )
}
