'use client';

import { useEffect, useState } from 'react';
import { EVENTO_CONSENTIMENTO, guardarConsentimento, lerConsentimento, type Consentimento } from '@/lib/consentimento-cookies';

export function ConsentimentoCookies() {
  // Começa sem escolha para evitar diferenças entre servidor e navegador.
  const [escolha, setEscolha] = useState<Consentimento | null | undefined>(undefined);

  useEffect(() => {
    const atualizar = () => setEscolha(lerConsentimento());
    atualizar();
    window.addEventListener(EVENTO_CONSENTIMENTO, atualizar);
    return () => window.removeEventListener(EVENTO_CONSENTIMENTO, atualizar);
  }, []);

  if (escolha !== null) return null;

  return (
    <div
      role="region"
      aria-label="Cookies de análise"
      className="fixed inset-x-0 bottom-0 z-[260] border-t border-slate-200 bg-white p-4 shadow-lg dark:border-slate-800 dark:bg-slate-900"
      style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom, 0px))' }}
    >
      <div className="mx-auto flex max-w-4xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="relative z-10 bg-white text-sm text-slate-700 dark:bg-slate-900 dark:text-slate-300">
          Usamos o Google Analytics, apenas com a sua autorização, para perceber como a plataforma é utilizada.
          Pode alterar a sua escolha a qualquer momento na{' '}
          <a href="/cookies" className="underline">política de cookies</a>.
        </p>
        <div className="flex shrink-0 gap-2">
          <button
            type="button"
            onClick={() => guardarConsentimento('recusado')}
            className="inline-flex min-h-11 items-center rounded-xl border border-slate-300 px-4 text-sm font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            Recusar
          </button>
          <button
            type="button"
            onClick={() => guardarConsentimento('aceite')}
            className="inline-flex min-h-11 items-center rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-700 dark:bg-white dark:text-slate-900"
          >
            Aceitar
          </button>
        </div>
      </div>
    </div>
  );
}
