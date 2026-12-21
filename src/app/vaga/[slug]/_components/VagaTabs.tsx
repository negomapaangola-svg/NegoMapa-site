'use client'

import * as React from 'react'
import Link from 'next/link'

type Props = {
  descricao: string
  requisitos: string | null
  avaliacoes: React.ReactNode
  candidatura: React.ReactNode
  podeCandidatar: boolean
  loginHref: string
}

const abas = ['Detalhes', 'Requisitos', 'Avaliações'] as const
type Aba = typeof abas[number]

export function VagaTabs({ descricao, requisitos, avaliacoes, candidatura, podeCandidatar, loginHref }: Props) {
  const [aba, setAba] = React.useState<Aba>('Detalhes')
  const [expandida, setExpandida] = React.useState(false)
  const [modalAberto, setModalAberto] = React.useState(false)

  return (
    <>
      <div className="border-b border-card-border dark:border-neutral-700">
        <div role="tablist" aria-label="Informações da vaga" className="grid grid-cols-3">
          {abas.map((item) => (
            <button key={item} type="button" role="tab" aria-selected={aba === item}
              onClick={() => setAba(item)}
              className={`min-h-12 border-b-[3px] px-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-orange-500 ${aba === item ? 'border-orange-500 text-ink dark:text-cream' : 'border-transparent text-neutral-400 hover:text-neutral-600 dark:text-neutral-500 dark:hover:text-neutral-300'}`}>
              {item}
            </button>
          ))}
        </div>
      </div>

      <section role="tabpanel" className="min-h-[220px] py-6">
        {aba === 'Detalhes' && (
          <div>
            <h2 className="mb-3 text-xl font-bold text-ink dark:text-cream">Descrição da Vaga</h2>
            <p className={`whitespace-pre-wrap text-sm leading-7 text-neutral-700 dark:text-cream-text ${expandida ? '' : 'line-clamp-5'}`}>{descricao}</p>
            {descricao.length > 220 && (
              <button type="button" onClick={() => setExpandida((v) => !v)} className="mt-2 text-sm font-semibold text-orange-600 hover:text-orange-700 dark:text-orange-400">
                {expandida ? 'Mostrar menos' : 'Mostrar mais'}
              </button>
            )}
          </div>
        )}
        {aba === 'Requisitos' && (
          <div>
            <h2 className="mb-3 text-xl font-bold text-ink dark:text-cream">Requisitos</h2>
            {requisitos?.trim()
              ? <p className="whitespace-pre-wrap text-sm leading-7 text-neutral-700 dark:text-cream-text">{requisitos}</p>
              : <p className="text-sm text-neutral-500 dark:text-cream-text/70">Não foram indicados requisitos específicos para esta vaga.</p>}
          </div>
        )}
        {aba === 'Avaliações' && (
          <div>
            <h2 className="mb-4 text-xl font-bold text-ink dark:text-cream">Avaliações</h2>
            {avaliacoes}
          </div>
        )}
      </section>

      <div className="fixed inset-x-0 bottom-0 z-[150] border-t border-card-border bg-white/95 px-4 py-3 shadow-[0_-8px_30px_rgba(0,0,0,0.08)] backdrop-blur dark:border-neutral-700 dark:bg-navy-dark/95" style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}>
        <div className="mx-auto max-w-3xl">
          {podeCandidatar ? (
            <button type="button" onClick={() => setModalAberto(true)} className="flex min-h-12 w-full items-center justify-center rounded-xl bg-orange-500 px-5 py-3 text-base font-bold text-white shadow-sm transition-colors hover:bg-orange-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 focus-visible:ring-offset-2">
              Enviar candidatura
            </button>
          ) : (
            <Link href={loginHref} className="flex min-h-12 w-full items-center justify-center rounded-xl bg-orange-500 px-5 py-3 text-base font-bold text-white hover:bg-orange-600">
              Entrar para candidatar-se
            </Link>
          )}
        </div>
      </div>

      {modalAberto && (
        <div className="fixed inset-0 z-[250] flex items-end justify-center bg-black/55 p-0 sm:items-center sm:p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) setModalAberto(false) }}>
          <section role="dialog" aria-modal="true" aria-labelledby="modal-candidatura-titulo" className="max-h-[90dvh] w-full max-w-xl overflow-y-auto rounded-t-2xl bg-white p-5 shadow-2xl dark:bg-neutral-900 sm:rounded-2xl sm:p-6">
            <div className="mb-5 flex items-center justify-between gap-3">
              <h2 id="modal-candidatura-titulo" className="text-xl font-bold text-ink dark:text-cream">Enviar candidatura</h2>
              <button type="button" onClick={() => setModalAberto(false)} aria-label="Fechar" className="inline-flex h-10 w-10 items-center justify-center rounded-full text-2xl text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800">×</button>
            </div>
            {candidatura}
          </section>
        </div>
      )}
      <div aria-hidden="true" className="h-24" />
    </>
  )
}
