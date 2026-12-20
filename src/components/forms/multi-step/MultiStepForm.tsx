'use client'

import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import type { FormErrors, StepDefinition } from './types'
import { validateStep } from './validation'

export interface MultiStepFormProps<T> {
  steps: ReadonlyArray<StepDefinition<T>>
  initialData: T
  onSubmit: (data: T) => void | Promise<void>
  submitLabel?: string
  submitting?: boolean
  /** Se definida, guarda o rascunho em sessionStorage (só dados de texto, não ficheiros). */
  draftKey?: string
}

interface Rascunho<T> {
  data: Partial<T>
  index: number
}

const PREFIXO_RASCUNHO = 'negomapa:rascunho:'

/** Apaga o rascunho de um formulário (chamar depois de um envio bem-sucedido). */
export function limparRascunho(draftKey: string): void {
  try {
    window.sessionStorage.removeItem(PREFIXO_RASCUNHO + draftKey)
  } catch {
    /* sessionStorage indisponível */
  }
}

function lerRascunho<T extends object>(draftKey: string | undefined, inicial: T): Rascunho<T> | null {
  if (!draftKey) return null
  try {
    const bruto = window.sessionStorage.getItem(PREFIXO_RASCUNHO + draftKey)
    if (!bruto) return null
    const guardado = JSON.parse(bruto) as { data?: Record<string, unknown>; index?: number }
    if (!guardado || typeof guardado.data !== 'object' || guardado.data === null) return null
    const base = inicial as Record<string, unknown>
    const data: Record<string, unknown> = {}
    for (const chave of Object.keys(base)) {
      const valor = guardado.data[chave]
      // Só aceita valores do mesmo tipo que o valor inicial; ficheiros nunca são guardados.
      if (valor === undefined || valor === null) continue
      if (Array.isArray(valor) !== Array.isArray(base[chave])) continue
      if (typeof valor !== typeof base[chave]) continue
      data[chave] = valor
    }
    const index = typeof guardado.index === 'number' && guardado.index >= 0 ? guardado.index : 0
    return { data: data as Partial<T>, index }
  } catch {
    return null
  }
}

function guardarRascunho(draftKey: string, data: unknown, index: number): void {
  try {
    const texto = JSON.stringify({ data, index }, (_chave, valor) =>
      typeof File !== 'undefined' && valor instanceof File ? undefined : valor,
    )
    window.sessionStorage.setItem(PREFIXO_RASCUNHO + draftKey, texto)
  } catch {
    /* sem espaço ou indisponível: o formulário continua a funcionar sem rascunho */
  }
}

const noopSubscribe = () => () => {}

/**
 * Formulário multi-etapas genérico.
 * - Os dados vivem num único estado, por isso "Voltar" nunca os perde.
 * - "Continuar" valida só os campos obrigatórios da etapa atual.
 * - A última etapa mostra o botão de submissão (submitLabel).
 */
export function MultiStepForm<T extends object>(props: MultiStepFormProps<T>) {
  // Com rascunho, só monta o formulário no cliente para ler o sessionStorage sem
  // diferenças de hidratação.
  const montado = useSyncExternalStore(noopSubscribe, () => true, () => false)
  if (props.draftKey && !montado) {
    return <div role="status" className="p-6 text-sm text-neutral-600 dark:text-neutral-400">A carregar o formulário…</div>
  }
  return <MultiStepFormInterno {...props} />
}

function MultiStepFormInterno<T extends object>({
  steps,
  initialData,
  onSubmit,
  submitLabel = 'Concluir',
  submitting = false,
  draftKey,
}: MultiStepFormProps<T>) {
  const [rascunho] = useState(() => lerRascunho<T>(draftKey, initialData))
  const [data, setData] = useState<T>(() => (rascunho ? { ...initialData, ...rascunho.data } : initialData))
  const [index, setIndex] = useState(() => Math.min(rascunho?.index ?? 0, steps.length - 1))
  const [errors, setErrors] = useState<FormErrors>({})
  const headingRef = useRef<HTMLHeadingElement>(null)
  const formRef = useRef<HTMLFormElement>(null)
  const resumoRef = useRef<HTMLDivElement>(null)
  const focarErroRef = useRef(false)

  const total = steps.length
  const step = steps[index]
  const isFirst = index === 0
  const isLast = index === total - 1

  // Guarda o rascunho a cada alteração e avisa antes de sair com dados por enviar.
  useEffect(() => {
    if (!draftKey) return
    guardarRascunho(draftKey, data, index)
    const alterado = JSON.stringify(data) !== JSON.stringify(initialData)
    if (!alterado) return
    const aviso = (e: BeforeUnloadEvent) => {
      e.preventDefault()
    }
    window.addEventListener('beforeunload', aviso)
    return () => window.removeEventListener('beforeunload', aviso)
  }, [data, index, draftKey, initialData])

  // Ao mudar de etapa, leva o foco ao título e volta ao topo do formulário.
  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
    headingRef.current?.focus()
  }, [index])

  // Após uma tentativa falhada de continuar, leva o foco ao primeiro campo inválido
  // (ou ao resumo de erros, se o campo não for focável).
  useEffect(() => {
    if (!focarErroRef.current) return
    focarErroRef.current = false
    const primeiro = formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')
    if (primeiro) primeiro.focus()
    else resumoRef.current?.focus()
  }, [errors])

  function setField<K extends keyof T>(key: K, value: T[K]) {
    setData((prev) => ({ ...prev, [key]: value }))
    setErrors((prev) => {
      if (!prev[key as string]) return prev
      const next = { ...prev }
      delete next[key as string]
      return next
    })
  }

  async function handleContinue(e?: FormEvent) {
    e?.preventDefault()
    const stepErrors = validateStep(step, data)
    if (Object.keys(stepErrors).length > 0) {
      focarErroRef.current = true
      setErrors(stepErrors)
      return
    }
    setErrors({})
    if (isLast) {
      await onSubmit(data)
      return
    }
    setIndex((i) => Math.min(i + 1, total - 1))
  }

  function handleBack() {
    setErrors({})
    setIndex((i) => Math.max(i - 1, 0))
  }

  function goTo(i: number) {
    setErrors({})
    setIndex(Math.min(Math.max(i, 0), total - 1))
  }

  const progressPercent = Math.round(((index + 1) / total) * 100)
  const errorCount = Object.keys(errors).length
  const erroId = 'erro-etapa-atual'

  return (
    <Card padding="lg" className="w-full max-w-2xl mx-auto">
      {/* Barra de progresso no topo */}
      <div className="mb-6">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-sm font-semibold text-neutral-700 dark:text-neutral-300">
          <span>
            Etapa {index + 1} de {total}: {step.title}
          </span>
          <span aria-hidden="true">{progressPercent}%</span>
        </div>
        <div
          role="progressbar"
          aria-label={`Etapa ${index + 1} de ${total}: ${step.title}`}
          aria-valuemin={1}
          aria-valuemax={total}
          aria-valuenow={index + 1}
          className="h-2 w-full overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-800"
        >
          <div
            className="h-full bg-orange-500 transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      <form ref={formRef} onSubmit={handleContinue} noValidate className="flex flex-col gap-6">
        <header>
          <h2
            ref={headingRef}
            tabIndex={-1}
            className="font-heading text-2xl font-bold text-neutral-900 outline-none dark:text-neutral-50"
          >
            {step.title}
          </h2>
          {step.description && (
            <p className="mt-2 text-base text-neutral-600 dark:text-neutral-400">{step.description}</p>
          )}
          <p className="mt-2 text-sm text-neutral-500 dark:text-neutral-400">
            Os campos marcados com <span className="text-red-600">*</span> são obrigatórios.
          </p>
        </header>

        {errorCount > 0 && (
          <div
            id={erroId}
            ref={resumoRef}
            tabIndex={-1}
            role="alert"
            className="rounded-[4px] border border-red-600 bg-red-50 p-4 text-sm font-semibold text-red-700 dark:bg-red-950/30 dark:text-red-200"
          >
            Corrija {errorCount === 1 ? 'o campo assinalado' : `os ${errorCount} campos assinalados`} antes de continuar.
          </div>
        )}

        <div
          className="flex flex-col gap-5"
          aria-describedby={errorCount > 0 ? erroId : undefined}
        >
          {step.render({ data, errors, setField, goTo })}
        </div>

        {/* Barra de ações sempre visível no fundo do cartão */}
        <div className="sticky bottom-0 z-10 -mx-8 -mb-8 mt-2 flex flex-col-reverse gap-3 border-t border-neutral-100 bg-white p-6 dark:border-neutral-700 dark:bg-neutral-900 sm:flex-row sm:items-center sm:justify-between sm:p-8">
          <Button
            type="button"
            variant="secondary"
            size="lg"
            onClick={handleBack}
            disabled={isFirst || submitting}
            className="w-full sm:w-auto"
          >
            Voltar
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="lg"
            loading={submitting}
            className="w-full sm:w-auto"
          >
            {isLast ? submitLabel : 'Continuar'}
          </Button>
        </div>
      </form>
    </Card>
  )
}
