'use client'

import { useFormStatus } from 'react-dom'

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
          <svg
            aria-hidden="true"
            viewBox="0 0 32 32"
            className="h-5 w-5 shrink-0 animate-spin"
            fill="none"
          >
            {Array.from({ length: 8 }, (_, index) => (
              <path
                key={index}
                d="M16 3.5v5"
                stroke="currentColor"
                strokeWidth="3"
                strokeLinecap="round"
                opacity={(index + 1) / 8}
                transform={`rotate(${index * 45} 16 16)`}
              />
            ))}
          </svg>
          <span>{pendingText}</span>
        </span>
      ) : children}
    </button>
  )
}
