import Link from 'next/link'
import { MainLayout } from '@/components/layout/MainLayout'
import { isAdmin, getUser } from '@/lib/auth'
import { redirect } from 'next/navigation'


export default async function ContaLayout({ children }: { children: React.ReactNode }) {
  const user = await getUser()
  if (!user) redirect('/login?redirectTo=/conta')
  if (await isAdmin()) redirect('/admin')
  return <MainLayout hideGlobalSearch>
    <div className="min-h-[70vh] bg-slate-50 px-4 py-6 text-slate-900 dark:bg-slate-950 dark:text-slate-100 sm:px-6 lg:py-10">
      <main id="main-content" className="mx-auto w-full max-w-6xl">{children}</main>
    </div>
  </MainLayout>
}
