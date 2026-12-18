import Link from 'next/link';

const ITEMS = [
  { href: '/', label: 'Início', icon: '⌂' },
  { href: '/descobrir?tipo=produtos', label: 'Produtos', icon: '▦' },
  { href: 'https://www.google.com/maps/search/?api=1&query=lojas+perto+de+mim', label: 'Mapa', icon: '⌖' },
  { href: '/pedidos', label: 'Pedidos', icon: '▤' },
  { href: '/conta/perfil', label: 'Perfil', icon: '○' },
];

export function MobileBottomNav({ active = 'home' }: { active?: 'home' | 'products' }) {
  return (
    <nav aria-label="Navegação principal" className="fixed inset-x-0 bottom-0 z-40 border-t border-card-border bg-white/95 px-2 pb-[max(0.35rem,env(safe-area-inset-bottom))] pt-2 shadow-[0_-8px_24px_rgba(15,23,42,.08)] backdrop-blur dark:bg-neutral-950/95">
      <ul className="mx-auto grid max-w-xl grid-cols-5 gap-1">
        {ITEMS.map((item) => {
          const selected = active === 'home' ? item.href === '/' : item.label === 'Produtos';
          return <li key={item.label}><Link href={item.href} aria-current={selected ? 'page' : undefined} className={`flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-lg text-[11px] font-semibold ${selected ? 'text-orange-600 dark:text-orange-400' : 'text-neutral-600 dark:text-neutral-300'}`}><span aria-hidden="true" className="text-xl leading-5">{item.icon}</span><span>{item.label}</span></Link></li>;
        })}
      </ul>
    </nav>
  );
}
