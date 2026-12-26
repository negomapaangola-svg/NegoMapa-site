import type { Metadata } from 'next'
import Link from 'next/link'
import { getUser } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { mensagemErroConta } from '@/lib/conta-mensagens'

export const metadata: Metadata = { title: 'Configurações | NegóMapa' }

const secoes = [
  { titulo: 'Palavra-passe', descricao: 'Altere a palavra-passe de acesso à sua conta.', href: '/conta/configuracoes/palavra-passe' },
  { titulo: 'Localização', descricao: 'Actualize a localização privada e as preferências associadas.', href: '/conta/configuracoes/localizacao' },
  { titulo: 'Eliminar conta', descricao: 'Consulte e inicie o processo de eliminação da conta.', href: '/conta/configuracoes/eliminar-conta' },
]

export default async function ContaConfiguracoesPage({ searchParams }: { searchParams: Promise<{ erro?: string | string[]; pedido?: string | string[] }> }) {
  if (!await getUser()) redirect('/login?redirectTo=/conta/configuracoes')
  const { erro, pedido } = await searchParams
  const mensagemErro = mensagemErroConta(erro)
  const pedidoRegistado = (Array.isArray(pedido) ? pedido[0] : pedido) === '1'
  return <section className="space-y-5">
    <header><h1 className="text-2xl font-semibold tracking-tight">Configurações</h1><p className="mt-1 text-sm text-slate-500">Cada opção tem a sua própria página.</p></header>
    {mensagemErro && <p role="alert" className="rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-800 dark:border-red-800 dark:bg-red-950 dark:text-red-200">{mensagemErro}</p>}
    {pedidoRegistado && <p role="status" className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">Pedido de eliminação registado. A conta fica pendente até ser concluída a eliminação.</p>}
    <div className="grid gap-3 sm:grid-cols-2">
      {secoes.map((s) => <article key={s.href} className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="font-semibold">{s.titulo}</h2><p className="mt-1 text-sm text-slate-500">{s.descricao}</p>
        <Link href={s.href} className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-orange-700 px-4 text-sm font-semibold text-white hover:bg-orange-800">Abrir</Link>
      </article>)}
    </div>
  </section>
}
