import type { ReactNode } from 'react'
import { notFound, redirect } from 'next/navigation'
import { getNivelAutenticacao, getUser, isAdminPapel } from '@/lib/auth'

export const dynamic = 'force-dynamic'

export default async function AdminLayout({ children }: { children: ReactNode }) {
  // Barreira de servidor comum a todas as rotas de páginas /admin.
  // 1. É administrador? Senão, 404 (não revela que a área existe).
  if (!(await isAdminPapel())) notFound()

  // 2. A sessão tem MFA (aal2)? Senão, pede o código de autenticação.
  const nivel = await getNivelAutenticacao()
  if (nivel.atual !== 'aal2') {
    const user = await getUser()
    if (!user) redirect('/login?redirectTo=/admin')
    redirect('/autenticacao-admin')
  }

  return children
}
