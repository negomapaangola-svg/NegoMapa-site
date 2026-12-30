'use client'

import { useState, type KeyboardEvent } from 'react'
import { cn } from '@/lib/utils'
import { FieldShell } from './FormFields'

export interface OpcaoSelect {
  value: string
  label: string
}

const controlo =
  'w-full rounded-lg border bg-white px-4 py-3 text-base text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:bg-neutral-900 dark:text-neutral-50 disabled:opacity-60'

interface SelectFieldProps {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  options: ReadonlyArray<string> | ReadonlyArray<OpcaoSelect>
  placeholder?: string
  required?: boolean
  disabled?: boolean
  error?: string
  hint?: string
}

/** Lista de seleção. Aceita lista de textos ou de {value, label}. */
export function SelectField({
  id,
  label,
  value,
  onChange,
  options,
  placeholder = 'Selecionar...',
  required = false,
  disabled = false,
  error,
  hint,
}: SelectFieldProps) {
  const lista: OpcaoSelect[] = options.map((o) => (typeof o === 'string' ? { value: o, label: o } : o))
  return (
    <FieldShell id={id} label={label} required={required} error={error} hint={hint}>
      <select
        id={id}
        name={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={required}
        disabled={disabled}
        aria-required={required}
        aria-invalid={Boolean(error)}
        className={cn(controlo, error ? 'border-red-600' : 'border-card-border dark:border-neutral-700')}
      >
        <option value="">{placeholder}</option>
        {lista.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </FieldShell>
  )
}


interface SelectSearchFieldProps {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  options: ReadonlyArray<string> | ReadonlyArray<OpcaoSelect>
  placeholder?: string
  required?: boolean
  disabled?: boolean
  error?: string
  hint?: string
  allowCustomValue?: boolean
}

/** Campo pesquisável com datalist nativo; permite texto livre quando configurado. */
export function SelectSearchField({
  id,
  label,
  value,
  onChange,
  options,
  placeholder = 'Pesquisar ou seleccionar...',
  required = false,
  disabled = false,
  error,
  hint,
  allowCustomValue = false,
}: SelectSearchFieldProps) {
  const lista: OpcaoSelect[] = options.map((o) => (typeof o === 'string' ? { value: o, label: o } : o))
  const selectedLabel = lista.find((option) => option.value === value)?.label ?? value
  const [query, setQuery] = useState(selectedLabel)

  return (
    <FieldShell id={id} label={label} required={required} error={error} hint={hint}>
      <input
        id={id}
        name={id}
        type="text"
        list={`${id}-opcoes`}
        value={query}
        placeholder={placeholder}
        required={required}
        disabled={disabled}
        aria-required={required}
        aria-invalid={Boolean(error)}
        autoComplete="off"
        onChange={(event) => {
          const next = event.target.value
          setQuery(next)
          const match = lista.find((option) => option.label.toLocaleLowerCase() === next.trim().toLocaleLowerCase())
          if (match) onChange(match.value)
          else if (allowCustomValue) onChange(next)
        }}
        onBlur={() => {
          if (!allowCustomValue && !lista.some((option) => option.label.toLocaleLowerCase() === query.trim().toLocaleLowerCase())) {
            setQuery(selectedLabel)
          }
        }}
        className={cn(controlo, error ? 'border-red-600' : 'border-card-border dark:border-neutral-700')}
      />
      <datalist id={`${id}-opcoes`}>
        {lista.map((option) => <option key={option.value} value={option.label} />)}
      </datalist>
    </FieldShell>
  )
}

interface RadioGroupFieldProps {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  options: ReadonlyArray<OpcaoSelect>
  required?: boolean
  error?: string
}

/** Escolha única apresentada como botões de rádio (ex.: Sim / Não). */
export function RadioGroupField({ id, label, value, onChange, options, required = false, error }: RadioGroupFieldProps) {
  return (
    <fieldset className="flex flex-col gap-3" aria-invalid={Boolean(error)}>
      <legend className="text-base font-semibold text-neutral-900 dark:text-neutral-50">
        {label}
        {required && (
          <span className="ml-1 text-red-600" aria-hidden="true">
            *
          </span>
        )}
        {required && <span className="sr-only"> (obrigatório)</span>}
      </legend>
      <div className="flex flex-col gap-2 sm:flex-row sm:gap-4">
        {options.map((o) => (
          <label
            key={o.value}
            className={cn(
              'flex cursor-pointer items-center gap-3 rounded-lg border px-4 py-3 text-base',
              value === o.value ? 'border-orange-500 bg-neutral-50 dark:bg-neutral-800' : 'border-card-border dark:border-neutral-700'
            )}
          >
            <input
              type="radio"
              name={id}
              value={o.value}
              checked={value === o.value}
              onChange={() => onChange(o.value)}
              required={required}
              className="h-5 w-5 accent-orange-500"
            />
            {o.label}
          </label>
        ))}
      </div>
      {error && (
        <p id={`${id}-erro`} role="alert" className="text-sm font-semibold text-red-600">
          {error}
        </p>
      )}
    </fieldset>
  )
}

interface FileFieldProps {
  id: string
  label: string
  file: File | null
  onChange: (file: File | null) => void
  accept: string
  required?: boolean
  error?: string
  hint?: string
}

/** Escolha de ficheiro. Guarda o File; o upload é feito no envio. */
export function FileField({ id, label, file, onChange, accept, required = false, error, hint }: FileFieldProps) {
  return (
    <FieldShell id={id} label={label} required={required} error={error} hint={hint}>
      <input
        id={id}
        name={id}
        type="file"
        accept={accept}
        required={required && !file}
        aria-required={required}
        aria-invalid={Boolean(error)}
        onChange={(e) => onChange(e.target.files?.[0] ?? null)}
        className="w-full rounded-lg border border-dashed border-card-border bg-white px-4 py-3 text-base dark:border-neutral-700 dark:bg-neutral-900"
      />
      {file && <p className="text-sm text-neutral-600 dark:text-neutral-400">Selecionado: {file.name}</p>}
    </FieldShell>
  )
}

interface MosaicoFieldProps {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  options: ReadonlyArray<string> | ReadonlyArray<OpcaoSelect>
  required?: boolean
  error?: string
  hint?: string
  /** Aceita e ignora: mantém compatibilidade com SelectField e SelectSearchField. */
  placeholder?: string
}

/**
 * Escolha por mosaicos em filas de 3. Substitui o menu do sistema (no telemóvel abre uma roda
 * difícil de usar). Acessível: grupo de rádio, setas para navegar, um só separador.
 */
export function MosaicoField({ id, label, value, onChange, options, required = false, error, hint }: MosaicoFieldProps) {
  const lista: OpcaoSelect[] = options.map((o) => (typeof o === 'string' ? { value: o, label: o } : o))
  const indiceAtivo = Math.max(0, lista.findIndex((o) => o.value === value))

  function aoTecla(e: KeyboardEvent<HTMLButtonElement>, i: number) {
    const passo = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
    if (!passo) return
    e.preventDefault()
    const proximo = (i + passo + lista.length) % lista.length
    onChange(lista[proximo].value)
    document.getElementById(`${id}-${proximo}`)?.focus()
  }

  return (
    <FieldShell id={id} label={label} required={required} error={error} hint={hint}>
      <div role="radiogroup" aria-labelledby={`${id}-rotulo`} aria-required={required} aria-invalid={Boolean(error)} className="grid grid-cols-3 gap-2">
        {lista.map((o, i) => {
          const ativo = o.value === value
          return (
            <button
              key={o.value}
              id={`${id}-${i}`}
              type="button"
              role="radio"
              aria-checked={ativo}
              tabIndex={i === indiceAtivo ? 0 : -1}
              onClick={() => onChange(o.value)}
              onKeyDown={(e) => aoTecla(e, i)}
              className={cn(
                'min-h-[52px] rounded-xl border px-2 py-2 text-center text-sm font-medium leading-tight transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500',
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
    </FieldShell>
  )
}
