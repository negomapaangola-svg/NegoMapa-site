const CAMINHOS = {
  plus: 'M12 5v14M5 12h14',
  list: 'M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01',
  pin: 'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0ZM12 8.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3Z',
  box: 'M4 7l8-4 8 4v10l-8 4-8-4V7ZM4 7l8 4 8-4M12 11v10',
  calendar: 'M4 5h16v15H4zM4 10h16M8 3v4M16 3v4',
  chat: 'M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z',
  users: 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM3 20a6 6 0 0 1 12 0M16 5a3 3 0 0 1 0 6M18 20a6 6 0 0 0-3-5',
  building: 'M4 21V5h10v16M14 10h6v11M4 21h16M7 9h1M7 13h1M10 9h1M10 13h1',
  briefcase: 'M4 7h16v12H4zM9 7V5h6v2M4 12h16',
  image: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4',
  clipboard: 'M9 4h6v3H9zM7 6H5v15h14V6h-2',
  truck: 'M3 6h11v10H3zM14 10h4l3 3v3h-3M7 19a2 2 0 1 0 0-.01M17 19a2 2 0 1 0 0-.01',
  star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 3Z',
  shield: 'M12 3 20 6v5c0 5-3.4 8.3-8 10-4.6-1.7-8-5-8-10V6l8-3Z',
} as const

export type IconeNome = keyof typeof CAMINHOS

/** Ícone de traço, decorativo (o texto ao lado dá o nome). */
export function Icone({ nome, className = 'h-5 w-5 shrink-0' }: { nome: IconeNome; className?: string }) {
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d={CAMINHOS[nome]} />
    </svg>
  )
}
