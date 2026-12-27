'use client'

import { useCallback, useEffect, useId, useRef, type ReactNode } from 'react'

const ICONES = {
  pin: 'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0ZM12 8.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3Z',
  shield: 'M12 3 20 6v5c0 5-3.4 8.3-8 10-4.6-1.7-8-5-8-10V6l8-3Z',
  star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 3Z',
  user: 'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21a8 8 0 0 1 16 0',
  chat: 'M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z',
  truck: 'M3 6h11v10H3zM14 10h4l3 3v3h-3M7 19a2 2 0 1 0 0-.01M17 19a2 2 0 1 0 0-.01',
  briefcase: 'M4 7h16v12H4zM9 7V5h6v2M4 12h16',
} as const

export type IconeFolha = keyof typeof ICONES

interface FolhaInferiorProps {
  rotulo: string
  icone?: IconeFolha
  resumo?: ReactNode
  titulo?: string
  children: ReactNode
  id?: string
  destaque?: boolean
}

/** Botão que abre um painel inferior (bottom sheet). Usa <dialog>: foco preso e Escape nativos. */
export function FolhaInferior({ rotulo, icone, resumo, titulo, children, id, destaque = false }: FolhaInferiorProps) {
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
        className={`flex min-h-14 w-full items-center gap-3 rounded-lg px-3 py-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${destaque ? 'bg-orange-700 text-white hover:bg-orange-800' : 'border border-card-border bg-white text-ink hover:bg-neutral-50 dark:bg-neutral-900 dark:text-cream dark:hover:bg-neutral-800'}`}
      >
        {icone && (
          <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
            <path d={ICONES[icone]} />
          </svg>
        )}
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{rotulo}</span>
          {resumo && <span className={`block text-sm ${destaque ? 'text-white' : 'text-neutral-600 dark:text-cream-text'}`}>{resumo}</span>}
        </span>
        <span aria-hidden="true" className="text-lg">›</span>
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
          <button type="button" aria-label="Fechar" onClick={() => ref.current?.close()} className="min-h-11 shrink-0 rounded-lg px-3 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500">Fechar</button>
        </div>
        <div className="space-y-4 p-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">{children}</div>
      </dialog>
    </>
  )
}
