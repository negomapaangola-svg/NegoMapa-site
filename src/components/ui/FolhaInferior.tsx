'use client'

import { useCallback, useEffect, useId, useRef, type ReactNode } from 'react'

interface FolhaInferiorProps {
  /** Texto do botão que abre a folha. */
  rotulo: string
  /** Linha curta por baixo do rótulo, para se saber o que há lá dentro. */
  resumo?: ReactNode
  titulo?: string
  children: ReactNode
  /** Com id, qualquer ligação para "#id" (ex.: barra de ação móvel) abre a folha. */
  id?: string
  destaque?: boolean
}

/** Botão que abre um painel inferior (bottom sheet). Usa <dialog>: foco preso e Escape nativos. */
export function FolhaInferior({ rotulo, resumo, titulo, children, id, destaque = false }: FolhaInferiorProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const tituloId = useId()

  const abrir = useCallback(() => {
    if (!ref.current || ref.current.open) return
    ref.current.showModal()
    document.documentElement.style.overflow = 'hidden'
  }, [])
  const libertar = () => { document.documentElement.style.overflow = '' }

  useEffect(() => {
    if (!id) return
    const aoClicar = (evento: MouseEvent) => {
      if (!(evento.target instanceof Element) || !evento.target.closest(`a[href="#${id}"]`)) return
      evento.preventDefault()
      abrir()
    }
    if (window.location.hash === `#${id}`) abrir()
    document.addEventListener('click', aoClicar)
    return () => document.removeEventListener('click', aoClicar)
  }, [id, abrir])

  useEffect(() => libertar, [])

  return (
    <>
      <button
        type="button"
        id={id}
        onClick={abrir}
        aria-haspopup="dialog"
        className={`flex min-h-14 w-full items-center justify-between gap-3 rounded-lg px-4 py-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${destaque ? 'bg-orange-700 text-white hover:bg-orange-800' : 'border border-card-border bg-white text-ink hover:bg-neutral-50 dark:bg-neutral-900 dark:text-cream dark:hover:bg-neutral-800'}`}
      >
        <span className="min-w-0">
          <span className="block font-semibold">{rotulo}</span>
          {resumo && <span className={`block text-sm ${destaque ? 'text-white' : 'text-neutral-600 dark:text-cream-text'}`}>{resumo}</span>}
        </span>
        <span aria-hidden="true">›</span>
      </button>
      <dialog
        ref={ref}
        aria-labelledby={tituloId}
        onClose={libertar}
        onClick={(evento) => { if (evento.target === evento.currentTarget) evento.currentTarget.close() }}
        className="fixed inset-x-0 bottom-0 top-auto mx-auto mb-0 mt-auto max-h-[85dvh] w-full max-w-lg overflow-y-auto overscroll-contain rounded-t-lg bg-white p-0 text-left text-ink backdrop:bg-black/50 dark:bg-neutral-900 dark:text-cream"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-card-border bg-white px-4 py-2 dark:bg-neutral-900">
          <h2 id={tituloId} className="text-lg font-semibold">{titulo ?? rotulo}</h2>
          <button type="button" onClick={() => ref.current?.close()} className="min-h-11 shrink-0 rounded-lg px-3 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500">Fechar</button>
        </div>
        <div className="space-y-4 p-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">{children}</div>
      </dialog>
    </>
  )
}
