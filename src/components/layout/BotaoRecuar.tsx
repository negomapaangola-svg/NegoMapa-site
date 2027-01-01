'use client'

import { usePathname, useRouter } from 'next/navigation'
import { IconeUI } from '@/components/ui/IconeUI'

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
      <IconeUI name="arrow-left" size={20} strokeWidth={2} />
    </button>
  )
}
