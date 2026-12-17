"use client"

import { useEffect } from "react"
import Link from "next/link"

export default function ErroPagina({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    // Só o identificador do erro é registado no navegador. A mensagem pode conter dados pessoais.
    console.error("Erro na página. Identificador:", error.digest ?? "sem identificador")
  }, [error])

  return (
    <main className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-start justify-center gap-4 px-4 py-16">
      <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">Algo correu mal</h1>
      <p className="text-slate-600 dark:text-slate-300">
        Não foi possível carregar esta página. Tente novamente. Se o problema continuar, volte mais tarde.
      </p>
      {error.digest && (
        <p className="text-xs text-slate-500">Código de referência: {error.digest}</p>
      )}
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => reset()}
          className="inline-flex min-h-11 items-center rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-700 dark:bg-white dark:text-slate-900"
        >
          Tentar novamente
        </button>
        <Link
          href="/"
          className="inline-flex min-h-11 items-center rounded-xl border border-slate-300 px-4 text-sm font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
        >
          Ir para o início
        </Link>
      </div>
    </main>
  )
}
