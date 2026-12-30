'use client';

import { useEffect } from 'react';
import { limparRascunhoSessao } from '@/lib/rascunho-sessao';

/** Apaga o rascunho guardado com esta chave quando a página de sucesso é mostrada. */
export function LimparRascunho({ chave }: { chave: string }) {
  useEffect(() => {
    limparRascunhoSessao(chave);
  }, [chave]);
  return null;
}
