'use client';

import { FormSubmitButton } from '@/components/ui/FormSubmitButton'
import { FormConfirmado } from '@/components/ui/ConfirmarAcao'
import { CONFIRMAR_TERMINAR_SESSAO } from '@/lib/confirmacoes'
import { IconeUI, type IconeUIName } from '@/components/ui/IconeUI'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { logoutAction } from '@/lib/actions/logout';
import { obterContextoNavegacao } from '@/lib/actions/permissoes';
import { GRUPOS_MENU_MOBILE, ITENS_NAVEGACAO, podeVerItem, type ItemNavegacao } from '@/lib/navegacao';

type Contexto = Awaited<ReturnType<typeof obterContextoNavegacao>>;

const ICONES_MENU: Record<string, IconeUIName> = {
  inicio: 'home', 'minha-conta': 'user', descobrir: 'compass', servicos: 'wrench', profissionais: 'user',
  empresas: 'building', produtos: 'package', vagas: 'briefcase', 'publicar-servico': 'edit',
  'publicar-vaga': 'file', 'cadastrar-empresa': 'building', 'cadastrar-profissional': 'user-plus',
  entrar: 'log-in', registar: 'user-plus', configuracoes: 'settings', perfil: 'user',
  candidaturas: 'file', mensagens: 'mail', pedidos: 'clipboard', notificacoes: 'bell',
  preferencias: 'settings', 'painel-profissional': 'wrench', 'painel-empresa': 'building',
  administracao: 'shield', sair: 'log-out', contacto: 'phone', termos: 'file',
  privacidade: 'lock', cookies: 'cookie', 'regras-empresas': 'file', 'regras-profissionais': 'file',
  'pedidos-empresa': 'clipboard', 'eliminar-conta': 'user',
};

function IconeMenu({ id }: { id: string }) {
  return <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-orange-500/10 text-orange-700 dark:bg-orange-400/10 dark:text-orange-300">
    <IconeUI name={ICONES_MENU[id] ?? 'plus'} size={20} strokeWidth={1.7} />
  </span>;
}

function subscreverPesquisa(callback: () => void) {
  window.addEventListener('popstate', callback);
  return () => window.removeEventListener('popstate', callback);
}

function obterPesquisaActual() {
  return window.location.search;
}

function obterPesquisaServidor() {
  return '';
}

interface MobileMenuProps { aberto: boolean; onFechar: () => void; pathname: string }

export function MobileMenu({ aberto, onFechar, pathname }: MobileMenuProps) {
  const painelRef = useRef<HTMLDivElement>(null);
  const queryActual = useSyncExternalStore(subscreverPesquisa, obterPesquisaActual, obterPesquisaServidor);
  const [contexto, setContexto] = useState<Contexto | null>(null);

  useEffect(() => {
    if (!aberto) return;
    let activo = true;
    obterContextoNavegacao()
      .then((valor) => { if (activo) setContexto(valor); })
      .catch(() => {
        if (activo) setContexto({ autenticado: false, profissional: false, estadoProfissional: null, empresa: false, empresaAprovada: false, administrador: false, accountType: null, contaAtiva: false });
      });
    return () => { activo = false; };
  }, [aberto]);

  useEffect(() => {
    if (!aberto) return;
    const anteriorOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    painelRef.current?.querySelector<HTMLElement>('a, button')?.focus();

    const aoTeclar = (evento: KeyboardEvent) => {
      if (evento.key === 'Escape') { evento.preventDefault(); onFechar(); return; }
      if (evento.key !== 'Tab' || !painelRef.current) return;
      const focaveis = Array.from(painelRef.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'));
      if (!focaveis.length) return;
      const primeiro = focaveis[0];
      const ultimo = focaveis[focaveis.length - 1];
      if (evento.shiftKey && document.activeElement === primeiro) { evento.preventDefault(); ultimo.focus(); }
      else if (!evento.shiftKey && document.activeElement === ultimo) { evento.preventDefault(); primeiro.focus(); }
    };

    document.addEventListener('keydown', aoTeclar);
    return () => {
      document.body.style.overflow = anteriorOverflow;
      document.removeEventListener('keydown', aoTeclar);
      document.querySelector<HTMLButtonElement>('button[aria-controls="mobile-menu"]')?.focus();
    };
  }, [aberto, onFechar]);

  if (!aberto) return null;

  const classeLink = 'group flex min-h-12 min-w-0 items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-navy transition-colors hover:bg-white/80 hover:text-orange-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:text-cream dark:hover:bg-white/10 dark:hover:text-orange-300';
  const itemLink = (item: ItemNavegacao) => {
    const [rota, query] = item.rota.split('?');
    const queryActiva = query ? new URLSearchParams(query).toString() === new URLSearchParams(queryActual).toString() : !item.rota.includes('?');
    const activo = pathname === rota && queryActiva || (rota !== '/' && pathname.startsWith(rota + '/'));
    return <Link key={item.id} href={item.rota} onClick={onFechar} aria-current={activo ? 'page' : undefined} className={`${classeLink} ${activo ? 'bg-orange-500/10 text-orange-800 dark:bg-orange-400/15 dark:text-orange-200' : ''}`}>
      <IconeMenu id={item.id} />
      <span className="min-w-0 flex-1 whitespace-normal break-words leading-snug">{item.rotulo}</span>
      {activo && <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-orange-500" />}
    </Link>;
  };

  return <div className="fixed inset-0 z-300 xl:hidden" role="dialog" aria-modal="true" aria-label="Menu principal">
    <button type="button" aria-label="Fechar menu" onClick={onFechar} className="absolute inset-0 h-full w-full bg-navy/45 backdrop-blur-[2px] dark:bg-black/60" />
    <div id="mobile-menu" ref={painelRef} className="mobile-menu-panel absolute right-0 top-0 flex h-full w-[85%] max-w-sm flex-col overflow-hidden rounded-l-3xl border-l border-white/60 bg-white/90 shadow-2xl shadow-navy/20 backdrop-blur-xl dark:border-white/10 dark:bg-navy-dark/95 dark:shadow-black/40">
      <div className="flex min-h-16 shrink-0 items-center justify-between border-b border-card-border/80 bg-white/55 px-5 py-3 dark:bg-white/[0.04]">
        <div>
          <p className="text-base font-semibold tracking-tight text-navy dark:text-cream">Menu</p>
          <p className="text-xs text-neutral-500 dark:text-cream-text/65">Explore a NegóMapa</p>
        </div>
        <button type="button" onClick={onFechar} aria-label="Fechar menu" className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-card-border bg-white/70 text-navy transition hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:border-white/10 dark:bg-white/10 dark:text-cream dark:hover:bg-white/15"><svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="m6 6 12 12M18 6 6 18" /></svg></button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-5">
        {!contexto ? <div role="status" className="rounded-xl border border-card-border/80 bg-white/60 p-4 text-sm text-neutral-600 dark:border-white/10 dark:bg-white/5 dark:text-cream-text/75">A carregar menu…</div> : <nav aria-label="Menu principal" className="space-y-4">
          {GRUPOS_MENU_MOBILE.map((grupo) => {
            const itens = grupo.itens
              .map((id) => ITENS_NAVEGACAO.find((item) => item.id === id))
              .filter((item): item is ItemNavegacao => !!item && item.locais.includes('menu_mobile') && podeVerItem(item, contexto));
            if (!itens.length) return null;
            return <section key={grupo.id} aria-labelledby={`menu-${grupo.id}`} className="rounded-xl border border-white/80 bg-white/65 p-3 shadow-sm shadow-navy/[0.04] dark:border-white/10 dark:bg-white/[0.055] dark:shadow-black/10">
              <h2 id={`menu-${grupo.id}`} className="mb-2 px-2 text-[11px] font-bold uppercase tracking-[0.14em] text-neutral-500 dark:text-cream-text/65">{grupo.titulo}</h2>
              <ul className="space-y-1">
                {itens.map((item) => <li key={item.id}>{item.id === 'sair' ? <FormConfirmado action={logoutAction} confirmacao={CONFIRMAR_TERMINAR_SESSAO} aoConfirmar={() => { setContexto(null); window.dispatchEvent(new Event('negomapa:auth-logout-started')); onFechar(); }}><FormSubmitButton className={`${classeLink} w-full text-left`} pendingText="A sair…"><IconeMenu id={item.id} /><span className="flex-1">Sair</span></FormSubmitButton></FormConfirmado> : itemLink(item)}</li>)}
              </ul>
            </section>;
          })}
        </nav>}
      </div>
      <div className="shrink-0 border-t border-card-border/70 bg-white/45 px-5 py-3 text-center text-[11px] text-neutral-500 dark:border-white/10 dark:bg-white/[0.03] dark:text-cream-text/55">NegóMapa · Oportunidades perto de si</div>
    </div>
  </div>;
}
