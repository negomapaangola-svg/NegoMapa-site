'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

/**
 * Botão flutuante que leva à página /falar-connosco (atalho para o WhatsApp do admin).
 * Fica acima da barra de ações móvel (BarraAcaoMovel) e do aviso de cookies fica por cima.
 * Oculto na área de administração e na própria página de destino.
 */
export function BotaoFalarConnosco() {
  const pathname = usePathname() ?? ''
  if (pathname === '/falar-connosco' || pathname === '/admin' || pathname.startsWith('/admin/')) return null

  return (
    <Link
      href="/falar-connosco"
      aria-label="Falar connosco no WhatsApp"
      className="fixed bottom-24 right-4 z-40 inline-flex h-14 w-14 items-center justify-center rounded-full bg-green-600 text-white shadow-lg transition-colors hover:bg-green-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 focus-visible:ring-offset-2 md:bottom-6 md:right-6 dark:focus-visible:ring-offset-neutral-950"
    >
      <svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
      </svg>
    </Link>
  )
}
