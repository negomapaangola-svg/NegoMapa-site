'use client'

import { useFormStatus } from 'react-dom'
import { IosSpinner } from './IosSpinner'

type FormSubmitButtonProps = {
  children: React.ReactNode
  pendingText?: string
  className?: string
  disabled?: boolean
}

/** Botão de submissão com indicador de actividade inspirado no spinner do iOS. */
export function FormSubmitButton({
  children,
  pendingText = 'A processar…',
  className = '',
  disabled = false,
}: FormSubmitButtonProps) {
  const { pending } = useFormStatus()
  const busy = pending || disabled

  return (
    <button
      type="submit"
      disabled={busy}
      aria-busy={pending}
      className={className}
    >
      {pending ? (
        <span className="inline-flex items-center justify-center gap-2" role="status" aria-live="polite">
          <IosSpinner />
          <span>{pendingText}</span>
        </span>
      ) : children}
    </button>
  )
}
