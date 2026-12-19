import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getUser } from '@/lib/auth'
import { alterarPalavraPasse } from '@/lib/actions/conta'
import { FormSubmitButton } from '@/components/ui/FormSubmitButton'

export const metadata: Metadata = { title: 'Palavra-passe | NegóMapa' }

export default async function PalavraPassePage({ searchParams }: { searchParams: Promise<{ erro?: string; password?: string }> }) {
  const params = await searchParams
  if (!await getUser()) redirect('/login?redirectTo=/conta/configuracoes/palavra-passe')
  return <section className="mx-auto max-w-2xl space-y-5">
    <header><h1 className="text-2xl font-semibold">Alterar palavra-passe</h1><p className="mt-1 text-sm text-slate-500">Confirme a palavra-passe actual e escolha uma nova com pelo menos 10 caracteres.</p></header>
    {params.erro === 'password' && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">Não foi possível alterar a palavra-passe. Confirme a palavra-passe actual e os dados da nova palavra-passe.</p>}
    {params.password === '1' && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">Palavra-passe actualizada com sucesso.</p>}
    <form action={alterarPalavraPasse} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
      <label className="block space-y-1.5 text-sm font-medium">Palavra-passe actual<input name="current_password" type="password" autoComplete="current-password" required className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 dark:border-slate-700 dark:bg-slate-950" /></label>
      <label className="block space-y-1.5 text-sm font-medium">Nova palavra-passe<input name="password" type="password" autoComplete="new-password" required minLength={10} className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 dark:border-slate-700 dark:bg-slate-950" /></label>
      <label className="block space-y-1.5 text-sm font-medium">Confirmar palavra-passe<input name="confirmation" type="password" autoComplete="new-password" required minLength={10} className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 dark:border-slate-700 dark:bg-slate-950" /></label>
      <FormSubmitButton pendingText="A actualizar…" className="inline-flex min-h-11 items-center rounded-xl bg-orange-700 px-4 text-sm font-semibold text-white">Actualizar palavra-passe</FormSubmitButton>
    </form>
    <Link href="/conta/configuracoes" className="text-sm font-semibold text-orange-700 underline">Voltar às configurações</Link>
  </section>
}
