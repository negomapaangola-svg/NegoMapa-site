import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { getNivelAutenticacao, getUser, isAdminPapel } from '@/lib/auth'
import { AutenticacaoAdmin } from './AutenticacaoAdmin'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Verificação em dois passos',
  robots: { index: false, follow: false },
}

export default async function AutenticacaoAdminPage() {
  const user = await getUser()
  if (!user) redirect('/login?redirectTo=/autenticacao-admin')

  // Só administradores activos chegam aqui; os restantes veem 404.
  if (!(await isAdminPapel())) notFound()

  const nivel = await getNivelAutenticacao()
  if (nivel.atual === 'aal2') redirect('/admin')

  // proximo === 'aal2' significa que já existe um TOTP verificado nesta conta.
  return <AutenticacaoAdmin temFator={nivel.proximo === 'aal2'} />
}
