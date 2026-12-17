import Link from "next/link"

export default function PaginaNaoEncontrada() {
  return (
    <main className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-start justify-center gap-4 px-4 py-16">
      <p className="text-sm font-medium text-slate-500">Erro 404</p>
      <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">Página não encontrada</h1>
      <p className="text-slate-600 dark:text-slate-300">O endereço pode estar errado ou a página foi removida.</p>
      <Link
        href="/"
        className="inline-flex min-h-11 items-center rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-700 dark:bg-white dark:text-slate-900"
      >
        Ir para o início
      </Link>
    </main>
  )
}
