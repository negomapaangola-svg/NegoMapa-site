'use client'

import { useState, type KeyboardEvent } from 'react'
import { cn } from '@/lib/utils'

export interface OpcaoMosaico {
  value: string
  label: string
}

interface MosaicoSelectProps {
  id: string
  label: string
  /** Modo controlado. Se omitido, usa defaultValue (modo não controlado, para formulários GET). */
  value?: string
  defaultValue?: string
  onChange?: (value: string) => void
  options: ReadonlyArray<OpcaoMosaico | string>
  /** Nome do campo: quando definido, o valor é enviado com formulários nativos (GET ou FormData). */
  name?: string
  /** Se definido, aparece como primeiro mosaico com valor vazio (ex.: "Todas as categorias"). */
  placeholder?: string
  required?: boolean
  disabled?: boolean
  error?: string
  hint?: string
  className?: string
}

/**
 * Substitui o <select> nativo por mosaicos em filas de 3 (mesmo estilo de MosaicoField).
 * Grupo de rádio com setas do teclado; os rótulos nunca são cortados.
 */
export function MosaicoSelect({
  id,
  label,
  value,
  defaultValue = '',
  onChange,
  options,
  name,
  placeholder,
  required = false,
  disabled = false,
  error,
  hint,
  className,
}: MosaicoSelectProps) {
  const [valorInterno, setValorInterno] = useState(defaultValue)
  const valorAtual = value ?? valorInterno

  function escolher(novo: string) {
    if (value === undefined) setValorInterno(novo)
    onChange?.(novo)
  }

  const base: OpcaoMosaico[] = options.map((o) => (typeof o === 'string' ? { value: o, label: o } : o))
  const lista: OpcaoMosaico[] = placeholder !== undefined ? [{ value: '', label: placeholder }, ...base] : base
  const rotuloId = `${id}-rotulo`
  const indiceAtivo = Math.max(0, lista.findIndex((o) => o.value === valorAtual))

  function aoTecla(e: KeyboardEvent<HTMLButtonElement>, i: number) {
    const passo = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
    if (!passo) return
    e.preventDefault()
    const proximo = (i + passo + lista.length) % lista.length
    escolher(lista[proximo].value)
    document.getElementById(`${id}-${proximo}`)?.focus()
  }

  return (
    <div className={cn('flex min-w-0 flex-col gap-2', className)}>
      <span id={rotuloId} className="text-sm font-medium text-ink dark:text-cream-text">
        {label}
        {required && (
          <span className="ml-1 text-red-600" aria-hidden="true">
            *
          </span>
        )}
      </span>
      {hint && <p className="text-xs text-neutral-500 dark:text-neutral-400">{hint}</p>}
      <div
        role="radiogroup"
        aria-labelledby={rotuloId}
        aria-required={required}
        aria-invalid={Boolean(error)}
        className="grid grid-cols-3 gap-2"
      >
        {lista.map((o, i) => {
          const ativo = o.value === valorAtual
          return (
            <button
              key={`${o.value}-${i}`}
              id={`${id}-${i}`}
              type="button"
              role="radio"
              aria-checked={ativo}
              disabled={disabled}
              tabIndex={i === indiceAtivo ? 0 : -1}
              onClick={() => escolher(o.value)}
              onKeyDown={(e) => aoTecla(e, i)}
              className={cn(
                'flex min-h-[52px] items-center justify-center break-words rounded-xl border px-2 py-2 text-center text-sm font-medium leading-snug transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 disabled:cursor-not-allowed disabled:opacity-60',
                ativo
                  ? 'border-orange-600 bg-orange-600 text-white'
                  : 'border-card-border bg-white text-neutral-900 hover:border-orange-400 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-50',
                error && !ativo && 'border-red-600',
              )}
            >
              {o.label}
            </button>
          )
        })}
      </div>
      {name && <input type="hidden" name={name} value={valorAtual} />}
      {error && (
        <p role="alert" className="text-sm font-semibold text-red-600">
          {error}
        </p>
      )}
    </div>
  )
}
