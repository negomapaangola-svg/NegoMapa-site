'use client'

import { useCallback, useEffect, useId, useRef, useState, type PointerEvent, type ReactNode } from 'react'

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

let folhasAbertas = 0
let overflowAnterior = ''

function bloquearScroll() {
  if (folhasAbertas === 0) {
    overflowAnterior = document.documentElement.style.overflow
    document.documentElement.style.overflow = 'hidden'
  }
  folhasAbertas += 1
}

function libertarScroll() {
  folhasAbertas = Math.max(0, folhasAbertas - 1)
  if (folhasAbertas === 0) {
    document.documentElement.style.overflow = overflowAnterior
    overflowAnterior = ''
  }
}

/** Painel inferior acessível, com animação de entrada/saída e respeito pela redução de movimento. */
export function FolhaInferior({ rotulo, icone, resumo, titulo, children, id, destaque = false }: FolhaInferiorProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const tituloId = useId()
  const toqueInicial = useRef<number | null>(null)
  const scrollBloqueado = useRef(false)
  const [aFechar, setAFechar] = useState(false)

  const abrir = useCallback(() => {
    if (!ref.current || ref.current.open) return
    setAFechar(false)
    ref.current.showModal()
    bloquearScroll()
    scrollBloqueado.current = true
  }, [])

  const fechar = useCallback(() => {
    if (!ref.current?.open || aFechar) return
    setAFechar(true)
  }, [aFechar])

  const concluirFecho = useCallback(() => {
    if (ref.current?.open) ref.current.close()
  }, [])

  const aoFechar = useCallback(() => {
    setAFechar(false)
    if (scrollBloqueado.current) {
      libertarScroll()
      scrollBloqueado.current = false
    }
  }, [])

  const iniciarArrasto = (evento: PointerEvent<HTMLDivElement>) => {
    if (evento.pointerType === 'mouse') return
    toqueInicial.current = evento.clientY
  }

  const terminarArrasto = (evento: PointerEvent<HTMLDivElement>) => {
    if (toqueInicial.current === null) return
    const deslocamento = evento.clientY - toqueInicial.current
    toqueInicial.current = null
    if (deslocamento > 85) fechar()
  }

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

  useEffect(() => () => {
    if (scrollBloqueado.current) {
      libertarScroll()
      scrollBloqueado.current = false
    }
  }, [])

  return (
    <>
      <button type="button" id={id} onClick={abrir} aria-haspopup="dialog"
        className={`flex min-h-14 w-full items-center gap-3 rounded-xl px-3 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${destaque ? 'bg-orange-700 text-white hover:bg-orange-800' : 'border border-card-border bg-white text-ink hover:bg-neutral-50 dark:bg-neutral-900 dark:text-cream dark:hover:bg-neutral-800'}`}>
        {icone && <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><path d={ICONES[icone]} /></svg>}
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{rotulo}</span>
          {resumo && <span className={`block text-sm ${destaque ? 'text-white/90' : 'text-neutral-600 dark:text-cream-text'}`}>{resumo}</span>}
        </span>
        <span aria-hidden="true" className="text-lg">›</span>
      </button>
      <dialog ref={ref} aria-labelledby={tituloId} onClose={aoFechar}
        onCancel={(evento) => { evento.preventDefault(); fechar() }}
        onAnimationEnd={(evento) => { if (evento.target === evento.currentTarget && aFechar) concluirFecho() }}
        onClick={(evento) => { if (evento.target === evento.currentTarget) fechar() }}
        data-closing={aFechar ? 'true' : undefined}
        className="bottom-sheet-dialog fixed inset-x-0 bottom-0 top-auto mx-auto mb-0 mt-auto flex max-h-[90dvh] w-full max-w-xl flex-col overflow-hidden overscroll-contain rounded-t-2xl border-0 bg-white p-0 text-left text-ink shadow-2xl backdrop:bg-black/55 backdrop:backdrop-blur-[2px] dark:bg-neutral-900 dark:text-cream sm:rounded-2xl">
        <div className="shrink-0 touch-pan-y border-b border-card-border bg-white px-4 pb-3 pt-2 dark:bg-neutral-900"
          onPointerDown={iniciarArrasto} onPointerUp={terminarArrasto} onPointerCancel={() => { toqueInicial.current = null }}>
          <div className="mx-auto mb-2 h-1.5 w-11 rounded-full bg-neutral-300 dark:bg-neutral-600" aria-hidden="true" />
          <div className="flex items-center justify-between gap-3">
            <h2 id={tituloId} className="text-lg font-semibold">{titulo ?? rotulo}</h2>
            <button type="button" aria-label="Fechar painel" onClick={fechar}
              className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-sm font-semibold transition-colors hover:bg-neutral-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:bg-neutral-800 dark:hover:bg-neutral-700">✕</button>
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">{children}</div>
      </dialog>
      <style jsx global>{`
        .bottom-sheet-dialog[open] {
          animation: bottom-sheet-enter 260ms cubic-bezier(0.2, 0.7, 0.2, 1) both;
        }
        .bottom-sheet-dialog[open]::backdrop {
          animation: bottom-sheet-backdrop-in 220ms ease-out both;
        }
        .bottom-sheet-dialog[data-closing="true"] {
          animation: bottom-sheet-exit 180ms cubic-bezier(0.4, 0, 1, 1) both;
          pointer-events: none;
        }
        .bottom-sheet-dialog[data-closing="true"]::backdrop {
          animation: bottom-sheet-backdrop-out 180ms ease-in both;
        }
        @keyframes bottom-sheet-enter {
          from { opacity: 0; transform: translateY(28px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes bottom-sheet-exit {
          from { opacity: 1; transform: translateY(0); }
          to { opacity: 0; transform: translateY(24px); }
        }
        @keyframes bottom-sheet-backdrop-in {
          from { background-color: rgb(0 0 0 / 0); backdrop-filter: blur(0); }
          to { background-color: rgb(0 0 0 / .55); backdrop-filter: blur(2px); }
        }
        @keyframes bottom-sheet-backdrop-out {
          from { background-color: rgb(0 0 0 / .55); backdrop-filter: blur(2px); }
          to { background-color: rgb(0 0 0 / 0); backdrop-filter: blur(0); }
        }
        @media (prefers-reduced-motion: reduce) {
          .bottom-sheet-dialog[open],
          .bottom-sheet-dialog[open]::backdrop,
          .bottom-sheet-dialog[data-closing="true"],
          .bottom-sheet-dialog[data-closing="true"]::backdrop {
            animation-duration: 1ms;
          }
        }
      `}</style>
    </>
  )
}
