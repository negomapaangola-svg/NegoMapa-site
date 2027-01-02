'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const itens = [
  { href: '/', label: 'Início', icon: <><path d="m3 10 9-7 9 7" /><path d="M5 9v11h14V9M9 20v-7h6v7" /></> },
  { href: '/descobrir', label: 'Pesquisar', icon: <><circle cx="11" cy="11" r="7" /><path d="m16 16 5 5" /></> },
  { href: '/servicos', label: 'Serviços', icon: <><path d="M4 7h16v13H4z" /><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M4 12h16" /></> },
  { href: '/cadastrar-servico', label: 'Publicar', icon: <><path d="M12 5v14M5 12h14" /></>, apenasPublicadores: true },
  { href: '/conta/perfil', label: 'Perfil', icon: <><circle cx="12" cy="8" r="3.5" /><path d="M5 21v-2a7 7 0 0 1 14 0v2Z" /></> },
];

export function HomeMobileNav({ podePublicar = false }: { podePublicar?: boolean }) {
  const pathname = usePathname();
  const visiveis = itens.filter((item) => !item.apenasPublicadores || podePublicar);
  return (
    <nav className="nm-mobile-nav" aria-label="Navegação rápida">
      {visiveis.map((item) => {
        const activo = item.href === '/' ? pathname === '/' : pathname === item.href || pathname.startsWith(item.href + '/');
        return (
          <Link key={item.href} href={item.href} aria-current={activo ? 'page' : undefined} className={activo ? 'nm-mobile-nav-item is-active' : 'nm-mobile-nav-item'}>
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{item.icon}</svg>
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
