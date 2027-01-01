'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { contarNotificacoesNaoLidas } from '@/lib/actions/notificacoes';
import { IconeUI } from '@/components/ui/IconeUI';

const INTERVALO_ATUALIZACAO_MS = 30000;

function IconeSino() { return <IconeUI name="bell" size={20} strokeWidth={2} /> }

export function NotificacoesBotao() {
  const pathname = usePathname();
  const [naoLidas, setNaoLidas] = useState(0);

  const atualizarContador = useCallback(async () => {
    const total = await contarNotificacoesNaoLidas();
    setNaoLidas(total);
  }, []);

  useEffect(() => {
    let ativo = true;

    // eslint-disable-next-line react-hooks/set-state-in-effect -- reinício intencional do estado ao mudar de página ou de pesquisa
    atualizarContador();

    const intervalo = setInterval(() => {
      if (ativo) {
        atualizarContador();
      }
    }, INTERVALO_ATUALIZACAO_MS);

    return () => {
      ativo = false;
      clearInterval(intervalo);
    };
  }, [atualizarContador]);

  useEffect(() => {
    if (pathname === '/notificacoes') {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reinício intencional do estado ao mudar de página ou de pesquisa
      atualizarContador();
    }
  }, [pathname, atualizarContador]);

  return (
    <Link
      href="/notificacoes"
      aria-label={naoLidas > 0 ? `Ver ${naoLidas} notificações não lidas` : 'Ver notificações'}
      className="relative inline-flex min-h-11 items-center gap-2 rounded-lg border border-card-border bg-white px-3 text-sm font-semibold text-navy hover:border-orange-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:bg-navy-dark dark:text-cream"
    >
      <IconeSino />
      <span className="hidden sm:inline">Notificações</span>
      {naoLidas > 0 && (
        <span className="absolute -right-1 -top-1 inline-flex min-w-5 items-center justify-center rounded-full bg-orange-700 px-1.5 py-0.5 text-xs font-bold text-white">
          {naoLidas > 99 ? '99+' : naoLidas}
        </span>
      )}
    </Link>
  );
}
