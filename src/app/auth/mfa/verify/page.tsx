import { redirect } from 'next/navigation'
import { getUser } from '@/lib/auth'
import { MainLayout } from '@/components/layout/MainLayout'
import { MfaChallenge } from '@/components/auth/MfaChallenge'

export const metadata = { title: 'Verificação MFA | NegóMapa', robots: { index: false, follow: false } }

export default async function MfaVerifyPage() {
  const user = await getUser()
  if (!user) redirect('/login?redirectTo=/login')
  return <MainLayout><MfaChallenge /></MainLayout>
}
