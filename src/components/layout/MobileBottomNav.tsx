import Link from 'next/link';

const ITEMS = [
  { href: '/', label: 'Início', icon: 'home' },
  { href: '/descobrir?tipo=produtos', label: 'Produtos', icon: 'products' },
  { href: 'https://www.google.com/maps/search/?api=1&query=lojas+perto+de+mim', label: 'Mapa', icon: 'map' },
  { href: '/pedidos', label: 'Pedidos', icon: 'orders' },
  { href: '/conta/perfil', label: 'Perfil', icon: 'profile' },
];

function NavIcon({ name }: { name: string }) {
  const common = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true as const };
  switch (name) {
    case 'home': return <svg {...common}><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7h-6v7H4a1 1 0 0 1-1-1z"/></svg>;
    case 'products': return <svg {...common}><rect x="3" y="3" width="8" height="8" rx="1.5"/><rect x="13" y="3" width="8" height="8" rx="1.5"/><rect x="3" y="13" width="8" height="8" rx="1.5"/><rect x="13" y="13" width="8" height="8" rx="1.5"/></svg>;
    case 'map': return <svg {...common}><path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3z"/><path d="M9 3v15m6-12v15"/></svg>;
    case 'orders': return <svg {...common}><path d="M7 3h8l4 4v14H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path d="M15 3v5h4M9 13h6m-6 4h6"/></svg>;
    default: return <svg {...common}><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>;
  }
}

export function MobileBottomNav({ active = 'home' }: { active?: 'home' | 'products' }) {
  return (
    <nav aria-label="Navegação principal" className="fixed inset-x-0 bottom-0 z-40 border-t border-card-border bg-white/95 px-2 pb-[max(0.35rem,env(safe-area-inset-bottom))] pt-2 shadow-[0_-8px_24px_rgba(15,23,42,.08)] backdrop-blur dark:bg-neutral-950/95">
      <ul className="mx-auto grid max-w-xl grid-cols-5 gap-1">
        {ITEMS.map((item) => {
          const selected = active === 'home' ? item.href === '/' : item.label === 'Produtos';
          return <li key={item.label}><Link href={item.href} aria-current={selected ? 'page' : undefined} className={`flex min-h-10 flex-col items-center justify-center gap-0.5 rounded-lg text-[10px] font-semibold ${selected ? 'text-orange-600 dark:text-orange-400' : 'text-neutral-600 dark:text-neutral-300'}`}><NavIcon name={item.icon} /><span>{item.label}</span></Link></li>;
        })}
      </ul>
    </nav>
  );
}
