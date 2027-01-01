'use client'
import { useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/Button'

type Tipo = 'cliente' | 'profissional' | 'empresa'

export function EscolhaTipoConta({ tipo, sigla }: { tipo: Tipo; sigla: string }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const cores = {
    cliente: 'bg-sky-100 text-sky-800 dark:bg-sky-900/60 dark:text-sky-200',
    profissional: 'bg-teal-100 text-teal-800 dark:bg-teal-900/60 dark:text-teal-200',
    empresa: 'bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-200',
  }
  function escolher() {
    const destino = tipo === 'cliente'
      ? '/cadastrar-cliente'
      : tipo === 'profissional'
        ? '/cadastrar-profissional'
        : '/cadastrar-empresa'
    // O estado pendente fica ativo até a navegação terminar, para o utilizador ver que o pedido está a ser processado.
    startTransition(() => {
      router.push(destino)
    })
  }
  return <div>
    <div aria-hidden="true" className={'mb-4 flex h-12 w-12 items-center justify-center rounded-lg text-base font-semibold ' + cores[tipo]}>{sigla}</div>
    <Button
      type="button"
      fullWidth
      onClick={escolher}
      loading={isPending}
      aria-label={`Continuar como ${tipo}`}
    >
      Continuar
    </Button>
  </div>
}
