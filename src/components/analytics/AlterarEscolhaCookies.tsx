'use client';

import { guardarConsentimento } from '@/lib/consentimento-cookies';

export function AlterarEscolhaCookies() {
  return (
    <button
      type="button"
      onClick={() => guardarConsentimento(null)}
      className="inline-flex min-h-11 items-center rounded-xl border border-slate-300 px-4 text-sm font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
    >
      Alterar a minha escolha
    </button>
  );
}
