import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getUser } from '@/lib/auth'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { pedirEliminacaoPropria, confirmarEliminacaoPropria } from '@/lib/actions/conta-estado'
import { FormSubmitButton } from '@/components/ui/FormSubmitButton'

export const metadata: Metadata = { title: 'Eliminar conta | NegóMapa' }

export default async function EliminarContaPage() {
  const user = await getUser()
  if (!user) redirect('/login?redirectTo=/conta/configuracoes/eliminar-conta')
  const supabase = await createSupabaseServerClient()
  const { data } = await supabase.from('profiles').select('account_status').eq('id', user.id).maybeSingle()
  const status = data?.account_status ?? 'active'
  return <section className="mx-auto max-w-2xl space-y-5">
    <header><h1 className="text-2xl font-semibold text-red-700 dark:text-red-300">Eliminar conta</h1><p className="mt-1 text-sm text-slate-500">A eliminação é permanente. Leia as consequências antes de confirmar.</p></header>
    <div className="space-y-4 rounded-2xl border border-red-300 bg-white p-5 dark:border-red-900 dark:bg-slate-900">
      <p className="text-sm text-slate-600 dark:text-slate-300">O pedido inicia um processo de eliminação. Para concluir, terá de escrever exactamente ELIMINAR. Os dados e conteúdos associados serão removidos de acordo com as regras da plataforma.</p>
      {status !== 'pending_deletion' && status !== 'deleted' && <form action={pedirEliminacaoPropria}><FormSubmitButton pendingText="A enviar pedido…" className="min-h-11 rounded-xl border border-red-400 px-4 text-sm font-semibold text-red-700">Pedir eliminação da conta</FormSubmitButton></form>}
      {status === 'pending_deletion' && <form action={confirmarEliminacaoPropria} className="space-y-3"><label className="block space-y-1.5 text-sm font-medium">Escreva ELIMINAR para confirmar<input name="confirmacao" required autoComplete="off" className="min-h-11 w-full rounded-xl border border-red-300 bg-white px-3 dark:bg-slate-950" /></label><FormSubmitButton pendingText="A eliminar…" className="min-h-11 rounded-xl bg-red-700 px-4 text-sm font-semibold text-white">Confirmar eliminação permanente</FormSubmitButton></form>}
      {status === 'deleted' && <p className="text-sm text-red-700">Esta conta foi eliminada.</p>}
    </div>
    <Link href="/conta/configuracoes" className="text-sm font-semibold text-orange-700 underline">Voltar às configurações</Link>
  </section>
}
