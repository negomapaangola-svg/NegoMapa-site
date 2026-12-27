'use client'

import { usePathname, useRouter } from 'next/navigation'

/** Botão de recuar flutuante: não ocupa espaço, por isso não empurra o conteúdo. Fora da home. */
export function BotaoRecuar() {
  const pathname = usePathname()
  const router = useRouter()
  if (pathname === '/') return null
  return (
    <button
      type="button"
      aria-label="Voltar"
      onClick={() => (window.history.length > 1 ? router.back() : router.push('/'))}
      className="fixed left-2 top-[72px] z-40 inline-flex h-11 w-11 items-center justify-center rounded-full border border-card-border bg-white/95 text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:bg-neutral-900/95 dark:text-cream"
    >
      <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M15 18l-6-6 6-6" />
      </svg>
    </button>
  )
}
