import type { ReactNode } from 'react'

export interface AcaoMovel {
  rotulo: string
  href: string
  /** primaria: laranja escuro com texto branco; whatsapp: verde; secundaria: contorno */
  variante: 'primaria' | 'whatsapp' | 'secundaria'
  externa?: boolean
}

const CLASSES: Record<AcaoMovel['variante'], string> = {
  primaria: 'bg-orange-700 text-white hover:bg-orange-800',
  whatsapp: 'border border-green-700 bg-white text-green-800 dark:bg-neutral-900 dark:text-green-300',
  secundaria: 'border border-card-border bg-white text-ink dark:bg-neutral-900 dark:text-cream',
}

/**
 * Barra de ação fixa no fundo do ecrã, só em telemóvel (UX U6: Fitts e frequência de uso).
 * Inclui um espaçador no fim do conteúdo para a barra não tapar o último bloco e respeita
 * a área segura do telemóvel. O aviso de cookies (z-50) fica por cima até ser fechado.
 */
export function BarraAcaoMovel({ acoes }: { acoes: ReadonlyArray<AcaoMovel> }): ReactNode {
  if (acoes.length === 0) return null
  return (
    <>
      <div aria-hidden="true" className="h-24 md:hidden" />
      <nav
        aria-label="Ações rápidas"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-card-border bg-white/95 px-3 pt-3 backdrop-blur dark:bg-neutral-900/95 md:hidden"
        style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom, 0px))' }}
      >
        <div className={`mx-auto grid max-w-5xl gap-3 ${acoes.length > 1 ? 'grid-cols-2' : 'grid-cols-1'}`}>
          {acoes.map((a) => (
            <a
              key={a.rotulo}
              href={a.href}
              {...(a.externa ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
              className={`inline-flex min-h-12 items-center justify-center rounded-lg px-4 text-center text-sm font-semibold ${CLASSES[a.variante]}`}
            >
              {a.rotulo}
            </a>
          ))}
        </div>
      </nav>
    </>
  )
}
