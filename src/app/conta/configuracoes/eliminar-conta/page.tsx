import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getUser } from '@/lib/auth'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { desativarContaComConfirmacao, eliminarContaPropria } from '@/lib/actions/conta-estado'
import { AcoesConta } from './AcoesConta'

export const metadata: Metadata = { title: 'Gerir conta | NegóMapa' }

export default async function EliminarContaPage() {
  const user = await getUser()
  if (!user) redirect('/login?redirectTo=/conta/configuracoes/eliminar-conta')
  const supabase = await createSupabaseServerClient()
  const { data } = await supabase.from('profiles').select('account_status').eq('id', user.id).maybeSingle()
  const status = data?.account_status ?? 'active'
  return <section className="mx-auto max-w-2xl space-y-5">
    <header><h1 className="text-2xl font-semibold tracking-tight">Gerir conta</h1><p className="mt-1 text-sm text-slate-500">Escolha entre desactivar temporariamente ou eliminar permanentemente a sua conta.</p></header>
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
      <div><h2 className="font-semibold">Desactivar conta</h2><p className="mt-1 text-sm text-slate-600 dark:text-slate-300">O acesso será interrompido, mas os seus dados serão conservados para permitir a reactivação.</p></div>
      <div><h2 className="font-semibold">Eliminar conta</h2><p className="mt-1 text-sm text-slate-600 dark:text-slate-300">Remove permanentemente a conta e os dados associados. Esta acção não pode ser revertida.</p></div>
      <AcoesConta status={status} desativarAction={desativarContaComConfirmacao} eliminarAction={eliminarContaPropria} />
    </div>
    <Link href="/conta/configuracoes" className="text-sm font-semibold text-orange-700 underline">Voltar às configurações</Link>
  </section>
}
