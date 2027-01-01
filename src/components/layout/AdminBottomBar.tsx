'use client'

import { FormSubmitButton } from '@/components/ui/FormSubmitButton'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { createBrowserSupabaseClient } from '@/lib/supabase-browser'
import { checkIsAdmin } from '@/lib/actions/admin'
import { logoutAction } from '@/lib/actions/logout'
import { IconeUI } from '@/components/ui/IconeUI'
import { FormConfirmado } from '@/components/ui/ConfirmarAcao'
import { CONFIRMAR_TERMINAR_SESSAO } from '@/lib/confirmacoes'

const itemBase =
  'flex flex-1 flex-col items-center justify-center text-sm font-medium text-cream hover:text-orange-400 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-orange-500'

export function AdminBottomBar() {
  const pathname = usePathname() ?? ''
  const isAdminRoute = pathname === '/admin' || pathname.startsWith('/admin/')
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    if (!isAdminRoute) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reinício intencional do estado ao mudar de página ou de pesquisa
      setVisible(false)
      return
    }

    let active = true
    const supabase = createBrowserSupabaseClient()

    const check = async () => {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) {
        if (active) setVisible(false)
        return
      }
      const admin = await checkIsAdmin()
      if (active) setVisible(admin)
    }

    check()

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) {
        setVisible(false)
        return
      }
      checkIsAdmin().then((admin) => {
        if (active) setVisible(admin)
      })
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [isAdminRoute])

  if (!isAdminRoute || !visible) return null

  return (
    <>
      {/* Espaço no fim da página para o conteúdo não ficar por baixo da barra */}
      <div aria-hidden="true" className="h-[calc(4rem+env(safe-area-inset-bottom))]" />

      <nav
        aria-label="Navegação de administração"
        className="fixed inset-x-0 bottom-0 z-50 h-[calc(4rem+env(safe-area-inset-bottom))] pb-[env(safe-area-inset-bottom)] border-t border-card-border bg-navy dark:bg-navy-dark md:mx-auto md:max-w-lg md:rounded-t-[8px]"
      >
        <ul className="flex h-16 items-stretch">
          <li className="flex flex-1">
            <Link
              href="/admin"
              aria-current={pathname === '/admin' ? 'page' : undefined}
              className={`${itemBase} ${pathname === '/admin' ? 'text-orange-700 dark:text-orange-300' : ''}`}
            >
              Admin
            </Link>
          </li>
          <li className="flex flex-1">
            <Link
              href="/conta/perfil"
              aria-current={pathname === '/conta/perfil' ? 'page' : undefined}
              className={`${itemBase} ${pathname === '/conta/perfil' ? 'text-orange-700 dark:text-orange-300' : ''}`}
            >
              Perfil
            </Link>
          </li>
          <li className="flex flex-1">
            <FormConfirmado action={logoutAction} confirmacao={CONFIRMAR_TERMINAR_SESSAO} className="flex flex-1">
              <FormSubmitButton className={`${itemBase} w-full`} pendingText="A sair…"><IconeUI name="log-out" size={18} />Sair</FormSubmitButton>
            </FormConfirmado>
          </li>
        </ul>
      </nav>
    </>
  )
}
