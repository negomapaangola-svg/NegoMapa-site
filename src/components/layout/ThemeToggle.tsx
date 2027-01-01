'use client';

import { useEffect } from 'react';
import { IconeUI } from '@/components/ui/IconeUI';
import { acompanharSistema, alternarTema } from '@/lib/tema';
import { useTemaEscuro } from '@/hooks/useTemaEscuro';

function IconeSol() { return <IconeUI name="sun" size={20} strokeWidth={2} /> }
function IconeLua() { return <IconeUI name="moon" size={20} strokeWidth={2} /> }

/** Botão de alternância claro/escuro. Mostra a ação: sol para ir ao claro, lua para ir ao escuro. */
export function ThemeToggle() {
  const escuro = useTemaEscuro();

  useEffect(() => acompanharSistema(), []);

  return (
    <button
      type="button"
      onClick={alternarTema}
      aria-label={escuro ? 'Mudar para modo claro' : 'Mudar para modo escuro'}
      title={escuro ? 'Modo claro' : 'Modo escuro'}
      className="inline-flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full border border-card-border bg-white text-navy hover:border-orange-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:border-neutral-700 dark:bg-neutral-800 dark:text-cream"
    >
      {escuro ? <IconeSol /> : <IconeLua />}
    </button>
  );
}
