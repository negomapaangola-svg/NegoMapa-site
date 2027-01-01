import type { ReactNode, SVGProps } from 'react'

export type IconeUIName =
  | 'home' | 'compass' | 'wrench' | 'user' | 'building' | 'package' | 'briefcase'
  | 'edit' | 'file' | 'log-in' | 'user-plus' | 'settings' | 'clipboard' | 'mail'
  | 'bell' | 'shield' | 'log-out' | 'phone' | 'lock' | 'cookie' | 'plus'
  | 'search' | 'sun' | 'moon' | 'menu' | 'close' | 'arrow-left'
  | 'check' | 'alert' | 'info' | 'x' | 'truck' | 'star' | 'image' | 'calendar'
  | 'message-circle' | 'sliders'

type Props = SVGProps<SVGSVGElement> & { name: IconeUIName; size?: number; strokeWidth?: number }

/** Registo único de ícones funcionais da interface. Mantém traço simples e cores herdadas do contexto. */
export function IconeUI({ name, size = 20, strokeWidth = 1.8, className, ...props }: Props) {
  const common = { fill: 'none', stroke: 'currentColor', strokeWidth, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
  let desenho: ReactNode
  switch (name) {
    case 'home': desenho = <><path d="m3 10 9-7 9 7M5 9v11h14V9M9 20v-7h6v7" /></>; break
    case 'compass': desenho = <><circle cx="12" cy="12" r="9" /><path d="m15.5 8.5-2 5-5 2 2-5 5-2Z" /></>; break
    case 'wrench': desenho = <><path d="M14.7 6.3 18 3a5 5 0 0 1-6.4 6.4L5 16l3 3 6.3-6.3A5 5 0 0 1 20 6.3l-3.3 3.3-2-3.3Z" /></>; break
    case 'user': desenho = <><circle cx="12" cy="8" r="3.5" /><path d="M5 21v-2a7 7 0 0 1 14 0v2Z" /></>; break
    case 'building': desenho = <><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M9 7h2m2 0h2M9 11h2m2 0h2M10 21v-5h4v5" /></>; break
    case 'package': desenho = <><path d="m12 3 9 5-9 5-9-5 9-5Z" /><path d="M3 8v9l9 5 9-5V8M12 13v9" /></>; break
    case 'briefcase': desenho = <><rect x="3" y="7" width="18" height="13" rx="2" /><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18m-11 0v2h4v-2" /></>; break
    case 'edit': desenho = <><path d="m15 5 4 4M4 20l4-.8L19 8a2.8 2.8 0 0 0-4-4L4 15l-.0 5Z" /><path d="M13 20h8" /></>; break
    case 'file': desenho = <><path d="M7 3h7l5 5v13H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" /><path d="M14 3v6h5M9 14h6m-6 4h6" /></>; break
    case 'log-in': desenho = <><path d="m10 17 5-5-5-5m5 5H3" /><path d="M12 3h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7" /></>; break
    case 'user-plus': desenho = <><circle cx="9" cy="8" r="3.5" /><path d="M3 21v-2a6 6 0 0 1 12 0v2m4-13v6m-3-3h6" /></>; break
    case 'settings': desenho = <><circle cx="12" cy="12" r="3" /><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.7a8 8 0 0 1-1.7 1l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.7-1l-1.7.7-1.4-2.4 1.4-1.1a7 7 0 0 1 0-2l-1.4-1.1 1.4-2.4 1.7.7a8 8 0 0 1 1.7 1l1.7-.7 1.4 2.4-1.4 1.1a7 7 0 0 1 0 2Z" transform="translate(-1 -1) scale(1.08)" /></>; break
    case 'clipboard': desenho = <><path d="M8 4h8v3H8zM6 6H4v15h16V6h-2" /><path d="M9 12h6m-6 4h6" /></>; break
    case 'mail': desenho = <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m4 7 8 6 8-6" /></>; break
    case 'bell': desenho = <><path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.7 21a2 2 0 0 1-3.4 0" /></>; break
    case 'shield': desenho = <><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" /><path d="m9 12 2 2 4-4" /></>; break
    case 'log-out': desenho = <><path d="m14 7 5 5-5 5m5-5H8" /><path d="M11 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h6" /></>; break
    case 'phone': desenho = <><path d="M5 4h4l2 5-3 2a15 15 0 0 0 5 5l2-3 5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z" /></>; break
    case 'lock': desenho = <><rect x="4" y="10" width="16" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3" /></>; break
    case 'cookie': desenho = <><path d="M20 13a8 8 0 1 1-9-9 5 5 0 0 0 9 9Z" /><path d="M8 11h.01M12 15h.01M14 8h.01" /></>; break
    case 'plus': desenho = <><path d="M12 5v14M5 12h14" /></>; break
    case 'search': desenho = <><circle cx="11" cy="11" r="7" /><path d="m16 16 5 5" /></>; break
    case 'sun': desenho = <><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32 1.41-1.41" /></>; break
    case 'moon': desenho = <><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79Z" /></>; break
    case 'menu': desenho = <><path d="M4 7h16M4 12h16M4 17h16" /></>; break
    case 'close': case 'x': desenho = <><path d="m6 6 12 12M18 6 6 18" /></>; break
    case 'arrow-left': desenho = <><path d="m15 18-6-6 6-6M9 12h12" /></>; break
    case 'check': desenho = <><path d="m5 12 4 4L19 6" /></>; break
    case 'alert': desenho = <><path d="M12 3 2.8 19h18.4L12 3Z" /><path d="M12 9v4m0 3h.01" /></>; break
    case 'info': desenho = <><circle cx="12" cy="12" r="9" /><path d="M12 11v5m0-8h.01" /></>; break
    case 'truck': desenho = <><path d="M3 6h11v10H3zM14 10h4l3 3v3h-3" /><circle cx="7" cy="19" r="2" /><circle cx="17" cy="19" r="2" /></>; break
    case 'star': desenho = <><path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 3Z" /></>; break
    case 'image': desenho = <><rect x="4" y="5" width="16" height="14" rx="1" /><path d="m4 16 5-5 4 4 3-3 4 4" /></>; break
    case 'calendar': desenho = <><rect x="4" y="5" width="16" height="15" rx="1" /><path d="M4 10h16M8 3v4m8-4v4" /></>; break
    case 'message-circle': desenho = <><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z" /></>; break
    case 'sliders': desenho = <><path d="M4 7h9m4 0h3M4 17h3m4 0h9" /><circle cx="15" cy="7" r="2" /><circle cx="9" cy="17" r="2" /></>; break
  }
  return <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width={size} height={size} className={className} {...common} {...props}>{desenho}</svg>
}
