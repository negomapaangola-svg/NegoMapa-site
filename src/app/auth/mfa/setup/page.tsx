import { redirect } from 'next/navigation'
import { getUser, isAdmin } from '@/lib/auth'
import { MainLayout } from '@/components/layout/MainLayout'
import { MfaTotpManager } from '@/components/auth/MfaTotpManager'

export const metadata = { title: 'Ativar MFA | NegóMapa', robots: { index: false, follow: false } }

export default async function MfaSetupPage() {
  const user = await getUser()
  if (!user) redirect('/login?redirectTo=/auth/mfa/setup')
  if (!(await isAdmin())) redirect('/configuracoes/conta-seguranca')
  return <MainLayout><main className="mx-auto min-h-[60vh] max-w-2xl space-y-5 px-4 py-10">
    <header><p className="text-xs font-bold uppercase tracking-wider text-orange-700 dark:text-orange-300">Segurança obrigatória</p><h1 className="mt-2 text-3xl font-bold text-ink dark:text-cream">Ative a autenticação multifator</h1><p className="mt-2 text-sm text-neutral-600 dark:text-cream-text">Para proteger as operações administrativas, esta conta tem de configurar uma aplicação autenticadora antes de continuar.</p></header>
    <MfaTotpManager redirectAfter="/admin" />
  </main></MainLayout>
}
