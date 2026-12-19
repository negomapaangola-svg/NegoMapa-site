export default function Loading() {
  return (
    <main className="flex min-h-[55vh] items-center justify-center bg-cream px-4 py-10 dark:bg-navy-dark" aria-busy="true" aria-live="polite">
      <div className="flex w-full max-w-xs flex-col items-center gap-4 rounded-2xl border border-slate-200 bg-white px-8 py-7 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <svg viewBox="0 0 40 40" className="h-12 w-12 animate-spin text-orange-600" fill="none" aria-hidden="true">
          {Array.from({ length: 8 }, (_, index) => <path key={index} d="M20 4v6" stroke="currentColor" strokeWidth="3" strokeLinecap="round" opacity={(index + 1) / 8} transform={`rotate(${index * 45} 20 20)`} />)}
        </svg>
        <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">A carregar…</p>
      </div>
    </main>
  )
}
