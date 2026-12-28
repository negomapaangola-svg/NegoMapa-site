'use client'

import { useFormStatus } from 'react-dom'
import { IosSpinner } from './IosSpinner'

type FormSubmitButtonProps = {
  children: React.ReactNode
  pendingText?: string
  className?: string
  disabled?: boolean
  /** Estado de envio explícito (para formulários com onSubmit). Se omitido, usa o estado do <form action>. */
  pending?: boolean
  name?: string
  value?: string
  form?: string
}

/**
 * Botão de submissão: mostra o spinner estilo iOS enquanto a ação decorre
 * e fica bloqueado para evitar envios duplicados.
 */
export function FormSubmitButton({
  children,
  pendingText = 'A processar…',
  className = '',
  disabled = false,
  pending,
  name,
  value,
  form,
}: FormSubmitButtonProps) {
  const formPending = useFormStatus().pending
  const isPending = pending ?? formPending
  const busy = isPending || disabled

  return (
    <button
      type="submit"
      name={name}
      value={value}
      form={form}
      disabled={busy}
      aria-busy={isPending}
      className={className}
    >
      {isPending ? (
        <span className="inline-flex items-center justify-center gap-2" role="status" aria-live="polite">
          <IosSpinner />
          <span>{pendingText}</span>
        </span>
      ) : children}
    </button>
  )
}
