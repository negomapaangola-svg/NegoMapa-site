import { IconeUI, type IconeUIName } from '@/components/ui/IconeUI'

const ICONES = {
  plus: 'plus',
  list: 'clipboard',
  pin: 'compass',
  box: 'package',
  calendar: 'calendar',
  chat: 'message-circle',
  users: 'user',
  building: 'building',
  briefcase: 'briefcase',
  image: 'image',
  clipboard: 'clipboard',
  truck: 'truck',
  star: 'star',
  shield: 'shield',
} as const satisfies Record<string, IconeUIName>

export type IconeNome = keyof typeof ICONES

/** Ícone funcional partilhado. O texto adjacente fornece o nome acessível. */
export function Icone({ nome, className = 'h-5 w-5 shrink-0' }: { nome: IconeNome; className?: string }) {
  return <IconeUI name={ICONES[nome]} className={className} />
}
