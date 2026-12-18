import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getUser } from '@/lib/auth'

export const metadata: Metadata = { title: 'Localização | NegóMapa' }

export default async function LocalizacaoContaPage() {
  if (!await getUser()) redirect('/login?redirectTo=/conta/configuracoes/localizacao')
  return <section className="mx-auto max-w-2xl space-y-5">
    <header><h1 className="text-2xl font-semibold">Localização</h1><p className="mt-1 text-sm text-slate-500">A localização é opcional e pode ser actualizada ou removida no perfil.</p></header>
    <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
      <p className="text-sm text-slate-600 dark:text-slate-300">Gerir província, município, bairro e preferências de localização.</p>
      <Link href="/perfil#localizacao-preferencias" className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-orange-700 px-4 text-sm font-semibold text-white">Gerir localização</Link>
    </div>
    <Link href="/conta/configuracoes" className="text-sm font-semibold text-orange-700 underline">Voltar às configurações</Link>
  </section>
}
