'use client'

import { useCallback, useEffect, useId, useRef, useState, type MouseEvent, type ReactNode } from 'react'
import { cn } from '@/lib/utils'

export type OpcoesConfirmacao = {
  titulo: string
  descricao?: ReactNode
  textoConfirmar?: string
  textoCancelar?: string
  /** Ações irreversíveis ou com perda de dados: o botão de confirmação fica a vermelho. */
  destrutiva?: boolean
}

type ModalConfirmacaoProps = {
  opcoes: OpcoesConfirmacao | null
  aoResponder: (confirmado: boolean) => void
}

/** Modal de confirmação acessível, baseado no <dialog> nativo (foco, Escape e retorno de foco). */
function ModalConfirmacao({ opcoes, aoResponder }: ModalConfirmacaoProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const cancelarRef = useRef<HTMLButtonElement>(null)
  const tituloId = useId()
  const descricaoId = useId()

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (opcoes && !dialog.open) {
      dialog.showModal()
      // Foco inicial no botão seguro (Cancelar) para evitar confirmações acidentais.
      cancelarRef.current?.focus()
    } else if (!opcoes && dialog.open) {
      dialog.close()
    }
  }, [opcoes])

  return (
    <dialog
      ref={ref}
      aria-labelledby={tituloId}
      aria-describedby={opcoes?.descricao ? descricaoId : undefined}
      onCancel={(evento) => {
        evento.preventDefault()
        aoResponder(false)
      }}
      onClick={(evento) => {
        if (evento.target === evento.currentTarget) aoResponder(false)
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-card-border bg-white p-0 text-ink shadow-2xl backdrop:bg-navy/60 dark:bg-neutral-900 dark:text-cream"
    >
      {opcoes && (
        <div className="space-y-4 p-6">
          <h2 id={tituloId} className="text-lg font-semibold">{opcoes.titulo}</h2>
          {opcoes.descricao && (
            <div id={descricaoId} className="text-sm text-neutral-600 dark:text-cream-text">{opcoes.descricao}</div>
          )}
          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <button
              ref={cancelarRef}
              type="button"
              onClick={() => aoResponder(false)}
              className="min-h-11 rounded-xl border border-card-border px-4 text-sm font-semibold text-ink hover:bg-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:text-cream dark:hover:bg-white/10"
            >
              {opcoes.textoCancelar ?? 'Cancelar'}
            </button>
            <button
              type="button"
              onClick={() => aoResponder(true)}
              className={cn(
                'min-h-11 rounded-xl px-4 text-sm font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500',
                opcoes.destrutiva ? 'bg-red-700 hover:bg-red-800' : 'bg-orange-700 hover:bg-orange-800',
              )}
            >
              {opcoes.textoConfirmar ?? 'Confirmar'}
            </button>
          </div>
        </div>
      )}
    </dialog>
  )
}

/**
 * Substitui o window.confirm por um modal da marca.
 * Uso: `if (!(await confirmar({ titulo: '…' }))) return` e renderizar `modalConfirmacao` no JSX.
 */
export function useConfirmarAcao() {
  const [opcoes, setOpcoes] = useState<OpcoesConfirmacao | null>(null)
  const resolverRef = useRef<((confirmado: boolean) => void) | null>(null)

  const confirmar = useCallback((novasOpcoes: OpcoesConfirmacao) => {
    return new Promise<boolean>((resolver) => {
      // Se já houver uma confirmação pendente, cancela-a antes de abrir a nova.
      resolverRef.current?.(false)
      resolverRef.current = resolver
      setOpcoes(novasOpcoes)
    })
  }, [])

  const responder = useCallback((confirmado: boolean) => {
    const resolver = resolverRef.current
    resolverRef.current = null
    setOpcoes(null)
    resolver?.(confirmado)
  }, [])

  const modalConfirmacao = <ModalConfirmacao opcoes={opcoes} aoResponder={responder} />

  return { confirmar, modalConfirmacao }
}

type FormConfirmadoProps = {
  action: (formData: FormData) => void | Promise<void>
  confirmacao: OpcoesConfirmacao
  /** Executado depois de o utilizador confirmar e antes de o formulário ser enviado. */
  aoConfirmar?: () => void
  className?: string
  children: ReactNode
}

/**
 * Formulário cuja submissão (qualquer botão type="submit") só avança após confirmação.
 * Intercepta o clique no botão, pelo que a ação de servidor só corre depois de confirmar.
 */
export function FormConfirmado({ action, confirmacao, aoConfirmar, className, children }: FormConfirmadoProps) {
  const formRef = useRef<HTMLFormElement>(null)
  const { confirmar, modalConfirmacao } = useConfirmarAcao()

  function aoClicar(evento: MouseEvent<HTMLFormElement>) {
    const botao = (evento.target as HTMLElement).closest('button')
    if (!botao || botao.type !== 'submit') return

    evento.preventDefault()
    void confirmar(confirmacao).then((confirmado) => {
      if (!confirmado) return
      aoConfirmar?.()
      formRef.current?.requestSubmit(botao)
    })
  }

  return (
    <>
      <form ref={formRef} action={action} onClick={aoClicar} className={className}>
        {children}
      </form>
      {modalConfirmacao}
    </>
  )
}
